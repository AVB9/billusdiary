// src/widgets/focus/FocusWidget.jsx
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import BotanicalCanopy from '@layout/BotanicalCanopy';
import FloatingBouquet from '@layout/FloatingBouquet';
import SleepingCatCanvas from '@layout/SleepingCat';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';
import { getTodayKey } from '@/utils/dates';
import { NO_AUTOFILL_NUMERIC_PROPS } from '@/utils/inputProps';

const WIDGET_KEY = 'focus';
const DEFAULT_DATA = { totalSeconds: 0, todayKey: '', todaySeconds: 0 };

function formatClock(date) {
    let h = date.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    const m = String(date.getMinutes()).padStart(2, '0');
    const dayStr = date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    });
    const fullDayStr = date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
    });
    return { time: `${h}:${m}`, ampm, dayStr, fullDayStr };
}

function formatTimer(totalSeconds) {
    const safe = Math.max(0, totalSeconds);
    const hours = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    if (hours > 0) {
        return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatFocusedDuration(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds || 0));
    const hours = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
    if (hours > 0) return `${hours}h`;
    if (mins > 0) return `${mins}m`;
    if (safe > 0) return '<1m';
    return '0m';
}

function FocusOverlay({ initialMode = 'clock', onCommitSeconds, onExit }) {
    const isMobile = useMediaQuery('(max-width: 767px)');
    const [backdropVisible, setBackdropVisible] = useState(false);
    const [stageVisible, setStageVisible] = useState(false);
    const [foliageVisible, setFoliageVisible] = useState(false);
    const [isRotated, setIsRotated] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
    const [now, setNow] = useState(() => new Date());

    // Minimal Clock + Pomodoro + Custom Timer state
    const [mode, setMode] = useState(initialMode); // 'clock' | '25' | '50' | 'custom'
    const [customMinutes, setCustomMinutes] = useState(15);
    const [isEditingCustom, setIsEditingCustom] = useState(false);
    const [customDraft, setCustomDraft] = useState('15');
    const [totalDuration, setTotalDuration] = useState(
        initialMode === '50' ? 50 * 60 : 25 * 60
    );
    const [secondsLeft, setSecondsLeft] = useState(
        initialMode === '50' ? 50 * 60 : 25 * 60
    );
    const [isRunning, setIsRunning] = useState(initialMode !== 'clock');

    const wakeLockRef = useRef(null);
    const unflushedSecondsRef = useRef(0);
    const rotateTimerRef = useRef(null);
    const exitingRef = useRef(false);
    const onCommitRef = useRef(onCommitSeconds);

    useEffect(() => {
        onCommitRef.current = onCommitSeconds;
    }, [onCommitSeconds]);

    const flushSession = useCallback(() => {
        const delta = unflushedSecondsRef.current;
        if (delta > 0) {
            unflushedSecondsRef.current = 0;
            onCommitRef.current?.(delta);
        }
    }, []);

    // Smooth non-abrupt entrance (user opts into browser fullscreen via bottom expand icon)
    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            setBackdropVisible(true);
            setStageVisible(true);
        });
        const foliageTimer = window.setTimeout(() => setFoliageVisible(true), 120);
        return () => {
            cancelAnimationFrame(raf);
            clearTimeout(foliageTimer);
        };
    }, []);

    const handleSmoothExit = useCallback(() => {
        if (exitingRef.current) return;
        exitingRef.current = true;
        flushSession();
        setFoliageVisible(false);
        setStageVisible(false);
        window.setTimeout(() => {
            setBackdropVisible(false);
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        }, 110);
        window.setTimeout(() => {
            onExit();
        }, 280);
    }, [flushSession, onExit]);

    // Smooth crossfade + foliage glide when toggling portrait <-> landscape
    const handleToggleRotate = useCallback(() => {
        if (rotateTimerRef.current) clearTimeout(rotateTimerRef.current);
        setFoliageVisible(false);
        setStageVisible(false);
        rotateTimerRef.current = window.setTimeout(() => {
            setIsRotated((prev) => !prev);
            requestAnimationFrame(() => {
                setStageVisible(true);
                rotateTimerRef.current = window.setTimeout(() => {
                    setFoliageVisible(true);
                }, 90);
            });
        }, 190);
    }, []);

    // Explicit user-controlled Fullscreen toggle (no surprise browser popup on launch)
    const handleToggleFullscreen = useCallback(() => {
        if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
        } else if (document.documentElement.requestFullscreen) {
            document.documentElement
                .requestFullscreen({ navigationUI: 'hide' })
                .catch(() => {});
        }
    }, []);

    useEffect(() => () => clearTimeout(rotateTimerRef.current), []);

    // Live clock + active focus time accumulator (flushes every 30s silently)
    useEffect(() => {
        const id = setInterval(() => {
            setNow(new Date());
            const shouldAccumulate = mode === 'clock' || isRunning;
            if (shouldAccumulate) {
                unflushedSecondsRef.current += 1;
                if (unflushedSecondsRef.current >= 30) {
                    flushSession();
                }
            }
        }, 1000);
        return () => clearInterval(id);
    }, [mode, isRunning, flushSession]);

    // Countdown timer
    useEffect(() => {
        if (!isRunning || mode === 'clock') return undefined;
        const id = setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    setIsRunning(false);
                    if (typeof navigator !== 'undefined' && navigator.vibrate) {
                        navigator.vibrate([120, 80, 120]);
                    }
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(id);
    }, [isRunning, mode]);

    // Body lock, Wake Lock, Escape key, and fullscreen state sync
    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
            navigator.wakeLock
                .request('screen')
                .then((sentinel) => {
                    wakeLockRef.current = sentinel;
                })
                .catch(() => {});
        }

        const onFullscreenChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement));
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (isEditingCustom) setIsEditingCustom(false);
                else handleSmoothExit();
            }
        };
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') flushSession();
        };

        document.addEventListener('fullscreenchange', onFullscreenChange);
        window.addEventListener('keydown', onKeyDown);
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            flushSession();
            document.body.style.overflow = prevOverflow;
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('visibilitychange', onVisibility);
            if (wakeLockRef.current) {
                wakeLockRef.current.release().catch(() => {});
                wakeLockRef.current = null;
            }
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        };
    }, [handleSmoothExit, flushSession, isEditingCustom]);

    const applyTimerMinutes = (mins, autoStart = false) => {
        const clamped = Math.max(1, Math.min(180, Math.round(mins)));
        const secs = clamped * 60;
        setTotalDuration(secs);
        setSecondsLeft(secs);
        setIsRunning(autoStart);
    };

    const handleSelectMode = (nextMode) => {
        if (nextMode === 'custom') {
            setMode('custom');
            setCustomDraft(String(customMinutes));
            setIsEditingCustom(true);
            setIsRunning(false);
            return;
        }
        setIsEditingCustom(false);
        setMode(nextMode);
        if (nextMode === 'clock') {
            setIsRunning(false);
        } else if (nextMode === '25') {
            applyTimerMinutes(25, false);
        } else if (nextMode === '50') {
            applyTimerMinutes(50, false);
        }
    };

    const handleCommitCustom = (e) => {
        e?.preventDefault?.();
        const parsed = parseInt(customDraft, 10);
        const mins = Number.isFinite(parsed) && parsed > 0 ? Math.min(180, parsed) : customMinutes;
        setCustomMinutes(mins);
        setCustomDraft(String(mins));
        setIsEditingCustom(false);
        setMode('custom');
        applyTimerMinutes(mins, true);
    };

    const handleToggleRun = () => {
        if (mode === 'clock') return;
        if (secondsLeft === 0) {
            setSecondsLeft(totalDuration);
            setIsRunning(true);
            return;
        }
        setIsRunning((r) => !r);
    };

    const handleResetTimer = () => {
        setIsRunning(false);
        setSecondsLeft(totalDuration);
    };

    const clock = formatClock(now);
    const horizontalLayout = !isMobile || isRotated;
    const isTimerMode = mode !== 'clock';
    const progressPct =
        isTimerMode && totalDuration > 0
            ? Math.max(0, Math.min(100, ((totalDuration - secondsLeft) / totalDuration) * 100))
            : 0;

    const supportsFullscreen =
        typeof document !== 'undefined' && Boolean(document.documentElement?.requestFullscreen);

    const dockIconBtnSx = {
        width: '34px',
        height: '34px',
        borderRadius: '50%',
        border: '1px solid color-mix(in srgb, var(--glass-ink) 14%, transparent)',
        background: 'color-mix(in srgb, var(--color-bg) 52%, transparent)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        p: 0,
        transition: 'color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease',
    };

    return createPortal(
        <Box
            role="dialog"
            aria-modal="true"
            aria-label="Focus Mode"
            sx={{
                position: 'fixed',
                inset: 0,
                width: '100vw',
                height: '100dvh',
                zIndex: 9999,
                overflow: 'hidden',
                background:
                    'radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--color-primary) 15%, var(--color-bg) 85%), color-mix(in srgb, var(--color-bg) 97%, #000 3%))',
                color: 'var(--color-text)',
                userSelect: 'none',
                opacity: backdropVisible ? 1 : 0,
                transition: 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
        >
            {/* Rotatable Focus Stage (crossfades smoothly when rotating) */}
            <Box
                sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    width: isRotated ? '100dvh' : '100vw',
                    height: isRotated ? '100vw' : '100dvh',
                    transform: isRotated
                        ? 'translate(-50%, -50%) rotate(90deg)'
                        : 'translate(-50%, -50%) rotate(0deg)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    p: isRotated ? 2.5 : horizontalLayout ? 4 : 3,
                    pb: isRotated ? 6.5 : 8,
                    boxSizing: 'border-box',
                    overflow: 'hidden',
                }}
            >
                {/* Botanical Canopy — spans 100% of stage width with zero side clipping */}
                <Box
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        width: '100%',
                        pointerEvents: 'none',
                        zIndex: 1,
                        opacity: foliageVisible ? (isRotated ? 0.84 : 0.9) : 0,
                        transform: foliageVisible ? 'translateY(0)' : 'translateY(-20px)',
                        transition:
                            'opacity 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                >
                    <BotanicalCanopy isDesktop={horizontalLayout} containerWidth />
                </Box>

                {/* Dimmed, minimal bottom dock: Rotate · Clock/Pomodoro · Exit Focus · Fullscreen */}
                <Box
                    sx={{
                        position: 'absolute',
                        bottom: isRotated ? '14px' : 'max(20px, env(safe-area-inset-bottom, 20px))',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.9,
                        zIndex: 10,
                        opacity: stageVisible ? 0.54 : 0,
                        transition: 'opacity 220ms ease',
                        '&:hover, &:focus-within, &:active': {
                            opacity: stageVisible ? 0.96 : 0,
                        },
                    }}
                >
                    <Box
                        component="button"
                        type="button"
                        aria-label={isRotated ? 'Switch to portrait focus' : 'Rotate focus horizontal'}
                        title={isRotated ? 'Portrait' : 'Rotate horizontal'}
                        onClick={handleToggleRotate}
                        sx={{
                            ...dockIconBtnSx,
                            color: isRotated ? 'var(--color-primary)' : 'var(--color-text-muted)',
                        }}
                    >
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                            <polyline points="21 3 21 9 15 9" />
                        </svg>
                    </Box>

                    <Box
                        component="button"
                        type="button"
                        aria-label={isTimerMode ? 'Switch to clock' : 'Open Pomodoro timer'}
                        title={isTimerMode ? 'Clock' : 'Pomodoro timer'}
                        onClick={() => handleSelectMode(isTimerMode ? 'clock' : '25')}
                        sx={{
                            ...dockIconBtnSx,
                            color: isTimerMode ? 'var(--color-primary)' : 'var(--color-text-muted)',
                        }}
                    >
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <circle cx="12" cy="13" r="8" />
                            <path d="M12 9v4l2.5 1.5" />
                            <path d="M9 2h6" />
                        </svg>
                    </Box>

                    <Box
                        component="button"
                        type="button"
                        onClick={handleSmoothExit}
                        sx={{
                            height: '34px',
                            border: '1px solid color-mix(in srgb, var(--glass-ink) 14%, transparent)',
                            background: 'color-mix(in srgb, var(--color-bg) 52%, transparent)',
                            backdropFilter: 'blur(12px)',
                            WebkitBackdropFilter: 'blur(12px)',
                            color: 'var(--color-text)',
                            borderRadius: 'var(--rad-pill)',
                            px: 2,
                            fontFamily: 'inherit',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                        }}
                    >
                        Exit Focus
                    </Box>

                    {supportsFullscreen && (
                        <Box
                            component="button"
                            type="button"
                            aria-label={isFullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
                            title={isFullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
                            onClick={handleToggleFullscreen}
                            sx={{
                                ...dockIconBtnSx,
                                color: isFullscreen
                                    ? 'var(--color-primary)'
                                    : 'var(--color-text-muted)',
                            }}
                        >
                            {isFullscreen ? (
                                <svg
                                    width="15"
                                    height="15"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <polyline points="4 14 10 14 10 20" />
                                    <polyline points="20 10 14 10 14 4" />
                                    <line x1="14" y1="10" x2="21" y2="3" />
                                    <line x1="3" y1="21" x2="10" y2="14" />
                                </svg>
                            ) : (
                                <svg
                                    width="15"
                                    height="15"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <polyline points="15 3 21 3 21 9" />
                                    <polyline points="9 21 3 21 3 15" />
                                    <line x1="21" y1="3" x2="14" y2="10" />
                                    <line x1="3" y1="21" x2="10" y2="14" />
                                </svg>
                            )}
                        </Box>
                    )}
                </Box>

                {/* Main Focus Stage: SleepingCat + Bouquet + Minimal Clock / Timer */}
                <Box
                    sx={{
                        position: 'relative',
                        zIndex: 2,
                        display: 'flex',
                        flexDirection: horizontalLayout ? 'row' : 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: isRotated ? 3 : horizontalLayout ? 6 : 2,
                        width: '100%',
                        maxWidth: isRotated ? '760px' : '900px',
                        pt: isRotated ? 2 : 0,
                        opacity: stageVisible ? 1 : 0,
                        transform: stageVisible ? 'scale(1)' : 'scale(0.96)',
                        transition:
                            'opacity 260ms cubic-bezier(0.22, 1, 0.36, 1), transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                >
                    <Box
                        sx={{
                            position: 'relative',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            pt: isRotated ? 1.5 : 2,
                        }}
                    >
                        <FloatingBouquet
                            width={isRotated ? 76 : horizontalLayout ? 110 : 94}
                            height={isRotated ? 76 : horizontalLayout ? 110 : 94}
                            style={{
                                position: 'absolute',
                                top: isRotated ? '-4px' : horizontalLayout ? '-16px' : '-20px',
                                left: '50%',
                                transform: 'translateX(-50%)',
                                zIndex: 0,
                                pointerEvents: 'none',
                                opacity: foliageVisible ? 1 : 0,
                                transition: 'opacity 360ms ease',
                            }}
                        />
                        <Box sx={{ position: 'relative', zIndex: 1 }}>
                            <SleepingCatCanvas
                                compact
                                showBouquet={false}
                                width={isRotated ? 210 : horizontalLayout ? 320 : 245}
                                height={isRotated ? 162 : horizontalLayout ? 248 : 190}
                            />
                        </Box>
                    </Box>

                    {/* Fixed-geometry Zen Clock & Pomodoro Display (ZERO layout shift on any state change) */}
                    <Box
                        sx={{
                            width: horizontalLayout ? (isRotated ? '265px' : '340px') : '280px',
                            height: isRotated ? '146px' : horizontalLayout ? '186px' : '152px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            alignItems: horizontalLayout ? 'flex-start' : 'center',
                            textAlign: horizontalLayout ? 'left' : 'center',
                            flexShrink: 0,
                        }}
                    >
                        {/* Fixed-height eyebrow slot */}
                        <Typography
                            noWrap
                            sx={{
                                height: '18px',
                                lineHeight: '18px',
                                fontSize: isRotated ? '0.72rem' : '0.78rem',
                                fontWeight: 700,
                                letterSpacing: '0.09em',
                                textTransform: 'uppercase',
                                color: 'var(--color-primary)',
                                mb: 0.4,
                                opacity: 0.9,
                            }}
                        >
                            {!isTimerMode
                                ? clock.dayStr
                                : isRunning
                                  ? 'Focusing · Tap time to pause'
                                  : secondsLeft === 0
                                    ? 'Complete'
                                    : 'Pomodoro · Tap time to start'}
                        </Typography>

                        {/* Fixed-height hero digits (tap directly to start/pause in Pomodoro mode) */}
                        <Box
                            onClick={isTimerMode ? handleToggleRun : undefined}
                            role={isTimerMode ? 'button' : undefined}
                            tabIndex={isTimerMode ? 0 : undefined}
                            onKeyDown={
                                isTimerMode
                                    ? (e) => (e.key === 'Enter' || e.key === ' ') && handleToggleRun()
                                    : undefined
                            }
                            sx={{
                                height: isRotated ? '66px' : horizontalLayout ? '94px' : '70px',
                                display: 'flex',
                                alignItems: 'baseline',
                                gap: 1,
                                cursor: isTimerMode ? 'pointer' : 'default',
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: isRotated
                                        ? '3.9rem'
                                        : horizontalLayout
                                          ? '5.6rem'
                                          : '4.1rem',
                                    fontWeight: 800,
                                    lineHeight: 0.95,
                                    letterSpacing: '-0.04em',
                                    color: 'var(--color-text)',
                                    opacity: isTimerMode && !isRunning ? 0.68 : 1,
                                    transition: 'opacity 0.2s ease',
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                {!isTimerMode ? clock.time : formatTimer(secondsLeft)}
                            </Typography>
                            {!isTimerMode && (
                                <Typography
                                    sx={{
                                        fontSize: isRotated
                                            ? '1.08rem'
                                            : horizontalLayout
                                              ? '1.3rem'
                                              : '1.08rem',
                                        fontWeight: 700,
                                        color: 'var(--color-text-muted)',
                                    }}
                                >
                                    {clock.ampm}
                                </Typography>
                            )}
                        </Box>

                        {/* Reserved hairline + ultra-calm single-line Pomodoro slot (fixed height = zero shift) */}
                        <Box
                            sx={{
                                height: '42px',
                                width: '100%',
                                mt: 0.85,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'flex-start',
                                alignItems: horizontalLayout ? 'flex-start' : 'center',
                                gap: 0.85,
                            }}
                        >
                            {/* Progress hairline (invisible in clock mode, reserves exact 3px) */}
                            <Box
                                sx={{
                                    width: isRotated ? '185px' : '215px',
                                    height: '3px',
                                    borderRadius: 'var(--rad-pill)',
                                    background: 'color-mix(in srgb, var(--glass-ink) 12%, transparent)',
                                    overflow: 'hidden',
                                    opacity: isTimerMode ? 1 : 0,
                                    transition: 'opacity 0.2s ease',
                                    pointerEvents: 'none',
                                }}
                            >
                                <Box
                                    sx={{
                                        width: `${progressPct}%`,
                                        height: '100%',
                                        background: 'var(--color-primary)',
                                        transition: 'width 0.8s linear',
                                    }}
                                />
                            </Box>

                            {/* Sleek Pomodoro sub-slot (completely hidden in Clock mode for pure calm) */}
                            {isTimerMode && (
                                <Box
                                    sx={{
                                        height: '30px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 0.65,
                                        opacity: isRunning ? 0.48 : 0.85,
                                        transition: 'opacity 0.2s ease',
                                        '&:hover, &:focus-within': { opacity: 1 },
                                    }}
                                >
                                    {isEditingCustom ? (
                                        <Box
                                            component="form"
                                            onSubmit={handleCommitCustom}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 0.5,
                                                px: 1,
                                                height: '30px',
                                                borderRadius: 'var(--rad-pill)',
                                                background:
                                                    'color-mix(in srgb, var(--glass-ink) 10%, transparent)',
                                            }}
                                        >
                                            <Box
                                                component="input"
                                                {...NO_AUTOFILL_NUMERIC_PROPS}
                                                enterKeyHint="go"
                                                autoFocus
                                                value={customDraft}
                                                onChange={(e) =>
                                                    setCustomDraft(
                                                        e.target.value.replace(/[^0-9]/g, '').slice(0, 3)
                                                    )
                                                }
                                                aria-label="Custom focus minutes"
                                                placeholder="15"
                                                sx={{
                                                    width: '40px',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    outline: 'none',
                                                    color: 'var(--color-text)',
                                                    fontFamily: 'inherit',
                                                    fontSize: '0.82rem',
                                                    fontWeight: 800,
                                                    textAlign: 'center',
                                                    fontVariantNumeric: 'tabular-nums',
                                                }}
                                            />
                                            <Typography
                                                sx={{
                                                    fontSize: '0.7rem',
                                                    fontWeight: 700,
                                                    color: 'var(--color-text-muted)',
                                                }}
                                            >
                                                min
                                            </Typography>
                                            <Box
                                                component="button"
                                                type="submit"
                                                sx={{
                                                    border: 'none',
                                                    outline: 'none',
                                                    cursor: 'pointer',
                                                    px: 1.15,
                                                    height: '22px',
                                                    borderRadius: 'var(--rad-pill)',
                                                    background: 'var(--color-primary)',
                                                    color: 'var(--color-bg)',
                                                    fontFamily: 'inherit',
                                                    fontSize: '0.7rem',
                                                    fontWeight: 800,
                                                }}
                                            >
                                                Set
                                            </Box>
                                            <Box
                                                component="button"
                                                type="button"
                                                onClick={() => setIsEditingCustom(false)}
                                                sx={{
                                                    border: 'none',
                                                    outline: 'none',
                                                    cursor: 'pointer',
                                                    px: 0.5,
                                                    background: 'transparent',
                                                    color: 'var(--color-text-muted)',
                                                    fontFamily: 'inherit',
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                }}
                                            >
                                                ✕
                                            </Box>
                                        </Box>
                                    ) : isRunning ? (
                                        <Box
                                            component="button"
                                            type="button"
                                            onClick={handleResetTimer}
                                            sx={{
                                                border: 'none',
                                                outline: 'none',
                                                cursor: 'pointer',
                                                px: 1.25,
                                                height: '26px',
                                                borderRadius: 'var(--rad-pill)',
                                                background:
                                                    'color-mix(in srgb, var(--glass-ink) 10%, transparent)',
                                                color: 'var(--color-text-muted)',
                                                fontFamily: 'inherit',
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                            }}
                                        >
                                            Reset
                                        </Box>
                                    ) : (
                                        <>
                                            {[
                                                { id: '25', label: '25m' },
                                                { id: '50', label: '50m' },
                                                {
                                                    id: 'custom',
                                                    label: mode === 'custom' ? `${customMinutes}m` : 'Custom',
                                                },
                                            ].map((tab) => {
                                                const active = mode === tab.id;
                                                return (
                                                    <Box
                                                        key={tab.id}
                                                        component="button"
                                                        type="button"
                                                        onClick={() => handleSelectMode(tab.id)}
                                                        sx={{
                                                            border: 'none',
                                                            outline: 'none',
                                                            cursor: 'pointer',
                                                            px: 1.2,
                                                            height: '26px',
                                                            borderRadius: 'var(--rad-pill)',
                                                            fontFamily: 'inherit',
                                                            fontSize: '0.74rem',
                                                            fontWeight: 700,
                                                            background: active
                                                                ? 'color-mix(in srgb, var(--color-primary) 22%, transparent)'
                                                                : 'transparent',
                                                            color: active
                                                                ? 'var(--color-primary)'
                                                                : 'var(--color-text-muted)',
                                                        }}
                                                    >
                                                        {tab.label}
                                                    </Box>
                                                );
                                            })}
                                            {secondsLeft !== totalDuration && (
                                                <Box
                                                    component="button"
                                                    type="button"
                                                    onClick={handleResetTimer}
                                                    sx={{
                                                        border: 'none',
                                                        outline: 'none',
                                                        cursor: 'pointer',
                                                        px: 1,
                                                        height: '26px',
                                                        borderRadius: 'var(--rad-pill)',
                                                        background: 'transparent',
                                                        color: 'var(--color-text-muted)',
                                                        fontFamily: 'inherit',
                                                        fontSize: '0.72rem',
                                                        fontWeight: 700,
                                                    }}
                                                >
                                                    Reset
                                                </Box>
                                            )}
                                        </>
                                    )}
                                </Box>
                            )}
                        </Box>
                    </Box>
                </Box>
            </Box>
        </Box>,
        document.body
    );
}

function FocusCardBody({ now, totalFocusedSeconds, todayFocusedSeconds, onLaunch }) {
    const { width, height } = useWidgetSize();
    const clock = formatClock(now);
    const focusedLabel = formatFocusedDuration(totalFocusedSeconds);
    const todayLabel = formatFocusedDuration(todayFocusedSeconds);

    const isSingleRow = height > 0 && height < 155;
    const isNarrow = width > 0 && width < 235;
    const isBoard = width >= 340 && height >= 240;

    // Subtle, calm smoked-accent gradient surface (distinct trigger card without harsh saturation)
    const surfaceSx = {
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        cursor: 'pointer',
        userSelect: 'none',
        boxSizing: 'border-box',
        color: 'var(--color-text)',
        background:
            'linear-gradient(145deg, color-mix(in srgb, var(--color-primary) 32%, var(--color-bg) 68%) 0%, color-mix(in srgb, var(--color-primary) 13%, var(--color-bg) 87%) 100%)',
        '&::before': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background:
                'radial-gradient(circle at 12% 10%, color-mix(in srgb, var(--color-primary) 24%, transparent), transparent 58%)',
            pointerEvents: 'none',
        },
    };

    // 1. MINI (narrow 1-row — clean minimal clock + AM/PM · Focus)
    if (isSingleRow && isNarrow) {
        return (
            <Box
                onClick={() => onLaunch('clock')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onLaunch('clock')}
                sx={{
                    ...surfaceSx,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 0.3,
                    px: 1.25,
                    py: 1,
                    textAlign: 'center',
                }}
            >
                <Typography
                    sx={{
                        position: 'relative',
                        zIndex: 1,
                        fontSize: 'clamp(1.4rem, 16cqw, 1.8rem)',
                        fontWeight: 800,
                        lineHeight: 1,
                        letterSpacing: '-0.04em',
                        color: 'var(--color-text)',
                        fontVariantNumeric: 'tabular-nums',
                    }}
                >
                    {clock.time}
                </Typography>
                <Typography
                    noWrap
                    sx={{
                        position: 'relative',
                        zIndex: 1,
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        color: 'var(--color-primary)',
                        letterSpacing: '0.04em',
                        maxWidth: '100%',
                    }}
                >
                    {clock.ampm} · Focus
                </Typography>
            </Box>
        );
    }

    // 2. STRIP (wide 1-row — clean horizontal clock + date + Focus pill)
    if (isSingleRow) {
        return (
            <Box
                onClick={() => onLaunch('clock')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onLaunch('clock')}
                sx={{
                    ...surfaceSx,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                    px: 2,
                    py: 1.25,
                }}
            >
                <Box sx={{ position: 'relative', zIndex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.55 }}>
                        <Typography
                            sx={{
                                fontSize: 'clamp(1.7rem, 11cqw, 2.2rem)',
                                fontWeight: 800,
                                lineHeight: 0.98,
                                letterSpacing: '-0.04em',
                                color: 'var(--color-text)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {clock.time}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.8rem',
                                fontWeight: 800,
                                color: 'var(--color-primary)',
                                flexShrink: 0,
                            }}
                        >
                            {clock.ampm}
                        </Typography>
                    </Box>
                    <Typography
                        noWrap
                        sx={{
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: 'var(--color-text-muted)',
                            mt: 0.25,
                        }}
                    >
                        {clock.dayStr}
                    </Typography>
                </Box>

                <Box
                    sx={{
                        position: 'relative',
                        zIndex: 1,
                        px: 1.5,
                        py: 0.55,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--color-primary) 22%, transparent)',
                        border: '1px solid color-mix(in srgb, var(--color-primary) 35%, transparent)',
                        color: 'var(--color-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        flexShrink: 0,
                    }}
                >
                    Focus
                </Box>
            </Box>
        );
    }

    // 3. BAR & TALL (narrow multi-row — clean vertical stack with zero AM/PM clipping)
    if (isNarrow) {
        return (
            <Box
                onClick={() => onLaunch('clock')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onLaunch('clock')}
                sx={{
                    ...surfaceSx,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 1,
                    p: 1.75,
                }}
            >
                <Box
                    sx={{
                        position: 'relative',
                        zIndex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 0.5,
                    }}
                >
                    <Typography
                        sx={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            color: 'var(--color-primary)',
                        }}
                    >
                        Focus
                    </Typography>
                    <Typography
                        noWrap
                        sx={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            color: 'var(--color-text-muted)',
                        }}
                    >
                        {clock.ampm}
                    </Typography>
                </Box>

                <Box sx={{ position: 'relative', zIndex: 1, my: 'auto', minWidth: 0 }}>
                    <Typography
                        sx={{
                            fontSize: 'clamp(1.85rem, 23cqw, 2.75rem)',
                            fontWeight: 800,
                            lineHeight: 0.96,
                            letterSpacing: '-0.04em',
                            color: 'var(--color-text)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {clock.time}
                    </Typography>
                    <Typography
                        noWrap
                        sx={{
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: 'var(--color-text-muted)',
                            mt: 0.5,
                        }}
                    >
                        {clock.dayStr}
                    </Typography>
                </Box>

                <Box
                    sx={{
                        position: 'relative',
                        zIndex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.75,
                    }}
                >
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'baseline',
                            justifyContent: 'space-between',
                            gap: 0.5,
                            px: 1.1,
                            py: 0.55,
                            borderRadius: 'var(--rad-sm)',
                            background: 'color-mix(in srgb, var(--color-bg) 34%, transparent)',
                            border: '1px solid color-mix(in srgb, var(--glass-ink) 10%, transparent)',
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                color: 'var(--color-text-muted)',
                            }}
                        >
                            Focused
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.8rem',
                                fontWeight: 800,
                                color: 'var(--color-primary)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {focusedLabel}
                        </Typography>
                    </Box>

                    <Box
                        onClick={(e) => e.stopPropagation()}
                        sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}
                    >
                        {['25', '50'].map((mins) => (
                            <Box
                                key={mins}
                                component="button"
                                type="button"
                                onClick={() => onLaunch(mins)}
                                sx={{
                                    flex: 1,
                                    border: '1px solid color-mix(in srgb, var(--glass-ink) 14%, transparent)',
                                    outline: 'none',
                                    cursor: 'pointer',
                                    height: '28px',
                                    borderRadius: 'var(--rad-pill)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    background: 'color-mix(in srgb, var(--color-bg) 34%, transparent)',
                                    color: 'var(--color-text)',
                                }}
                            >
                                {mins}m
                            </Box>
                        ))}
                    </Box>
                </Box>
            </Box>
        );
    }

    // 4. WIDE & BOARD (spacious 2-column editorial layout)
    return (
        <Box
            onClick={() => onLaunch('clock')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onLaunch('clock')}
            sx={{
                ...surfaceSx,
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1.3fr) minmax(112px, 0.78fr)',
                gap: isBoard ? 2.25 : 1.75,
                p: isBoard ? 2.5 : 2,
                alignItems: 'stretch',
            }}
        >
            {/* Left primary column: Hero Clock + Full Date + Launch Controls */}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minWidth: 0,
                    gap: 1.25,
                }}
            >
                <Box sx={{ minWidth: 0 }}>
                    <Typography
                        sx={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                            color: 'var(--color-primary)',
                            mb: 0.6,
                        }}
                    >
                        Focus
                    </Typography>

                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, minWidth: 0 }}>
                        <Typography
                            sx={{
                                fontSize: isBoard
                                    ? 'clamp(2.8rem, 13cqw, 4.2rem)'
                                    : 'clamp(2.25rem, 12cqw, 3.1rem)',
                                fontWeight: 800,
                                lineHeight: 0.94,
                                letterSpacing: '-0.04em',
                                color: 'var(--color-text)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {clock.time}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: isBoard ? '1.1rem' : '0.92rem',
                                fontWeight: 800,
                                color: 'var(--color-primary)',
                                flexShrink: 0,
                            }}
                        >
                            {clock.ampm}
                        </Typography>
                    </Box>

                    <Typography
                        noWrap
                        sx={{
                            fontSize: isBoard ? '0.92rem' : '0.82rem',
                            fontWeight: 600,
                            color: 'var(--color-text-muted)',
                            mt: 0.65,
                        }}
                    >
                        {clock.fullDayStr}
                    </Typography>
                </Box>

                <Box
                    onClick={(e) => e.stopPropagation()}
                    sx={{ display: 'flex', alignItems: 'center', gap: 0.65, flexWrap: 'wrap' }}
                >
                    {[
                        { id: 'clock', label: 'Start Focus', solid: true },
                        { id: '25', label: '25m', solid: false },
                        { id: '50', label: '50m', solid: false },
                    ].map((item) => (
                        <Box
                            key={item.id}
                            component="button"
                            type="button"
                            onClick={() => onLaunch(item.id)}
                            sx={{
                                border: item.solid
                                    ? 'none'
                                    : '1px solid color-mix(in srgb, var(--glass-ink) 14%, transparent)',
                                outline: 'none',
                                cursor: 'pointer',
                                height: '30px',
                                px: item.solid ? 1.6 : 1.2,
                                borderRadius: 'var(--rad-pill)',
                                fontFamily: 'inherit',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                background: item.solid
                                    ? 'var(--color-primary)'
                                    : 'color-mix(in srgb, var(--color-bg) 34%, transparent)',
                                color: item.solid ? 'var(--color-bg)' : 'var(--color-text)',
                            }}
                        >
                            {item.label}
                        </Box>
                    ))}
                </Box>
            </Box>

            {/* Right dedicated stat panel: Total Focused Time */}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    p: isBoard ? 2 : 1.5,
                    borderRadius: 'var(--rad-md, 14px)',
                    background: 'color-mix(in srgb, var(--color-bg) 34%, transparent)',
                    border: '1px solid color-mix(in srgb, var(--glass-ink) 12%, transparent)',
                    minWidth: 0,
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        color: 'var(--color-text-muted)',
                    }}
                >
                    Total Focused
                </Typography>

                <Box sx={{ my: 'auto', py: 0.5 }}>
                    <Typography
                        sx={{
                            fontSize: isBoard
                                ? 'clamp(1.75rem, 7.5cqw, 2.55rem)'
                                : 'clamp(1.45rem, 7cqw, 2rem)',
                            fontWeight: 800,
                            lineHeight: 1.02,
                            letterSpacing: '-0.03em',
                            color: 'var(--color-primary)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {focusedLabel}
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: 'var(--color-text-muted)',
                            mt: 0.45,
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        Today · {todayLabel}
                    </Typography>
                </Box>

                <Typography
                    sx={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        color: 'var(--color-text-muted)',
                        opacity: 0.75,
                    }}
                >
                    Tap anywhere ↗
                </Typography>
            </Box>
        </Box>
    );
}

export default function FocusWidget() {
    const { uid } = useContext(UserDataContext);
    const [now, setNow] = useState(() => new Date());
    const [focusMode, setFocusMode] = useState(null);
    const [stats, setStats] = useState(DEFAULT_DATA);
    const todayKey = getTodayKey();

    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 10000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            if (next && typeof next.totalSeconds === 'number') {
                setStats({
                    totalSeconds: next.totalSeconds || 0,
                    todayKey: next.todayKey || '',
                    todaySeconds: next.todaySeconds || 0,
                });
            }
        });
        return () => unsub?.();
    }, [uid]);

    const handleCommitSeconds = useCallback(
        (deltaSeconds) => {
            if (!deltaSeconds || deltaSeconds <= 0) return;
            const currentToday = getTodayKey();
            setStats((prev) => {
                const nextStats = {
                    totalSeconds: (prev.totalSeconds || 0) + deltaSeconds,
                    todayKey: currentToday,
                    todaySeconds:
                        prev.todayKey === currentToday
                            ? (prev.todaySeconds || 0) + deltaSeconds
                            : deltaSeconds,
                };
                saveWidgetDoc(uid, WIDGET_KEY, nextStats).catch(() => {});
                return nextStats;
            });
        },
        [uid]
    );

    // Smooth launch without auto-triggering browser fullscreen (user toggles expand button manually)
    const handleLaunchFocus = useCallback((initialMode = 'clock') => {
        setFocusMode(initialMode);
    }, []);

    const handleExitFocus = useCallback(() => {
        setFocusMode(null);
    }, []);

    const todaySeconds = stats.todayKey === todayKey ? stats.todaySeconds || 0 : 0;

    return (
        <>
            <WidgetBase noPadding minRenderWidth={105} minRenderHeight={64}>
                <FocusCardBody
                    now={now}
                    totalFocusedSeconds={stats.totalSeconds}
                    todayFocusedSeconds={todaySeconds}
                    onLaunch={handleLaunchFocus}
                />
            </WidgetBase>
            {focusMode && (
                <FocusOverlay
                    initialMode={focusMode}
                    onCommitSeconds={handleCommitSeconds}
                    onExit={handleExitFocus}
                />
            )}
        </>
    );
}
