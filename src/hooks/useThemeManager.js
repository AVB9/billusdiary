// src/hooks/useThemeManager.js
import { useCallback, useState } from 'react';
import { applyThemeToDOM, DEFAULT_THEME } from '@services/userdb';
import { useUserProfile } from '@/hooks/useUserProfile';

export const THEME_PRESETS = {
    dark: DEFAULT_THEME,
    light: { primary: '#2196f3', bg: '#f5f5f7', text: '#1d1d1f' },
    hacker: { primary: '#00ff00', bg: '#000000', text: '#00ff00' },
};

export function useThemeManager(uid) {
    const { profile, updateTheme } = useUserProfile(uid);
    const savedTheme = profile.theme;
    const savedKey = `${savedTheme.primary}|${savedTheme.bg}|${savedTheme.text}`;

    const [draftState, setDraftState] = useState(null);
    const [isSaving, setIsSaving] = useState(false);

    const theme =
        draftState && draftState.forSavedKey === savedKey
            ? draftState.theme
            : savedTheme;

    const previewColor = useCallback(
        (key, value) => {
            setDraftState((prev) => {
                const current =
                    prev && prev.forSavedKey === savedKey ? prev.theme : savedTheme;
                const next = { ...current, [key]: value };
                applyThemeToDOM(next);
                return { forSavedKey: savedKey, theme: next };
            });
        },
        [savedKey, savedTheme]
    );

    const applyPreset = useCallback(
        (presetName) => {
            const preset = THEME_PRESETS[presetName];
            if (!preset) return;
            applyThemeToDOM(preset);
            setDraftState({ forSavedKey: savedKey, theme: preset });
        },
        [savedKey]
    );

    const saveTheme = useCallback(async () => {
        setIsSaving(true);
        try {
            const result = await updateTheme(theme);
            if (result.ok) {
                setDraftState(null);
            }
            return result;
        } finally {
            setIsSaving(false);
        }
    }, [theme, updateTheme]);

    return {
        theme,
        previewColor,
        saveTheme,
        applyPreset,
        isSaving,
    };
}
