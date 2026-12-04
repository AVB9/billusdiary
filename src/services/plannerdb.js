// src/services/plannerdb.js
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@services/firebase';

export const LOCAL_PLANNER_STORAGE_KEY = 'billu_planner_data';

export const DEFAULT_PLANNER_DATA = {
    targets: {},
    completed: [],
};

export function normalizePlannerData(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const rawTargets = src.targets && typeof src.targets === 'object' ? src.targets : {};
    const targets = {};

    for (const [dateKey, entry] of Object.entries(rawTargets)) {
        if (!entry || typeof entry !== 'object') continue;
        const topic = typeof entry.topic === 'string' ? entry.topic.trim() : '';
        if (!topic) continue;
        targets[dateKey] = {
            subjectId: typeof entry.subjectId === 'string' && entry.subjectId ? entry.subjectId : null,
            topic,
        };
    }

    const completedSet = new Set(
        Array.isArray(src.completed)
            ? src.completed.filter((k) => typeof k === 'string' && Boolean(targets[k]))
            : []
    );

    return {
        targets,
        completed: Array.from(completedSet),
    };
}

export function readLocalPlanner() {
    try {
        const raw = localStorage.getItem(LOCAL_PLANNER_STORAGE_KEY);
        return normalizePlannerData(raw ? JSON.parse(raw) : null);
    } catch {
        return { targets: {}, completed: [] };
    }
}

export function writeLocalPlanner(data) {
    try {
        const normalized = normalizePlannerData(data);
        localStorage.setItem(LOCAL_PLANNER_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
        // ignore storage quota errors
    }
}

export function subscribeToPlanner(uid, onData, onError) {
    if (!uid) {
        onData?.(readLocalPlanner());
        return () => {};
    }

    const plannerRef = doc(db, 'users', uid, 'tabs', 'planner');
    return onSnapshot(
        plannerRef,
        (snap) => {
            if (!snap.exists()) {
                onData?.({ targets: {}, completed: [] });
                return;
            }
            onData?.(normalizePlannerData(snap.data()));
        },
        (error) => {
            console.error('Error subscribing to planner:', error);
            onError?.(error);
        }
    );
}

export async function savePlannerData(uid, data) {
    const normalized = normalizePlannerData(data);

    if (!uid) {
        writeLocalPlanner(normalized);
        return normalized;
    }

    const plannerRef = doc(db, 'users', uid, 'tabs', 'planner');
    await setDoc(
        plannerRef,
        {
            targets: normalized.targets,
            completed: normalized.completed,
            updatedAt: serverTimestamp(),
        },
        { mergeFields: ['targets', 'completed', 'updatedAt'] }
    );

    return normalized;
}
