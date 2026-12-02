// src/components/layout/DevPanel.jsx
import { useState, useRef, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import { computeWidgetLayoutMode } from '@widgets/useWidgetSize';
import { auth, db } from '../../services/firebase';
import { updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { loginWithGoogle, loginAsGuest, logoutUser } from '../../services/auth';

const DEBUG_STYLE_ID = 'billu-dev-widget-outlines';

const WIDGET_SHORT_CODES = {
    'goal-countdown': 'GOAL',
    'weekly-stats': 'TODO',
    'focus-clock': 'FOCUS',
    'daily-habits': 'HABIT',
    booknook: 'BOOK',
    scratchpad: 'PAD',
    meoartist: 'ART',
    wordle: 'WORDLE',
    trivia: 'TRIVIA',
};

const WIDGET_STANDALONE_ROUTES = {
    'goal-countdown': '/goal',
    'weekly-stats': '/todo',
    'focus-clock': '/focus',
    'daily-habits': '/habits',
    booknook: '/booknook',
    scratchpad: '/scratchpad',
    meoartist: '/meoartist',
    wordle: '/wordle',
    trivia: '/trivia',
};

function buildWidgetSizeCode(widget) {
    if (!widget) return '';
    const short =
        WIDGET_SHORT_CODES[widget.type] ||
        String(widget.type || 'WGT')
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 5);
    const vp = typeof window !== 'undefined' && window.innerWidth < 768 ? 'M' : 'D';
    return `${short}-${vp}-${widget.w}x${widget.h}`;
}

function readWidgetStorageEntries() {
    if (typeof window === 'undefined') return [];
    const entries = [];
    for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith('billu_widget_')) {
            const raw = localStorage.getItem(key) || '';
            entries.push({
                key,
                shortKey: key.replace('billu_widget_', ''),
                bytes: raw.length,
                raw,
            });
        }
    }
    return entries.sort((a, b) => a.shortKey.localeCompare(b.shortKey));
}

function TelemetryRow({ label, value, color = '#60A5FA' }) {
    return (
        <Box
            sx={{
                display: 'flex',
                justifyContent: 'space-between',
                mb: 0.5,
                fontSize: '0.73rem',
                alignItems: 'center',
                gap: 1,
            }}
        >
            <span style={{ color: 'rgba(255,255,255,0.52)' }}>{label}</span>
            <span
                style={{
                    fontFamily: 'monospace',
                    fontWeight: 700,
                    color,
                    textAlign: 'right',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                }}
            >
                {value}
            </span>
        </Box>
    );
}

export default function DevPanel({ user }) {
    const [position, setPosition] = useState({ x: 16, y: 16 });
    const [isDragging, setIsDragging] = useState(false);
    const dragStart = useRef({ x: 0, y: 0 });
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [activeTab, setActiveTab] = useState('widget'); // 'widget' | 'storage' | 'auth'

    // Performance telemetry
    const [fps, setFps] = useState(60);
    const [heapMb, setHeapMb] = useState(null);
    const [showOutlines, setShowOutlines] = useState(false);

    // Auth State
    const [newName, setNewName] = useState('');
    const [isAuthLoading, setIsAuthLoading] = useState(false);

    // Global Widget State
    const [selectedWidget, setSelectedWidget] = useState(null);
    const [isEditMode, setIsEditMode] = useState(false);
    const [livePixels, setLivePixels] = useState({
        widgetW: 0,
        widgetH: 0,
        contentW: 0,
        contentH: 0,
    });
    const [telemetry, setTelemetry] = useState({
        renders: 0,
        mountTime: 0,
        view: 'unknown',
        syncScope: 'unknown',
    });
    const [devNote, setDevNote] = useState('');
    const [copiedCode, setCopiedCode] = useState(false);

    // Storage inspector state
    const [storageEntries, setStorageEntries] = useState(() => readWidgetStorageEntries());
    const [expandedKey, setExpandedKey] = useState(null);

    const refreshStorage = useCallback(() => {
        setStorageEntries(readWidgetStorageEntries());
    }, []);

    // Live FPS + JS Heap sampler
    useEffect(() => {
        let frames = 0;
        let last = performance.now();
        let rafId = 0;

        const loop = (now) => {
            frames += 1;
            if (now - last >= 1000) {
                setFps(Math.round((frames * 1000) / (now - last)));
                if (performance.memory?.usedJSHeapSize) {
                    setHeapMb(Math.round(performance.memory.usedJSHeapSize / (1024 * 1024)));
                }
                frames = 0;
                last = now;
            }
            rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, []);

    // Toggle widget layout debug outlines
    useEffect(() => {
        let styleEl = document.getElementById(DEBUG_STYLE_ID);
        if (showOutlines) {
            if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = DEBUG_STYLE_ID;
                styleEl.textContent = `
                    .widget-outer-area { outline: 1.5px dashed #60A5FA !important; }
                    .widget-content-area { outline: 1px dashed #10B981 !important; }
                `;
                document.head.appendChild(styleEl);
            }
        } else if (styleEl) {
            styleEl.remove();
        }
        return () => {
            document.getElementById(DEBUG_STYLE_ID)?.remove();
        };
    }, [showOutlines]);

    // Invisible event listeners from HomeTab / Widgets
    useEffect(() => {
        const handleSync = (e) => {
            if (e.detail.selectedWidget !== undefined) setSelectedWidget(e.detail.selectedWidget);
            if (e.detail.isEditMode !== undefined) setIsEditMode(e.detail.isEditMode);
        };
        window.addEventListener('DEV_PANEL_SYNC', handleSync);
        return () => window.removeEventListener('DEV_PANEL_SYNC', handleSync);
    }, []);

    useEffect(() => {
        const handleTelemetry = (e) => {
            if (selectedWidget && e.detail.type !== selectedWidget.type) return;
            setTelemetry(e.detail.data);
        };
        window.addEventListener('widget_telemetry_uplink', handleTelemetry);
        return () => window.removeEventListener('widget_telemetry_uplink', handleTelemetry);
    }, [selectedWidget]);

    useEffect(() => {
        if (!selectedWidget) return undefined;
        const targetNode = document.querySelector(`[data-widget-id="${selectedWidget.id}"]`);
        if (!targetNode) return undefined;

        const outerNode = targetNode.querySelector('.widget-outer-area') || targetNode;
        const contentNode = targetNode.querySelector('.widget-content-area') || targetNode;

        const observer = new ResizeObserver(() => {
            const outerRect = outerNode.getBoundingClientRect();
            const contentRect = contentNode.getBoundingClientRect();
            setLivePixels({
                widgetW: Math.round(outerRect.width),
                widgetH: Math.round(outerRect.height),
                contentW: Math.round(contentRect.width),
                contentH: Math.round(contentRect.height),
            });
        });

        observer.observe(outerNode);
        observer.observe(contentNode);
        return () => observer.disconnect();
    }, [selectedWidget]);

    const currentNoteValue = selectedWidget
        ? devNote || localStorage.getItem(`dev_note_${selectedWidget.type}`) || ''
        : '';

    const handleNoteChange = (e) => {
        setDevNote(e.target.value);
        if (selectedWidget) {
            localStorage.setItem(`dev_note_${selectedWidget.type}`, e.target.value);
        }
    };

    const triggerEditModeToggle = () => {
        window.dispatchEvent(new CustomEvent('DEV_PANEL_TOGGLE_EDIT'));
    };

    const handleResetWidgetStorage = (key) => {
        localStorage.removeItem(key);
        refreshStorage();
        window.dispatchEvent(
            new CustomEvent('BILLU_WIDGET_UPDATED', {
                detail: { widgetKey: key.replace('billu_widget_', ''), data: null },
            })
        );
    };

    const handleSpawnTestUser = async () => {
        setIsAuthLoading(true);
        try {
            await logoutUser();
            const newUser = await loginAsGuest();
            const randomName = `TestUser_${Math.floor(Math.random() * 1000)}`;
            await updateProfile(newUser, { displayName: randomName });
            await setDoc(
                doc(db, 'users', newUser.uid),
                { profile: { displayName: randomName } },
                { merge: true }
            );
        } catch (error) {
            console.error(error);
        } finally {
            setIsAuthLoading(false);
        }
    };

    const handleUpdateName = async () => {
        if (!newName.trim() || !user) return;
        setIsAuthLoading(true);
        try {
            await updateProfile(auth.currentUser, { displayName: newName });
            await setDoc(
                doc(db, 'users', user.uid),
                { profile: { displayName: newName } },
                { merge: true }
            );
            setNewName('');
        } catch (error) {
            console.error(error);
        } finally {
            setIsAuthLoading(false);
        }
    };

    const handlePointerDown = (e) => {
        if (['BUTTON', 'INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
        setIsDragging(true);
        dragStart.current = { x: e.clientX - position.x, y: e.clientY - position.y };
        e.target.setPointerCapture(e.pointerId);
    };
    const handlePointerMove = (e) =>
        isDragging &&
        setPosition({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y });
    const handlePointerUp = (e) => {
        setIsDragging(false);
        e.target.releasePointerCapture(e.pointerId);
    };

    const computedMode = computeWidgetLayoutMode(livePixels.contentW, livePixels.contentH);

    return (
        <Box
            sx={{
                position: 'fixed',
                top: position.y,
                left: position.x,
                zIndex: 99999,
                width: isCollapsed ? '230px' : '328px',
                background: 'rgba(14, 14, 18, 0.88)',
                backdropFilter: 'blur(18px)',
                WebkitBackdropFilter: 'blur(18px)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '16px',
                boxShadow: isDragging
                    ? '0 16px 48px rgba(0,0,0,0.72)'
                    : '0 8px 32px rgba(0,0,0,0.52)',
                p: 1.5,
                color: 'white',
                touchAction: 'none',
            }}
        >
            {/* DRAGGABLE HEADER */}
            <Box
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: isCollapsed ? 0 : 1,
                    cursor: isDragging ? 'grabbing' : 'grab',
                    userSelect: 'none',
                    gap: 1,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                    <Typography
                        variant="caption"
                        sx={{
                            fontWeight: 900,
                            color: '#60A5FA',
                            textTransform: 'uppercase',
                            letterSpacing: '0.8px',
                        }}
                    >
                        DEV
                    </Typography>
                    <Typography
                        sx={{
                            fontFamily: 'monospace',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: fps >= 50 ? '#10B981' : '#F59E0B',
                        }}
                    >
                        {fps}fps{heapMb ? ` · ${heapMb}MB` : ''}
                    </Typography>
                </Box>

                <Box sx={{ display: 'flex', gap: 0.6 }}>
                    <Button
                        size="small"
                        onClick={triggerEditModeToggle}
                        sx={{
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            textTransform: 'none',
                            minWidth: 0,
                            px: 1,
                            py: 0.25,
                            color: isEditMode ? '#000' : 'white',
                            background: isEditMode ? '#60A5FA' : 'rgba(255,255,255,0.1)',
                            borderRadius: '8px',
                        }}
                    >
                        {isEditMode ? 'Exit Edit' : 'Edit Grid'}
                    </Button>
                    <Button
                        size="small"
                        onClick={() => setIsCollapsed(!isCollapsed)}
                        sx={{
                            minWidth: '24px',
                            p: 0,
                            color: 'white',
                            background: 'rgba(255,255,255,0.1)',
                            borderRadius: '8px',
                        }}
                    >
                        {isCollapsed ? '+' : '−'}
                    </Button>
                </Box>
            </Box>

            {!isCollapsed && (
                <>
                    {/* TAB SWITCHER */}
                    <Box sx={{ display: 'flex', gap: 0.6, mb: 1.25 }}>
                        {[
                            { id: 'widget', label: 'Widget' },
                            { id: 'storage', label: `Storage (${storageEntries.length})` },
                            { id: 'auth', label: 'Auth' },
                        ].map((t) => {
                            const active = activeTab === t.id;
                            return (
                                <Box
                                    key={t.id}
                                    component="button"
                                    type="button"
                                    onClick={() => {
                                        setActiveTab(t.id);
                                        if (t.id === 'storage') refreshStorage();
                                    }}
                                    sx={{
                                        flex: 1,
                                        border: 'none',
                                        outline: 'none',
                                        cursor: 'pointer',
                                        py: 0.55,
                                        borderRadius: '9px',
                                        fontFamily: 'inherit',
                                        fontSize: '0.7rem',
                                        fontWeight: 700,
                                        background: active
                                            ? '#60A5FA'
                                            : 'rgba(255,255,255,0.08)',
                                        color: active ? '#000' : 'rgba(255,255,255,0.72)',
                                    }}
                                >
                                    {t.label}
                                </Box>
                            );
                        })}
                    </Box>

                    <Box
                        sx={{
                            maxHeight: '72vh',
                            overflowY: 'auto',
                            pr: 0.25,
                            '&::-webkit-scrollbar': { width: '4px' },
                            '&::-webkit-scrollbar-thumb': {
                                background: 'rgba(255,255,255,0.14)',
                                borderRadius: '4px',
                            },
                        }}
                    >
                        {/* WIDGET INSPECTOR TAB */}
                        {activeTab === 'widget' && (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Box sx={{ display: 'flex', gap: 0.75 }}>
                                    <Button
                                        size="small"
                                        fullWidth
                                        onClick={() => setShowOutlines((v) => !v)}
                                        sx={{
                                            fontSize: '0.68rem',
                                            fontWeight: 700,
                                            textTransform: 'none',
                                            borderRadius: '8px',
                                            color: showOutlines ? '#000' : 'white',
                                            background: showOutlines
                                                ? '#10B981'
                                                : 'rgba(255,255,255,0.08)',
                                        }}
                                    >
                                        {showOutlines ? 'Outlines: ON' : 'Debug Outlines'}
                                    </Button>
                                    <Button
                                        size="small"
                                        onClick={() => {
                                            const route =
                                                (selectedWidget &&
                                                    WIDGET_STANDALONE_ROUTES[selectedWidget.type]) ||
                                                '/wordle';
                                            window.open(route, '_blank');
                                        }}
                                        sx={{
                                            fontSize: '0.68rem',
                                            fontWeight: 700,
                                            textTransform: 'none',
                                            borderRadius: '8px',
                                            color: '#60A5FA',
                                            background: 'rgba(96, 165, 250, 0.14)',
                                            px: 1.25,
                                            flexShrink: 0,
                                        }}
                                    >
                                        {(selectedWidget &&
                                            WIDGET_STANDALONE_ROUTES[selectedWidget.type]) ||
                                            '/wordle'}
                                    </Button>
                                </Box>

                                {selectedWidget ? (
                                    <>
                                        <Box
                                            sx={{
                                                background: 'rgba(0,0,0,0.42)',
                                                borderRadius: '10px',
                                                p: 1.15,
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: 1,
                                                    mb: 0.75,
                                                }}
                                            >
                                                <Typography
                                                    sx={{
                                                        fontWeight: 900,
                                                        color: '#10B981',
                                                        fontSize: '0.78rem',
                                                        letterSpacing: '0.6px',
                                                    }}
                                                >
                                                    {selectedWidget.type}
                                                </Typography>
                                                <Box
                                                    component="button"
                                                    type="button"
                                                    title="Click to copy widget size code"
                                                    onClick={() => {
                                                        const code = buildWidgetSizeCode(selectedWidget);
                                                        navigator.clipboard?.writeText(code).catch(() => {});
                                                        setCopiedCode(true);
                                                        window.setTimeout(() => setCopiedCode(false), 1400);
                                                    }}
                                                    sx={{
                                                        border: 'none',
                                                        outline: 'none',
                                                        cursor: 'pointer',
                                                        px: 1,
                                                        py: 0.3,
                                                        borderRadius: '999px',
                                                        fontFamily: 'monospace',
                                                        fontSize: '0.7rem',
                                                        fontWeight: 800,
                                                        background: copiedCode
                                                            ? '#10B981'
                                                            : 'rgba(96, 165, 250, 0.2)',
                                                        color: copiedCode ? '#000' : '#93C5FD',
                                                        transition: 'background 0.16s ease, color 0.16s ease',
                                                    }}
                                                >
                                                    {copiedCode
                                                        ? 'Copied!'
                                                        : buildWidgetSizeCode(selectedWidget)}
                                                </Box>
                                            </Box>
                                            <TelemetryRow
                                                label="Grid Span"
                                                value={`${selectedWidget.w} × ${selectedWidget.h}`}
                                            />
                                            <TelemetryRow
                                                label="Layout Mode"
                                                value={computedMode}
                                                color="#F59E0B"
                                            />
                                            <TelemetryRow
                                                label="Outer / Content"
                                                value={`${livePixels.widgetW}×${livePixels.widgetH} / ${livePixels.contentW}×${livePixels.contentH}`}
                                                color="#E5E7EB"
                                            />
                                            <TelemetryRow
                                                label="Renders / Mount"
                                                value={`${telemetry.renders || 1} / ${telemetry.mountTime || 0}ms`}
                                                color="#A78BFA"
                                            />
                                            <TelemetryRow
                                                label="Scope"
                                                value={telemetry.syncScope || 'SOLO'}
                                                color="#38BDF8"
                                            />
                                        </Box>

                                        <textarea
                                            value={currentNoteValue}
                                            onChange={handleNoteChange}
                                            placeholder={`Dev notes for ${selectedWidget.type}...`}
                                            style={{
                                                width: '100%',
                                                minHeight: '54px',
                                                background: 'rgba(0,0,0,0.48)',
                                                border: '1px solid rgba(255,255,255,0.1)',
                                                borderRadius: '8px',
                                                color: '#A78BFA',
                                                padding: '7px 9px',
                                                outline: 'none',
                                                resize: 'vertical',
                                                fontSize: '0.72rem',
                                            }}
                                        />
                                    </>
                                ) : (
                                    <Box sx={{ p: 2, textAlign: 'center', opacity: 0.55 }}>
                                        <Typography variant="caption">
                                            Tap any widget on Home to inspect its live geometry &
                                            telemetry.
                                        </Typography>
                                    </Box>
                                )}
                            </Box>
                        )}

                        {/* STORAGE INSPECTOR TAB */}
                        {activeTab === 'storage' && (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.85 }}>
                                {storageEntries.length === 0 ? (
                                    <Typography
                                        variant="caption"
                                        sx={{ opacity: 0.55, textAlign: 'center', py: 2 }}
                                    >
                                        No local widget caches yet.
                                    </Typography>
                                ) : (
                                    storageEntries.map((entry) => (
                                        <Box
                                            key={entry.key}
                                            sx={{
                                                background: 'rgba(0,0,0,0.42)',
                                                borderRadius: '9px',
                                                p: 1,
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: 1,
                                                }}
                                            >
                                                <Typography
                                                    sx={{
                                                        fontFamily: 'monospace',
                                                        fontSize: '0.73rem',
                                                        fontWeight: 700,
                                                        color: '#E5E7EB',
                                                    }}
                                                >
                                                    {entry.shortKey}{' '}
                                                    <span style={{ opacity: 0.5 }}>
                                                        ({entry.bytes}B)
                                                    </span>
                                                </Typography>
                                                <Box sx={{ display: 'flex', gap: 0.5 }}>
                                                    <Button
                                                        size="small"
                                                        onClick={() =>
                                                            setExpandedKey((k) =>
                                                                k === entry.key ? null : entry.key
                                                            )
                                                        }
                                                        sx={{
                                                            minWidth: 0,
                                                            px: 0.8,
                                                            py: 0.15,
                                                            fontSize: '0.65rem',
                                                            color: '#60A5FA',
                                                            textTransform: 'none',
                                                        }}
                                                    >
                                                        {expandedKey === entry.key ? 'Hide' : 'JSON'}
                                                    </Button>
                                                    <Button
                                                        size="small"
                                                        onClick={() =>
                                                            handleResetWidgetStorage(entry.key)
                                                        }
                                                        sx={{
                                                            minWidth: 0,
                                                            px: 0.8,
                                                            py: 0.15,
                                                            fontSize: '0.65rem',
                                                            color: '#EF4444',
                                                            textTransform: 'none',
                                                        }}
                                                    >
                                                        Reset
                                                    </Button>
                                                </Box>
                                            </Box>
                                            {expandedKey === entry.key && (
                                                <Box
                                                    component="pre"
                                                    sx={{
                                                        mt: 0.75,
                                                        mb: 0,
                                                        p: 0.75,
                                                        borderRadius: '6px',
                                                        background: 'rgba(0,0,0,0.6)',
                                                        fontSize: '0.66rem',
                                                        color: '#A7F3D0',
                                                        overflowX: 'auto',
                                                        maxHeight: '120px',
                                                    }}
                                                >
                                                    {entry.raw}
                                                </Box>
                                            )}
                                        </Box>
                                    ))
                                )}
                            </Box>
                        )}

                        {/* AUTH TAB */}
                        {activeTab === 'auth' && (
                            <Box
                                sx={{
                                    background: 'rgba(0,0,0,0.42)',
                                    borderRadius: '10px',
                                    p: 1.25,
                                }}
                            >
                                <TelemetryRow
                                    label="Status"
                                    value={user ? 'Logged In' : 'Logged Out'}
                                    color={user ? '#10B981' : '#EF4444'}
                                />
                                <TelemetryRow
                                    label="Name"
                                    value={user?.displayName || 'Anonymous'}
                                    color="#E5E7EB"
                                />
                                <TelemetryRow
                                    label="UID"
                                    value={user?.uid ? `${user.uid.substring(0, 8)}...` : 'Local'}
                                    color="#A78BFA"
                                />

                                {user?.uid && (
                                    <Box sx={{ display: 'flex', gap: 0.75, mt: 1.25, mb: 1.25 }}>
                                        <input
                                            type="text"
                                            placeholder="Update name..."
                                            value={newName}
                                            onChange={(e) => setNewName(e.target.value)}
                                            style={{
                                                flex: 1,
                                                padding: '6px 9px',
                                                background: 'rgba(0,0,0,0.5)',
                                                color: 'white',
                                                fontSize: '0.73rem',
                                                outline: 'none',
                                                border: '1px solid rgba(255,255,255,0.12)',
                                                borderRadius: '7px',
                                            }}
                                        />
                                        <Button
                                            onClick={handleUpdateName}
                                            disabled={isAuthLoading || !newName.trim()}
                                            sx={{
                                                background: newName.trim()
                                                    ? '#10B981'
                                                    : 'rgba(255,255,255,0.1)',
                                                color: newName.trim()
                                                    ? '#000'
                                                    : 'rgba(255,255,255,0.35)',
                                                px: 1.25,
                                                minWidth: 0,
                                                borderRadius: '7px',
                                                fontSize: '0.68rem',
                                                fontWeight: 700,
                                                textTransform: 'none',
                                            }}
                                        >
                                            Save
                                        </Button>
                                    </Box>
                                )}

                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                                    <Button
                                        onClick={handleSpawnTestUser}
                                        disabled={isAuthLoading}
                                        sx={{
                                            fontSize: '0.7rem',
                                            textTransform: 'none',
                                            color: 'white',
                                            background: 'rgba(255,255,255,0.08)',
                                            py: 0.5,
                                            borderRadius: '8px',
                                        }}
                                    >
                                        + Spawn Test User
                                    </Button>
                                    {user?.uid ? (
                                        <Button
                                            onClick={logoutUser}
                                            sx={{
                                                fontSize: '0.7rem',
                                                textTransform: 'none',
                                                color: '#EF4444',
                                                background: 'rgba(239, 68, 68, 0.14)',
                                                py: 0.5,
                                                borderRadius: '8px',
                                            }}
                                        >
                                            Logout
                                        </Button>
                                    ) : (
                                        <Button
                                            onClick={loginWithGoogle}
                                            sx={{
                                                fontSize: '0.7rem',
                                                textTransform: 'none',
                                                color: '#000',
                                                background: '#60A5FA',
                                                py: 0.5,
                                                borderRadius: '8px',
                                                fontWeight: 700,
                                            }}
                                        >
                                            Login with Google
                                        </Button>
                                    )}
                                </Box>
                            </Box>
                        )}
                    </Box>
                </>
            )}
        </Box>
    );
}
