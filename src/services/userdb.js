// src/services/userdb.js
import { auth, db } from '@services/firebase';
import { updateProfile as updateAuthProfile } from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { sanitizeName } from '@/utils/sanitize';

export const DEFAULT_THEME = {
    primary: '#ff3b3b',
    bg: '#0a0a0a',
    text: '#ffffff',
    bgFrost: 14,
    widgetGap: 10,
};

export const BG_IMAGE_STORAGE_KEY = 'billu_bg_image_v1';
export const BG_IMAGE_EVENT = 'BILLU_BG_IMAGE_UPDATED';
export const THEME_UPDATED_EVENT = 'BILLU_THEME_UPDATED';
export const CACHED_THEME_STORAGE_KEY = 'billu_cached_theme_v1';

export function getCachedTheme() {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(CACHED_THEME_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            return {
                primary: parsed.primary || DEFAULT_THEME.primary,
                bg: parsed.bg || DEFAULT_THEME.bg,
                text: parsed.text || DEFAULT_THEME.text,
                bgFrost: typeof parsed.bgFrost === 'number' ? parsed.bgFrost : DEFAULT_THEME.bgFrost,
                widgetGap:
                    typeof parsed.widgetGap === 'number' && Number.isFinite(parsed.widgetGap)
                        ? Math.min(24, Math.max(4, Math.round(parsed.widgetGap)))
                        : DEFAULT_THEME.widgetGap,
            };
        }
        return null;
    } catch {
        return null;
    }
}

export function getSavedBgImage() {
    if (typeof window === 'undefined') return '';
    try {
        return localStorage.getItem(BG_IMAGE_STORAGE_KEY) || '';
    } catch {
        return '';
    }
}

export function setSavedBgImage(dataUrl) {
    if (typeof window === 'undefined') return;
    try {
        if (dataUrl) {
            localStorage.setItem(BG_IMAGE_STORAGE_KEY, dataUrl);
        } else {
            localStorage.removeItem(BG_IMAGE_STORAGE_KEY);
        }
        window.dispatchEvent(new CustomEvent(BG_IMAGE_EVENT, { detail: dataUrl || '' }));
    } catch {
        throw new Error('Image is too large for browser storage. Try a smaller image.');
    }
}

function isLightHexColor(hex) {
    if (typeof hex !== 'string') return false;
    const clean = hex.trim().replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luminance > 0.52;
}

export const DEFAULT_PREFERENCES = {
    touchPaws: false,
    globalSwipe: true,
    journalMoodPills: true,
    devPanel: false,
};

export const DEFAULT_ULTIMATE_GOAL = {
    name: '',
    targetDate: '',
};

export const DEFAULT_NAV_SEQUENCE = ['journal', 'planner', 'home', 'todo', 'settings'];
export const DEFAULT_TAB = 'home';

export const DEFAULT_USER_PROFILE = {
    displayName: '',
    theme: DEFAULT_THEME,
    preferences: DEFAULT_PREFERENCES,
    ultimateGoal: DEFAULT_ULTIMATE_GOAL,
    navSequence: DEFAULT_NAV_SEQUENCE,
    defaultTab: DEFAULT_TAB,
};

export const DEFAULT_FOLDER_ID = 'group_default';

export const DEFAULT_SUBJECT_GROUPS = [
    {
        id: DEFAULT_FOLDER_ID,
        name: 'General',
        isDeletable: false,
        subjects: [],
    },
];

export const SUBJECT_COLOR_PALETTE = [
    '#ff3b3b',
    '#f97316',
    '#eab308',
    '#22c55e',
    '#14b8a6',
    '#3b82f6',
    '#8b5cf6',
    '#ec4899',
];

export function generateId(prefix = 'item') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Normalize a Firestore users/{uid} document against Milestone 1 defaults.
 */
export function normalizeUserProfile(rawData = {}) {
    const data = rawData && typeof rawData === 'object' ? rawData : {};

    const rawDisplayName =
        typeof data.displayName === 'string'
            ? data.displayName
            : typeof data.profile?.displayName === 'string'
              ? data.profile.displayName
              : '';

    const rawTheme = data.theme && typeof data.theme === 'object' ? data.theme : {};
    const rawPrefs = data.preferences && typeof data.preferences === 'object' ? data.preferences : {};
    const rawGoal = data.ultimateGoal && typeof data.ultimateGoal === 'object' ? data.ultimateGoal : {};

    const parsedFrost =
        typeof rawTheme.bgFrost === 'number' && Number.isFinite(rawTheme.bgFrost)
            ? Math.min(36, Math.max(0, Math.round(rawTheme.bgFrost)))
            : DEFAULT_THEME.bgFrost;
    const parsedGap =
        typeof rawTheme.widgetGap === 'number' && Number.isFinite(rawTheme.widgetGap)
            ? Math.min(24, Math.max(4, Math.round(rawTheme.widgetGap)))
            : DEFAULT_THEME.widgetGap;

    return {
        displayName: rawDisplayName,
        theme: {
            primary: typeof rawTheme.primary === 'string' && rawTheme.primary ? rawTheme.primary : DEFAULT_THEME.primary,
            bg: typeof rawTheme.bg === 'string' && rawTheme.bg ? rawTheme.bg : DEFAULT_THEME.bg,
            text: typeof rawTheme.text === 'string' && rawTheme.text ? rawTheme.text : DEFAULT_THEME.text,
            bgFrost: parsedFrost,
            widgetGap: parsedGap,
        },
        preferences: {
            touchPaws:
                typeof rawPrefs.touchPaws === 'boolean'
                    ? rawPrefs.touchPaws
                    : DEFAULT_PREFERENCES.touchPaws,
            globalSwipe:
                typeof rawPrefs.globalSwipe === 'boolean'
                    ? rawPrefs.globalSwipe
                    : DEFAULT_PREFERENCES.globalSwipe,
            journalMoodPills:
                typeof rawPrefs.journalMoodPills === 'boolean'
                    ? rawPrefs.journalMoodPills
                    : DEFAULT_PREFERENCES.journalMoodPills,
            devPanel:
                typeof rawPrefs.devPanel === 'boolean'
                    ? rawPrefs.devPanel
                    : DEFAULT_PREFERENCES.devPanel,
        },
        ultimateGoal: {
            name: typeof rawGoal.name === 'string' ? rawGoal.name : DEFAULT_ULTIMATE_GOAL.name,
            targetDate:
                typeof rawGoal.targetDate === 'string'
                    ? rawGoal.targetDate
                    : DEFAULT_ULTIMATE_GOAL.targetDate,
        },
        navSequence:
            Array.isArray(data.navSequence) && data.navSequence.length > 0
                ? data.navSequence
                : [...DEFAULT_NAV_SEQUENCE],
        defaultTab:
            typeof data.defaultTab === 'string' && data.defaultTab
                ? data.defaultTab
                : DEFAULT_TAB,
    };
}

/**
 * Normalize subject folder groups and guarantee the protected General folder exists.
 */
export function normalizeSubjectGroups(rawGroups) {
    const input = Array.isArray(rawGroups) ? rawGroups : [];
    const seenGroupIds = new Set();
    const normalized = [];

    let generalGroup = null;

    for (const group of input) {
        if (!group || typeof group !== 'object') continue;
        const id = typeof group.id === 'string' && group.id ? group.id : generateId('group');
        if (seenGroupIds.has(id)) continue;
        seenGroupIds.add(id);

        const isGeneral = id === DEFAULT_FOLDER_ID || group.isDeletable === false;
        const rawSubjects = Array.isArray(group.subjects) ? group.subjects : [];
        const seenSubjectIds = new Set();
        const subjects = [];

        for (const subj of rawSubjects) {
            if (!subj || typeof subj !== 'object') continue;
            const subjId = typeof subj.id === 'string' && subj.id ? subj.id : generateId('subj');
            if (seenSubjectIds.has(subjId)) continue;
            seenSubjectIds.add(subjId);

            const name = sanitizeName(subj.name || '');
            if (!name) continue;

            subjects.push({
                id: subjId,
                name,
                color:
                    typeof subj.color === 'string' && subj.color
                        ? subj.color
                        : SUBJECT_COLOR_PALETTE[0],
            });
        }

        const cleanGroup = {
            id: isGeneral && !generalGroup ? DEFAULT_FOLDER_ID : id,
            name: isGeneral && !generalGroup ? 'General' : sanitizeName(group.name || 'Folder') || 'Folder',
            isDeletable: isGeneral && !generalGroup ? false : true,
            subjects,
        };

        if (isGeneral && !generalGroup) {
            generalGroup = cleanGroup;
        } else {
            normalized.push(cleanGroup);
        }
    }

    if (!generalGroup) {
        generalGroup = {
            id: DEFAULT_FOLDER_ID,
            name: 'General',
            isDeletable: false,
            subjects: [],
        };
    }

    return [generalGroup, ...normalized];
}

/**
 * Apply theme CSS variables directly to document.documentElement.
 * Computes neutral --glass-ink strictly from theme.bg luminance so text color never bleeds into surfaces.
 */
function mixHexChannels(hex, isLight) {
    const clean = typeof hex === 'string' ? hex.trim().replace('#', '') : '';
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
        return isLight
            ? {
                  surface: '#f2f2f5',
                  glassBg: 'rgba(242, 242, 245, 0.94)',
                  border: 'rgba(0, 0, 0, 0.12)',
                  highlight: 'rgba(0, 0, 0, 0.18)',
              }
            : {
                  surface: '#16161a',
                  glassBg: 'rgba(22, 22, 26, 0.94)',
                  border: 'rgba(255, 255, 255, 0.12)',
                  highlight: 'rgba(255, 255, 255, 0.18)',
              };
    }
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const target = isLight ? 0 : 255;
    // Blend 9% toward contrasting ink for a crisp elevated solid card surface (zero color-mix() needed)
    const sr = Math.round(r * 0.91 + target * 0.09);
    const sg = Math.round(g * 0.91 + target * 0.09);
    const sb = Math.round(b * 0.91 + target * 0.09);
    return {
        surface: `rgb(${sr}, ${sg}, ${sb})`,
        glassBg: `rgba(${sr}, ${sg}, ${sb}, 0.95)`,
        border: isLight ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.12)',
        highlight: isLight ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.18)',
    };
}

export function applyThemeToDOM(theme, { persist = true } = {}) {
    if (typeof document === 'undefined' || !theme) return;
    const root = document.documentElement;
    if (theme.primary) root.style.setProperty('--color-primary', theme.primary);
    if (theme.bg) {
        const light = isLightHexColor(theme.bg);
        const fb = mixHexChannels(theme.bg, light);
        root.style.setProperty('--color-bg', theme.bg);
        root.style.setProperty('--glass-ink', light ? '#000000' : '#ffffff');
        root.style.setProperty('--color-surface-fallback', fb.surface);
        root.style.setProperty('--color-glass-fallback-bg', fb.glassBg);
        root.style.setProperty('--color-glass-fallback-border', fb.border);
        root.style.setProperty('--color-glass-fallback-highlight', fb.highlight);
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute('content', theme.bg);
    }
    if (theme.text) root.style.setProperty('--color-text', theme.text);
    const cleanFrost =
        typeof theme.bgFrost === 'number' && Number.isFinite(theme.bgFrost)
            ? Math.min(36, Math.max(0, Math.round(theme.bgFrost)))
            : DEFAULT_THEME.bgFrost;
    const cleanGap =
        typeof theme.widgetGap === 'number' && Number.isFinite(theme.widgetGap)
            ? Math.min(24, Math.max(4, Math.round(theme.widgetGap)))
            : DEFAULT_THEME.widgetGap;

    root.style.setProperty('--bg-frost', `${cleanFrost}px`);
    root.style.setProperty('--widget-gap', `${cleanGap}px`);

    const payload = {
        primary: theme.primary || DEFAULT_THEME.primary,
        bg: theme.bg || DEFAULT_THEME.bg,
        text: theme.text || DEFAULT_THEME.text,
        bgFrost: cleanFrost,
        widgetGap: cleanGap,
    };
    if (persist) {
        try {
            localStorage.setItem(CACHED_THEME_STORAGE_KEY, JSON.stringify(payload));
        } catch {
            // ignore storage errors
        }
    }
    if (typeof window !== 'undefined') {
        window.dispatchEvent(
            new CustomEvent(THEME_UPDATED_EVENT, { detail: { ...payload, persisted: persist } })
        );
    }
}

/**
 * Subscribe in real time to users/{uid}. Returns an unsubscribe function.
 */
export function subscribeToUserProfile(uid, onData, onError) {
    if (!uid) {
        onData?.(normalizeUserProfile({}));
        return () => {};
    }

    const docRef = doc(db, 'users', uid);
    return onSnapshot(
        docRef,
        (snap) => {
            const raw = snap.exists() ? snap.data() : {};
            onData?.(normalizeUserProfile(raw), {
                exists: snap.exists(),
                fromCache: snap.metadata.fromCache,
            });
        },
        (error) => {
            console.error('[userdb] subscribeToUserProfile failed:', error);
            onError?.(error);
        }
    );
}

/**
 * Fetch users/{uid} once.
 */
export async function getUserProfile(uid) {
    if (!uid) return normalizeUserProfile({});
    const snap = await getDoc(doc(db, 'users', uid));
    return normalizeUserProfile(snap.exists() ? snap.data() : {});
}

/**
 * Safely merge partial fields onto users/{uid}.
 */
export async function updateUserProfile(uid, partialData) {
    if (!uid) throw new Error('User ID is required.');
    const docRef = doc(db, 'users', uid);
    await setDoc(
        docRef,
        {
            ...partialData,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );
}

/**
 * Save display name to users/{uid} and sync Firebase Auth profile.
 */
export async function saveDisplayName(uid, displayName) {
    if (!uid) throw new Error('User ID is required.');
    const cleaned = sanitizeName(displayName);
    if (!cleaned) throw new Error('Display name cannot be empty.');

    await updateUserProfile(uid, { displayName: cleaned });

    if (auth.currentUser && auth.currentUser.uid === uid) {
        await updateAuthProfile(auth.currentUser, { displayName: cleaned });
    }

    return cleaned;
}

/**
 * Persist theme colors to users/{uid}.theme.
 */
export async function saveUserTheme(uid, theme) {
    if (!uid) throw new Error('User ID is required.');
    const rawFrost = theme?.bgFrost;
    const bgFrost =
        typeof rawFrost === 'number' && Number.isFinite(rawFrost)
            ? Math.min(36, Math.max(0, Math.round(rawFrost)))
            : DEFAULT_THEME.bgFrost;
    const rawGap = theme?.widgetGap;
    const widgetGap =
        typeof rawGap === 'number' && Number.isFinite(rawGap)
            ? Math.min(24, Math.max(4, Math.round(rawGap)))
            : DEFAULT_THEME.widgetGap;
    const cleanTheme = {
        primary: theme?.primary || DEFAULT_THEME.primary,
        bg: theme?.bg || DEFAULT_THEME.bg,
        text: theme?.text || DEFAULT_THEME.text,
        bgFrost,
        widgetGap,
    };
    await updateUserProfile(uid, { theme: cleanTheme });
    return cleanTheme;
}

/**
 * Persist preference flags to users/{uid}.preferences.
 */
export async function saveUserPreferences(uid, preferences) {
    if (!uid) throw new Error('User ID is required.');
    await updateUserProfile(uid, { preferences });
    return preferences;
}

/**
 * Persist ultimate goal object to users/{uid}.ultimateGoal.
 */
export async function saveUltimateGoal(uid, ultimateGoal) {
    if (!uid) throw new Error('User ID is required.');
    await updateUserProfile(uid, { ultimateGoal });
    return ultimateGoal;
}

/**
 * Subscribe in real time to users/{uid}/tabs/subjects.
 */
export function subscribeToSubjects(uid, onData, onError) {
    if (!uid) {
        onData?.(normalizeSubjectGroups(null));
        return () => {};
    }

    const docRef = doc(db, 'users', uid, 'tabs', 'subjects');
    return onSnapshot(
        docRef,
        (snap) => {
            const rawGroups = snap.exists() ? snap.data().groups : null;
            onData?.(normalizeSubjectGroups(rawGroups), {
                exists: snap.exists(),
                fromCache: snap.metadata.fromCache,
            });
        },
        (error) => {
            console.error('[userdb] subscribeToSubjects failed:', error);
            onError?.(error);
        }
    );
}

/**
 * Fetch users/{uid}/tabs/subjects once.
 */
export async function getSubjects(uid) {
    if (!uid) return normalizeSubjectGroups(null);
    const snap = await getDoc(doc(db, 'users', uid, 'tabs', 'subjects'));
    return normalizeSubjectGroups(snap.exists() ? snap.data().groups : null);
}

/**
 * Persist normalized subject groups to users/{uid}/tabs/subjects.
 */
export async function saveSubjects(uid, groups) {
    if (!uid) throw new Error('User ID is required.');
    const normalized = normalizeSubjectGroups(groups);
    const docRef = doc(db, 'users', uid, 'tabs', 'subjects');
    await setDoc(
        docRef,
        {
            groups: normalized,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );
    return normalized;
}
