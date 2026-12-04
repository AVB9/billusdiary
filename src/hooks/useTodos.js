// src/hooks/useTodos.js
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    getNextStatus,
    getTomorrowDateKey,
    normalizeTask,
    normalizeTasks,
    saveTodosForDate,
    shiftTaskBetweenDates,
    subscribeToTodos,
    TODO_STATUSES,
} from '@services/tododb';
import { generateId } from '@services/userdb';
import { isFutureDateKey } from '@/utils/dates';
import { sanitizeText } from '@/utils/sanitize';

export const FUTURE_COMPLETE_WARNING = 'gmasti tho dekho koi inki!!';

/**
 * Subscribe to and optimistically mutate daily tasks for a YYYY-MM-DD dateKey.
 * Uses Firestore when uid is present and localStorage fallback when uid is null.
 */
export function useTodos(uid, dateKey) {
    const activeKey = `${uid || 'guest'}|${dateKey || ''}`;

    const [storeState, setStoreState] = useState({
        key: null,
        tasks: [],
        error: null,
    });
    const [optimisticState, setOptimisticState] = useState(null);
    const mutationSeqRef = useRef(0);
    const tasksRef = useRef([]);

    useEffect(() => {
        if (!dateKey) return undefined;

        const unsubscribe = subscribeToTodos(
            uid,
            dateKey,
            (nextTasks) => {
                setStoreState({ key: activeKey, tasks: nextTasks, error: null });
                setOptimisticState((prev) => (prev?.key === activeKey ? null : prev));
            },
            (error) => {
                setStoreState((prev) => ({ ...prev, key: activeKey, error }));
            }
        );

        return () => unsubscribe();
    }, [uid, dateKey, activeKey]);

    const loading = Boolean(dateKey) && storeState.key !== activeKey && !storeState.error;
    const error = storeState.key === activeKey ? storeState.error : null;
    const tasks = useMemo(() => {
        if (optimisticState && optimisticState.key === activeKey) {
            return optimisticState.tasks;
        }
        return storeState.key === activeKey ? storeState.tasks : [];
    }, [activeKey, optimisticState, storeState]);

    useEffect(() => {
        tasksRef.current = tasks;
    }, [tasks]);

    const commitTasks = useCallback(
        async (nextTasks, previousTasks) => {
            const seq = ++mutationSeqRef.current;
            const normalized = normalizeTasks(nextTasks);
            tasksRef.current = normalized;
            setOptimisticState({ key: activeKey, tasks: normalized });
            try {
                await saveTodosForDate(uid, dateKey, normalized);
                return { ok: true, tasks: normalized };
            } catch (err) {
                if (mutationSeqRef.current === seq) {
                    tasksRef.current = previousTasks;
                    setOptimisticState({ key: activeKey, tasks: previousTasks });
                }
                return { ok: false, error: err?.message || 'Failed to save tasks.' };
            }
        },
        [activeKey, uid, dateKey]
    );

    const addTask = useCallback(
        async (rawText, subjectId = null) => {
            const text = sanitizeText(rawText, 240);
            if (!text) return { ok: false, error: 'Task cannot be empty.' };

            const newTask = normalizeTask({
                id: generateId('todo'),
                text,
                status: 'todo',
                subjectId: subjectId || null,
                createdAt: new Date().toISOString(),
            });

            const current = tasksRef.current;
            const res = await commitTasks([...current, newTask], current);
            return res.ok ? { ok: true, task: newTask } : res;
        },
        [commitTasks]
    );

    const updateTask = useCallback(
        async (taskId, patch = {}) => {
            const current = tasksRef.current;
            const target = current.find((t) => t.id === taskId);
            if (!target) return { ok: false, error: 'Task not found.' };

            const nextText =
                patch.text !== undefined ? sanitizeText(patch.text, 240) : target.text;
            if (!nextText) return { ok: false, error: 'Task cannot be empty.' };

            const nextStatus =
                patch.status !== undefined && TODO_STATUSES.includes(patch.status)
                    ? patch.status
                    : target.status;

            if (nextStatus === 'done' && isFutureDateKey(dateKey)) {
                return {
                    ok: false,
                    blockedFuture: true,
                    error: FUTURE_COMPLETE_WARNING,
                };
            }

            const nextSubjectId =
                patch.subjectId !== undefined ? patch.subjectId || null : target.subjectId;

            const nextTasks = current.map((t) =>
                t.id === taskId
                    ? {
                          ...t,
                          text: nextText,
                          status: nextStatus,
                          subjectId: nextSubjectId,
                      }
                    : t
            );

            return commitTasks(nextTasks, current);
        },
        [dateKey, commitTasks]
    );

    const cycleTaskStatus = useCallback(
        async (taskId) => {
            const current = tasksRef.current;
            const target = current.find((t) => t.id === taskId);
            if (!target) return { ok: false, error: 'Task not found.' };

            const nextStatus = getNextStatus(target.status);
            if (nextStatus === 'done' && isFutureDateKey(dateKey)) {
                return {
                    ok: false,
                    blockedFuture: true,
                    error: FUTURE_COMPLETE_WARNING,
                };
            }

            const nextTasks = current.map((t) =>
                t.id === taskId ? { ...t, status: nextStatus } : t
            );
            return commitTasks(nextTasks, current);
        },
        [dateKey, commitTasks]
    );

    const setTaskStatus = useCallback(
        async (taskId, nextStatus, nextOrderedTasks = null) => {
            if (!TODO_STATUSES.includes(nextStatus)) {
                return { ok: false, error: 'Invalid status.' };
            }

            if (nextStatus === 'done' && isFutureDateKey(dateKey)) {
                return {
                    ok: false,
                    blockedFuture: true,
                    error: FUTURE_COMPLETE_WARNING,
                };
            }

            const current = tasksRef.current;
            const baseList = Array.isArray(nextOrderedTasks) ? nextOrderedTasks : current;
            const nextTasks = baseList.map((t) =>
                t.id === taskId ? { ...t, status: nextStatus } : t
            );
            return commitTasks(nextTasks, current);
        },
        [dateKey, commitTasks]
    );

    const deleteTask = useCallback(
        async (taskId) => {
            const current = tasksRef.current;
            const nextTasks = current.filter((t) => t.id !== taskId);
            return commitTasks(nextTasks, current);
        },
        [commitTasks]
    );

    const reorderTasks = useCallback(
        async (nextTasks) => {
            return commitTasks(nextTasks, tasksRef.current);
        },
        [commitTasks]
    );

    const shiftTaskToTomorrow = useCallback(
        async (task) => {
            if (!task) return { ok: false, error: 'Task is required.' };
            const seq = ++mutationSeqRef.current;
            const previousTasks = tasksRef.current;
            const nextSourceTasks = previousTasks.filter((t) => t.id !== task.id);
            const tomorrowKey = getTomorrowDateKey(dateKey);

            tasksRef.current = nextSourceTasks;
            setOptimisticState({ key: activeKey, tasks: nextSourceTasks });
            try {
                await shiftTaskBetweenDates(
                    uid,
                    dateKey,
                    tomorrowKey,
                    task,
                    previousTasks
                );
                return { ok: true, targetDateKey: tomorrowKey };
            } catch (err) {
                if (mutationSeqRef.current === seq) {
                    tasksRef.current = previousTasks;
                    setOptimisticState({ key: activeKey, tasks: previousTasks });
                }
                return {
                    ok: false,
                    error: err?.message || 'Failed to shift task to tomorrow.',
                };
            }
        },
        [dateKey, activeKey, uid]
    );

    return {
        tasks,
        loading,
        error,
        addTask,
        updateTask,
        cycleTaskStatus,
        setTaskStatus,
        deleteTask,
        reorderTasks,
        shiftTaskToTomorrow,
    };
}
