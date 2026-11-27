// src/services/userdb.js
import { auth, db } from '@services/firebase';
import { updateProfile as updateAuthProfile } from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { sanitizeName } from '@/utils/sanitize';

export const DEFAULT_THEME = {
    primary: '#ff3b3b',
    bg: '#0a0a0a',
    text: '#ffffff',
};

export const DEFAULT_PREFERENCES = {
    touchPaws: false,
    globalSwipe: true,
};

export const DEFAULT_ULTIMATE_GOAL = {
    name: '',
    targetDate: '',
};

export const DEFAULT_NAV_SEQUENCE = ['momentum', 'planner', 'home', 'todo', 'settings'];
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

    return {
        displayName: rawDisplayName,
        theme: {
            primary: typeof rawTheme.primary === 'string' && rawTheme.primary ? rawTheme.primary : DEFAULT_THEME.primary,
            bg: typeof rawTheme.bg === 'string' && rawTheme.bg ? rawTheme.bg : DEFAULT_THEME.bg,
            text: typeof rawTheme.text === 'string' && rawTheme.text ? rawTheme.text : DEFAULT_THEME.text,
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
 */
export function applyThemeToDOM(theme) {
    if (typeof document === 'undefined' || !theme) return;
    const root = document.documentElement;
    if (theme.primary) root.style.setProperty('--color-primary', theme.primary);
    if (theme.bg) root.style.setProperty('--color-bg', theme.bg);
    if (theme.text) root.style.setProperty('--color-text', theme.text);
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
    const cleanTheme = {
        primary: theme?.primary || DEFAULT_THEME.primary,
        bg: theme?.bg || DEFAULT_THEME.bg,
        text: theme?.text || DEFAULT_THEME.text,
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
