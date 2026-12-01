// src/hooks/UserDataProvider.jsx
import { useEffect, useMemo, useState } from 'react';
import {
    applyThemeToDOM,
    BG_IMAGE_EVENT,
    DEFAULT_SUBJECT_GROUPS,
    DEFAULT_THEME,
    DEFAULT_USER_PROFILE,
    getCachedTheme,
    getSavedBgImage,
    subscribeToSubjects,
    subscribeToUserProfile,
} from '@services/userdb';
import { UserDataContext } from '@/hooks/userDataContext';

const INITIAL_PROFILE = {
    ...DEFAULT_USER_PROFILE,
    theme: getCachedTheme() || DEFAULT_THEME,
};

/**
 * Holds shared real-time Firestore subscriptions for the authenticated user
 * (users/{uid} and users/{uid}/tabs/subjects), syncs theme tokens, and renders
 * the frosted wallpaper layer when a background image is active.
 */
export default function UserDataProvider({ uid, children }) {
    const [profileState, setProfileState] = useState({
        uid: null,
        data: INITIAL_PROFILE,
        error: null,
    });
    const [subjectsState, setSubjectsState] = useState({
        uid: null,
        data: DEFAULT_SUBJECT_GROUPS,
        error: null,
    });
    const [bgImage, setBgImage] = useState(() => getSavedBgImage());

    useEffect(() => {
        const onBgChange = (e) => {
            setBgImage(typeof e.detail === 'string' ? e.detail : getSavedBgImage());
        };
        window.addEventListener(BG_IMAGE_EVENT, onBgChange);
        return () => window.removeEventListener(BG_IMAGE_EVENT, onBgChange);
    }, []);

    useEffect(() => {
        if (!uid) return undefined;

        const unsubscribeProfile = subscribeToUserProfile(
            uid,
            (nextProfile) => {
                setProfileState({ uid, data: nextProfile, error: null });
                try {
                    if (nextProfile?.displayName) {
                        localStorage.setItem('userDisplayName', nextProfile.displayName);
                    }
                } catch {
                    // ignore storage errors
                }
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

    const profile = uid && profileState.uid === uid ? profileState.data : INITIAL_PROFILE;
    const profileLoading = Boolean(uid) && profileState.uid !== uid && !profileState.error;
    const profileError = uid && profileState.uid === uid ? profileState.error : null;

    const subjectsGroups =
        uid && subjectsState.uid === uid ? subjectsState.data : DEFAULT_SUBJECT_GROUPS;
    const subjectsLoading = Boolean(uid) && subjectsState.uid !== uid && !subjectsState.error;
    const subjectsError = uid && subjectsState.uid === uid ? subjectsState.error : null;

    // Per-device theme: honor this device's saved theme if present so different devices can use different themes
    const localDeviceTheme = getCachedTheme();
    const effectiveTheme = localDeviceTheme || profile.theme || DEFAULT_THEME;
    const themePrimary = effectiveTheme.primary;
    const themeBg = effectiveTheme.bg;
    const themeText = effectiveTheme.text;
    const themeBgFrost = effectiveTheme.bgFrost ?? DEFAULT_THEME.bgFrost;

    useEffect(() => {
        applyThemeToDOM({
            primary: themePrimary,
            bg: themeBg,
            text: themeText,
            bgFrost: themeBgFrost,
        });
    }, [themePrimary, themeBg, themeText, themeBgFrost]);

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

    return (
        <UserDataContext.Provider value={value}>
            {bgImage && (
                <div className="app-wallpaper-root" aria-hidden="true">
                    <div
                        className="app-wallpaper-image"
                        style={{ backgroundImage: `url(${bgImage})` }}
                    />
                    <div className="app-wallpaper-scrim" />
                </div>
            )}
            {children}
        </UserDataContext.Provider>
    );
}
