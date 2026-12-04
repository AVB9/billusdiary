// src/hooks/usePlanner.js
import { useEffect, useRef, useState } from 'react';
import {
    DEFAULT_PLANNER_DATA,
    normalizePlannerData,
    readLocalPlanner,
    savePlannerData,
    subscribeToPlanner,
} from '@services/plannerdb';
import { isFutureDateKey } from '@/utils/dates';
import { sanitizeText } from '@/utils/sanitize';

export const PLANNER_FUTURE_WARNING = 'gmasti tho dekho koi inki!!';

export function usePlanner(uid) {
    const activeKey = uid || '__local__';

    const [storeState, setStoreState] = useState(() => ({
        key: uid ? null : '__local__',
        data: uid ? DEFAULT_PLANNER_DATA : readLocalPlanner(),
        error: null,
    }));

    const [optimisticOverlay, setOptimisticOverlay] = useState(null);
    const mutationSeqRef = useRef(0);
    const dataRef = useRef(DEFAULT_PLANNER_DATA);

    useEffect(() => {
        let active = true;

        const unsubscribe = subscribeToPlanner(
            uid,
            (nextData) => {
                if (!active) return;
                setStoreState({ key: activeKey, data: nextData, error: null });
                setOptimisticOverlay((prev) => (prev && prev.key === activeKey ? null : prev));
            },
            (err) => {
                if (!active) return;
                setStoreState((prev) => ({
                    key: activeKey,
                    data: prev.key === activeKey ? prev.data : DEFAULT_PLANNER_DATA,
                    error: err?.message || 'Failed to sync planner',
                }));
            }
        );

        return () => {
            active = false;
            unsubscribe();
        };
    }, [uid, activeKey]);

    const baseData = storeState.key === activeKey ? storeState.data : DEFAULT_PLANNER_DATA;
    const data =
        optimisticOverlay && optimisticOverlay.key === activeKey
            ? optimisticOverlay.data
            : baseData;
    const loading = Boolean(uid) && storeState.key !== activeKey && !storeState.error;

    useEffect(() => {
        dataRef.current = data;
    }, [data]);

    const persistNext = async (nextData, previousData) => {
        const seq = ++mutationSeqRef.current;
        const normalized = normalizePlannerData(nextData);
        dataRef.current = normalized;
        setOptimisticOverlay({ key: activeKey, data: normalized });

        try {
            const saved = await savePlannerData(uid, normalized);
            if (!uid) {
                setStoreState({ key: activeKey, data: saved, error: null });
                setOptimisticOverlay(null);
            }
            return { ok: true, data: saved };
        } catch (err) {
            if (mutationSeqRef.current === seq) {
                dataRef.current = previousData;
                setOptimisticOverlay(null);
            }
            return { ok: false, error: err?.message || 'Failed to save planner' };
        }
    };

    const saveTarget = async (dateKey, { subjectId = null, topic = '' }) => {
        const cleaned = sanitizeText(topic, 260);
        if (!cleaned) {
            return { ok: false, error: 'Enter a target to save' };
        }

        const current = dataRef.current;
        const nextTargets = {
            ...current.targets,
            [dateKey]: {
                subjectId: subjectId || null,
                topic: cleaned,
            },
        };

        return persistNext(
            {
                targets: nextTargets,
                completed: current.completed,
            },
            current
        );
    };

    const clearTarget = async (dateKey) => {
        const current = dataRef.current;
        if (!current.targets[dateKey]) return { ok: true };

        const nextTargets = { ...current.targets };
        delete nextTargets[dateKey];
        const nextCompleted = current.completed.filter((k) => k !== dateKey);

        return persistNext(
            {
                targets: nextTargets,
                completed: nextCompleted,
            },
            current
        );
    };

    const toggleComplete = async (dateKey) => {
        const current = dataRef.current;
        if (!current.targets[dateKey]) return { ok: false, error: 'No target scheduled' };

        if (isFutureDateKey(dateKey)) {
            return {
                ok: false,
                blockedFuture: true,
                error: PLANNER_FUTURE_WARNING,
            };
        }

        const alreadyDone = current.completed.includes(dateKey);
        const nextCompleted = alreadyDone
            ? current.completed.filter((k) => k !== dateKey)
            : [...current.completed, dateKey];

        const res = await persistNext(
            {
                targets: current.targets,
                completed: nextCompleted,
            },
            current
        );

        if (!res.ok) return res;
        return { ok: true, completed: !alreadyDone };
    };

    return {
        targets: data.targets,
        completed: data.completed,
        loading,
        error: storeState.key === activeKey ? storeState.error : null,
        saveTarget,
        clearTarget,
        toggleComplete,
    };
}
