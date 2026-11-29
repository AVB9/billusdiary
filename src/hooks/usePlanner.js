// src/hooks/usePlanner.js
import { useEffect, useState } from 'react';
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

    const persistNext = async (nextData) => {
        const normalized = normalizePlannerData(nextData);
        setOptimisticOverlay({ key: activeKey, data: normalized });

        try {
            const saved = await savePlannerData(uid, normalized);
            if (!uid) {
                setStoreState({ key: activeKey, data: saved, error: null });
                setOptimisticOverlay(null);
            }
            return { ok: true, data: saved };
        } catch (err) {
            setOptimisticOverlay(null);
            return { ok: false, error: err?.message || 'Failed to save planner' };
        }
    };

    const saveTarget = async (dateKey, { subjectId = null, topic = '' }) => {
        const cleaned = sanitizeText(topic, 260);
        if (!cleaned) {
            return { ok: false, error: 'Enter a target to save' };
        }

        const nextTargets = {
            ...data.targets,
            [dateKey]: {
                subjectId: subjectId || null,
                topic: cleaned,
            },
        };

        return persistNext({
            targets: nextTargets,
            completed: data.completed,
        });
    };

    const clearTarget = async (dateKey) => {
        if (!data.targets[dateKey]) return { ok: true };

        const nextTargets = { ...data.targets };
        delete nextTargets[dateKey];
        const nextCompleted = data.completed.filter((k) => k !== dateKey);

        return persistNext({
            targets: nextTargets,
            completed: nextCompleted,
        });
    };

    const toggleComplete = async (dateKey) => {
        if (!data.targets[dateKey]) return { ok: false, error: 'No target scheduled' };

        if (isFutureDateKey(dateKey)) {
            return {
                ok: false,
                blockedFuture: true,
                error: PLANNER_FUTURE_WARNING,
            };
        }

        const alreadyDone = data.completed.includes(dateKey);
        const nextCompleted = alreadyDone
            ? data.completed.filter((k) => k !== dateKey)
            : [...data.completed, dateKey];

        const res = await persistNext({
            targets: data.targets,
            completed: nextCompleted,
        });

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
