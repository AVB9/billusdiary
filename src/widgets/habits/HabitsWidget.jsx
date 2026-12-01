// src/widgets/habits/HabitsWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import { PillButton } from '@ui/Button';
import GlassInput from '@ui/GlassInput';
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

function HabitsBody({ habits, doneCount, todayKey, onToggle, onOpenModal }) {
    const { isMicro, isStrip, height } = useWidgetSize();
    const isSingleRow = isMicro || isStrip || (height > 0 && height < 155);

    if (habits.length === 0) {
        return (
            <Box
                onClick={onOpenModal}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenModal()}
                sx={{
                    width: '100%',
                    height: '100%',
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
                <Typography sx={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--color-text)' }}>
                    No habits yet
                </Typography>
                <Typography sx={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
                    Tap to add a daily check-in
                </Typography>
            </Box>
        );
    }

    if (isSingleRow) {
        return (
            <Box
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    minWidth: 0,
                }}
            >
                <Box
                    onClick={onOpenModal}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenModal()}
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        flexShrink: 0,
                        cursor: 'pointer',
                        pr: 0.5,
                    }}
                >
                    <Typography
                        sx={{
                            fontSize: '1.18rem',
                            fontWeight: 800,
                            lineHeight: 1,
                            color:
                                doneCount === habits.length
                                    ? 'var(--color-primary)'
                                    : 'var(--color-text)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {doneCount}/{habits.length}
                    </Typography>
                    <Typography
                        sx={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--color-text-muted)' }}
                    >
                        Habits
                    </Typography>
                </Box>

                <Box
                    className="billu-scroll-x"
                    sx={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.75,
                    }}
                >
                    {habits.map((habit) => {
                        const isDone = Boolean(habit.history?.[todayKey]);
                        return (
                            <PillButton
                                key={habit.id}
                                variant={isDone ? 'tint' : 'neutral'}
                                size="sm"
                                onClick={() => onToggle(habit.id)}
                            >
                                {isDone ? '✓ ' : ''}
                                {habit.name}
                            </PillButton>
                        );
                    })}
                </Box>
            </Box>
        );
    }

    return (
        <Box
            sx={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                minHeight: 0,
                gap: 0.75,
            }}
        >
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: '30px',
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
                </Box>

                <PillButton
                    variant="tint"
                    size="sm"
                    onClick={onOpenModal}
                    aria-label="Manage habits"
                >
                    + Add
                </PillButton>
            </Box>

            <Stack
                spacing={0.7}
                className="billu-scroll"
                sx={{
                    flex: 1,
                    minHeight: 0,
                    pr: 0.25,
                    overscrollBehaviorY: 'auto !important',
                    touchAction: 'auto !important',
                }}
            >
                {habits.map((habit) => {
                    const isDone = Boolean(habit.history?.[todayKey]);
                    const streak = computeStreak(habit.history, todayKey);
                    return (
                        <Box
                            key={habit.id}
                            onClick={() => onToggle(habit.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) =>
                                (e.key === 'Enter' || e.key === ' ') && onToggle(habit.id)
                            }
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 1,
                                px: 1.15,
                                py: 0.85,
                                borderRadius: 'var(--rad-inner, 14px)',
                                cursor: 'pointer',
                                userSelect: 'none',
                                background: isDone
                                    ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                                    : 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                                transition: 'background 0.2s ease, transform 0.14s ease',
                                '&:active': { transform: 'scale(0.98)' },
                            }}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9, minWidth: 0 }}>
                                <Box
                                    sx={{
                                        width: 20,
                                        height: 20,
                                        borderRadius: '50%',
                                        flexShrink: 0,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        background: isDone ? 'var(--color-primary)' : 'transparent',
                                        border: isDone
                                            ? '1.5px solid var(--color-primary)'
                                            : '1.5px solid color-mix(in srgb, var(--glass-ink) 32%, transparent)',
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
        </Box>
    );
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
                if (nextHistory[todayKey]) delete nextHistory[todayKey];
                else nextHistory[todayKey] = true;
                return { ...h, history: nextHistory };
            });
            persist(nextHabits);
        },
        [habits, todayKey, persist]
    );

    const handleAddHabit = () => {
        const name = draftName.trim();
        if (!name) return;
        persist([...habits, { id: `habit-${Date.now()}`, name, history: {} }]);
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
            <WidgetBase toastMessage={toast} minRenderWidth={130} minRenderHeight={64}>
                <HabitsBody
                    habits={habits}
                    doneCount={doneCount}
                    todayKey={todayKey}
                    onToggle={handleToggleHabit}
                    onOpenModal={() => setIsModalOpen(true)}
                />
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
                    <GlassInput
                        name="billu-habit-name"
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
                        style={{ textAlign: 'left' }}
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
                                            borderRadius: 'var(--rad-inner, 14px)',
                                            background: 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                                        }}
                                    >
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography
                                                noWrap
                                                sx={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-text)' }}
                                            >
                                                {h.name}
                                            </Typography>
                                            <Typography sx={{ fontSize: '0.73rem', color: 'var(--color-text-muted)' }}>
                                                {streak > 0 ? `${streak}-day streak` : 'No active streak'}
                                            </Typography>
                                        </Box>
                                        <PillButton
                                            variant="danger"
                                            size="sm"
                                            onClick={() => handleDeleteHabit(h.id)}
                                        >
                                            Remove
                                        </PillButton>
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
