// src/tabs/home/HomeTab.jsx
import { useState, useEffect } from 'react';
import Greetings from '@tabs/home/header/Greetings';
import Grid from '@tabs/home/grid/Grid';
import { WorkspaceGridSkeleton } from '@ui/Skeleton';
import { getHomeLayout, saveHomeLayout } from './homedb'; // co-located, use relative
import '@tabs/home/hometab.css';

// Device detection implemented to route Firebase calls to the correct nested layout field
const IS_TOUCH = typeof window !== 'undefined'
    && window.matchMedia('(pointer: coarse)').matches;

const DEVICE_SUFFIX = IS_TOUCH ? 'mobile' : 'desktop';

const getLayoutCacheKey = (uid) =>
    uid ? `billu_home_layout_${uid}_${DEVICE_SUFFIX}` : `billu_home_layout_${DEVICE_SUFFIX}`;

const readCachedLayout = (uid) => {
    try {
        const raw = localStorage.getItem(getLayoutCacheKey(uid));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch {
        return null;
    }
};

const writeCachedLayout = (uid, layout) => {
    try {
        localStorage.setItem(getLayoutCacheKey(uid), JSON.stringify(layout));
    } catch {
        // ignore storage quota errors
    }
};

export default function HomeTab({ uid }) {
    const [isEditMode, setIsEditMode] = useState(false);
    const [loadedUid, setLoadedUid] = useState(() => (readCachedLayout(uid) ? uid : null));
    const [userLayout, setUserLayout] = useState(() => readCachedLayout(uid) || []);
    const [backupLayout, setBackupLayout] = useState([]);

    const [prevUid, setPrevUid] = useState(uid);
    if (prevUid !== uid) {
        setPrevUid(uid);
        const cached = readCachedLayout(uid);
        setUserLayout(cached || []);
        setLoadedUid(cached ? uid : null);
    }

    // Only show skeleton on a true cold first boot with no cached layout
    const isLoadingLayout = Boolean(uid) && loadedUid !== uid && userLayout.length === 0;

    // DevPanel telemetry: tracks which widget is currently tapped
    const [inspectedWidgetId, setInspectedWidgetId] = useState(null);
    const inspectedWidget =
        userLayout.find((w) => String(w.id) === String(inspectedWidgetId)) || null;

    // =========================================================================
    // 1. FIREBASE: Stale-while-revalidate layout sync (instant paint from cache)
    // =========================================================================
    useEffect(() => {
        if (!uid) return undefined;
        let cancelled = false;
        (async () => {
            const savedLayout = await getHomeLayout(uid, IS_TOUCH);
            if (cancelled) return;
            setUserLayout(savedLayout);
            setLoadedUid(uid);
            writeCachedLayout(uid, savedLayout);
        })();
        return () => {
            cancelled = true;
        };
    }, [uid]);

    // =========================================================================
    // 2. DEV PANEL: Broadcast selected widget + edit mode state upward
    // =========================================================================
    useEffect(() => {
        window.dispatchEvent(
            new CustomEvent('DEV_PANEL_SYNC', {
                detail: { selectedWidget: inspectedWidget, isEditMode },
            })
        );
    }, [inspectedWidget, isEditMode]);

    // Dev panel "Enter Edit / Exit Edit" toggle button
    useEffect(() => {
        const handleToggle = () => {
            setIsEditMode((prev) => {
                if (!prev) setBackupLayout(userLayout);
                return !prev;
            });
        };
        window.addEventListener('DEV_PANEL_TOGGLE_EDIT', handleToggle);
        return () => window.removeEventListener('DEV_PANEL_TOGGLE_EDIT', handleToggle);
    }, [userLayout]);

    // =========================================================================
    // 3. EDIT MODE CALLBACKS
    // =========================================================================
    const handleSave = async (finalLayout) => {
        setUserLayout(finalLayout);
        setIsEditMode(false);
        writeCachedLayout(uid, finalLayout);
        if (!uid) return;
        await saveHomeLayout(uid, finalLayout, IS_TOUCH);
    };

    const handleCancel = () => {
        setUserLayout(backupLayout);
        setIsEditMode(false);
        setInspectedWidgetId(null);
    };

    const handleEnterEditMode = () => {
        setBackupLayout(userLayout);
        setIsEditMode(true);
    };

    // =========================================================================
    // 4. RENDER
    // =========================================================================
    return (
        <div className="app-tab">
            <div className="central-column">
                <Greetings />

                {isLoadingLayout ? (
                    <WorkspaceGridSkeleton />
                ) : (
                    <Grid
                        userLayout={userLayout}
                        isEditMode={isEditMode}
                        onSave={handleSave}
                        onCancel={handleCancel}
                        onEnterEditMode={handleEnterEditMode}
                        setInspectedWidgetId={setInspectedWidgetId}
                    />
                )}
            </div>
        </div>
    );
}
