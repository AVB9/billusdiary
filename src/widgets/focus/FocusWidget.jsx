// src/widgets/focus/FocusWidget.jsx
import { memo, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
import { THEME_UPDATED_EVENT } from '@services/userdb';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';
import { getTodayKey } from '@/utils/dates';

const WIDGET_KEY = 'focus';
const DEFAULT_DATA = { totalSeconds: 0, todayKey: '', todaySeconds: 0 };
const MIN_FOCUS_MINS = 1;
const MAX_FOCUS_MINS = 180;
const BASE_PX_PER_MIN = 8.5; // Precision center sensitivity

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

// 120fps Retina <canvas> Zen Dial:
// - ZERO React re-renders & ZERO Emotion CSS-in-JS allocations during drag, flick, or spring snap
// - True sub-pixel anti-aliased rendering of every 1m, 5m, and 10m tick
// - Cylindrical 3D lens projection: optical zoom in center + compressed, tapered fade at both ends
// - EMA velocity tracker, iOS-grade ballistic coasting, magnetic 10m detent spring, and 10m haptics
const ZenInlineDial = memo(function ZenInlineDial({
    minutes,
    visible,
    orientation = 'horizontal',
    isRotated = false,
    length = 264,
    onChange,
}) {
    const isVertical = orientation === 'vertical';
    const widthPx = isVertical ? 58 : length;
    const heightPx = isVertical ? length : 52;

    const canvasRef = useRef(null);
    const visualRef = useRef(minutes);
    const rafRef = useRef(null);
    const onChangeRef = useRef(onChange);
    const lastCommittedRef = useRef(minutes);
    const lastTenMarkRef = useRef(minutes % 10 === 0 ? minutes / 10 : -1);
    const colorsRef = useRef({
        primary: '#a3e635',
        text: '#ffffff',
        muted: 'rgba(255,255,255,0.65)',
        font: 'system-ui, -apple-system, sans-serif',
    });

    const dragRef = useRef({
        active: false,
        lastCoord: 0,
        lastTime: 0,
        emaVelPxPerMs: 0,
        movedDist: 0,
    });

    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    const clampMins = (v) => Math.max(MIN_FOCUS_MINS, Math.min(MAX_FOCUS_MINS, v));

    const readThemeTokens = useCallback(() => {
        if (typeof window === 'undefined') return;
        const styles = getComputedStyle(document.documentElement);
        colorsRef.current = {
            primary: styles.getPropertyValue('--color-primary').trim() || '#a3e635',
            text: styles.getPropertyValue('--color-text').trim() || '#ffffff',
            muted: styles.getPropertyValue('--color-text-muted').trim() || 'rgba(255,255,255,0.65)',
            font: styles.getPropertyValue('--font-main').trim() || 'system-ui, -apple-system, sans-serif',
        };
    }, []);

    // Pure 2D Retina canvas renderer — 0 DOM nodes, 0 style allocations, locked 120fps
    const drawDial = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const targetW = Math.round(widthPx * dpr);
        const targetH = Math.round(heightPx * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, widthPx, heightPx);

        const pos = visualRef.current;
        const { primary, text, muted, font } = colorsRef.current;
        const visibleHalfMins = 22;
        const halfAxis = (isVertical ? heightPx : widthPx) / 2;
        const centerMin = Math.round(pos);
        const startM = Math.max(MIN_FOCUS_MINS, centerMin - visibleHalfMins);
        const endM = Math.min(MAX_FOCUS_MINS, centerMin + visibleHalfMins);

        ctx.lineCap = 'round';
        ctx.textAlign = isVertical ? 'left' : 'center';
        ctx.textBaseline = isVertical ? 'middle' : 'top';

        const spine = 14.5; // Symmetrical centerline so ticks taper cleanly from both ends

        // 1. Draw every 1-minute tick along the cylindrical drum curve with double-ended taper
        for (let m = startM; m <= endM; m += 1) {
            const delta = m - pos;
            const norm = Math.abs(delta) / visibleHalfMins;
            if (norm >= 0.995) continue;

            // Cylindrical drum projection: sin() magnifies center spacing & compresses edges
            const angle = (delta / visibleHalfMins) * (Math.PI * 0.49);
            const axisOffset = Math.sin(angle) * (halfAxis * 0.97);
            const lens = Math.cos(angle); // 1.0 at dead center -> 0.0 at horizon
            const taperCurve = Math.pow(lens, 2.25); // Strong sculptural taper at both ends
            const zoomCurve = Math.pow(lens, 1.55);
            const alpha = Math.pow(lens, 2.05);

            const isTen = m % 10 === 0;
            const isFive = !isTen && m % 5 === 0;
            const centerProximity = Math.max(0, 1 - Math.abs(delta) / 1.35);

            // Symmetrical spindle taper: tall & crisp in center lens, tapering to fine pinpoints at ends
            const baseLen = isTen ? 20 : isFive ? 13.5 : 8;
            const tickLen = Math.max(1.2, baseLen * (0.07 + 0.93 * taperCurve));
            const lineW = (isTen ? 2.0 : isFive ? 1.35 : 0.95) * (0.45 + 0.58 * zoomCurve);

            const tickAlpha = isTen
                ? alpha * 0.94
                : isFive
                  ? alpha * 0.64
                  : alpha * 0.36 * lens;
            if (tickAlpha < 0.015) continue;

            ctx.save();
            ctx.globalAlpha = Math.min(1, tickAlpha + centerProximity * 0.25);
            ctx.strokeStyle = centerProximity > 0.35 ? primary : isTen ? text : muted;
            ctx.lineWidth = lineW;

            if (isVertical) {
                const y = halfAxis + axisOffset;
                const xStart = spine - tickLen / 2;
                ctx.beginPath();
                ctx.moveTo(xStart, y);
                ctx.lineTo(xStart + tickLen, y);
                ctx.stroke();

                if (isTen) {
                    const fontSize = 6.8 + 6.2 * zoomCurve;
                    ctx.font = `${centerProximity > 0.35 ? 800 : 600} ${fontSize.toFixed(2)}px ${font}`;
                    ctx.fillStyle = centerProximity > 0.35 ? primary : muted;
                    ctx.globalAlpha = Math.min(1, alpha * 0.96);
                    ctx.fillText(String(m), 30, y + 0.5);
                }
            } else {
                const x = halfAxis + axisOffset;
                const yStart = spine - tickLen / 2;
                ctx.beginPath();
                ctx.moveTo(x, yStart);
                ctx.lineTo(x, yStart + tickLen);
                ctx.stroke();

                if (isTen) {
                    const fontSize = 6.8 + 6.4 * zoomCurve;
                    ctx.font = `${centerProximity > 0.35 ? 800 : 600} ${fontSize.toFixed(2)}px ${font}`;
                    ctx.fillStyle = centerProximity > 0.35 ? primary : muted;
                    ctx.globalAlpha = Math.min(1, alpha * 0.96);
                    ctx.fillText(String(m), x, 28 + (1 - zoomCurve) * 2.5);
                }
            }
            ctx.restore();
        }

        // 2. Crisp glowing center reticle needle centered on the spindle spine
        ctx.save();
        ctx.strokeStyle = primary;
        ctx.lineWidth = 2.4;
        ctx.shadowColor = primary;
        ctx.shadowBlur = 10;
        ctx.globalAlpha = 0.98;
        ctx.beginPath();
        if (isVertical) {
            ctx.moveTo(spine - 11.5, halfAxis);
            ctx.lineTo(spine + 11.5, halfAxis);
        } else {
            ctx.moveTo(halfAxis, spine - 11.5);
            ctx.lineTo(halfAxis, spine + 11.5);
        }
        ctx.stroke();
        ctx.restore();
    }, [widthPx, heightPx, isVertical]);

    const stopAnimation = useCallback(() => {
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
    }, []);

    useEffect(() => {
        readThemeTokens();
        drawDial();
        const onTheme = () => {
            readThemeTokens();
            drawDial();
        };
        window.addEventListener(THEME_UPDATED_EVENT, onTheme);
        return () => {
            window.removeEventListener(THEME_UPDATED_EVENT, onTheme);
            stopAnimation();
        };
    }, [readThemeTokens, drawDial, stopAnimation]);

    // Sync external minute changes only when not dragging or animating
    useEffect(() => {
        if (!dragRef.current.active && !rafRef.current) {
            visualRef.current = minutes;
            lastCommittedRef.current = minutes;
            drawDial();
        }
    }, [minutes, drawDial]);

    const emitMinute = useCallback((floatVal) => {
        const rounded = Math.round(clampMins(floatVal));
        if (rounded !== lastCommittedRef.current) {
            lastCommittedRef.current = rounded;
            onChangeRef.current?.(rounded);
            if (rounded % 10 === 0) {
                const tenMark = rounded / 10;
                if (tenMark !== lastTenMarkRef.current) {
                    lastTenMarkRef.current = tenMark;
                    if (typeof navigator !== 'undefined' && navigator.vibrate) {
                        navigator.vibrate(14);
                    }
                }
            } else {
                lastTenMarkRef.current = -1;
            }
        }
    }, []);

    // Silky critically-damped spring snap
    const animateSnapTo = useCallback(
        (targetMin) => {
            stopAnimation();
            const target = Math.round(clampMins(targetMin));
            let pos = visualRef.current;
            let vel = 0;
            let lastTime = performance.now();

            const step = (now) => {
                const dt = Math.min(0.032, Math.max(0.002, (now - lastTime) / 1000));
                lastTime = now;
                const force = (target - pos) * 210 - vel * 28;
                vel += force * dt;
                pos += vel * dt;

                if (Math.abs(target - pos) < 0.008 && Math.abs(vel) < 0.03) {
                    pos = target;
                    visualRef.current = pos;
                    drawDial();
                    emitMinute(pos);
                    rafRef.current = null;
                    return;
                }

                visualRef.current = pos;
                drawDial();
                emitMinute(pos);
                rafRef.current = requestAnimationFrame(step);
            };

            rafRef.current = requestAnimationFrame(step);
        },
        [stopAnimation, drawDial, emitMinute]
    );

    // iOS-grade ballistic coasting -> velocity-aware magnetic detent snap
    const startFlickPhysics = useCallback(
        (initialVelMinsPerMs) => {
            stopAnimation();
            let pos = visualRef.current;
            let vel = initialVelMinsPerMs;
            let lastTime = performance.now();

            const pickDetentTarget = (val) => {
                const clamped = clampMins(val);
                const nearestTen = Math.round(clamped / 10) * 10;
                if (
                    nearestTen >= 10 &&
                    nearestTen <= MAX_FOCUS_MINS &&
                    Math.abs(clamped - nearestTen) <= 3.5
                ) {
                    return nearestTen;
                }
                const nearestFive = Math.round(clamped / 5) * 5;
                if (
                    nearestFive >= 5 &&
                    nearestFive <= MAX_FOCUS_MINS &&
                    Math.abs(clamped - nearestFive) <= 1.4
                ) {
                    return nearestFive;
                }
                return Math.round(clamped);
            };

            const step = (now) => {
                const dt = Math.min(32, Math.max(2, now - lastTime));
                lastTime = now;

                pos += vel * dt;
                // Smooth exponential deceleration (~0.9962^ms)
                vel *= Math.pow(0.9962, dt);

                if (pos < MIN_FOCUS_MINS) {
                    pos = MIN_FOCUS_MINS;
                    vel = 0;
                } else if (pos > MAX_FOCUS_MINS) {
                    pos = MAX_FOCUS_MINS;
                    vel = 0;
                }

                visualRef.current = pos;
                drawDial();
                emitMinute(pos);

                if (Math.abs(vel) < 0.0038) {
                    animateSnapTo(pickDetentTarget(pos));
                    return;
                }

                rafRef.current = requestAnimationFrame(step);
            };

            rafRef.current = requestAnimationFrame(step);
        },
        [stopAnimation, drawDial, emitMinute, animateSnapTo]
    );

    const getAxisCoord = (e) => {
        if (isVertical) {
            return isRotated ? -e.clientX : e.clientY;
        }
        return isRotated ? e.clientY : e.clientX;
    };

    const handlePointerDown = (e) => {
        if (!visible) return;
        e.stopPropagation();
        stopAnimation();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const coord = getAxisCoord(e);
        dragRef.current = {
            active: true,
            lastCoord: coord,
            lastTime: performance.now(),
            emaVelPxPerMs: 0,
            movedDist: 0,
        };
    };

    const handlePointerMove = (e) => {
        if (!dragRef.current.active) return;
        e.stopPropagation();
        const coord = getAxisCoord(e);
        const now = performance.now();
        const stepPx = dragRef.current.lastCoord - coord;
        const dt = Math.max(2, now - dragRef.current.lastTime);
        dragRef.current.lastCoord = coord;
        dragRef.current.lastTime = now;
        dragRef.current.movedDist += Math.abs(stepPx);

        // Smooth exponential moving average velocity (eliminates Android touch-sample jitter)
        const instVel = stepPx / dt;
        dragRef.current.emaVelPxPerMs = dragRef.current.emaVelPxPerMs * 0.58 + instVel * 0.42;

        // Progressive speed scaling: slow drag = 1:1 precision, fast drag = silky acceleration
        const speed = Math.abs(dragRef.current.emaVelPxPerMs);
        const accel = 1 + Math.min(2.4, Math.pow(speed * 0.95, 1.4));
        let next = visualRef.current + (stepPx / BASE_PX_PER_MIN) * accel;

        // Soft rubber-band tension past 1m..180m
        if (next < MIN_FOCUS_MINS) {
            next = MIN_FOCUS_MINS + (next - MIN_FOCUS_MINS) * 0.22;
        } else if (next > MAX_FOCUS_MINS) {
            next = MAX_FOCUS_MINS + (next - MAX_FOCUS_MINS) * 0.22;
        }

        visualRef.current = next;
        drawDial();
        emitMinute(next);
    };

    const handlePointerUp = (e) => {
        if (!dragRef.current.active) return;
        e.stopPropagation();
        dragRef.current.active = false;
        e.currentTarget.releasePointerCapture?.(e.pointerId);

        const now = performance.now();
        const idleMs = now - dragRef.current.lastTime;
        const velPxPerMs = idleMs < 65 ? dragRef.current.emaVelPxPerMs : 0;
        const speed = Math.abs(velPxPerMs);

        if (speed > 0.16) {
            // Non-linear flick boost: soft flick glides 5-15m, crisp flick glides 30-70m
            const boosted = Math.sign(velPxPerMs) * (speed * 1.15 + Math.pow(speed, 1.55) * 0.85);
            startFlickPhysics(boosted / BASE_PX_PER_MIN);
        } else {
            // Precision release: exact minute with gentle magnetic pull only right next to a 10m mark
            const clamped = clampMins(visualRef.current);
            const nearestTen = Math.round(clamped / 10) * 10;
            const snapTarget =
                nearestTen >= 10 &&
                nearestTen <= MAX_FOCUS_MINS &&
                Math.abs(clamped - nearestTen) <= 0.65
                    ? nearestTen
                    : Math.round(clamped);
            animateSnapTo(snapTarget);
        }
    };

    const handleWheel = (e) => {
        if (!visible) return;
        e.preventDefault();
        e.stopPropagation();
        const primaryDelta = isVertical
            ? e.deltaY
            : Math.abs(e.deltaX) > Math.abs(e.deltaY)
              ? e.deltaX
              : e.deltaY;
        const step = Math.sign(primaryDelta) * (Math.abs(primaryDelta) > 45 ? 5 : 1);
        animateSnapTo(Math.round(clampMins(visualRef.current + step)));
    };

    const fadeMask = isVertical
        ? 'linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.18) 14%, black 38%, black 62%, rgba(0, 0, 0, 0.18) 86%, transparent 100%)'
        : 'linear-gradient(to right, transparent 0%, rgba(0, 0, 0, 0.18) 14%, black 38%, black 62%, rgba(0, 0, 0, 0.18) 86%, transparent 100%)';

    return (
        <Box
            role="slider"
            aria-label="Focus duration in minutes"
            aria-orientation={orientation}
            aria-valuemin={MIN_FOCUS_MINS}
            aria-valuemax={MAX_FOCUS_MINS}
            aria-valuenow={minutes}
            aria-hidden={!visible}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            sx={{
                position: 'relative',
                width: `${widthPx}px`,
                height: `${heightPx}px`,
                overflow: 'hidden',
                touchAction: 'none',
                cursor: visible ? (isVertical ? 'ns-resize' : 'ew-resize') : 'default',
                userSelect: 'none',
                flexShrink: 0,
                opacity: visible ? 1 : 0,
                pointerEvents: visible ? 'auto' : 'none',
                transition: 'opacity 240ms ease',
                maskImage: fadeMask,
                WebkitMaskImage: fadeMask,
            }}
        >
            <canvas
                ref={canvasRef}
                style={{
                    display: 'block',
                    width: `${widthPx}px`,
                    height: `${heightPx}px`,
                    pointerEvents: 'none',
                }}
            />
        </Box>
    );
});

function FocusOverlay({ initialMode = 'clock', onCommitSeconds, onExit }) {
    const isMobile = useMediaQuery('(max-width: 767px)');
    const [backdropVisible, setBackdropVisible] = useState(false);
    const [stageVisible, setStageVisible] = useState(false);
    const [foliageVisible, setFoliageVisible] = useState(false);
    const [isRotated, setIsRotated] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
    const [now, setNow] = useState(() => new Date());

    // Minimal Clock + Pomodoro state
    const initialMins = initialMode === '50' ? 50 : 25;
    const [isTimerMode, setIsTimerMode] = useState(initialMode !== 'clock');
    const [selectedMinutes, setSelectedMinutes] = useState(initialMins);
    const [totalDuration, setTotalDuration] = useState(initialMins * 60);
    const [secondsLeft, setSecondsLeft] = useState(initialMins * 60);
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

    // Smooth non-abrupt entrance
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

    // Smooth crossfade + foliage glide when toggling portrait <-> landscape (mobile only)
    const handleToggleRotate = useCallback((e) => {
        e?.currentTarget?.blur?.();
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

    // Explicit user-controlled Fullscreen toggle
    const handleToggleFullscreen = useCallback((e) => {
        e?.currentTarget?.blur?.();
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
            const shouldAccumulate = !isTimerMode || isRunning;
            if (shouldAccumulate) {
                unflushedSecondsRef.current += 1;
                if (unflushedSecondsRef.current >= 30) {
                    flushSession();
                }
            }
        }, 1000);
        return () => clearInterval(id);
    }, [isTimerMode, isRunning, flushSession]);

    // Countdown timer
    useEffect(() => {
        if (!isRunning || !isTimerMode) return undefined;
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
    }, [isRunning, isTimerMode]);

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
            if (e.key === 'Escape') handleSmoothExit();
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
    }, [handleSmoothExit, flushSession]);

    const handleDialMinutesChange = useCallback((nextMins) => {
        const clamped = Math.max(MIN_FOCUS_MINS, Math.min(MAX_FOCUS_MINS, Math.round(nextMins)));
        setSelectedMinutes(clamped);
        setTotalDuration(clamped * 60);
        setSecondsLeft(clamped * 60);
    }, []);

    const handleSwitchToPomodoro = (e) => {
        e?.currentTarget?.blur?.();
        setIsTimerMode(true);
        setIsRunning(false);
    };

    const handleSwitchToClock = (e) => {
        e?.currentTarget?.blur?.();
        setIsRunning(false);
        setIsTimerMode(false);
    };

    const handleToggleRun = () => {
        if (!isTimerMode) return;
        if (secondsLeft === 0) {
            setSecondsLeft(totalDuration);
            setIsRunning(true);
            return;
        }
        setIsRunning((r) => !r);
    };

    const handleResetTimer = (e) => {
        e?.currentTarget?.blur?.();
        setIsRunning(false);
        setSecondsLeft(totalDuration);
    };

    const clock = formatClock(now);
    const activeRotation = isMobile && isRotated;
    const isDesktop = !isMobile;
    const progressPct =
        isTimerMode && totalDuration > 0
            ? Math.max(0, Math.min(100, ((totalDuration - secondsLeft) / totalDuration) * 100))
            : 0;

    const supportsFullscreen =
        typeof document !== 'undefined' && Boolean(document.documentElement?.requestFullscreen);

    // Unified whisper-soft inactive pill aesthetic (zero sticky hover on mobile touch)
    const subtlePillBaseSx = {
        border: '1px solid color-mix(in srgb, var(--glass-ink) 13%, transparent)',
        outline: 'none',
        cursor: 'pointer',
        background: 'color-mix(in srgb, var(--glass-ink) 7%, transparent)',
        color: 'var(--color-text-muted)',
        fontFamily: 'inherit',
        transition: 'color 0.18s ease, border-color 0.18s ease, background 0.18s ease, opacity 0.18s ease',
        WebkitTapHighlightColor: 'transparent',
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover': {
                color: 'var(--color-text)',
                borderColor: 'color-mix(in srgb, var(--color-primary) 40%, transparent)',
                background: 'color-mix(in srgb, var(--glass-ink) 11%, transparent)',
            },
        },
        '&:focus-visible': {
            color: 'var(--color-text)',
            borderColor: 'var(--color-primary)',
        },
    };

    const dockIconBtnSx = {
        ...subtlePillBaseSx,
        width: '32px',
        height: '32px',
        borderRadius: '50%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 0,
    };

    const modeSwitchPillSx = {
        ...subtlePillBaseSx,
        px: isDesktop ? 1.85 : 1.45,
        height: isDesktop ? '30px' : '26px',
        borderRadius: 'var(--rad-pill)',
        fontSize: isDesktop ? '0.8rem' : '0.73rem',
        fontWeight: 700,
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
            {/* Rotatable Focus Stage (crossfades smoothly when rotating on mobile) */}
            <Box
                sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    width: activeRotation ? '100dvh' : '100vw',
                    height: activeRotation ? '100vw' : '100dvh',
                    transform: activeRotation
                        ? 'translate(-50%, -50%) rotate(90deg)'
                        : 'translate(-50%, -50%) rotate(0deg)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    p: activeRotation ? 2 : isDesktop ? 4 : 3,
                    pb: activeRotation ? 5.5 : 8,
                    boxSizing: 'border-box',
                    overflow: 'hidden',
                }}
            >
                {/* Botanical Canopy — identical Greetings desktop canopy on desktop & zero-clipping landscape on mobile */}
                <Box
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        width: '100%',
                        pointerEvents: 'none',
                        zIndex: 1,
                        opacity: foliageVisible ? (activeRotation ? 0.84 : 0.92) : 0,
                        transform: foliageVisible ? 'translateY(0)' : 'translateY(-20px)',
                        transition:
                            'opacity 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                >
                    <BotanicalCanopy isDesktop={isDesktop || activeRotation} containerWidth={isMobile} />
                </Box>

                {/* Whisper-soft bottom dock (no Rotate on desktop) */}
                <Box
                    sx={{
                        position: 'absolute',
                        bottom: activeRotation ? '12px' : 'max(20px, env(safe-area-inset-bottom, 20px))',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.85,
                        zIndex: 10,
                        opacity: stageVisible ? 0.68 : 0,
                        transition: 'opacity 220ms ease',
                        '@media (hover: hover) and (pointer: fine)': {
                            '&:hover': { opacity: stageVisible ? 1 : 0 },
                        },
                    }}
                >
                    {isMobile && (
                        <Box
                            component="button"
                            type="button"
                            aria-label={activeRotation ? 'Switch to portrait focus' : 'Rotate focus horizontal'}
                            title={activeRotation ? 'Portrait' : 'Rotate horizontal'}
                            onClick={handleToggleRotate}
                            sx={{
                                ...dockIconBtnSx,
                                color: activeRotation
                                    ? 'var(--color-primary)'
                                    : 'var(--color-text-muted)',
                            }}
                        >
                            <svg
                                width="14"
                                height="14"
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
                    )}

                    <Box
                        component="button"
                        type="button"
                        onClick={handleSmoothExit}
                        sx={{
                            ...subtlePillBaseSx,
                            height: '32px',
                            borderRadius: 'var(--rad-pill)',
                            px: 1.8,
                            fontSize: '0.75rem',
                            fontWeight: 700,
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
                                    width="14"
                                    height="14"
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
                                    width="14"
                                    height="14"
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

                {/* Main Focus Stage:
                    - Desktop: Centered Cat on top + expansive full-canvas Clock/Timer + horizontal faded dial below
                    - Mobile Portrait: Centered Cat on top + centered Clock/Timer + horizontal faded dial below
                    - Mobile Landscape (Rotated): Cat on left, Clock/Timer dead-level with Cat, vertical faded dial beside time on right */}
                <Box
                    sx={{
                        position: 'relative',
                        zIndex: 2,
                        display: 'flex',
                        flexDirection: activeRotation ? 'row' : 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: activeRotation ? 2.5 : isDesktop ? 1.5 : 2,
                        width: '100%',
                        maxWidth: activeRotation ? '760px' : isDesktop ? '920px' : '420px',
                        pt: activeRotation ? 1.5 : isDesktop ? 3 : 0,
                        opacity: stageVisible ? 1 : 0,
                        transform: stageVisible ? 'scale(1)' : 'scale(0.96)',
                        transition:
                            'opacity 260ms cubic-bezier(0.22, 1, 0.36, 1), transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                >
                    {/* Cat + Floating Bouquet */}
                    <Box
                        sx={{
                            position: 'relative',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            pt: activeRotation ? 1 : isDesktop ? 2.5 : 2,
                        }}
                    >
                        <FloatingBouquet
                            width={activeRotation ? 76 : isDesktop ? 108 : 94}
                            height={activeRotation ? 76 : isDesktop ? 108 : 94}
                            style={{
                                position: 'absolute',
                                top: activeRotation ? '-4px' : isDesktop ? '-10px' : '-20px',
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
                                width={activeRotation ? 210 : isDesktop ? 300 : 245}
                                height={activeRotation ? 162 : isDesktop ? 232 : 190}
                            />
                        </Box>
                    </Box>

                    {/* Clock / Timer Block (Dead-level with Cat in mobile landscape; centered & expansive on desktop) */}
                    <Box
                        sx={{
                            width: activeRotation ? '248px' : isDesktop ? '100%' : '300px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            alignItems: 'center',
                            textAlign: 'center',
                            flexShrink: 0,
                        }}
                    >
                        {/* Fixed-height eyebrow slot (always shows live time in Pomodoro mode) */}
                        <Typography
                            noWrap
                            sx={{
                                height: isDesktop ? '22px' : '18px',
                                lineHeight: isDesktop ? '22px' : '18px',
                                fontSize: activeRotation
                                    ? '0.72rem'
                                    : isDesktop
                                      ? '0.88rem'
                                      : '0.78rem',
                                fontWeight: 700,
                                letterSpacing: '0.1em',
                                textTransform: 'uppercase',
                                color: 'var(--color-primary)',
                                mb: isDesktop ? 0.65 : 0.4,
                                opacity: 0.9,
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {!isTimerMode
                                ? clock.dayStr
                                : isRunning
                                  ? `${clock.time} ${clock.ampm} · Focusing`
                                  : secondsLeft === 0
                                    ? `${clock.time} ${clock.ampm} · Complete`
                                    : `${clock.time} ${clock.ampm} · Tap time to start`}
                        </Typography>

                        {/* Fixed-height hero digits (strictly centered horizontally) */}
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
                                height: activeRotation ? '68px' : isDesktop ? '114px' : '72px',
                                display: 'flex',
                                alignItems: 'baseline',
                                justifyContent: 'center',
                                gap: isDesktop ? 1.25 : 0.9,
                                cursor: isTimerMode ? 'pointer' : 'default',
                                WebkitTapHighlightColor: 'transparent',
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: activeRotation
                                        ? '3.95rem'
                                        : isDesktop
                                          ? 'clamp(5.2rem, 10vw, 7.6rem)'
                                          : '4.15rem',
                                    fontWeight: 800,
                                    lineHeight: 0.94,
                                    letterSpacing: '-0.045em',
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
                                        fontSize: activeRotation
                                            ? '1.08rem'
                                            : isDesktop
                                              ? '1.65rem'
                                              : '1.08rem',
                                        fontWeight: 700,
                                        color: 'var(--color-text-muted)',
                                    }}
                                >
                                    {clock.ampm}
                                </Typography>
                            )}
                        </Box>

                        {/* Progress hairline (invisible in clock mode, reserves exact 3px) */}
                        <Box
                            sx={{
                                width: activeRotation ? '186px' : isDesktop ? '320px' : '220px',
                                height: '3px',
                                mt: isDesktop ? 1.25 : 0.9,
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

                        {/* Generous breathing gap between progress bar and Clock / Pomodoro / Reset pills */}
                        <Box
                            sx={{
                                height: isDesktop ? '32px' : '28px',
                                mt: isDesktop ? 2 : 1.6,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 0.75,
                                opacity: isTimerMode && isRunning ? 0.5 : 0.68,
                                transition: 'opacity 0.2s ease',
                                '@media (hover: hover) and (pointer: fine)': {
                                    '&:hover': { opacity: 1 },
                                },
                            }}
                        >
                            {!isTimerMode ? (
                                <Box
                                    component="button"
                                    type="button"
                                    onClick={handleSwitchToPomodoro}
                                    sx={modeSwitchPillSx}
                                >
                                    Pomodoro
                                </Box>
                            ) : (
                                <>
                                    <Box
                                        component="button"
                                        type="button"
                                        onClick={handleSwitchToClock}
                                        sx={modeSwitchPillSx}
                                    >
                                        Clock
                                    </Box>
                                    {(isRunning || secondsLeft !== totalDuration) && (
                                        <Box
                                            component="button"
                                            type="button"
                                            onClick={handleResetTimer}
                                            sx={{
                                                border: 'none',
                                                outline: 'none',
                                                cursor: 'pointer',
                                                px: 1.1,
                                                height: isDesktop ? '30px' : '26px',
                                                borderRadius: 'var(--rad-pill)',
                                                background: 'transparent',
                                                color: 'var(--color-text-muted)',
                                                fontFamily: 'inherit',
                                                fontSize: isDesktop ? '0.78rem' : '0.72rem',
                                                fontWeight: 700,
                                                WebkitTapHighlightColor: 'transparent',
                                                '@media (hover: hover) and (pointer: fine)': {
                                                    '&:hover': { color: 'var(--color-text)' },
                                                },
                                            }}
                                        >
                                            Reset
                                        </Box>
                                    )}
                                </>
                            )}
                        </Box>

                        {/* Horizontal faded dial below pills for Desktop & Mobile Portrait (zero shift) */}
                        {!activeRotation && (
                            <Box sx={{ mt: isDesktop ? 1.5 : 1.25 }}>
                                <ZenInlineDial
                                    minutes={selectedMinutes}
                                    visible={isTimerMode && !isRunning}
                                    orientation="horizontal"
                                    isRotated={false}
                                    length={isDesktop ? 380 : 264}
                                    onChange={handleDialMinutesChange}
                                />
                            </Box>
                        )}
                    </Box>

                    {/* Mobile Landscape ONLY: Vertical heavily-faded dial beside the time (keeps time dead-level with Cat) */}
                    {activeRotation && (
                        <Box
                            sx={{
                                width: '54px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                            }}
                        >
                            <ZenInlineDial
                                minutes={selectedMinutes}
                                visible={isTimerMode && !isRunning}
                                orientation="vertical"
                                isRotated
                                length={192}
                                onChange={handleDialMinutesChange}
                            />
                        </Box>
                    )}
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
                    sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.65 }}
                >
                    <Box
                        component="button"
                        type="button"
                        onClick={() => onLaunch('clock')}
                        sx={{
                            border: 'none',
                            outline: 'none',
                            cursor: 'pointer',
                            height: '30px',
                            px: 1.75,
                            borderRadius: 'var(--rad-pill)',
                            fontFamily: 'inherit',
                            fontSize: '0.76rem',
                            fontWeight: 800,
                            background: 'var(--color-primary)',
                            color: 'var(--color-bg)',
                        }}
                    >
                        Start Focus
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                        {['25', '50'].map((mins) => (
                            <Box
                                key={mins}
                                component="button"
                                type="button"
                                onClick={() => onLaunch(mins)}
                                sx={{
                                    border: '1px solid color-mix(in srgb, var(--glass-ink) 14%, transparent)',
                                    outline: 'none',
                                    cursor: 'pointer',
                                    height: '26px',
                                    px: 1.25,
                                    borderRadius: 'var(--rad-pill)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.72rem',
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
            <WidgetBase noPadding>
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
