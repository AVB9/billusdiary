// src/services/triviadb.js
import { db } from '@services/firebase';
import {
    arrayRemove,
    arrayUnion,
    deleteField,
    doc,
    getDoc,
    onSnapshot,
    runTransaction,
    serverTimestamp,
    setDoc,
    updateDoc,
} from 'firebase/firestore';

export const LIVE_ROUND_TIMER_MS = 8000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LOCAL_ROOM_KEY = 'billu_live_trivia_room_v1';

export function generateTriviaCode(length = 6) {
    let code = '';
    for (let i = 0; i < length; i += 1) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return code;
}

export function normalizeTriviaCode(raw = '') {
    return String(raw)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6);
}

export function getSavedLiveRoomCode(uid = null) {
    if (typeof window === 'undefined') return null;
    try {
        return localStorage.getItem(`${LOCAL_ROOM_KEY}_${uid || 'guest'}`) || null;
    } catch {
        return null;
    }
}

export function setSavedLiveRoomCode(code, uid = null) {
    if (typeof window === 'undefined') return;
    const key = `${LOCAL_ROOM_KEY}_${uid || 'guest'}`;
    try {
        if (code) localStorage.setItem(key, code);
        else localStorage.removeItem(key);
    } catch {
        // ignore storage errors
    }
}

export async function createTriviaRoom(uid, displayName, categoryId = 'any') {
    if (!uid) throw new Error('Sign in required to host a live room.');
    const code = generateTriviaCode(6);
    const cleanName = String(displayName || '').trim().slice(0, 24) || 'Billu';
    const roomRef = doc(db, 'trivia_rooms', code);

    await setDoc(roomRef, {
        code,
        hostUid: uid,
        categoryId,
        status: 'lobby', // lobby | playing | finished
        memberUids: [uid],
        players: {
            [uid]: { displayName: cleanName, score: 0, joinedAt: Date.now() },
        },
        questions: [],
        currentIndex: 0,
        round: {
            index: 0,
            triggeredByUid: null,
            triggeredAtMs: null,
            deadlineMs: null,
            submissions: {},
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    setSavedLiveRoomCode(code, uid);
    return code;
}

export async function joinTriviaRoom(uid, displayName, rawCode) {
    if (!uid) throw new Error('Sign in required to join a live room.');
    const code = normalizeTriviaCode(rawCode);
    if (code.length < 4) throw new Error('Enter a valid 6-character room code.');

    const roomRef = doc(db, 'trivia_rooms', code);
    const snap = await getDoc(roomRef);
    if (!snap.exists()) throw new Error('Room not found. Check the code and try again.');

    const room = snap.data();
    const alreadyIn = Array.isArray(room.memberUids) && room.memberUids.includes(uid);
    if (room.status !== 'lobby' && !alreadyIn) {
        throw new Error('Match already in progress.');
    }

    const cleanName = String(displayName || '').trim().slice(0, 24) || 'Billu';
    await updateDoc(roomRef, {
        memberUids: arrayUnion(uid),
        [`players.${uid}`]: {
            displayName: cleanName,
            score: room.players?.[uid]?.score || 0,
            joinedAt: room.players?.[uid]?.joinedAt || Date.now(),
        },
        updatedAt: serverTimestamp(),
    });

    setSavedLiveRoomCode(code, uid);
    return code;
}

export async function leaveTriviaRoom(uid, code) {
    setSavedLiveRoomCode(null, uid);
    if (!uid || !code) return;
    const roomRef = doc(db, 'trivia_rooms', code);
    try {
        await runTransaction(db, async (tx) => {
            const snap = await tx.get(roomRef);
            if (!snap.exists()) return;
            const data = snap.data();
            const remaining = (data.memberUids || []).filter((id) => id !== uid);
            if (remaining.length === 0) {
                tx.delete(roomRef);
                return;
            }
            const nextHost =
                data.hostUid === uid ? remaining[0] : data.hostUid;
            tx.update(roomRef, {
                memberUids: arrayRemove(uid),
                [`players.${uid}`]: deleteField(),
                hostUid: nextHost,
                updatedAt: serverTimestamp(),
            });
        });
    } catch {
        // ignore if room already gone
    }
}

export function subscribeToTriviaRoom(code, onData, onError) {
    if (!code) {
        onData?.(null);
        return () => {};
    }
    const roomRef = doc(db, 'trivia_rooms', code);
    return onSnapshot(
        roomRef,
        (snap) => {
            onData?.(snap.exists() ? snap.data() : null);
        },
        (err) => {
            console.error('[triviadb] subscribeToTriviaRoom failed:', err);
            onError?.(err);
        }
    );
}

export async function startTriviaMatch(code, questions, categoryId = 'any') {
    if (!code || !Array.isArray(questions) || !questions.length) return;
    const roomRef = doc(db, 'trivia_rooms', code);
    await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const resetPlayers = {};
        for (const [pUid, pInfo] of Object.entries(data.players || {})) {
            resetPlayers[pUid] = { ...pInfo, score: 0 };
        }
        tx.update(roomRef, {
            categoryId,
            status: 'playing',
            questions,
            currentIndex: 0,
            players: resetPlayers,
            round: {
                index: 0,
                triggeredByUid: null,
                triggeredAtMs: null,
                deadlineMs: null,
                submissions: {},
            },
            updatedAt: serverTimestamp(),
        });
    });
}

/**
 * Atomically records a player's answer or skip for the active question.
 * If this is the FIRST submission/skip in the round, starts the 8-second circular fill timer
 * for all remaining players while this player waits.
 */
export async function submitLiveAnswer(code, uid, { expectedIndex, answer, skipped, correct }) {
    if (!code || !uid) return;
    const roomRef = doc(db, 'trivia_rooms', code);

    await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.status !== 'playing' || data.currentIndex !== expectedIndex) return;

        const round = data.round || { index: expectedIndex, submissions: {} };
        const submissions = { ...(round.submissions || {}) };
        if (submissions[uid]) return; // already submitted

        const nowMs = Date.now();
        submissions[uid] = {
            answer: skipped ? '' : String(answer || '').slice(0, 60),
            skipped: Boolean(skipped),
            correct: Boolean(correct),
            atMs: nowMs,
        };

        const isFirstSubmission = !round.deadlineMs;
        const nextRound = {
            index: expectedIndex,
            triggeredByUid: isFirstSubmission ? uid : round.triggeredByUid,
            triggeredAtMs: isFirstSubmission ? nowMs : round.triggeredAtMs,
            deadlineMs: isFirstSubmission ? nowMs + LIVE_ROUND_TIMER_MS : round.deadlineMs,
            submissions,
        };

        const players = { ...(data.players || {}) };
        if (correct && players[uid]) {
            players[uid] = {
                ...players[uid],
                score: (players[uid].score || 0) + 1,
            };
        }

        tx.update(roomRef, {
            players,
            round: nextRound,
            updatedAt: serverTimestamp(),
        });
    });
}

/**
 * Idempotently advances the room from expectedIndex to expectedIndex + 1 (or 'finished').
 * Guarded by Firestore transaction so multiple clients racing at timer end only advance once.
 */
export async function advanceLiveRound(code, expectedIndex) {
    if (!code) return;
    const roomRef = doc(db, 'trivia_rooms', code);

    await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.status !== 'playing' || data.currentIndex !== expectedIndex) return;

        const nextIndex = expectedIndex + 1;
        const total = Array.isArray(data.questions) ? data.questions.length : 0;

        if (nextIndex >= total) {
            tx.update(roomRef, {
                status: 'finished',
                updatedAt: serverTimestamp(),
            });
            return;
        }

        tx.update(roomRef, {
            currentIndex: nextIndex,
            round: {
                index: nextIndex,
                triggeredByUid: null,
                triggeredAtMs: null,
                deadlineMs: null,
                submissions: {},
            },
            updatedAt: serverTimestamp(),
        });
    });
}
