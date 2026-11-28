// src/hooks/useThemeManager.js
import { useCallback, useEffect, useState } from 'react';
import {
    applyThemeToDOM,
    BG_IMAGE_EVENT,
    DEFAULT_THEME,
    getSavedBgImage,
    setSavedBgImage,
} from '@services/userdb';
import { useUserProfile } from '@/hooks/useUserProfile';
import { extractGhibliPalette } from '@/utils/paletteExtractor';

export const THEME_PRESETS = {
    dark: { primary: '#ff3b3b', bg: '#0a0a0a', text: '#ffffff' },
    light: { primary: '#2196f3', bg: '#f5f5f7', text: '#1d1d1f' },
};

const AUTO_PALETTE_STORAGE_KEY = 'billu_auto_palette_v1';

function readSavedAutoPalette() {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(AUTO_PALETTE_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed?.primary && parsed?.bg && parsed?.text) return parsed;
        return null;
    } catch {
        return null;
    }
}

function writeSavedAutoPalette(palette) {
    if (typeof window === 'undefined') return;
    try {
        if (palette) {
            localStorage.setItem(AUTO_PALETTE_STORAGE_KEY, JSON.stringify(palette));
        } else {
            localStorage.removeItem(AUTO_PALETTE_STORAGE_KEY);
        }
    } catch {
        // ignore storage errors
    }
}

function compressImageToDataUrl(file, maxDimension = 1600, quality = 0.82) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read the selected image.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Selected file is not a valid image.'));
            img.onload = () => {
                const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
                const width = Math.max(1, Math.round(img.width * scale));
                const height = Math.max(1, Math.round(img.height * scale));
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

export function useThemeManager(uid) {
    const { profile, updateTheme } = useUserProfile(uid);
    const savedTheme = profile.theme || DEFAULT_THEME;
    const savedKey = `${savedTheme.primary}|${savedTheme.bg}|${savedTheme.text}|${savedTheme.bgFrost ?? DEFAULT_THEME.bgFrost}`;

    const [draftState, setDraftState] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [bgImage, setBgImage] = useState(() => getSavedBgImage());
    const [autoPalette, setAutoPalette] = useState(() => readSavedAutoPalette());

    useEffect(() => {
        const onBgChange = (e) => {
            setBgImage(typeof e.detail === 'string' ? e.detail : getSavedBgImage());
        };
        window.addEventListener(BG_IMAGE_EVENT, onBgChange);
        return () => window.removeEventListener(BG_IMAGE_EVENT, onBgChange);
    }, []);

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

    const previewFrost = useCallback(
        (frostPx) => {
            const clamped = Math.min(36, Math.max(0, Math.round(Number(frostPx) || 0)));
            setDraftState((prev) => {
                const current =
                    prev && prev.forSavedKey === savedKey ? prev.theme : savedTheme;
                const next = { ...current, bgFrost: clamped };
                applyThemeToDOM(next);
                return { forSavedKey: savedKey, theme: next };
            });
        },
        [savedKey, savedTheme]
    );

    const applyAutoTheme = useCallback(
        async (sourceImage = bgImage) => {
            if (!sourceImage) {
                return { ok: false, error: 'Upload a wallpaper first to use Auto theme.' };
            }
            try {
                const palette = await extractGhibliPalette(sourceImage);
                writeSavedAutoPalette(palette);
                setAutoPalette(palette);
                const next = { ...theme, ...palette };
                applyThemeToDOM(next);
                setDraftState({ forSavedKey: savedKey, theme: next });
                return { ok: true, palette };
            } catch (err) {
                return {
                    ok: false,
                    error: err?.message || 'Failed to extract colors from wallpaper.',
                };
            }
        },
        [bgImage, savedKey, theme]
    );

    const applyPreset = useCallback(
        async (presetName) => {
            if (presetName === 'auto') {
                return applyAutoTheme(bgImage);
            }
            const preset = THEME_PRESETS[presetName];
            if (!preset) return { ok: false };
            const next = { ...theme, ...preset };
            applyThemeToDOM(next);
            setDraftState({ forSavedKey: savedKey, theme: next });
            return { ok: true };
        },
        [applyAutoTheme, bgImage, savedKey, theme]
    );

    const uploadBgImage = useCallback(
        async (file) => {
            if (!file) return { ok: false, error: 'No file selected.' };
            try {
                const dataUrl = await compressImageToDataUrl(file);
                setSavedBgImage(dataUrl);
                setBgImage(dataUrl);
                // Immediately extract and preview a harmonious Ghibli pastel palette
                const palette = await extractGhibliPalette(dataUrl);
                writeSavedAutoPalette(palette);
                setAutoPalette(palette);
                const next = { ...theme, ...palette };
                applyThemeToDOM(next);
                setDraftState({ forSavedKey: savedKey, theme: next });
                return { ok: true };
            } catch (err) {
                return { ok: false, error: err?.message || 'Failed to set background image.' };
            }
        },
        [savedKey, theme]
    );

    const removeBgImage = useCallback(() => {
        setSavedBgImage('');
        setBgImage('');
        writeSavedAutoPalette(null);
        setAutoPalette(null);
    }, []);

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
        bgImage,
        autoPalette,
        previewColor,
        previewFrost,
        uploadBgImage,
        removeBgImage,
        saveTheme,
        applyPreset,
        isSaving,
    };
}
