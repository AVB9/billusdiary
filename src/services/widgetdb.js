// src/services/widgetdb.js
import { db } from '@services/firebase';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';

const LOCAL_WIDGET_PREFIX = 'billu_widget_';
const LOCAL_WIDGET_EVENT = 'BILLU_WIDGET_UPDATED';

export function getLocalWidgetKey(widgetKey) {
    return `${LOCAL_WIDGET_PREFIX}${widgetKey}`;
}

export function readLocalWidgetDoc(widgetKey, fallback = null) {
    if (typeof window === 'undefined' || !widgetKey) return fallback;
    try {
        const raw = localStorage.getItem(getLocalWidgetKey(widgetKey));
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch {
        return fallback;
    }
}

export function writeLocalWidgetDoc(widgetKey, data) {
    if (typeof window === 'undefined' || !widgetKey) return data;
    try {
        localStorage.setItem(getLocalWidgetKey(widgetKey), JSON.stringify(data));
        window.dispatchEvent(
            new CustomEvent(LOCAL_WIDGET_EVENT, {
                detail: { widgetKey, data },
            })
        );
    } catch (error) {
        console.error(`[widgetdb] writeLocalWidgetDoc(${widgetKey}) failed:`, error);
    }
    return data;
}

/**
 * Subscribe in real time to a user's private widget document at
 * users/{uid}/widgets/{widgetKey}, with instant localStorage hydration
 * and offline/local-guest fallback.
 */
export function subscribeToWidgetDoc(uid, widgetKey, fallback, onData, onError) {
    if (!widgetKey) {
        onData?.(fallback);
        return () => {};
    }

    const cached = readLocalWidgetDoc(widgetKey, fallback);
    onData?.(cached);

    if (!uid) {
        const handleLocalEvent = (event) => {
            if (event.detail?.widgetKey === widgetKey) {
                onData?.(event.detail.data ?? fallback);
            }
        };
        const handleStorage = (event) => {
            if (event.key === getLocalWidgetKey(widgetKey)) {
                onData?.(readLocalWidgetDoc(widgetKey, fallback));
            }
        };
        window.addEventListener(LOCAL_WIDGET_EVENT, handleLocalEvent);
        window.addEventListener('storage', handleStorage);
        return () => {
            window.removeEventListener(LOCAL_WIDGET_EVENT, handleLocalEvent);
            window.removeEventListener('storage', handleStorage);
        };
    }

    const docRef = doc(db, 'users', uid, 'widgets', widgetKey);
    return onSnapshot(
        docRef,
        (snap) => {
            if (snap.exists()) {
                const remote = snap.data();
                writeLocalWidgetDoc(widgetKey, remote);
                onData?.(remote);
            } else {
                onData?.(cached);
            }
        },
        (error) => {
            console.error(`[widgetdb] subscribeToWidgetDoc(${widgetKey}) failed:`, error);
            onError?.(error);
        }
    );
}

/**
 * Save a user's private widget document (writes localStorage immediately,
 * then merges into Firestore users/{uid}/widgets/{widgetKey} when signed in).
 */
export async function saveWidgetDoc(uid, widgetKey, data) {
    if (!widgetKey) throw new Error('widgetKey is required.');
    writeLocalWidgetDoc(widgetKey, data);

    if (!uid) return data;

    const docRef = doc(db, 'users', uid, 'widgets', widgetKey);
    await setDoc(
        docRef,
        {
            ...data,
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );
    return data;
}
