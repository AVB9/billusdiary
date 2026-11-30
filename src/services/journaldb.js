// src/services/journaldb.js
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@services/firebase';

export const LOCAL_JOURNAL_PREFIX = 'billu_journal_';
export const LOCAL_JOURNAL_PILLS_KEY = 'billu_journal_pills_v2';

export const DEFAULT_JOURNAL_PILLS = [
    { id: 'mastifull', label: 'mastifull', color: '#4ECDC4' },
    { id: 'led_hi_led', label: 'led hi led', color: '#45B7D1' },
    { id: 'chilax', label: 'chilax', color: '#96CEB4' },
    { id: 'overstimulated', label: 'overstimulated', color: '#FF6B6B' },
    { id: 'mude', label: 'müde', color: '#DDA0DD' },
];

export const DEFAULT_JOURNAL_ENTRY = {
    content: '',
    moods: [],
    clientUpdatedAt: 0,
};

export function normalizeJournalEntry(raw) {
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_JOURNAL_ENTRY };

    let moods = [];
    if (Array.isArray(raw.moods)) {
        moods = Array.from(new Set(raw.moods.filter((m) => typeof m === 'string' && m)));
    } else if (typeof raw.mood === 'string' && raw.mood) {
        moods = [raw.mood];
    }

    return {
        content: typeof raw.content === 'string' ? raw.content : '',
        moods,
        clientUpdatedAt: typeof raw.clientUpdatedAt === 'number' ? raw.clientUpdatedAt : 0,
    };
}

export function normalizeJournalPills(raw, allowEmpty = false) {
    const list = Array.isArray(raw) ? raw : [];
    const seen = new Set();
    const cleaned = [];

    for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : null;
        const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : null;
        if (!id || !label || seen.has(id)) continue;
        seen.add(id);
        cleaned.push({
            id,
            label,
            color: typeof item.color === 'string' && item.color ? item.color : '#4ECDC4',
        });
    }

    if (cleaned.length === 0 && !allowEmpty) {
        return [...DEFAULT_JOURNAL_PILLS];
    }
    return cleaned;
}

export function readLocalJournalEntry(dateKey) {
    try {
        const raw = localStorage.getItem(`${LOCAL_JOURNAL_PREFIX}${dateKey}`);
        if (!raw) return { ...DEFAULT_JOURNAL_ENTRY };
        return normalizeJournalEntry(JSON.parse(raw));
    } catch {
        return { ...DEFAULT_JOURNAL_ENTRY };
    }
}

export function writeLocalJournalEntry(dateKey, entry) {
    try {
        const normalized = normalizeJournalEntry(entry);
        if (!normalized.content.trim() && normalized.moods.length === 0) {
            localStorage.removeItem(`${LOCAL_JOURNAL_PREFIX}${dateKey}`);
            return;
        }
        localStorage.setItem(`${LOCAL_JOURNAL_PREFIX}${dateKey}`, JSON.stringify(normalized));
    } catch {
        // ignore storage quota errors
    }
}

export function readLocalJournalPills() {
    try {
        const raw = localStorage.getItem(LOCAL_JOURNAL_PILLS_KEY);
        if (!raw) return [...DEFAULT_JOURNAL_PILLS];
        return normalizeJournalPills(JSON.parse(raw), true);
    } catch {
        return [...DEFAULT_JOURNAL_PILLS];
    }
}

export function writeLocalJournalPills(pills) {
    try {
        localStorage.setItem(
            LOCAL_JOURNAL_PILLS_KEY,
            JSON.stringify(normalizeJournalPills(pills, true))
        );
    } catch {
        // ignore storage quota errors
    }
}

export function subscribeToJournalEntry(uid, dateKey, onData, onError) {
    if (!dateKey) {
        onData?.({ ...DEFAULT_JOURNAL_ENTRY });
        return () => {};
    }

    if (!uid) {
        onData?.(readLocalJournalEntry(dateKey));
        return () => {};
    }

    const entryRef = doc(db, 'users', uid, 'journal', dateKey);
    return onSnapshot(
        entryRef,
        (snap) => {
            const remote = snap.exists()
                ? normalizeJournalEntry(snap.data())
                : { ...DEFAULT_JOURNAL_ENTRY };

            writeLocalJournalEntry(dateKey, remote);
            onData?.(remote);
        },
        (error) => {
            console.error('Error subscribing to journal entry:', error);
            onError?.(error);
        }
    );
}

export async function saveJournalEntry(uid, dateKey, entry) {
    const normalized = normalizeJournalEntry({
        ...entry,
        clientUpdatedAt:
            typeof entry?.clientUpdatedAt === 'number' && entry.clientUpdatedAt > 0
                ? entry.clientUpdatedAt
                : Date.now(),
    });
    const isEmpty = !normalized.content.trim() && normalized.moods.length === 0;

    writeLocalJournalEntry(dateKey, normalized);

    if (!uid) {
        return normalized;
    }

    const entryRef = doc(db, 'users', uid, 'journal', dateKey);
    if (isEmpty) {
        await deleteDoc(entryRef);
        return { ...DEFAULT_JOURNAL_ENTRY, clientUpdatedAt: normalized.clientUpdatedAt };
    }

    await setDoc(
        entryRef,
        {
            content: normalized.content,
            moods: normalized.moods,
            clientUpdatedAt: normalized.clientUpdatedAt,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );

    return normalized;
}

export function subscribeToJournalPills(uid, onData, onError) {
    if (!uid) {
        onData?.(readLocalJournalPills());
        return () => {};
    }

    const pillsRef = doc(db, 'users', uid, 'tabs', 'journal_pills');
    return onSnapshot(
        pillsRef,
        (snap) => {
            if (!snap.exists()) {
                onData?.([...DEFAULT_JOURNAL_PILLS]);
                return;
            }
            const next = normalizeJournalPills(snap.data()?.pills, true);
            writeLocalJournalPills(next);
            onData?.(next);
        },
        (error) => {
            console.error('Error subscribing to journal pills:', error);
            onError?.(error);
        }
    );
}

export async function saveJournalPills(uid, pills) {
    const normalized = normalizeJournalPills(pills, true);
    writeLocalJournalPills(normalized);

    if (!uid) return normalized;

    const pillsRef = doc(db, 'users', uid, 'tabs', 'journal_pills');
    await setDoc(
        pillsRef,
        {
            pills: normalized,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );

    return normalized;
}
