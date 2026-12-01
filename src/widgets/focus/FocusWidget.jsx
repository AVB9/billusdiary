// src/widgets/focus/FocusWidget.jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import SleepingCatCanvas from '@layout/SleepingCat';

function formatClock(date) {
    let h = date.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    const m = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    const dayStr = date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    });
    return { time: `${h}:${m}`, seconds: s, ampm, dayStr };
}

function formatTimer(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function StandbyOverlay({ initialMode = 'clock', onExit }) {
    const isMobile = useMediaQuery('(max-width: 767px)');
    const [now, setNow] = useState(() => new Date());
    const [mode, setMode] = useState(initialMode); // 'clock' | '25' | '50'
    const [secondsLeft, setSecondsLeft] = useState(initialMode === '50' ? 50 * 60 : 25 * 60);
    const [isRunning, setIsRunning] = useState(initialMode !== 'clock');
    const wakeLockRef = useRef(null);

    // Live clock tick
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(id);
    }, []);

    // Focus timer countdown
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

    // Lock body scroll, request Screen Wake Lock, and support Escape to exit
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
            if (e.key === 'Escape') onExit();
        };
        window.addEventListener('keydown', onKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
            if (wakeLockRef.current) {
                wakeLockRef.current.release().catch(() => {});
                wakeLockRef.current = null;
            }
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        };
    }, [onExit]);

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

    return createPortal(
        <Box
            role="dialog"
            aria-modal="true"
            aria-label="Focus Standby Mode"
            sx={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                p: isMobile ? 3 : 5,
                background:
                    'radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--color-primary) 18%, var(--color-bg) 82%), color-mix(in srgb, var(--color-bg) 96%, #000 4%))',
                color: 'var(--color-text)',
                userSelect: 'none',
            }}
        >
            {/* Top-right Exit pill */}
            <Box
                sx={{
                    position: 'absolute',
                    top: 'max(20px, env(safe-area-inset-top, 20px))',
                    right: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                }}
            >
                <Box
                    component="button"
                    type="button"
                    onClick={onExit}
                    sx={{
                        border: '1px solid color-mix(in srgb, var(--color-text) 16%, transparent)',
                        background: 'color-mix(in srgb, var(--color-bg) 55%, transparent)',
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
                        transition: 'transform 0.15s ease',
                        '&:active': { transform: 'scale(0.95)' },
                    }}
                >
                    Exit Standby
                </Box>
            </Box>

            {/* Main Standby Stage: Full-size 3D SleepingCat + Giant Clock / Timer */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: isMobile ? 'column' : 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: isMobile ? 2.5 : 6,
                    width: '100%',
                    maxWidth: '920px',
                }}
            >
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                    }}
                >
                    <SleepingCatCanvas
                        compact
                        showBouquet={false}
                        width={isMobile ? 260 : 340}
                        height={isMobile ? 205 : 270}
                    />
                </Box>

                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isMobile ? 'center' : 'flex-start',
                        textAlign: isMobile ? 'center' : 'left',
                    }}
                >
                    <Typography
                        sx={{
                            fontSize: '0.88rem',
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                            color: 'var(--color-primary)',
                            mb: 0.5,
                        }}
                    >
                        {mode === 'clock' ? clock.dayStr : `Focus · ${mode} min`}
                    </Typography>

                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.25 }}>
                        <Typography
                            sx={{
                                fontSize: isMobile ? '4.2rem' : '6.2rem',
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
                                    fontSize: isMobile ? '1.25rem' : '1.6rem',
                                    fontWeight: 700,
                                    color: 'var(--color-text-muted)',
                                }}
                            >
                                {clock.ampm}
                            </Typography>
                        )}
                    </Box>

                    {/* Mode switcher & Timer Controls */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            justifyContent: isMobile ? 'center' : 'flex-start',
                            gap: 1,
                            mt: 2.5,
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
                                        borderRadius: '14px',
                                        fontFamily: 'inherit',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        background: active
                                            ? 'var(--color-primary)'
                                            : 'color-mix(in srgb, var(--color-text) 10%, transparent)',
                                        color: active ? 'var(--color-bg)' : 'var(--color-text-muted)',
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
                                        borderRadius: '14px',
                                        fontFamily: 'inherit',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        background: 'var(--color-text)',
                                        color: 'var(--color-bg)',
                                    }}
                                >
                                    {isRunning ? 'Pause' : secondsLeft === 0 ? 'Restart' : 'Start'}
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
                                        borderRadius: '14px',
                                        fontFamily: 'inherit',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        background:
                                            'color-mix(in srgb, var(--color-text) 10%, transparent)',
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
        </Box>,
        document.body
    );
}

function FocusCardBody({ now, onLaunch }) {
    const { isMicro, isStrip, isExpanded, height } = useWidgetSize();
    const clock = formatClock(now);
    const isSingleRow = isMicro || isStrip || (height > 0 && height < 155);

    if (isMicro) {
        return (
            <Box
                onClick={() => onLaunch('clock')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onLaunch('clock')}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 0.25,
                    cursor: 'pointer',
                    userSelect: 'none',
                    textAlign: 'center',
                }}
            >
                <Typography
                    sx={{
                        fontSize: '1.65rem',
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
                    sx={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        color: 'var(--color-primary)',
                        letterSpacing: '0.04em',
                    }}
                >
                    {clock.ampm} · Standby
                </Typography>
            </Box>
        );
    }

    if (isSingleRow) {
        return (
            <Box
                onClick={() => onLaunch('clock')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onLaunch('clock')}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    cursor: 'pointer',
                    userSelect: 'none',
                    px: 0.75,
                }}
            >
                <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.55 }}>
                        <Typography
                            sx={{
                                fontSize: '1.85rem',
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
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: 'var(--color-primary)',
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
                        px: 1.35,
                        py: 0.55,
                        borderRadius: '12px',
                        background: 'color-mix(in srgb, var(--color-primary) 18%, transparent)',
                        color: 'var(--color-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        flexShrink: 0,
                    }}
                >
                    Standby
                </Box>
            </Box>
        );
    }

    return (
        <Box
            onClick={() => onLaunch('clock')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onLaunch('clock')}
            sx={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 1,
                cursor: 'pointer',
                userSelect: 'none',
                px: 0.75,
                py: 0.5,
            }}
        >
            <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <Typography
                    noWrap
                    sx={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        color: 'var(--color-text-muted)',
                        mb: 0.4,
                    }}
                >
                    {clock.dayStr}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.65 }}>
                    <Typography
                        sx={{
                            fontSize: isExpanded ? '3.1rem' : '2.45rem',
                            fontWeight: 800,
                            lineHeight: 0.95,
                            letterSpacing: '-0.04em',
                            color: 'var(--color-text)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {clock.time}
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: isExpanded ? '1.05rem' : '0.88rem',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                        }}
                    >
                        {clock.ampm}
                    </Typography>
                </Box>
            </Box>

            <Box
                onClick={(e) => e.stopPropagation()}
                sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.65 }}
            >
                {[
                    { id: 'clock', label: 'Standby', tint: true },
                    { id: '25', label: '25m', tint: false },
                    { id: '50', label: '50m', tint: false },
                ].map((item) => (
                    <Box
                        key={item.id}
                        component="button"
                        type="button"
                        onClick={() => onLaunch(item.id)}
                        sx={{
                            border: 'none',
                            outline: 'none',
                            cursor: 'pointer',
                            height: '30px',
                            px: 1.35,
                            borderRadius: '12px',
                            fontFamily: 'inherit',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            background: item.tint
                                ? 'color-mix(in srgb, var(--color-primary) 18%, transparent)'
                                : 'color-mix(in srgb, var(--glass-ink) 10%, transparent)',
                            color: item.tint ? 'var(--color-primary)' : 'var(--color-text)',
                            transition: 'transform 0.16s var(--ease-spring)',
                            '&:active': { transform: 'scale(0.94)' },
                        }}
                    >
                        {item.label}
                    </Box>
                ))}
            </Box>
        </Box>
    );
}

export default function FocusWidget() {
    const [now, setNow] = useState(() => new Date());
    const [standbyMode, setStandbyMode] = useState(null);

    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 10000);
        return () => clearInterval(id);
    }, []);

    const handleLaunchStandby = useCallback((initialMode = 'clock') => {
        setStandbyMode(initialMode);
        if (document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(() => {});
        }
    }, []);

    const handleExitStandby = useCallback(() => {
        setStandbyMode(null);
    }, []);

    return (
        <>
            <WidgetBase minRenderWidth={105} minRenderHeight={64}>
                <FocusCardBody now={now} onLaunch={handleLaunchStandby} />
            </WidgetBase>
            {standbyMode && (
                <StandbyOverlay initialMode={standbyMode} onExit={handleExitStandby} />
            )}
        </>
    );
}
