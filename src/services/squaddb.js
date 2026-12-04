// src/services/squaddb.js
import { db } from '@services/firebase';
import {
    arrayRemove,
    arrayUnion,
    collection,
    doc,
    getDoc,
    onSnapshot,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
} from 'firebase/firestore';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LOCAL_SQUAD_PREFIX = 'billu_active_squad_';

export function generateSquadCode(length = 6) {
    let code = '';
    for (let i = 0; i < length; i += 1) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return code;
}

export function normalizeSquadCode(raw = '') {
    return String(raw)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6);
}

export function getSavedSquadCode(widgetType, uid = null) {
    if (typeof window === 'undefined' || !widgetType) return null;
    try {
        return localStorage.getItem(`${LOCAL_SQUAD_PREFIX}${uid || 'guest'}_${widgetType}`) || null;
    } catch {
        return null;
    }
}

export function setSavedSquadCode(widgetType, code, uid = null) {
    if (typeof window === 'undefined' || !widgetType) return;
    const key = `${LOCAL_SQUAD_PREFIX}${uid || 'guest'}_${widgetType}`;
    try {
        if (code) {
            localStorage.setItem(key, code);
        } else {
            localStorage.removeItem(key);
        }
    } catch {
        // ignore storage errors
    }
}

export async function createSquad(uid, displayName, { name, widgetType }) {
    if (!uid) throw new Error('Sign in required to create a squad.');
    const cleanName = String(name || '').trim().slice(0, 32) || 'Billu Squad';
    const cleanDisplay = String(displayName || '').trim().slice(0, 24) || 'Player';
    const code = generateSquadCode(6);

    const roomRef = doc(db, 'rooms', code);
    const payload = {
        code,
        name: cleanName,
        widgetType,
        ownerUid: uid,
        memberUids: [uid],
        members: {
            [uid]: { displayName: cleanDisplay },
        },
        isOpen: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };

    await setDoc(roomRef, payload);
    setSavedSquadCode(widgetType, code, uid);
    return { code, name: cleanName, widgetType };
}

export async function joinSquad(uid, displayName, rawCode, widgetType) {
    if (!uid) throw new Error('Sign in required to join a squad.');
    const code = normalizeSquadCode(rawCode);
    if (code.length < 4) throw new Error('Enter a valid 6-character squad code.');

    const roomRef = doc(db, 'rooms', code);
    const snap = await getDoc(roomRef);
    if (!snap.exists()) throw new Error('Squad not found. Check the code and try again.');

    const room = snap.data();
    if (room.widgetType !== widgetType) {
        throw new Error(`This code belongs to a ${room.widgetType} squad.`);
    }
    if (!room.isOpen && !room.memberUids?.includes(uid)) {
        throw new Error('This squad is currently closed.');
    }

    const cleanDisplay = String(displayName || '').trim().slice(0, 24) || 'Player';
    await updateDoc(roomRef, {
        memberUids: arrayUnion(uid),
        [`members.${uid}`]: { displayName: cleanDisplay },
        updatedAt: serverTimestamp(),
    });

    setSavedSquadCode(widgetType, code, uid);
    return { code, name: room.name, widgetType };
}

export async function leaveSquad(uid, code, widgetType) {
    if (!code) return;
    setSavedSquadCode(widgetType, null, uid);
    if (!uid) return;

    const roomRef = doc(db, 'rooms', code);
    try {
        await updateDoc(roomRef, {
            memberUids: arrayRemove(uid),
            updatedAt: serverTimestamp(),
        });
    } catch (error) {
        console.error('[squaddb] leaveSquad failed:', error);
    }
}

export function subscribeToSquad(code, onData, onError) {
    if (!code) {
        onData?.(null);
        return () => {};
    }
    const roomRef = doc(db, 'rooms', code);
    return onSnapshot(
        roomRef,
        (snap) => {
            onData?.(snap.exists() ? snap.data() : null);
        },
        (error) => {
            console.error('[squaddb] subscribeToSquad failed:', error);
            onError?.(error);
        }
    );
}

export function subscribeToSquadScores(code, dateKey, onData, onError) {
    if (!code || !dateKey) {
        onData?.([]);
        return () => {};
    }
    const scoresCol = collection(db, 'rooms', code, 'scores');
    const q = query(scoresCol, where('dateKey', '==', dateKey));
    return onSnapshot(
        q,
        (snap) => {
            const list = snap.docs.map((d) => d.data());
            list.sort((a, b) => {
                if (a.widgetType === 'wordle') {
                    const aWon = a.status === 'won' ? 0 : 1;
                    const bWon = b.status === 'won' ? 0 : 1;
                    if (aWon !== bWon) return aWon - bWon;
                    return (a.attempts || 99) - (b.attempts || 99);
                }
                return (b.score || 0) - (a.score || 0);
            });
            onData?.(list);
        },
        (error) => {
            console.error('[squaddb] subscribeToSquadScores failed:', error);
            onError?.(error);
        }
    );
}

export async function submitSquadScore(
    uid,
    displayName,
    code,
    { widgetType, dateKey, score, maxScore, status, attempts = 0 }
) {
    if (!uid || !code || !dateKey) return;
    const scoreRef = doc(db, 'rooms', code, 'scores', `${dateKey}_${uid}`);
    const cleanDisplay = String(displayName || '').trim().slice(0, 24) || 'Player';
    await setDoc(
        scoreRef,
        {
            uid,
            displayName: cleanDisplay,
            dateKey,
            widgetType,
            score: Number(score) || 0,
            maxScore: Number(maxScore) || 0,
            status: status || 'completed',
            attempts: Number(attempts) || 0,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );
}
