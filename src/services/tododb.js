// src/services/tododb.js
import { db } from '@services/firebase';
import { doc, onSnapshot, runTransaction, serverTimestamp, setDoc } from 'firebase/firestore';
import { generateId } from '@services/userdb';
import { getDateKey, parseDateKey } from '@/utils/dates';
import { sanitizeText } from '@/utils/sanitize';

export const TODO_STATUSES = ['todo', 'in-progress', 'done'];
export const LOCAL_TODO_PREFIX = 'billu_todo_';
export const LOCAL_TODO_EVENT = 'BILLU_LOCAL_TODOS_UPDATED';

/**
 * Normalize a single task item into Milestone 2A canonical shape.
 */
export function normalizeTask(raw) {
    if (!raw || typeof raw !== 'object') return null;

    const text = sanitizeText(raw.text || '', 240);
    if (!text) return null;

    let status = 'todo';
    if (TODO_STATUSES.includes(raw.status)) {
        status = raw.status;
    } else if (raw.done === true) {
        status = 'done';
    }

    return {
        id: raw.id !== undefined && raw.id !== null && String(raw.id).trim()
            ? String(raw.id)
            : generateId('todo'),
        text,
        status,
        subjectId:
            typeof raw.subjectId === 'string' && raw.subjectId.trim()
                ? raw.subjectId.trim()
                : null,
        createdAt:
            typeof raw.createdAt === 'string' && raw.createdAt
                ? raw.createdAt
                : new Date().toISOString(),
    };
}

/**
 * Normalize and deduplicate a list of tasks for a given date.
 */
export function normalizeTasks(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const result = [];

    for (const item of rawList) {
        const clean = normalizeTask(item);
        if (!clean || seen.has(clean.id)) continue;
        seen.add(clean.id);
        result.push(clean);
    }

    return result;
}

/**
 * Return the next status in the 3-state cycle: todo -> in-progress -> done -> todo.
 */
export function getNextStatus(currentStatus) {
    const idx = TODO_STATUSES.indexOf(currentStatus);
    if (idx === -1) return 'todo';
    return TODO_STATUSES[(idx + 1) % TODO_STATUSES.length];
}

/**
 * Compute dateKey + 1 calendar day in local YYYY-MM-DD format.
 */
export function getTomorrowDateKey(dateKey) {
    const base = parseDateKey(dateKey) || new Date();
    const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1);
    return getDateKey(next);
}

export function getLocalTodoKey(dateKey) {
    return `${LOCAL_TODO_PREFIX}${dateKey}`;
}

export function readLocalTodos(dateKey) {
    if (typeof window === 'undefined' || !dateKey) return [];
    try {
        const raw = localStorage.getItem(getLocalTodoKey(dateKey));
        if (!raw) return [];
        return normalizeTasks(JSON.parse(raw));
    } catch {
        return [];
    }
}

export function writeLocalTodos(dateKey, tasks) {
    if (typeof window === 'undefined' || !dateKey) return [];
    const normalized = normalizeTasks(tasks);
    try {
        localStorage.setItem(getLocalTodoKey(dateKey), JSON.stringify(normalized));
        window.dispatchEvent(
            new CustomEvent(LOCAL_TODO_EVENT, {
                detail: { dateKey, tasks: normalized },
            })
        );
    } catch (error) {
        console.error('[tododb] writeLocalTodos failed:', error);
    }
    return normalized;
}

/**
 * Subscribe in real time to todos for a dateKey.
 * Uses Firestore users/{uid}/todos/{YYYY-MM-DD} when signed in,
 * or localStorage (billu_todo_{YYYY-MM-DD}) in local guest mode (uid === null).
 */
export function subscribeToTodos(uid, dateKey, onData, onError) {
    if (!dateKey) {
        onData?.([]);
        return () => {};
    }

    if (!uid) {
        onData?.(readLocalTodos(dateKey));

        const handleLocalEvent = (event) => {
            if (event.detail?.dateKey === dateKey) {
                onData?.(normalizeTasks(event.detail.tasks));
            }
        };

        const handleStorage = (event) => {
            if (event.key === getLocalTodoKey(dateKey)) {
                onData?.(readLocalTodos(dateKey));
            }
        };

        window.addEventListener(LOCAL_TODO_EVENT, handleLocalEvent);
        window.addEventListener('storage', handleStorage);

        return () => {
            window.removeEventListener(LOCAL_TODO_EVENT, handleLocalEvent);
            window.removeEventListener('storage', handleStorage);
        };
    }

    const docRef = doc(db, 'users', uid, 'todos', dateKey);
    return onSnapshot(
        docRef,
        (snap) => {
            const rawTasks = snap.exists() ? snap.data().tasks : [];
            onData?.(normalizeTasks(rawTasks));
        },
        (error) => {
            console.error('[tododb] subscribeToTodos failed:', error);
            onError?.(error);
        }
    );
}

/**
 * Persist tasks for a given dateKey (Firestore or local guest storage).
 */
export async function saveTodosForDate(uid, dateKey, tasks) {
    if (!dateKey) throw new Error('Date key is required.');
    const normalized = normalizeTasks(tasks);

    if (!uid) {
        return writeLocalTodos(dateKey, normalized);
    }

    const docRef = doc(db, 'users', uid, 'todos', dateKey);
    await setDoc(
        docRef,
        {
            tasks: normalized,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );
    return normalized;
}

/**
 * Move a task from sourceDateKey to targetDateKey (prepended with status: 'todo').
 */
export async function shiftTaskBetweenDates(
    uid,
    sourceDateKey,
    targetDateKey,
    task,
    currentSourceTasks
) {
    if (!sourceDateKey || !targetDateKey || !task) {
        throw new Error('Source date, target date, and task are required.');
    }

    const shiftedTask = normalizeTask({
        ...task,
        status: 'todo',
    });
    if (!shiftedTask) throw new Error('Invalid task.');

    const nextSourceTasks = normalizeTasks(currentSourceTasks).filter(
        (item) => item.id !== shiftedTask.id
    );

    if (!uid) {
        const existingTarget = readLocalTodos(targetDateKey).filter(
            (item) => item.id !== shiftedTask.id
        );
        writeLocalTodos(sourceDateKey, nextSourceTasks);
        writeLocalTodos(targetDateKey, [shiftedTask, ...existingTarget]);
        return { sourceTasks: nextSourceTasks, targetTasks: [shiftedTask, ...existingTarget] };
    }

    const sourceRef = doc(db, 'users', uid, 'todos', sourceDateKey);
    const targetRef = doc(db, 'users', uid, 'todos', targetDateKey);

    // Atomic transaction reads BOTH source and target so concurrent edits on either day are never clobbered
    const result = await runTransaction(db, async (tx) => {
        const sourceSnap = await tx.get(sourceRef);
        const targetSnap = await tx.get(targetRef);

        const existingSource = sourceSnap.exists()
            ? normalizeTasks(sourceSnap.data().tasks)
            : nextSourceTasks;
        const mergedSource = existingSource.filter((item) => item.id !== shiftedTask.id);

        const existingTarget = targetSnap.exists()
            ? normalizeTasks(targetSnap.data().tasks)
            : [];
        const mergedTarget = [
            shiftedTask,
            ...existingTarget.filter((item) => item.id !== shiftedTask.id),
        ];

        tx.set(
            sourceRef,
            { tasks: mergedSource, updatedAt: serverTimestamp() },
            { merge: true }
        );
        tx.set(
            targetRef,
            { tasks: mergedTarget, updatedAt: serverTimestamp() },
            { merge: true }
        );
        return { sourceTasks: mergedSource, targetTasks: mergedTarget };
    });

    return result;
}
