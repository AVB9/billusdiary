// src/hooks/UserDataProvider.jsx
import { useEffect, useMemo, useState } from 'react';
import {
    applyThemeToDOM,
    DEFAULT_SUBJECT_GROUPS,
    DEFAULT_USER_PROFILE,
    subscribeToSubjects,
    subscribeToUserProfile,
} from '@services/userdb';
import { UserDataContext } from '@/hooks/userDataContext';

/**
 * Holds shared real-time Firestore subscriptions for the authenticated user
 * (users/{uid} and users/{uid}/tabs/subjects) and applies saved theme tokens.
 */
export default function UserDataProvider({ uid, children }) {
    const [profileState, setProfileState] = useState({
        uid: null,
        data: DEFAULT_USER_PROFILE,
        error: null,
    });
    const [subjectsState, setSubjectsState] = useState({
        uid: null,
        data: DEFAULT_SUBJECT_GROUPS,
        error: null,
    });

    useEffect(() => {
        if (!uid) return undefined;

        const unsubscribeProfile = subscribeToUserProfile(
            uid,
            (nextProfile) => {
                setProfileState({ uid, data: nextProfile, error: null });
            },
            (error) => {
                setProfileState((prev) => ({ ...prev, uid, error }));
            }
        );

        const unsubscribeSubjects = subscribeToSubjects(
            uid,
            (nextGroups) => {
                setSubjectsState({ uid, data: nextGroups, error: null });
            },
            (error) => {
                setSubjectsState((prev) => ({ ...prev, uid, error }));
            }
        );

        return () => {
            unsubscribeProfile();
            unsubscribeSubjects();
        };
    }, [uid]);

    const profile = uid && profileState.uid === uid ? profileState.data : DEFAULT_USER_PROFILE;
    const profileLoading = Boolean(uid) && profileState.uid !== uid && !profileState.error;
    const profileError = uid && profileState.uid === uid ? profileState.error : null;

    const subjectsGroups =
        uid && subjectsState.uid === uid ? subjectsState.data : DEFAULT_SUBJECT_GROUPS;
    const subjectsLoading = Boolean(uid) && subjectsState.uid !== uid && !subjectsState.error;
    const subjectsError = uid && subjectsState.uid === uid ? subjectsState.error : null;

    // Keep DOM CSS variables synced with the saved Firestore theme
    const themePrimary = profile.theme.primary;
    const themeBg = profile.theme.bg;
    const themeText = profile.theme.text;

    useEffect(() => {
        applyThemeToDOM({ primary: themePrimary, bg: themeBg, text: themeText });
    }, [themePrimary, themeBg, themeText]);

    const value = useMemo(
        () => ({
            uid: uid || null,
            profile,
            profileLoading,
            profileError,
            subjectsGroups,
            subjectsLoading,
            subjectsError,
        }),
        [
            uid,
            profile,
            profileLoading,
            profileError,
            subjectsGroups,
            subjectsLoading,
            subjectsError,
        ]
    );

    return <UserDataContext.Provider value={value}>{children}</UserDataContext.Provider>;
}
