// src/tabs/home/grid/Grid.jsx
import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from 'react';
import GridLayout from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import Button from '@mui/material/Button';
import { PillButton } from '@ui/Button';
import { DEFAULT_THEME, getCachedTheme, THEME_UPDATED_EVENT } from '@services/userdb';
import { WIDGET_DICTIONARY } from '@widgets/WidgetRegistry';
import { GlassSkeleton } from '@ui/Skeleton';
import EditGridBar from './EditGridBar';
import EditGridModal from './EditGridModal';
import '@tabs/home/hometab.css';

// =============================================================================
// DEVICE INPUT DETECTION (Strictly for Interaction Mechanics)
// =============================================================================
const IS_TOUCH =
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

// Global mobile grid bounds (min 4×1, max 12×3 so no widget exceeds half-viewport)
const MOBILE_MIN_W = 4;
const MOBILE_MIN_H = 1;
const MOBILE_MAX_W = 12;
const MOBILE_MAX_H = 3;

// Human-friendly size labels for end users (raw W × H remains in DevPanel)
function formatWidgetSizeLabel(w, h, isMobile) {
    const cols = Number(w) || (isMobile ? 6 : 3);
    const rows = Number(h) || 2;
    if (isMobile) {
        if (rows === 1 && cols <= 6) return 'Mini';
        if (rows === 1) return 'Strip';
        if (cols <= 6 && rows === 2) return 'Bar';
        if (cols <= 6) return 'Tall';
        if (rows === 2) return 'Wide';
        return 'Board';
    }
    if (rows === 1 && cols <= 4) return 'Mini';
    if (rows === 1) return 'Strip';
    if (cols <= 4 && rows === 2) return 'Bar';
    if (cols <= 4) return 'Tall';
    if (cols <= 8 && rows <= 2) return 'Wide';
    return 'Board';
}

// =============================================================================
// DISCRETE ALLOWED-SIZES CONSTRAINT (Native RGL v2 LayoutConstraint)
// =============================================================================
const ALLOWED_SIZE_CONSTRAINTS_CACHE = new Map();

function getAllowedSizesConstraint(cacheKey, allowedSizes) {
    if (!Array.isArray(allowedSizes) || allowedSizes.length === 0) return null;
    if (ALLOWED_SIZE_CONSTRAINTS_CACHE.has(cacheKey)) {
        return ALLOWED_SIZE_CONSTRAINTS_CACHE.get(cacheKey);
    }
    const constraint = {
        name: 'allowedSizes',
        constrainSize(item, w, h, _handle, context) {
            const maxCols = Math.max(1, (context?.cols ?? 12) - (item?.x ?? 0));
            const fitting = allowedSizes.filter(([aw]) => aw <= maxCols);
            const candidates = fitting.length > 0 ? fitting : allowedSizes;

            let best = candidates[0];
            let bestDist = Infinity;
            for (const pair of candidates) {
                const dw = pair[0] - w;
                const dh = pair[1] - h;
                const dist = dw * dw + dh * dh;
                if (dist < bestDist) {
                    bestDist = dist;
                    best = pair;
                }
            }
            return { w: best[0], h: best[1] };
        },
    };
    ALLOWED_SIZE_CONSTRAINTS_CACHE.set(cacheKey, constraint);
    return constraint;
}

// =============================================================================
// CALM SMOKED-GLASS WIDGET ERROR BOUNDARY (With One-Tap Retry)
// =============================================================================
class WidgetErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    handleRetry = (e) => {
        e.stopPropagation();
        this.setState({ hasError: false });
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="widget-error-fallback">
                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="var(--color-text-muted)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        style={{ flexShrink: 0, opacity: 0.85 }}
                    >
                        <circle cx="12" cy="12" r="9" />
                        <line x1="12" y1="8" x2="12" y2="12.5" />
                        <circle cx="12" cy="16" r="0.8" fill="var(--color-text-muted)" />
                    </svg>
                    <p className="widget-error-title">
                        {this.props.widgetName ? `${this.props.widgetName} paused` : "Couldn't load"}
                    </p>
                    <button
                        type="button"
                        className="widget-error-retry"
                        onClick={this.handleRetry}
                    >
                        Retry
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}

// =============================================================================
// APPLE-STYLE ROUNDED QUARTER-ARC RESIZE HANDLE (Zero ResizeObserver, 60fps)
// =============================================================================
const CornerResizeArc = () => (
    <div className="corner-resize-arc" aria-hidden="true">
        <svg width="36" height="36" viewBox="0 0 36 36" fill="none" style={{ overflow: 'visible' }}>
            <path
                d="M 30 11 A 19 19 0 0 1 11 30"
                stroke="color-mix(in srgb, var(--color-text) 86%, var(--color-primary) 14%)"
                strokeWidth="9"
                strokeLinecap="round"
            />
        </svg>
    </div>
);

// =============================================================================
// GRID ENGINE & WORKSPACE MANAGER
// =============================================================================
export default function Grid({
    userLayout = [],
    isEditMode,
    onSave,
    onCancel,
    onEnterEditMode,
    setInspectedWidgetId,
}) {
    const [widgetGap, setWidgetGap] = useState(
        () => getCachedTheme()?.widgetGap ?? DEFAULT_THEME.widgetGap
    );
    const [liveLayout, setLiveLayout] = useState(userLayout);

    useEffect(() => {
        const onThemeUpdated = (e) => {
            const nextGap = e.detail?.widgetGap;
            if (typeof nextGap === 'number' && Number.isFinite(nextGap)) {
                setWidgetGap(nextGap);
            }
        };
        window.addEventListener(THEME_UPDATED_EVENT, onThemeUpdated);
        return () => window.removeEventListener(THEME_UPDATED_EVENT, onThemeUpdated);
    }, []);
    const [layoutMemory, setLayoutMemory] = useState({});
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [activeWidgetId, setActiveWidgetId] = useState(null);
    const [pressingWidgetId, setPressingWidgetId] = useState(null);
    const [isDraggingGlobal, setIsDraggingGlobal] = useState(false);
    const [isResizingGlobal, setIsResizingGlobal] = useState(false);
    const [gridWidth, setGridWidth] = useState(
        typeof window !== 'undefined' ? window.innerWidth : 1200
    );
    const [transitionsOn, setTransitionsOn] = useState(false);
    const [isRevealed, setIsRevealed] = useState(false);

    const containerRef = useRef(null);
    const currentWidthRef = useRef(gridWidth);
    const initialLoadDone = useRef(false);
    const guardIdRef = useRef(null);
    const handleTapRef = useRef({ x: 0, y: 0, id: null, lastTapAt: 0, lastTapId: null });
    const longPressRef = useRef({ timer: null, pressVisualTimer: null, x: 0, y: 0, id: null });
    const veilSizeRefs = useRef({});
    const lastResizeDimsRef = useRef({ w: null, h: null });

    const cancelLongPress = useCallback(() => {
        if (longPressRef.current.timer) clearTimeout(longPressRef.current.timer);
        if (longPressRef.current.pressVisualTimer) clearTimeout(longPressRef.current.pressVisualTimer);
        longPressRef.current = { timer: null, pressVisualTimer: null, x: 0, y: 0, id: null };
        setPressingWidgetId(null);
    }, []);

    const [prevSync, setPrevSync] = useState({ userLayout, isEditMode });
    if (prevSync.userLayout !== userLayout || prevSync.isEditMode !== isEditMode) {
        setPrevSync({ userLayout, isEditMode });
        setLiveLayout(userLayout);
        if (!isEditMode) {
            setActiveWidgetId(null);
            setPressingWidgetId(null);
            setIsDraggingGlobal(false);
            setIsResizingGlobal(false);
            setLayoutMemory({});
        }
    }

    const isMobileViewport = gridWidth < 768;

    // Auto-hide BottomNav while in Edit Mode (matches BottomNav's detail.hidden contract)
    useEffect(() => {
        if (!isEditMode) return undefined;
        window.dispatchEvent(new CustomEvent('BILLU_SET_NAV_VISIBLE', { detail: { hidden: true } }));
        return () => {
            window.dispatchEvent(new CustomEvent('BILLU_SET_NAV_VISIBLE', { detail: { hidden: false } }));
        };
    }, [isEditMode]);

    // Desktop Escape key: deselect active widget first, then exit Edit Mode
    useEffect(() => {
        if (!isEditMode || isModalOpen) return undefined;
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            if (activeWidgetId) {
                setActiveWidgetId(null);
            } else {
                onCancel();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isEditMode, isModalOpen, activeWidgetId, onCancel]);

    // Tagged hardware Back-button guard for mobile selection (preserves React Router state)
    const hasSelection = Boolean(IS_TOUCH && isEditMode && activeWidgetId);
    useEffect(() => {
        if (!hasSelection) return undefined;

        const guardId = `grid-sel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        guardIdRef.current = guardId;
        window.history.pushState(
            { ...(window.history.state || {}), billuGridGuardId: guardId },
            ''
        );

        const onPopState = () => {
            if (guardIdRef.current === guardId) {
                guardIdRef.current = null;
                setActiveWidgetId(null);
            }
        };

        window.addEventListener('popstate', onPopState);
        return () => {
            window.removeEventListener('popstate', onPopState);
            if (guardIdRef.current === guardId) {
                guardIdRef.current = null;
            }
        };
    }, [hasSelection]);

    // =========================================================================
    // EDGE AUTO-SCROLLER ENGINE (Physics Loop during active drag)
    // =========================================================================
    const edgeScrollLoop = useRef(null);
    const pointerY = useRef(null);

    useEffect(() => {
        if (!isDraggingGlobal) {
            if (edgeScrollLoop.current) cancelAnimationFrame(edgeScrollLoop.current);
            pointerY.current = null;
            return undefined;
        }

        const handleMove = (e) => {
            pointerY.current = e.touches?.length > 0 ? e.touches[0].clientY : e.clientY;
        };

        const scrollLoop = () => {
            if (pointerY.current !== null) {
                const scrollZone = 110;
                const maxSpeed = 18;
                const { innerHeight } = window;

                if (pointerY.current < scrollZone) {
                    const intensity = (scrollZone - pointerY.current) / scrollZone;
                    window.scrollBy(0, -(maxSpeed * intensity));
                } else if (pointerY.current > innerHeight - scrollZone) {
                    const intensity = (pointerY.current - (innerHeight - scrollZone)) / scrollZone;
                    window.scrollBy(0, maxSpeed * intensity);
                }
            }
            edgeScrollLoop.current = requestAnimationFrame(scrollLoop);
        };

        window.addEventListener('pointermove', handleMove, { passive: true });
        window.addEventListener('touchmove', handleMove, { passive: true });
        edgeScrollLoop.current = requestAnimationFrame(scrollLoop);

        return () => {
            window.removeEventListener('pointermove', handleMove);
            window.removeEventListener('touchmove', handleMove);
            if (edgeScrollLoop.current) cancelAnimationFrame(edgeScrollLoop.current);
        };
    }, [isDraggingGlobal]);

    // Measure actual grid container width
    useEffect(() => {
        const el = containerRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        let revealTimer;
        const observer = new ResizeObserver((entries) => {
            const w = Math.round(entries[0].contentRect.width);
            if (initialLoadDone.current && Math.abs(currentWidthRef.current - w) < 6) return;
            if (w > 50) {
                currentWidthRef.current = w;
                setTransitionsOn(false);
                setGridWidth(w);
                if (revealTimer) clearTimeout(revealTimer);
                revealTimer = setTimeout(() => {
                    if (!initialLoadDone.current) {
                        setIsRevealed(true);
                        initialLoadDone.current = true;
                    }
                    setTransitionsOn(true);
                }, 60);
            }
        });
        observer.observe(el);
        return () => {
            observer.disconnect();
            if (revealTimer) clearTimeout(revealTimer);
        };
    }, []);

    const getOptimumSize = useCallback(
        (widgetType) => {
            const config = WIDGET_DICTIONARY[widgetType];
            if (!config) return { w: isMobileViewport ? 6 : 3, h: 2 };
            return {
                w: isMobileViewport ? config.oMW : config.oDW,
                h: isMobileViewport ? config.oMH : config.oDH,
            };
        },
        [isMobileViewport]
    );

    const handleToggleWidget = useCallback(
        (widgetType) => {
            setLiveLayout((prevLayout) => {
                const existing = prevLayout.find((w) => w.type === widgetType);
                if (existing) {
                    setLayoutMemory((prev) => ({ ...prev, [widgetType]: existing }));
                    return prevLayout.filter((w) => w.type !== widgetType);
                }
                const restored = layoutMemory[widgetType];
                return [
                    ...prevLayout,
                    restored || {
                        id: `widget-${Date.now()}`,
                        type: widgetType,
                        x: 0,
                        y: Infinity,
                        ...getOptimumSize(widgetType),
                    },
                ];
            });
        },
        [layoutMemory, getOptimumSize]
    );

    const handleRemoveWidgetById = useCallback((idStr) => {
        setLiveLayout((prevLayout) => {
            const target = prevLayout.find((w) => String(w.id) === idStr);
            if (target) {
                setLayoutMemory((prev) => ({ ...prev, [target.type]: target }));
            }
            return prevLayout.filter((w) => String(w.id) !== idStr);
        });
        setActiveWidgetId((prev) => (String(prev) === idStr ? null : prev));
    }, []);

    const handleResetSingleWidgetSize = useCallback(
        (idStr) => {
            setLiveLayout((prevLayout) =>
                prevLayout.map((w) =>
                    String(w.id) === idStr ? { ...w, ...getOptimumSize(w.type) } : w
                )
            );
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(15);
            }
        },
        [getOptimumSize]
    );

    const handleResetLayout = useCallback(() => {
        setLiveLayout((prev) =>
            prev.map((w) => ({ ...w, ...getOptimumSize(w.type), x: 0, y: 0 }))
        );
    }, [getOptimumSize]);

    const handleRglLayoutChange = useCallback((newRgl) => {
        setLiveLayout((prev) =>
            prev.map((w) => {
                const r = newRgl.find((l) => String(l.i) === String(w.id));
                return r ? { ...w, x: r.x, y: r.y, w: r.w, h: r.h } : w;
            })
        );
    }, []);

    const validItems = useMemo(
        () => liveLayout.filter((item) => item && WIDGET_DICTIONARY[item.type]),
        [liveLayout]
    );

    const generatedRGLLayout = useMemo(
        () =>
            validItems.map((item) => {
                const cfg = WIDGET_DICTIONARY[item.type] || {};
                const minW = isMobileViewport
                    ? Math.max(MOBILE_MIN_W, cfg.minMW ?? MOBILE_MIN_W)
                    : (cfg.minDW ?? 2);
                const minH = isMobileViewport
                    ? Math.max(MOBILE_MIN_H, cfg.minMH ?? MOBILE_MIN_H)
                    : (cfg.minDH ?? 1);
                const maxH = isMobileViewport ? MOBILE_MAX_H : undefined;
                const isThisSelected = String(activeWidgetId) === String(item.id);

                // Discrete size constraints apply only on mobile (desktop is always free-resize)
                const mobileAllowed = isMobileViewport && Array.isArray(cfg.allowedMobileSizes)
                    ? cfg.allowedMobileSizes.filter(
                        ([aw, ah]) =>
                            aw >= MOBILE_MIN_W &&
                            aw <= MOBILE_MAX_W &&
                            ah >= MOBILE_MIN_H &&
                            ah <= MOBILE_MAX_H
                    )
                    : null;
                const isFixedSize = Boolean(mobileAllowed && mobileAllowed.length === 1);
                const sizeConstraint = mobileAllowed && mobileAllowed.length > 0
                    ? getAllowedSizesConstraint(`${item.type}:m`, mobileAllowed)
                    : null;

                const rawW = Number(item.w) || (isMobileViewport ? 6 : 3);
                const rawH = Number(item.h) || 2;
                const clampedW = Math.min(MOBILE_MAX_W, Math.max(minW, rawW));
                const clampedH = maxH ? Math.min(maxH, Math.max(minH, rawH)) : Math.max(minH, rawH);

                return {
                    i: String(item.id),
                    x: Number(item.x) || 0,
                    y: Number(item.y) || 0,
                    w: clampedW,
                    h: clampedH,
                    minW,
                    minH,
                    maxW: MOBILE_MAX_W,
                    ...(maxH ? { maxH } : {}),
                    isDraggable: isEditMode,
                    isResizable: isEditMode && !isFixedSize && (!IS_TOUCH || isThisSelected),
                    resizeHandles: ['se'],
                    ...(sizeConstraint ? { constraints: [sizeConstraint] } : {}),
                };
            }),
        [validItems, isEditMode, activeWidgetId, isMobileViewport]
    );

    // Stable RGL v2 config objects (driven by Appearance → Widget Gap slider, default 10px)
    const gridConfig = useMemo(
        () => ({ cols: 12, rowHeight: 120, margin: [widgetGap, widgetGap] }),
        [widgetGap]
    );
    const dragConfig = useMemo(
        () => ({
            enabled: isEditMode,
            handle: IS_TOUCH ? '.drag-handle' : undefined,
            cancel: IS_TOUCH ? '.scroll-shield, .widget-quick-remove' : '.widget-quick-remove',
        }),
        [isEditMode]
    );
    const resizeConfig = useMemo(
        () => ({
            enabled: isEditMode,
            handles: ['se'],
        }),
        [isEditMode]
    );

    // Cancel any pending long-press if the viewport scrolls
    useEffect(() => {
        if (!IS_TOUCH) return undefined;
        window.addEventListener('scroll', cancelLongPress, { passive: true });
        return () => {
            window.removeEventListener('scroll', cancelLongPress);
            cancelLongPress();
        };
    }, [cancelLongPress]);

    // Click outside any widget deselects
    const handleContainerPointerDown = useCallback(
        (e) => {
            const wrapper = e.target.closest('.react-grid-item');
            if (wrapper) {
                const id = wrapper.getAttribute('data-widget-id');
                if (id && setInspectedWidgetId) setInspectedWidgetId(id);
                return;
            }
            if (setInspectedWidgetId) setInspectedWidgetId(null);
            if (isEditMode) setActiveWidgetId(null);
        },
        [isEditMode, setInspectedWidgetId]
    );

    const handleWidgetPointerDown = useCallback(
        (e, id, widgetCfg) => {
            const idStr = String(id);
            if (e.target.closest('.widget-quick-remove')) return;

            if (!isEditMode) {
                if (!IS_TOUCH || widgetCfg?.usesLongPress) return;
                if (e.target.closest('input, textarea, button, a, [contenteditable="true"]')) return;
                cancelLongPress();
                const startX = e.clientX;
                const startY = e.clientY;
                const pressVisualTimer = setTimeout(() => setPressingWidgetId(idStr), 150);
                const timer = setTimeout(() => {
                    longPressRef.current = { timer: null, pressVisualTimer: null, x: 0, y: 0, id: null };
                    setPressingWidgetId(null);
                    if (typeof navigator !== 'undefined' && navigator.vibrate) {
                        navigator.vibrate(28);
                    }
                    onEnterEditMode();
                    setActiveWidgetId(idStr);
                }, 450);
                longPressRef.current = { timer, pressVisualTimer, x: startX, y: startY, id: idStr };
                return;
            }
            if (!IS_TOUCH) {
                setActiveWidgetId(idStr);
                return;
            }
            cancelLongPress();
            if (e.target.closest('.react-resizable-handle')) {
                handleTapRef.current = { ...handleTapRef.current, x: 0, y: 0, id: null };
                return;
            }
            if (e.target.closest('.drag-handle')) {
                handleTapRef.current = {
                    ...handleTapRef.current,
                    x: e.clientX,
                    y: e.clientY,
                    id: idStr,
                };
                return;
            }
            // Stationary 360ms long-press anywhere on widget body selects it without blocking scroll
            handleTapRef.current = { ...handleTapRef.current, x: 0, y: 0, id: null };
            const startX = e.clientX;
            const startY = e.clientY;
            const pressVisualTimer = setTimeout(() => setPressingWidgetId(idStr), 140);
            const timer = setTimeout(() => {
                longPressRef.current = { timer: null, pressVisualTimer: null, x: 0, y: 0, id: null };
                setPressingWidgetId(null);
                if (typeof navigator !== 'undefined' && navigator.vibrate) {
                    navigator.vibrate(22);
                }
                setActiveWidgetId(idStr);
            }, 360);
            longPressRef.current = { timer, pressVisualTimer, x: startX, y: startY, id: idStr };
        },
        [isEditMode, cancelLongPress, onEnterEditMode]
    );

    const handleWidgetPointerMove = useCallback(
        (e) => {
            if (!longPressRef.current.timer) return;
            const moved = Math.hypot(
                e.clientX - longPressRef.current.x,
                e.clientY - longPressRef.current.y
            );
            if (moved > 8) cancelLongPress();
        },
        [cancelLongPress]
    );

    const handleWidgetPointerUp = useCallback(
        (e, id) => {
            if (!IS_TOUCH) return;
            cancelLongPress();
            if (!isEditMode) return;
            const start = handleTapRef.current;
            const idStr = String(id);
            if (start.id !== idStr) return;
            const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
            handleTapRef.current.id = null;
            if (moved < 8) {
                const now = performance.now();
                if (start.lastTapId === idStr && now - start.lastTapAt < 320) {
                    handleTapRef.current.lastTapAt = 0;
                    handleTapRef.current.lastTapId = null;
                    handleResetSingleWidgetSize(idStr);
                } else {
                    handleTapRef.current.lastTapAt = now;
                    handleTapRef.current.lastTapId = idStr;
                    setActiveWidgetId(idStr);
                }
            }
        },
        [isEditMode, cancelLongPress, handleResetSingleWidgetSize]
    );

    // Zero-rerender live semantic size readout inside the resize veil via direct DOM ref
    const updateVeilSizeBadge = useCallback(
        (item) => {
            if (!item?.i) return;
            const badgeEl = veilSizeRefs.current[String(item.i)];
            if (badgeEl) {
                badgeEl.textContent = formatWidgetSizeLabel(item.w, item.h, isMobileViewport);
            }
        },
        [isMobileViewport]
    );

    const layoutClasses = [
        'layout',
        transitionsOn ? 'animations-on' : 'animations-off',
        isResizingGlobal ? 'is-resizing' : '',
        isEditMode ? 'edit-mode-on' : '',
        isEditMode && activeWidgetId ? 'has-selection' : '',
        isDraggingGlobal ? 'is-dragging' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div style={{ display: 'contents' }}>
            {isEditMode && (
                <EditGridBar
                    onOpenModal={() => setIsModalOpen(true)}
                    onReset={handleResetLayout}
                    onCancel={onCancel}
                    onSave={() => onSave(liveLayout)}
                />
            )}

            <div
                ref={containerRef}
                style={{ width: '100%', minHeight: '100px', paddingBottom: '40px' }}
                onPointerDownCapture={handleContainerPointerDown}
            >
                {validItems.length === 0 && !isEditMode && (
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            height: '32vh',
                            border: '1px dashed var(--color-glass-border)',
                            borderRadius: 'var(--rad-lg)',
                            marginTop: '20px',
                            background: 'color-mix(in srgb, var(--color-glass-bg) 55%, transparent)',
                        }}
                    >
                        <p style={{ color: 'var(--color-text-muted)', marginBottom: '18px' }}>
                            Your workspace is empty.
                        </p>
                        <Button
                            variant="contained"
                            onClick={() => {
                                onEnterEditMode();
                                setIsModalOpen(true);
                            }}
                            sx={{
                                borderRadius: 'var(--rad-pill)',
                                fontWeight: 700,
                                background: 'var(--color-primary)',
                                color: 'var(--color-text)',
                                px: 3,
                                py: 1.25,
                                boxShadow: 'none',
                                '&:hover': {
                                    background: 'var(--color-primary)',
                                    filter: 'brightness(1.08)',
                                    boxShadow: 'none',
                                },
                            }}
                        >
                            Edit Widgets
                        </Button>
                    </div>
                )}

                {validItems.length > 0 && gridWidth > 0 && (
                    <GridLayout
                        className={layoutClasses}
                        layout={generatedRGLLayout}
                        width={gridWidth}
                        gridConfig={gridConfig}
                        dragConfig={dragConfig}
                        resizeConfig={resizeConfig}
                        onLayoutChange={handleRglLayoutChange}
                        onDragStart={(_layout, _oldItem, newItem) => {
                            cancelLongPress();
                            if (newItem?.i) setActiveWidgetId(String(newItem.i));
                            setIsDraggingGlobal(true);
                        }}
                        onDragStop={(_layout, _oldItem, newItem) => {
                            setIsDraggingGlobal(false);
                            if (newItem?.i) setActiveWidgetId(String(newItem.i));
                        }}
                        onResizeStart={(_layout, _oldItem, newItem) => {
                            cancelLongPress();
                            setIsResizingGlobal(true);
                            lastResizeDimsRef.current = { w: newItem?.w ?? null, h: newItem?.h ?? null };
                            updateVeilSizeBadge(newItem);
                        }}
                        onResize={(_layout, _oldItem, newItem) => {
                            updateVeilSizeBadge(newItem);
                            if (
                                newItem &&
                                (lastResizeDimsRef.current.w !== newItem.w ||
                                    lastResizeDimsRef.current.h !== newItem.h)
                            ) {
                                lastResizeDimsRef.current = { w: newItem.w, h: newItem.h };
                                if (typeof navigator !== 'undefined' && navigator.vibrate) {
                                    navigator.vibrate(10);
                                }
                            }
                        }}
                        onResizeStop={() => {
                            setIsResizingGlobal(false);
                            lastResizeDimsRef.current = { w: null, h: null };
                        }}
                    >
                        {validItems.map((item) => {
                            const cfg = WIDGET_DICTIONARY[item.type];
                            const WidgetComponent = cfg.component;
                            const idStr = String(item.id);
                            const isSelected = isEditMode && String(activeWidgetId) === idStr;

                            return (
                                <div
                                    key={idStr}
                                    data-widget-id={idStr}
                                    className={isSelected ? 'is-selected' : ''}
                                    style={{ outline: 'none' }}
                                >
                                    <div
                                        className={`widget-glass-wrapper ${isRevealed ? 'revealed' : ''} ${pressingWidgetId === idStr ? 'is-pressing' : ''}`}
                                        onPointerDownCapture={(e) => handleWidgetPointerDown(e, idStr, cfg)}
                                        onPointerMoveCapture={handleWidgetPointerMove}
                                        onPointerUpCapture={(e) => handleWidgetPointerUp(e, idStr)}
                                        onPointerCancelCapture={cancelLongPress}
                                    >
                                        <div
                                            className="widget-live-content"
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                pointerEvents: isEditMode ? 'none' : 'auto',
                                            }}
                                        >
                                            <WidgetErrorBoundary widgetName={cfg.name}>
                                                <Suspense
                                                    fallback={
                                                        <GlassSkeleton
                                                            width="100%"
                                                            height="100%"
                                                            borderRadius="var(--rad-lg)"
                                                        />
                                                    }
                                                >
                                                    <WidgetComponent />
                                                </Suspense>
                                            </WidgetErrorBoundary>
                                        </div>

                                        {/* PURE-CSS RESIZE VEIL + ZERO-RERENDER LIVE SIZE PILL */}
                                        <div className="widget-resize-veil" aria-hidden="true">
                                            <span className="widget-resize-veil-title">{cfg.name}</span>
                                            <span
                                                className="widget-resize-veil-size"
                                                ref={(el) => {
                                                    if (el) veilSizeRefs.current[idStr] = el;
                                                    else delete veilSizeRefs.current[idStr];
                                                }}
                                            >
                                                {formatWidgetSizeLabel(item.w, item.h, isMobileViewport)}
                                            </span>
                                        </div>

                                        {/* QUICK-REMOVE CORNER BADGE ON SELECTED WIDGET */}
                                        {isSelected && (
                                            <button
                                                type="button"
                                                className="widget-quick-remove"
                                                aria-label={`Remove ${cfg.name}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleRemoveWidgetById(idStr);
                                                }}
                                            >
                                                <svg
                                                    width="13"
                                                    height="13"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="3.2"
                                                    strokeLinecap="round"
                                                >
                                                    <line x1="5" y1="12" x2="19" y2="12" />
                                                </svg>
                                            </button>
                                        )}

                                        {/* MOBILE EDIT MODE: Scroll-safe shield + Centered Morphing Drag Handle */}
                                        {isEditMode && IS_TOUCH && (
                                            <>
                                                <div
                                                    className="scroll-shield"
                                                    style={{ position: 'absolute', inset: 0, zIndex: 5 }}
                                                />
                                                <div
                                                    className={`drag-handle ${isSelected ? 'is-unlocked' : ''}`}
                                                    title="Drag to move · Double-tap to reset size"
                                                >
                                                    {isSelected ? (
                                                        <svg
                                                            width="18"
                                                            height="18"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="var(--color-bg)"
                                                            strokeWidth="2.5"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            style={{ pointerEvents: 'none' }}
                                                        >
                                                            <polyline points="5 9 2 12 5 15" />
                                                            <polyline points="9 5 12 2 15 5" />
                                                            <polyline points="15 19 12 22 9 19" />
                                                            <polyline points="19 9 22 12 19 15" />
                                                            <line x1="2" y1="12" x2="22" y2="12" />
                                                            <line x1="12" y1="2" x2="12" y2="22" />
                                                        </svg>
                                                    ) : (
                                                        <svg
                                                            width="16"
                                                            height="16"
                                                            viewBox="0 0 24 24"
                                                            fill="none"
                                                            stroke="var(--color-text)"
                                                            strokeWidth="2.5"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            style={{ pointerEvents: 'none' }}
                                                        >
                                                            <circle cx="9" cy="12" r="1" />
                                                            <circle cx="9" cy="5" r="1" />
                                                            <circle cx="9" cy="19" r="1" />
                                                            <circle cx="15" cy="12" r="1" />
                                                            <circle cx="15" cy="5" r="1" />
                                                            <circle cx="15" cy="19" r="1" />
                                                        </svg>
                                                    )}
                                                </div>
                                            </>
                                        )}

                                        {/* APPLE-STYLE ROUNDED QUARTER-ARC CORNER RESIZE HANDLE */}
                                        {isSelected &&
                                            !(isMobileViewport && cfg.allowedMobileSizes?.length === 1) && (
                                                <CornerResizeArc />
                                            )}
                                    </div>
                                </div>
                            );
                        })}
                    </GridLayout>
                )}
            </div>

            {validItems.length > 0 && !isEditMode && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '36px' }}>
                    <PillButton variant="neutral" size="md" onClick={onEnterEditMode}>
                        Edit Home Layout
                    </PillButton>
                </div>
            )}

            <EditGridModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                layout={liveLayout}
                onToggle={handleToggleWidget}
            />
        </div>
    );
}
