// src/widgets/habits/HabitsWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import SystemModal from '@modals/SystemModal';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';
import { getDateKey, getTodayKey } from '@/utils/dates';

const WIDGET_KEY = 'habits';
const DEFAULT_DATA = { habits: [] };

function computeStreak(history = {}, todayKey) {
    if (!history || typeof history !== 'object') return 0;
    let streak = 0;
    const cursor = new Date();
    // If today isn't checked yet, start counting from yesterday so active streaks don't look broken mid-day
    if (!history[todayKey]) {
        cursor.setDate(cursor.getDate() - 1);
    }
    for (let i = 0; i < 365; i += 1) {
        const key = getDateKey(cursor);
        if (history[key]) {
            streak += 1;
            cursor.setDate(cursor.getDate() - 1);
        } else {
            break;
        }
    }
    return streak;
}

export default function HabitsWidget() {
    const { uid } = useContext(UserDataContext);
    const todayKey = getTodayKey();
    const [habits, setHabits] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [draftName, setDraftName] = useState('');
    const [toast, setToast] = useState('');

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            if (Array.isArray(next?.habits)) {
                setHabits(next.habits);
            }
        });
        return () => unsub?.();
    }, [uid]);

    const showToast = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1500);
    }, []);

    const persist = useCallback(
        async (nextHabits) => {
            setHabits(nextHabits);
            try {
                await saveWidgetDoc(uid, WIDGET_KEY, { habits: nextHabits });
            } catch {
                showToast('Saved locally');
            }
        },
        [uid, showToast]
    );

    const handleToggleHabit = useCallback(
        (habitId) => {
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(12);
            }
            const nextHabits = habits.map((h) => {
                if (h.id !== habitId) return h;
                const nextHistory = { ...(h.history || {}) };
                if (nextHistory[todayKey]) {
                    delete nextHistory[todayKey];
                } else {
                    nextHistory[todayKey] = true;
                }
                return { ...h, history: nextHistory };
            });
            persist(nextHabits);
        },
        [habits, todayKey, persist]
    );

    const handleAddHabit = () => {
        const name = draftName.trim();
        if (!name) return;
        const newHabit = {
            id: `habit-${Date.now()}`,
            name,
            history: {},
        };
        persist([...habits, newHabit]);
        setDraftName('');
        showToast('Habit added');
    };

    const handleDeleteHabit = (habitId) => {
        persist(habits.filter((h) => h.id !== habitId));
    };

    const doneCount = useMemo(
        () => habits.filter((h) => Boolean(h.history?.[todayKey])).length,
        [habits, todayKey]
    );

    return (
        <>
            <WidgetBase toastMessage={toast}>
                <Box
                    sx={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        minHeight: 0,
                        gap: 0.9,
                    }}
                >
                    {/* Minimal top bar */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            minHeight: '28px',
                            flexShrink: 0,
                            gap: 1,
                        }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, minWidth: 0 }}>
                            <Typography
                                sx={{
                                    fontSize: '0.84rem',
                                    fontWeight: 700,
                                    color: 'var(--color-text-muted)',
                                    letterSpacing: '-0.01em',
                                    pl: 0.25,
                                }}
                            >
                                Habits
                            </Typography>
                            {habits.length > 0 && (
                                <Typography
                                    sx={{
                                        fontSize: '0.74rem',
                                        fontWeight: 700,
                                        color:
                                            doneCount === habits.length
                                                ? 'var(--color-primary)'
                                                : 'var(--color-text-muted)',
                                        fontVariantNumeric: 'tabular-nums',
                                    }}
                                >
                                    {doneCount}/{habits.length}
                                </Typography>
                            )}
                        </Box>

                        <Box
                            component="button"
                            type="button"
                            onClick={() => setIsModalOpen(true)}
                            aria-label="Manage habits"
                            sx={{
                                border: 'none',
                                outline: 'none',
                                cursor: 'pointer',
                                px: 1.25,
                                py: 0.4,
                                borderRadius: '14px',
                                background: 'color-mix(in srgb, var(--color-primary) 18%, transparent)',
                                color: 'var(--color-primary)',
                                fontFamily: 'inherit',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                lineHeight: 1.2,
                                transition: 'transform 0.15s ease, background 0.15s ease',
                                '&:active': { transform: 'scale(0.94)' },
                            }}
                        >
                            + Add
                        </Box>
                    </Box>

                    {/* Habit rows */}
                    {habits.length === 0 ? (
                        <Box
                            onClick={() => setIsModalOpen(true)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) =>
                                (e.key === 'Enter' || e.key === ' ') && setIsModalOpen(true)
                            }
                            sx={{
                                flex: 1,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                userSelect: 'none',
                                textAlign: 'center',
                                gap: 0.3,
                            }}
                        >
                            <Typography
                                sx={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--color-text)' }}
                            >
                                No habits yet
                            </Typography>
                            <Typography sx={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
                                Tap to add a daily check-in
                            </Typography>
                        </Box>
                    ) : (
                        <Stack
                            spacing={0.7}
                            sx={{
                                flex: 1,
                                minHeight: 0,
                                overflowY: 'auto',
                                pr: 0.25,
                            }}
                        >
                            {habits.map((habit) => {
                                const isDone = Boolean(habit.history?.[todayKey]);
                                const streak = computeStreak(habit.history, todayKey);
                                return (
                                    <Box
                                        key={habit.id}
                                        onClick={() => handleToggleHabit(habit.id)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) =>
                                            (e.key === 'Enter' || e.key === ' ') &&
                                            handleToggleHabit(habit.id)
                                        }
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 1,
                                            px: 1.15,
                                            py: 0.85,
                                            borderRadius: '14px',
                                            cursor: 'pointer',
                                            userSelect: 'none',
                                            background: isDone
                                                ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                                                : 'color-mix(in srgb, var(--color-text) 6%, transparent)',
                                            transition: 'background 0.2s ease, transform 0.14s ease',
                                            '&:active': { transform: 'scale(0.98)' },
                                        }}
                                    >
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 0.9,
                                                minWidth: 0,
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    width: 20,
                                                    height: 20,
                                                    borderRadius: '50%',
                                                    flexShrink: 0,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    background: isDone
                                                        ? 'var(--color-primary)'
                                                        : 'transparent',
                                                    border: isDone
                                                        ? '1.5px solid var(--color-primary)'
                                                        : '1.5px solid color-mix(in srgb, var(--color-text) 32%, transparent)',
                                                    transition: 'all 0.2s ease',
                                                }}
                                            >
                                                {isDone && (
                                                    <svg
                                                        width="11"
                                                        height="11"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="var(--color-bg)"
                                                        strokeWidth="3.2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    >
                                                        <polyline points="20 6 9 17 4 12" />
                                                    </svg>
                                                )}
                                            </Box>
                                            <Typography
                                                noWrap
                                                sx={{
                                                    fontSize: '0.84rem',
                                                    fontWeight: 600,
                                                    color: 'var(--color-text)',
                                                    opacity: isDone ? 0.72 : 1,
                                                    textDecoration: isDone ? 'line-through' : 'none',
                                                }}
                                            >
                                                {habit.name}
                                            </Typography>
                                        </Box>

                                        {streak > 0 && (
                                            <Typography
                                                sx={{
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    color: isDone
                                                        ? 'var(--color-primary)'
                                                        : 'var(--color-text-muted)',
                                                    fontVariantNumeric: 'tabular-nums',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                {streak}d
                                            </Typography>
                                        )}
                                    </Box>
                                );
                            })}
                        </Stack>
                    )}
                </Box>
            </WidgetBase>

            <SystemModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title="Daily Habits"
                subtitle="Simple daily check-ins with automatic streaks"
                onConfirm={draftName.trim() ? handleAddHabit : () => setIsModalOpen(false)}
                confirmText={draftName.trim() ? 'Add Habit' : 'Done'}
                cancelText="Close"
            >
                <Stack spacing={2}>
                    <input
                        type="text"
                        placeholder="New habit (e.g. Drink water, Read 20m)"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && draftName.trim()) {
                                e.preventDefault();
                                handleAddHabit();
                            }
                        }}
                        maxLength={48}
                        style={{
                            width: '100%',
                            padding: '11px 14px',
                            borderRadius: 'var(--rad-md)',
                            border: '1px solid var(--color-glass-border)',
                            background: 'color-mix(in srgb, var(--color-bg) 55%, transparent)',
                            color: 'var(--color-text)',
                            fontSize: '0.92rem',
                            outline: 'none',
                        }}
                    />

                    {habits.length > 0 && (
                        <Stack spacing={0.85}>
                            {habits.map((h) => {
                                const streak = computeStreak(h.history, todayKey);
                                return (
                                    <Box
                                        key={h.id}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 1,
                                            px: 1.4,
                                            py: 1,
                                            borderRadius: 'var(--rad-md)',
                                            border: '1px solid var(--color-glass-border)',
                                            background: 'color-mix(in srgb, var(--color-bg) 42%, transparent)',
                                        }}
                                    >
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography
                                                noWrap
                                                sx={{
                                                    fontSize: '0.88rem',
                                                    fontWeight: 700,
                                                    color: 'var(--color-text)',
                                                }}
                                            >
                                                {h.name}
                                            </Typography>
                                            <Typography
                                                sx={{ fontSize: '0.73rem', color: 'var(--color-text-muted)' }}
                                            >
                                                {streak > 0 ? `${streak}-day streak` : 'No active streak'}
                                            </Typography>
                                        </Box>
                                        <Button
                                            size="small"
                                            onClick={() => handleDeleteHabit(h.id)}
                                            sx={{
                                                minWidth: 0,
                                                px: 1.1,
                                                color: 'var(--color-text-muted)',
                                                fontSize: '0.74rem',
                                                fontWeight: 700,
                                                textTransform: 'none',
                                                borderRadius: 'var(--rad-pill)',
                                            }}
                                        >
                                            Remove
                                        </Button>
                                    </Box>
                                );
                            })}
                        </Stack>
                    )}
                </Stack>
            </SystemModal>
        </>
    );
}
