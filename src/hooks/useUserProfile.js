// src/hooks/useUserProfile.js
import { useCallback, useContext, useEffect, useState } from 'react';
import {
    DEFAULT_USER_PROFILE,
    saveDisplayName,
    saveUltimateGoal,
    saveUserPreferences,
    saveUserTheme,
    subscribeToUserProfile,
    updateUserProfile,
} from '@services/userdb';
import { UserDataContext } from '@/hooks/userDataContext';

/**
 * Subscribe to and mutate users/{uid}.
 * Shares the parent UserDataProvider listener when available, or subscribes standalone.
 */
export function useUserProfile(uidOverride) {
    const context = useContext(UserDataContext);
    const resolvedUid = uidOverride !== undefined ? uidOverride : context?.uid || null;
    const canUseContext = Boolean(context && resolvedUid && context.uid === resolvedUid);

    const [localState, setLocalState] = useState({
        uid: null,
        data: DEFAULT_USER_PROFILE,
        error: null,
    });

    useEffect(() => {
        if (canUseContext || !resolvedUid) return undefined;

        const unsubscribe = subscribeToUserProfile(
            resolvedUid,
            (nextProfile) => {
                setLocalState({ uid: resolvedUid, data: nextProfile, error: null });
            },
            (error) => {
                setLocalState((prev) => ({ ...prev, uid: resolvedUid, error }));
            }
        );

        return () => unsubscribe();
    }, [canUseContext, resolvedUid]);

    const profile = canUseContext
        ? context.profile
        : resolvedUid && localState.uid === resolvedUid
          ? localState.data
          : DEFAULT_USER_PROFILE;

    const loading = canUseContext
        ? context.profileLoading
        : Boolean(resolvedUid) && localState.uid !== resolvedUid && !localState.error;

    const error = canUseContext
        ? context.profileError
        : resolvedUid && localState.uid === resolvedUid
          ? localState.error
          : null;

    const updateProfile = useCallback(
        async (partialData) => {
            if (!resolvedUid) return { ok: false, error: 'Not signed in.' };
            try {
                await updateUserProfile(resolvedUid, partialData);
                return { ok: true };
            } catch (err) {
                return { ok: false, error: err?.message || 'Failed to update profile.' };
            }
        },
        [resolvedUid]
    );

    const updateDisplayName = useCallback(
        async (displayName) => {
            if (!resolvedUid) return { ok: false, error: 'Not signed in.' };
            try {
                const cleaned = await saveDisplayName(resolvedUid, displayName);
                return { ok: true, displayName: cleaned };
            } catch (err) {
                return { ok: false, error: err?.message || 'Failed to update display name.' };
            }
        },
        [resolvedUid]
    );

    const updateTheme = useCallback(
        async (theme) => {
            if (!resolvedUid) return { ok: false, error: 'Not signed in.' };
            try {
                const saved = await saveUserTheme(resolvedUid, theme);
                return { ok: true, theme: saved };
            } catch (err) {
                return { ok: false, error: err?.message || 'Failed to save theme.' };
            }
        },
        [resolvedUid]
    );

    const updatePreferences = useCallback(
        async (partialPrefs) => {
            if (!resolvedUid) return { ok: false, error: 'Not signed in.' };
            try {
                const saved = await saveUserPreferences(resolvedUid, partialPrefs);
                return { ok: true, preferences: saved };
            } catch (err) {
                return { ok: false, error: err?.message || 'Failed to update preferences.' };
            }
        },
        [resolvedUid]
    );

    const updateUltimateGoal = useCallback(
        async (goal) => {
            if (!resolvedUid) return { ok: false, error: 'Not signed in.' };
            try {
                const saved = await saveUltimateGoal(resolvedUid, goal);
                return { ok: true, ultimateGoal: saved };
            } catch (err) {
                return { ok: false, error: err?.message || 'Failed to save goal.' };
            }
        },
        [resolvedUid]
    );

    return {
        profile,
        loading,
        error,
        updateProfile,
        updateDisplayName,
        updateTheme,
        updatePreferences,
        updateUltimateGoal,
    };
}
