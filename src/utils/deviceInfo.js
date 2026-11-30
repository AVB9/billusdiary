// src/utils/deviceInfo.js
import { db } from '@services/firebase';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';

const DEVICE_ID_STORAGE = 'billu_device_id_v1';

export function getCurrentDeviceInfo() {
    if (typeof window === 'undefined') {
        return { id: 'web', label: 'Web Browser', isPwa: false, lastSeen: Date.now() };
    }
    let deviceId = localStorage.getItem(DEVICE_ID_STORAGE);
    if (!deviceId) {
        deviceId = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        try {
            localStorage.setItem(DEVICE_ID_STORAGE, deviceId);
        } catch {
            // ignore
        }
    }
    const ua = navigator.userAgent || '';
    const os = /iPhone|iPad|iPod/i.test(ua)
        ? 'iOS'
        : /Android/i.test(ua)
          ? 'Android'
          : /Mac OS X/i.test(ua)
            ? 'macOS'
            : /Windows/i.test(ua)
              ? 'Windows'
              : /Linux/i.test(ua)
                ? 'Linux'
                : 'Device';
    const browser = /CriOS|Chrome/i.test(ua)
        ? 'Chrome'
        : /Safari/i.test(ua)
          ? 'Safari'
          : /Firefox/i.test(ua)
            ? 'Firefox'
            : 'Browser';
    const isPwa =
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        window.navigator.standalone === true;

    return {
        id: deviceId,
        label: `${os} · ${browser}`,
        isPwa,
        lastSeen: Date.now(),
    };
}

/**
 * Automatically registers this device into users/{uid}/widgets/devices using a
 * deviceId-keyed map so 2+ concurrent devices never overwrite each other.
 */
export async function registerCurrentDevice(uid) {
    if (!uid) return null;
    const info = getCurrentDeviceInfo();
    const docRef = doc(db, 'users', uid, 'widgets', 'devices');
    try {
        await setDoc(
            docRef,
            {
                devicesMap: {
                    [info.id]: info,
                },
                updatedAt: serverTimestamp(),
            },
            { merge: true }
        );
    } catch {
        // offline fallback handled silently
    }
    return info;
}
