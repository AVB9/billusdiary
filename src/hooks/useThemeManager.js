// src/hooks/useThemeManager.js
import { useCallback, useEffect, useState } from 'react';
import {
    applyThemeToDOM,
    BG_IMAGE_EVENT,
    DEFAULT_THEME,
    getCachedTheme,
    getSavedBgImage,
    setSavedBgImage,
    THEME_UPDATED_EVENT,
} from '@services/userdb';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';
import { extractGhibliPalette } from '@/utils/paletteExtractor';

export const THEME_PRESETS = {
    dark: { primary: '#ff3b3b', bg: '#0a0a0a', text: '#ffffff' },
    billu: { primary: '#bfa536', bg: '#230f2b', text: '#ffffff' },
};

const AUTO_PALETTE_STORAGE_KEY = 'billu_auto_palette_v1';
const SAVED_THEMES_WIDGET_KEY = 'saved_themes';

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
    // Strictly device-specific active theme & appearance (never pulled from or overwritten by Firestore)
    const [savedTheme, setSavedTheme] = useState(() => getCachedTheme() || DEFAULT_THEME);
    const savedKey = `${savedTheme.primary}|${savedTheme.bg}|${savedTheme.text}|${savedTheme.bgFrost ?? DEFAULT_THEME.bgFrost}|${savedTheme.widgetGap ?? DEFAULT_THEME.widgetGap}`;

    const [draftState, setDraftState] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [bgImage, setBgImage] = useState(() => getSavedBgImage());
    const [autoPalette, setAutoPalette] = useState(() => readSavedAutoPalette());
    const [savedThemes, setSavedThemes] = useState([]);

    useEffect(() => {
        const onBgChange = (e) => {
            setBgImage(typeof e.detail === 'string' ? e.detail : getSavedBgImage());
        };
        const onThemeChange = (e) => {
            if (e.detail && typeof e.detail === 'object' && e.detail.persisted !== false) {
                setSavedTheme(e.detail);
            }
        };
        window.addEventListener(BG_IMAGE_EVENT, onBgChange);
        window.addEventListener(THEME_UPDATED_EVENT, onThemeChange);
        return () => {
            window.removeEventListener(BG_IMAGE_EVENT, onBgChange);
            window.removeEventListener(THEME_UPDATED_EVENT, onThemeChange);
        };
    }, []);

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(
            uid,
            SAVED_THEMES_WIDGET_KEY,
            { themes: [] },
            (data) => {
                if (Array.isArray(data?.themes)) {
                    setSavedThemes(data.themes);
                }
            }
        );
        return () => unsub?.();
    }, [uid]);

    const theme =
        draftState && draftState.forSavedKey === savedKey
            ? draftState.theme
            : savedTheme;

    const hasUnsavedChanges =
        (theme.primary || '').toLowerCase() !== (savedTheme.primary || '').toLowerCase() ||
        (theme.bg || '').toLowerCase() !== (savedTheme.bg || '').toLowerCase() ||
        (theme.text || '').toLowerCase() !== (savedTheme.text || '').toLowerCase() ||
        (theme.bgFrost ?? DEFAULT_THEME.bgFrost) !== (savedTheme.bgFrost ?? DEFAULT_THEME.bgFrost) ||
        (theme.widgetGap ?? DEFAULT_THEME.widgetGap) !== (savedTheme.widgetGap ?? DEFAULT_THEME.widgetGap);

    const previewColor = useCallback(
        (key, value) => {
            setDraftState((prev) => {
                const current =
                    prev && prev.forSavedKey === savedKey ? prev.theme : savedTheme;
                const next = { ...current, [key]: value };
                applyThemeToDOM(next, { persist: false });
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
                applyThemeToDOM(next, { persist: false });
                return { forSavedKey: savedKey, theme: next };
            });
        },
        [savedKey, savedTheme]
    );

    const previewWidgetGap = useCallback(
        (gapPx) => {
            const clamped = Math.min(24, Math.max(4, Math.round(Number(gapPx) || DEFAULT_THEME.widgetGap)));
            setDraftState((prev) => {
                const current =
                    prev && prev.forSavedKey === savedKey ? prev.theme : savedTheme;
                const next = { ...current, widgetGap: clamped };
                applyThemeToDOM(next, { persist: false });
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
                applyThemeToDOM(next, { persist: false });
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
            applyThemeToDOM(next, { persist: false });
            setDraftState({ forSavedKey: savedKey, theme: next });
            return { ok: true };
        },
        [applyAutoTheme, bgImage, savedKey, theme]
    );

    const applySavedTheme = useCallback(
        (savedItem) => {
            if (!savedItem) return;
            const next = {
                ...theme,
                primary: savedItem.primary,
                bg: savedItem.bg,
                text: savedItem.text,
                ...(typeof savedItem.bgFrost === 'number' ? { bgFrost: savedItem.bgFrost } : {}),
                ...(typeof savedItem.widgetGap === 'number' ? { widgetGap: savedItem.widgetGap } : {}),
            };
            applyThemeToDOM(next, { persist: false });
            setDraftState({ forSavedKey: savedKey, theme: next });
        },
        [savedKey, theme]
    );

    const saveNamedTheme = useCallback(
        async (rawName) => {
            const name = String(rawName || '').trim().slice(0, 28);
            setIsSaving(true);
            try {
                // Persist active theme per-device (caches to billu_cached_theme_v1)
                applyThemeToDOM(theme);
                setDraftState(null);
                if (name) {
                    const entry = {
                        id: `theme-${Date.now()}`,
                        name,
                        primary: theme.primary,
                        bg: theme.bg,
                        text: theme.text,
                        bgFrost: theme.bgFrost ?? DEFAULT_THEME.bgFrost,
                        widgetGap: theme.widgetGap ?? DEFAULT_THEME.widgetGap,
                    };
                    const filtered = savedThemes.filter(
                        (t) => t.name.toLowerCase() !== name.toLowerCase()
                    );
                    const nextList = [entry, ...filtered];
                    setSavedThemes(nextList);
                    await saveWidgetDoc(uid, SAVED_THEMES_WIDGET_KEY, { themes: nextList });
                }
                return { ok: true };
            } catch (err) {
                return { ok: false, error: err?.message || 'Could not save theme.' };
            } finally {
                setIsSaving(false);
            }
        },
        [theme, savedThemes, uid]
    );

    const renameSavedTheme = useCallback(
        async (id, rawNewName) => {
            const cleaned = String(rawNewName || '').trim().slice(0, 28);
            if (!cleaned) return { ok: false, error: 'Theme name cannot be empty.' };
            const nextList = savedThemes.map((t) =>
                t.id === id ? { ...t, name: cleaned } : t
            );
            setSavedThemes(nextList);
            try {
                await saveWidgetDoc(uid, SAVED_THEMES_WIDGET_KEY, { themes: nextList });
                return { ok: true };
            } catch (err) {
                return { ok: false, error: err?.message || 'Could not rename theme.' };
            }
        },
        [savedThemes, uid]
    );

    const deleteSavedTheme = useCallback(
        async (id) => {
            const nextList = savedThemes.filter((t) => t.id !== id);
            setSavedThemes(nextList);
            try {
                await saveWidgetDoc(uid, SAVED_THEMES_WIDGET_KEY, { themes: nextList });
            } catch {
                // saved locally
            }
        },
        [savedThemes, uid]
    );

    const uploadBgImage = useCallback(
        async (file) => {
            if (!file) return { ok: false, error: 'No file selected.' };
            try {
                const dataUrl = await compressImageToDataUrl(file);
                setSavedBgImage(dataUrl);
                setBgImage(dataUrl);
                const palette = await extractGhibliPalette(dataUrl);
                writeSavedAutoPalette(palette);
                setAutoPalette(palette);
                const next = { ...theme, ...palette };
                applyThemeToDOM(next, { persist: false });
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

    const saveTheme = useCallback(async () => saveNamedTheme(''), [saveNamedTheme]);

    return {
        theme,
        bgImage,
        autoPalette,
        savedThemes,
        hasUnsavedChanges,
        previewColor,
        previewFrost,
        previewWidgetGap,
        uploadBgImage,
        removeBgImage,
        saveTheme,
        saveNamedTheme,
        renameSavedTheme,
        applySavedTheme,
        deleteSavedTheme,
        applyPreset,
        isSaving,
    };
}
