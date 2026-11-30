// src/tabs/planner/PlannerMobile.jsx
import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import { WEEKDAY_LABELS } from '@tabs/planner/plannerUtils';

export default function PlannerMobile({
    monthData,
    selectedDateKey,
    justCompletedDateKey,
    isActive,
    isSheetOpen,
    onSelectDay,
    onOpenEditor,
    onToggleComplete,
    onStepMonth,
    onReturnToday,
}) {
    const sliderRef = useRef(null);
    const hasInitialScrolledRef = useRef(false);
    const calSwipeStartRef = useRef(null);
    const cardGestureRef = useRef({
        startX: 0,
        startY: 0,
        startTime: 0,
        holdTimer: null,
        isLongPress: false,
    });

    const [isTodayVisible, setIsTodayVisible] = useState(true);
    const onSelectDayRef = useRef(onSelectDay);
    const lastCenteredKeyRef = useRef(selectedDateKey);

    useEffect(() => {
        onSelectDayRef.current = onSelectDay;
        lastCenteredKeyRef.current = selectedDateKey;
    });

    // Center Today's card cleanly on first open of Planner
    useEffect(() => {
        if (!isActive || hasInitialScrolledRef.current || !monthData.isCurrentMonth) return;
        hasInitialScrolledRef.current = true;
        requestAnimationFrame(() => {
            const todayCard = document.getElementById(`planner-card-${monthData.todayKey}`);
            todayCard?.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'center' });
        });
    }, [isActive, monthData.isCurrentMonth, monthData.todayKey]);

    // Live-sync Mini Calendar focus ring to whichever daily card is centered in the slider
    useEffect(() => {
        const sliderEl = sliderRef.current;
        if (!sliderEl) return undefined;

        let rafId = null;
        const syncCenteredDay = () => {
            rafId = null;
            const sliderRect = sliderEl.getBoundingClientRect();
            const centerX = sliderRect.left + sliderRect.width / 2;
            const cards = sliderEl.querySelectorAll('[data-planner-card-key]');

            let closestKey = null;
            let minDist = Infinity;
            cards.forEach((card) => {
                const rect = card.getBoundingClientRect();
                const dist = Math.abs(rect.left + rect.width / 2 - centerX);
                if (dist < minDist) {
                    minDist = dist;
                    closestKey = card.getAttribute('data-planner-card-key');
                }
            });

            if (closestKey && closestKey !== lastCenteredKeyRef.current) {
                lastCenteredKeyRef.current = closestKey;
                onSelectDayRef.current?.(closestKey);
            }
        };

        const handleScroll = () => {
            if (rafId !== null) return;
            rafId = requestAnimationFrame(syncCenteredDay);
        };

        sliderEl.addEventListener('scroll', handleScroll, { passive: true });
        return () => {
            sliderEl.removeEventListener('scroll', handleScroll);
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, [monthData.year, monthData.month]);

    // Observe whether Today's card is visible ONLY while Planner is active (prevents display:none flash!)
    useEffect(() => {
        if (!isActive || !monthData.isCurrentMonth) return undefined;
        const sliderEl = sliderRef.current;
        const todayCard = document.getElementById(`planner-card-${monthData.todayKey}`);
        if (!sliderEl || !todayCard) return undefined;

        let armed = false;
        const armTimer = setTimeout(() => {
            armed = true;
        }, 120);

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = Boolean(entries[0]?.isIntersecting);
                if (!armed && !visible) return;
                setIsTodayVisible(visible);
            },
            { root: sliderEl, threshold: 0.2 }
        );
        observer.observe(todayCard);
        return () => {
            clearTimeout(armTimer);
            observer.disconnect();
        };
    }, [isActive, monthData.isCurrentMonth, monthData.todayKey, monthData.year, monthData.month]);

    useEffect(() => {
        const gesture = cardGestureRef.current;
        return () => clearTimeout(gesture.holdTimer);
    }, []);

    const showReturnToday = isActive && (!monthData.isCurrentMonth || !isTodayVisible);

    const handleCalTouchStart = (e) => {
        const touch = e.touches?.[0];
        if (!touch) return;
        calSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
    };

    const handleCalTouchEnd = (e) => {
        const start = calSwipeStartRef.current;
        calSwipeStartRef.current = null;
        if (!start) return;
        const touch = e.changedTouches?.[0];
        if (!touch) return;

        const diffX = start.x - touch.clientX;
        const diffY = Math.abs(start.y - touch.clientY);
        if (Math.abs(diffX) > 42 && Math.abs(diffX) > diffY * 1.2) {
            onStepMonth?.(diffX > 0 ? 1 : -1);
        }
    };

    const handleCalendarDayClick = (day) => {
        onSelectDay?.(day.dateKey);
        document
            .getElementById(`planner-card-${day.dateKey}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        onOpenEditor?.(day.dateKey, day.dateObj);
    };

    const handleCardTouchStart = (e, day) => {
        const touch = e.touches?.[0];
        if (!touch) return;

        const g = cardGestureRef.current;
        clearTimeout(g.holdTimer);
        g.startX = touch.clientX;
        g.startY = touch.clientY;
        g.startTime = e.timeStamp;
        g.isLongPress = false;

        if (day.hasTask) {
            g.holdTimer = setTimeout(() => {
                g.isLongPress = true;
                if (navigator.vibrate) navigator.vibrate(45);
                onSelectDay?.(day.dateKey);
                onOpenEditor?.(day.dateKey, day.dateObj);
            }, 380);
        }
    };

    const handleCardTouchMove = (e) => {
        const touch = e.touches?.[0];
        if (!touch) return;
        const g = cardGestureRef.current;
        if (Math.abs(touch.clientX - g.startX) > 10 || Math.abs(touch.clientY - g.startY) > 10) {
            clearTimeout(g.holdTimer);
        }
    };

    const handleCardTouchEnd = (e, day) => {
        const g = cardGestureRef.current;
        clearTimeout(g.holdTimer);
        if (g.isLongPress) return;

        const touch = e.changedTouches?.[0];
        if (!touch) return;

        const diffX = touch.clientX - g.startX;
        const diffY = touch.clientY - g.startY;
        const duration = e.timeStamp - g.startTime;

        // Swipe up on a card -> open target editor bottom sheet (exact GOS-CodeBase)
        if (duration < 420 && diffY < -40 && Math.abs(diffY) > Math.abs(diffX)) {
            onSelectDay?.(day.dateKey);
            onOpenEditor?.(day.dateKey, day.dateObj);
            return;
        }

        // Single tap -> toggle completion if planned, otherwise open editor
        if (duration < 420 && Math.abs(diffX) < 15 && Math.abs(diffY) < 15) {
            e.preventDefault();
            onSelectDay?.(day.dateKey);
            if (day.hasTask) {
                onToggleComplete?.(day.dateKey);
            } else {
                onOpenEditor?.(day.dateKey, day.dateObj);
            }
        }
    };

    const handleCardClick = (e, day) => {
        // Mouse fallback for narrow desktop viewports
        if (e.nativeEvent?.pointerType === 'touch') return;
        onSelectDay?.(day.dateKey);
        if (day.hasTask) {
            onToggleComplete?.(day.dateKey);
        } else {
            onOpenEditor?.(day.dateKey, day.dateObj);
        }
    };

    const handleReturnTodayClick = () => {
        if (navigator.vibrate) navigator.vibrate(35);
        onReturnToday?.();
        setTimeout(() => {
            document
                .getElementById(`planner-card-${monthData.todayKey}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }, 60);
    };

    const emptySpacers = Array.from({ length: Math.max(0, monthData.startDay - 1) });

    return (
        <Stack spacing={1.75}>
            {/* 1. MINI CALENDAR GLASS PANEL */}
            <GlassPanel
                onTouchStart={handleCalTouchStart}
                onTouchEnd={handleCalTouchEnd}
                sx={{
                    p: '15px',
                    borderRadius: 'var(--rad-lg)',
                    touchAction: 'pan-y',
                }}
            >
                <Box className="cal-header">
                    {WEEKDAY_LABELS.map((d) => (
                        <span key={d}>{d}</span>
                    ))}
                </Box>

                <Box className="cal-grid">
                    {emptySpacers.map((_, i) => (
                        <div key={`empty-${i}`} className="cal-day empty" />
                    ))}

                    {monthData.days.map((day) => {
                        const classes = [
                            'cal-day',
                            day.isToday ? 'today' : '',
                            day.dateKey === selectedDateKey ? 'selected' : '',
                            day.isCompleted ? 'completed' : '',
                            day.isOverdue ? 'overdue' : '',
                            day.hasTask ? (day.isFuture ? 'future-task' : 'has-task') : '',
                        ]
                            .filter(Boolean)
                            .join(' ');

                        return (
                            <Box
                                key={day.dateKey}
                                component="button"
                                type="button"
                                className={classes}
                                onClick={() => handleCalendarDayClick(day)}
                                sx={{
                                    background: 'transparent',
                                    fontFamily: 'inherit',
                                    p: 0,
                                }}
                            >
                                {day.dayNum}
                            </Box>
                        );
                    })}
                </Box>
            </GlassPanel>

            {/* 2. HORIZONTAL SNAP DAILY TARGET SLIDER */}
            <Box className="slider-wrapper">
                <Box
                    ref={sliderRef}
                    className={`daily-slider-container ${isSheetOpen ? 'hidden' : ''}`}
                    sx={{ touchAction: 'pan-x' }}
                >
                    {monthData.days.map((day) => {
                        const cardClasses = [
                            'daily-card',
                            day.isCompleted ? 'completed' : '',
                            day.dateKey === justCompletedDateKey ? 'just-completed' : '',
                            day.isOverdue ? 'overdue' : '',
                            day.isToday ? 'today' : '',
                        ]
                            .filter(Boolean)
                            .join(' ');

                        return (
                            <Box
                                key={day.dateKey}
                                id={`planner-card-${day.dateKey}`}
                                data-planner-card-key={day.dateKey}
                                className={cardClasses}
                                onTouchStart={(e) => handleCardTouchStart(e, day)}
                                onTouchMove={handleCardTouchMove}
                                onTouchEnd={(e) => handleCardTouchEnd(e, day)}
                                onClick={(e) => handleCardClick(e, day)}
                                onContextMenu={(e) => e.preventDefault()}
                                sx={{
                                    background: 'var(--color-glass-bg)',
                                    backdropFilter: 'var(--blur-glass)',
                                    WebkitBackdropFilter: 'var(--blur-glass)',
                                    touchAction: 'pan-x',
                                }}
                            >
                                <div className="daily-card-date">
                                    <span className="daily-card-day">{day.dayShortName}</span>
                                    <span className="daily-card-num">{day.dayNum}</span>
                                </div>

                                <div className="daily-card-content">
                                    {day.hasTask ? (
                                        day.subject ? (
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '8px',
                                                }}
                                            >
                                                <span
                                                    className="subject-tag"
                                                    style={{
                                                        backgroundColor: `color-mix(in srgb, ${day.subject.color} 20%, var(--color-surface))`,
                                                        color: day.subject.color,
                                                        borderColor: day.subject.color,
                                                    }}
                                                >
                                                    {day.subject.name}
                                                </span>
                                                <span className="daily-card-topic">
                                                    {day.taskTopic}
                                                </span>
                                            </Box>
                                        ) : (
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    justifyContent: 'center',
                                                    height: '100%',
                                                }}
                                            >
                                                <Typography
                                                    className="daily-card-topic"
                                                    sx={{
                                                        fontSize: '1.08rem',
                                                        fontWeight: 600,
                                                        lineHeight: 1.4,
                                                    }}
                                                >
                                                    {day.taskTopic}
                                                </Typography>
                                            </Box>
                                        )
                                    ) : (
                                        <span className="empty-task-text">
                                            Scratch to plan this day
                                        </span>
                                    )}
                                </div>
                            </Box>
                        );
                    })}
                </Box>
            </Box>

            {/* 3. RETURN TO TODAY PILL */}
            <Box className="today-btn-wrapper">
                <button
                    type="button"
                    className={`return-today-btn ${showReturnToday ? '' : 'hidden'}`}
                    onClick={handleReturnTodayClick}
                >
                    Return to Today
                </button>
            </Box>
        </Stack>
    );
}
