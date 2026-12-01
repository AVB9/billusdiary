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
    return { time: `${h}:${m}`, ampm, dayStr };
}

function formatTimer(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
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

function FocusOverlay({ initialMode = 'clock', totalFocusedSeconds, onCommitSeconds, onExit }) {
    const isMobile = useMediaQuery('(max-width: 767px)');
    const [visible, setVisible] = useState(false);
    const [isRotated, setIsRotated] = useState(false);
    const [now, setNow] = useState(() => new Date());
    const [mode, setMode] = useState(initialMode); // 'clock' | '25' | '50'
    const [secondsLeft, setSecondsLeft] = useState(initialMode === '50' ? 50 * 60 : 25 * 60);
    const [isRunning, setIsRunning] = useState(initialMode !== 'clock');
    const [sessionSeconds, setSessionSeconds] = useState(0);

    const wakeLockRef = useRef(null);
    const unflushedSecondsRef = useRef(0);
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

    // Smooth entrance on mount (no jarring browser fullscreen jump or alert banner)
    useEffect(() => {
        const raf = requestAnimationFrame(() => setVisible(true));
        return () => cancelAnimationFrame(raf);
    }, []);

    const handleSmoothExit = useCallback(() => {
        flushSession();
        setVisible(false);
        window.setTimeout(() => {
            onExit();
        }, 240);
    }, [flushSession, onExit]);

    // Live clock + active focus time accumulator (flushes every 30s)
    useEffect(() => {
        const id = setInterval(() => {
            setNow(new Date());
            const shouldAccumulate = mode === 'clock' || isRunning;
            if (shouldAccumulate) {
                unflushedSecondsRef.current += 1;
                setSessionSeconds((s) => s + 1);
                if (unflushedSecondsRef.current >= 30) {
                    flushSession();
                }
            }
        }, 1000);
        return () => clearInterval(id);
    }, [mode, isRunning, flushSession]);

    // Countdown timer when in 25m / 50m mode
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

    // Lock body scroll, request Screen Wake Lock, flush on unmount/hide, Escape to exit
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

        const onKeyDown = (e) => {
            if (e.key === 'Escape') handleSmoothExit();
        };
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') flushSession();
        };

        window.addEventListener('keydown', onKeyDown);
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            flushSession();
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('visibilitychange', onVisibility);
            if (wakeLockRef.current) {
                wakeLockRef.current.release().catch(() => {});
                wakeLockRef.current = null;
            }
        };
    }, [handleSmoothExit, flushSession]);

    const handleSelectMode = (nextMode) => {
        setMode(nextMode);
        setIsRunning(false);
        if (nextMode === '25') setSecondsLeft(25 * 60);
        if (nextMode === '50') setSecondsLeft(50 * 60);
    };

    const handleResetTimer = () => {
        setIsRunning(false);
        setSecondsLeft(mode === '50' ? 50 * 60 : 25 * 60);
    };

    const clock = formatClock(now);
    const liveTotalFocused = totalFocusedSeconds + (sessionSeconds % 30);
    const horizontalLayout = !isMobile || isRotated;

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
                    'radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--color-primary) 22%, var(--color-bg) 78%), color-mix(in srgb, var(--color-bg) 97%, #000 3%))',
                color: 'var(--color-text)',
                userSelect: 'none',
                opacity: visible ? 1 : 0,
                transform: visible ? 'scale(1)' : 'scale(0.965)',
                transition:
                    'opacity 260ms var(--ease-spring), transform 300ms var(--ease-spring)',
            }}
        >
            {/* Rotatable stage — rotates smoothly to horizontal landscape on portrait mobile */}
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
                    transition:
                        'transform 340ms var(--ease-spring), width 340ms var(--ease-spring), height 340ms var(--ease-spring)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    p: horizontalLayout ? 4 : 3,
                    boxSizing: 'border-box',
                    overflow: 'hidden',
                }}
            >
                {/* Greetings Botanical Canopy framing the top */}
                <Box
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        pointerEvents: 'none',
                        opacity: 0.9,
                        zIndex: 1,
                    }}
                >
                    <BotanicalCanopy isDesktop={horizontalLayout} />
                </Box>

                {/* Top-left: Minimal Rotate button */}
                <Box
                    sx={{
                        position: 'absolute',
                        top: isRotated
                            ? '16px'
                            : 'max(18px, env(safe-area-inset-top, 18px))',
                        left: isRotated
                            ? 'max(18px, env(safe-area-inset-top, 18px))'
                            : '18px',
                        zIndex: 10,
                    }}
                >
                    <Box
                        component="button"
                        type="button"
                        aria-label={isRotated ? 'Switch to portrait focus' : 'Rotate focus horizontal'}
                        title={isRotated ? 'Portrait' : 'Rotate horizontal'}
                        onClick={() => setIsRotated((r) => !r)}
                        sx={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '50%',
                            border: '1px solid color-mix(in srgb, var(--glass-ink) 16%, transparent)',
                            background: 'color-mix(in srgb, var(--color-bg) 52%, transparent)',
                            backdropFilter: 'blur(12px)',
                            WebkitBackdropFilter: 'blur(12px)',
                            color: isRotated ? 'var(--color-primary)' : 'var(--color-text-muted)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            p: 0,
                            transition: 'color 0.2s ease, border-color 0.2s ease',
                        }}
                    >
                        <svg
                            width="16"
                            height="16"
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
                </Box>

                {/* Top-right: Exit Focus pill */}
                <Box
                    sx={{
                        position: 'absolute',
                        top: isRotated
                            ? '16px'
                            : 'max(18px, env(safe-area-inset-top, 18px))',
                        right: '18px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        zIndex: 10,
                    }}
                >
                    <Box
                        component="button"
                        type="button"
                        onClick={handleSmoothExit}
                        sx={{
                            border: '1px solid color-mix(in srgb, var(--glass-ink) 16%, transparent)',
                            background: 'color-mix(in srgb, var(--color-bg) 52%, transparent)',
                            backdropFilter: 'blur(12px)',
                            WebkitBackdropFilter: 'blur(12px)',
                            color: 'var(--color-text)',
                            borderRadius: 'var(--rad-pill)',
                            px: 2,
                            py: 0.75,
                            fontFamily: 'inherit',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                        }}
                    >
                        Exit Focus
                    </Box>
                </Box>

                {/* Main Focus Stage: SleepingCat + Bouquet + Giant Clock / Timer */}
                <Box
                    sx={{
                        position: 'relative',
                        zIndex: 2,
                        display: 'flex',
                        flexDirection: horizontalLayout ? 'row' : 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: horizontalLayout ? (isRotated ? 3.5 : 6) : 2,
                        width: '100%',
                        maxWidth: '920px',
                    }}
                >
                    <Box
                        sx={{
                            position: 'relative',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                        }}
                    >
                        {/* Floating 3D Bouquet decoration from Greetings */}
                        <FloatingBouquet
                            width={horizontalLayout ? 116 : 98}
                            height={horizontalLayout ? 116 : 98}
                            style={{
                                position: 'absolute',
                                top: horizontalLayout ? '-26px' : '-32px',
                                left: '50%',
                                transform: 'translateX(-50%)',
                                zIndex: 0,
                                pointerEvents: 'none',
                            }}
                        />
                        <Box sx={{ position: 'relative', zIndex: 1 }}>
                            <SleepingCatCanvas
                                compact
                                showBouquet={false}
                                width={horizontalLayout ? (isRotated ? 245 : 330) : 250}
                                height={horizontalLayout ? (isRotated ? 190 : 255) : 195}
                            />
                        </Box>
                    </Box>

                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: horizontalLayout ? 'flex-start' : 'center',
                            textAlign: horizontalLayout ? 'left' : 'center',
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '0.84rem',
                                fontWeight: 700,
                                letterSpacing: '0.07em',
                                textTransform: 'uppercase',
                                color: 'var(--color-primary)',
                                mb: 0.4,
                            }}
                        >
                            {mode === 'clock' ? clock.dayStr : `Focus · ${mode} min`}
                        </Typography>

                        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.15 }}>
                            <Typography
                                sx={{
                                    fontSize: horizontalLayout
                                        ? isRotated
                                            ? '4.4rem'
                                            : '6rem'
                                        : '4.1rem',
                                    fontWeight: 800,
                                    lineHeight: 0.95,
                                    letterSpacing: '-0.04em',
                                    color: 'var(--color-text)',
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                {mode === 'clock' ? clock.time : formatTimer(secondsLeft)}
                            </Typography>
                            {mode === 'clock' && (
                                <Typography
                                    sx={{
                                        fontSize: horizontalLayout ? '1.4rem' : '1.15rem',
                                        fontWeight: 700,
                                        color: 'var(--color-text-muted)',
                                    }}
                                >
                                    {clock.ampm}
                                </Typography>
                            )}
                        </Box>

                        <Typography
                            sx={{
                                mt: 0.75,
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                color: 'var(--color-text-muted)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            Total focused · {formatFocusedDuration(liveTotalFocused)}
                        </Typography>

                        {/* Mode switcher & Timer Controls */}
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                justifyContent: horizontalLayout ? 'flex-start' : 'center',
                                gap: 1,
                                mt: 2,
                            }}
                        >
                            {[
                                { id: 'clock', label: 'Clock' },
                                { id: '25', label: '25m' },
                                { id: '50', label: '50m' },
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
                                            px: 1.75,
                                            py: 0.65,
                                            borderRadius: 'var(--rad-pill)',
                                            fontFamily: 'inherit',
                                            fontSize: '0.8rem',
                                            fontWeight: 700,
                                            background: active
                                                ? 'var(--color-primary)'
                                                : 'color-mix(in srgb, var(--glass-ink) 12%, transparent)',
                                            color: active
                                                ? 'var(--color-bg)'
                                                : 'var(--color-text)',
                                            transition: 'all 0.16s ease',
                                        }}
                                    >
                                        {tab.label}
                                    </Box>
                                );
                            })}

                            {mode !== 'clock' && (
                                <>
                                    <Box
                                        component="button"
                                        type="button"
                                        onClick={() => setIsRunning((r) => !r)}
                                        sx={{
                                            border: 'none',
                                            outline: 'none',
                                            cursor: 'pointer',
                                            px: 2.2,
                                            py: 0.65,
                                            borderRadius: 'var(--rad-pill)',
                                            fontFamily: 'inherit',
                                            fontSize: '0.8rem',
                                            fontWeight: 700,
                                            background: 'var(--color-text)',
                                            color: 'var(--color-bg)',
                                        }}
                                    >
                                        {isRunning
                                            ? 'Pause'
                                            : secondsLeft === 0
                                              ? 'Restart'
                                              : 'Start'}
                                    </Box>
                                    <Box
                                        component="button"
                                        type="button"
                                        onClick={handleResetTimer}
                                        sx={{
                                            border: 'none',
                                            outline: 'none',
                                            cursor: 'pointer',
                                            px: 1.5,
                                            py: 0.65,
                                            borderRadius: 'var(--rad-pill)',
                                            fontFamily: 'inherit',
                                            fontSize: '0.8rem',
                                            fontWeight: 700,
                                            background:
                                                'color-mix(in srgb, var(--glass-ink) 12%, transparent)',
                                            color: 'var(--color-text-muted)',
                                        }}
                                    >
                                        Reset
                                    </Box>
                                </>
                            )}
                        </Box>
                    </Box>
                </Box>
            </Box>
        </Box>,
        document.body
    );
}

function FocusCardBody({ now, totalFocusedSeconds, onLaunch }) {
    const { width, height } = useWidgetSize();
    const clock = formatClock(now);
    const focusedLabel = formatFocusedDuration(totalFocusedSeconds);

    const isSingleRow = height > 0 && height < 155;
    const isNarrow = width > 0 && width < 235;
    const isBoard = width >= 340 && height >= 240;

    // Accent gradient button surface shared across all layouts
    const surfaceSx = {
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        cursor: 'pointer',
        userSelect: 'none',
        boxSizing: 'border-box',
        color: '#ffffff',
        background:
            'linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 92%, #ffffff 8%) 0%, color-mix(in srgb, var(--color-primary) 68%, var(--color-bg) 32%) 100%)',
        '&::before': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background:
                'radial-gradient(circle at 14% 12%, rgba(255,255,255,0.22), transparent 56%), linear-gradient(to top, rgba(0,0,0,0.26), transparent 55%)',
            pointerEvents: 'none',
        },
    };

    const pillChipSx = {
        px: 1.15,
        py: 0.3,
        borderRadius: 'var(--rad-pill)',
        background: 'rgba(0, 0, 0, 0.22)',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        color: '#ffffff',
        fontSize: '0.72rem',
        fontWeight: 700,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        flexShrink: 0,
    };

    // 1. MINI (narrow 1-row, e.g. 6×1 mobile or 3×1 desktop)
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
                    gap: 0.45,
                    px: 1.25,
                    py: 1,
                    textAlign: 'center',
                }}
            >
                <Box
                    sx={{
                        position: 'relative',
                        zIndex: 1,
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'center',
                        gap: 0.45,
                        maxWidth: '100%',
                    }}
                >
                    <Typography
                        sx={{
                            fontSize: 'clamp(1.35rem, 15cqw, 1.85rem)',
                            fontWeight: 800,
                            lineHeight: 1,
                            letterSpacing: '-0.04em',
                            color: '#ffffff',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {clock.time}
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            color: 'rgba(255,255,255,0.88)',
                            flexShrink: 0,
                        }}
                    >
                        {clock.ampm}
                    </Typography>
                </Box>
                <Typography
                    noWrap
                    sx={{
                        position: 'relative',
                        zIndex: 1,
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        color: 'rgba(255,255,255,0.86)',
                        maxWidth: '100%',
                    }}
                >
                    Focus · {focusedLabel}
                </Typography>
            </Box>
        );
    }

    // 2. STRIP (wide 1-row, e.g. 12×1 mobile or 6×1+ desktop)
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
                                fontSize: 'clamp(1.7rem, 11cqw, 2.25rem)',
                                fontWeight: 800,
                                lineHeight: 0.98,
                                letterSpacing: '-0.04em',
                                color: '#ffffff',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {clock.time}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.82rem',
                                fontWeight: 800,
                                color: 'rgba(255,255,255,0.88)',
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
                            color: 'rgba(255,255,255,0.82)',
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
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-end',
                        gap: 0.4,
                        flexShrink: 0,
                    }}
                >
                    <Box sx={pillChipSx}>{focusedLabel} focused</Box>
                    <Typography
                        sx={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            letterSpacing: '0.05em',
                            textTransform: 'uppercase',
                            color: 'rgba(255,255,255,0.82)',
                        }}
                    >
                        Tap to Focus ↗
                    </Typography>
                </Box>
            </Box>
        );
    }

    // 3. SQUARE / BAR & TALL (narrow multi-row — stacked clock so AM/PM NEVER clips!)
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
                            color: 'rgba(255,255,255,0.88)',
                        }}
                    >
                        Focus
                    </Typography>
                    <Typography
                        noWrap
                        sx={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: 'rgba(255,255,255,0.8)',
                        }}
                    >
                        {clock.ampm}
                    </Typography>
                </Box>

                {/* Hero time cleanly centered with zero horizontal overflow */}
                <Box sx={{ position: 'relative', zIndex: 1, my: 'auto', minWidth: 0 }}>
                    <Typography
                        sx={{
                            fontSize: 'clamp(1.85rem, 23cqw, 2.75rem)',
                            fontWeight: 800,
                            lineHeight: 0.96,
                            letterSpacing: '-0.04em',
                            color: '#ffffff',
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
                            color: 'rgba(255,255,255,0.82)',
                            mt: 0.5,
                        }}
                    >
                        {clock.dayStr}
                    </Typography>
                </Box>

                {/* Total Focused Time + Quick Timer Pills */}
                <Box
                    sx={{
                        position: 'relative',
                        zIndex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.75,
                    }}
                >
                    <Box sx={{ ...pillChipSx, alignSelf: 'flex-start' }}>
                        {focusedLabel} focused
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
                                    border: '1px solid rgba(255,255,255,0.22)',
                                    outline: 'none',
                                    cursor: 'pointer',
                                    height: '28px',
                                    borderRadius: 'var(--rad-pill)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    background: 'rgba(0,0,0,0.22)',
                                    color: '#ffffff',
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

    // 4. WIDE & BOARD (spacious multi-row — full editorial hierarchy)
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
                gap: 1.25,
                p: isBoard ? 2.5 : 2,
            }}
        >
            {/* Top metadata strip: Focus label + Total Focused Time pill */}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                }}
            >
                <Typography
                    noWrap
                    sx={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        color: 'rgba(255,255,255,0.88)',
                    }}
                >
                    Focus · {clock.dayStr}
                </Typography>

                <Box sx={pillChipSx}>Total · {focusedLabel}</Box>
            </Box>

            {/* Center hero clock */}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    my: 'auto',
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 0.8,
                    minWidth: 0,
                }}
            >
                <Typography
                    sx={{
                        fontSize: isBoard
                            ? 'clamp(3.1rem, 15cqw, 4.4rem)'
                            : 'clamp(2.4rem, 15cqw, 3.35rem)',
                        fontWeight: 800,
                        lineHeight: 0.94,
                        letterSpacing: '-0.04em',
                        color: '#ffffff',
                        fontVariantNumeric: 'tabular-nums',
                    }}
                >
                    {clock.time}
                </Typography>
                <Typography
                    sx={{
                        fontSize: isBoard ? '1.15rem' : '0.96rem',
                        fontWeight: 800,
                        color: 'rgba(255,255,255,0.88)',
                        flexShrink: 0,
                    }}
                >
                    {clock.ampm}
                </Typography>
            </Box>

            {/* Bottom action bar */}
            <Box
                onClick={(e) => e.stopPropagation()}
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    flexWrap: 'wrap',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.65 }}>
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
                                    : '1px solid rgba(255,255,255,0.24)',
                                outline: 'none',
                                cursor: 'pointer',
                                height: '30px',
                                px: item.solid ? 1.6 : 1.25,
                                borderRadius: 'var(--rad-pill)',
                                fontFamily: 'inherit',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                background: item.solid ? '#ffffff' : 'rgba(0,0,0,0.22)',
                                color: item.solid ? 'var(--color-bg)' : '#ffffff',
                            }}
                        >
                            {item.label}
                        </Box>
                    ))}
                </Box>
            </Box>
        </Box>
    );
}

export default function FocusWidget() {
    const { uid } = useContext(UserDataContext);
    const [now, setNow] = useState(() => new Date());
    const [focusMode, setFocusMode] = useState(null);
    const [stats, setStats] = useState(DEFAULT_DATA);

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
            const todayKey = getTodayKey();
            setStats((prev) => {
                const nextStats = {
                    totalSeconds: (prev.totalSeconds || 0) + deltaSeconds,
                    todayKey,
                    todaySeconds:
                        prev.todayKey === todayKey
                            ? (prev.todaySeconds || 0) + deltaSeconds
                            : deltaSeconds,
                };
                saveWidgetDoc(uid, WIDGET_KEY, nextStats).catch(() => {});
                return nextStats;
            });
        },
        [uid]
    );

    const handleLaunchFocus = useCallback((initialMode = 'clock') => {
        setFocusMode(initialMode);
    }, []);

    const handleExitFocus = useCallback(() => {
        setFocusMode(null);
    }, []);

    return (
        <>
            <WidgetBase noPadding minRenderWidth={105} minRenderHeight={64}>
                <FocusCardBody
                    now={now}
                    totalFocusedSeconds={stats.totalSeconds}
                    onLaunch={handleLaunchFocus}
                />
            </WidgetBase>
            {focusMode && (
                <FocusOverlay
                    initialMode={focusMode}
                    totalFocusedSeconds={stats.totalSeconds}
                    onCommitSeconds={handleCommitSeconds}
                    onExit={handleExitFocus}
                />
            )}
        </>
    );
}
