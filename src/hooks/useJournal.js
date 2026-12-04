// src/hooks/useJournal.js
import { useEffect, useState } from 'react';
import {
    DEFAULT_JOURNAL_ENTRY,
    DEFAULT_JOURNAL_PILLS,
    normalizeJournalEntry,
    readLocalJournalEntry,
    readLocalJournalPills,
    saveJournalEntry,
    saveJournalPills,
    subscribeToJournalEntry,
    subscribeToJournalPills,
} from '@services/journaldb';
import { sanitizeName } from '@/utils/sanitize';

export function useJournal(uid, dateKey) {
    const activeKey = `${uid || '__local__'}::${dateKey}`;

    const [storeState, setStoreState] = useState(() => ({
        key: dateKey ? activeKey : null,
        entry: dateKey ? readLocalJournalEntry(dateKey, uid) : DEFAULT_JOURNAL_ENTRY,
        synced: !uid,
        error: null,
    }));

    const [pillsState, setPillsState] = useState(() => ({
        uid: uid || '__local__',
        pills: readLocalJournalPills(uid),
    }));

    // Real-time entry subscription (Firestore persistentLocalCache + live WebSocket)
    // Applies one-shot Last-Write-Wins ONLY for genuine non-empty offline edits (never loops on empty/deleted docs).
    useEffect(() => {
        if (!dateKey) return undefined;
        let active = true;
        let pushedOfflineOnce = false;

        const unsubscribe = subscribeToJournalEntry(
            uid,
            dateKey,
            (remoteEntry) => {
                if (!active) return;
                setStoreState((prev) => {
                    const localCached =
                        prev.key === activeKey ? prev.entry : readLocalJournalEntry(dateKey, uid);
                    const localHasContent = Boolean(
                        localCached.content.trim() || localCached.moods.length > 0
                    );
                    // Ignore stale remote echoes from older in-flight writes
                    if (
                        prev.key === activeKey &&
                        localCached.clientUpdatedAt > 0 &&
                        remoteEntry.clientUpdatedAt > 0 &&
                        remoteEntry.clientUpdatedAt < localCached.clientUpdatedAt
                    ) {
                        return prev;
                    }
                    if (
                        uid &&
                        !pushedOfflineOnce &&
                        localHasContent &&
                        localCached.clientUpdatedAt > 0 &&
                        localCached.clientUpdatedAt > remoteEntry.clientUpdatedAt
                    ) {
                        pushedOfflineOnce = true;
                        saveJournalEntry(uid, dateKey, localCached).catch(() => {});
                        return { key: activeKey, entry: localCached, synced: true, error: null };
                    }
                    return { key: activeKey, entry: remoteEntry, synced: true, error: null };
                });
            },
            (err) => {
                if (!active) return;
                setStoreState((prev) => ({
                    key: activeKey,
                    entry: prev.key === activeKey ? prev.entry : readLocalJournalEntry(dateKey, uid),
                    synced: true,
                    error: err?.message || 'Failed to sync journal',
                }));
            }
        );

        return () => {
            active = false;
            unsubscribe();
        };
    }, [uid, dateKey, activeKey]);

    // Real-time custom pills subscription
    useEffect(() => {
        let active = true;
        const targetUid = uid || '__local__';

        const unsubscribe = subscribeToJournalPills(uid, (nextPills) => {
            if (!active) return;
            setPillsState({ uid: targetUid, pills: nextPills });
        });

        return () => {
            active = false;
            unsubscribe();
        };
    }, [uid]);

    const entry =
        storeState.key === activeKey
            ? storeState.entry
            : dateKey
              ? readLocalJournalEntry(dateKey, uid)
              : DEFAULT_JOURNAL_ENTRY;
    const loading = Boolean(uid) && Boolean(dateKey) && storeState.key !== activeKey && !storeState.synced;
    const pills =
        pillsState.uid === (uid || '__local__') ? pillsState.pills : DEFAULT_JOURNAL_PILLS;

    const persistEntry = async (nextEntry, targetDateKey = dateKey) => {
        const stamped = normalizeJournalEntry({
            ...nextEntry,
            clientUpdatedAt: Date.now(),
        });
        const targetCompositeKey = `${uid || '__local__'}::${targetDateKey}`;

        if (targetCompositeKey === activeKey) {
            setStoreState({ key: activeKey, entry: stamped, synced: true, error: null });
        }

        try {
            const saved = await saveJournalEntry(uid, targetDateKey, stamped);
            return { ok: true, entry: saved };
        } catch (err) {
            return { ok: false, error: err?.message || 'Failed to save entry' };
        }
    };

    const addPill = async ({ label, color }) => {
        const cleaned = sanitizeName(label);
        if (!cleaned) return { ok: false, error: 'Enter a pill label' };

        const exists = pills.some((p) => p.label.toLowerCase() === cleaned.toLowerCase());
        if (exists) return { ok: false, error: 'Pill already exists' };

        const newPill = {
            id: `pill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label: cleaned,
            color: color || '#4ECDC4',
        };
        const nextPills = [...pills, newPill];
        setPillsState({ uid: uid || '__local__', pills: nextPills });

        try {
            await saveJournalPills(uid, nextPills);
            return { ok: true, pill: newPill };
        } catch (err) {
            return { ok: false, error: err?.message || 'Failed to add pill' };
        }
    };

    const deletePill = async (pillId) => {
        const nextPills = pills.filter((p) => p.id !== pillId);
        setPillsState({ uid: uid || '__local__', pills: nextPills });

        try {
            await saveJournalPills(uid, nextPills);
            return { ok: true };
        } catch (err) {
            return { ok: false, error: err?.message || 'Failed to delete pill' };
        }
    };

    return {
        entry,
        pills,
        loading,
        persistEntry,
        addPill,
        deletePill,
    };
}
