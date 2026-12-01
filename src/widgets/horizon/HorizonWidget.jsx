// src/widgets/horizon/HorizonWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import SystemModal from '@modals/SystemModal';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';
import { getDaysUntil, getTodayKey, parseDateKey } from '@/utils/dates';

const WIDGET_KEY = 'horizon';
const DEFAULT_DATA = { goals: [], activeGoalId: null };

function formatShortDate(dateKey) {
    const d = parseDateKey(dateKey);
    if (!d) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getCountdownInfo(goal) {
    if (!goal?.targetDate) return null;
    const days = getDaysUntil(goal.targetDate);
    if (days === null) return null;

    let progress = 0;
    if (goal.startDate) {
        const start = parseDateKey(goal.startDate);
        const end = parseDateKey(goal.targetDate);
        const now = parseDateKey(getTodayKey());
        if (start && end && now && end.getTime() > start.getTime()) {
            const elapsed = now.getTime() - start.getTime();
            const span = end.getTime() - start.getTime();
            progress = Math.max(0, Math.min(100, Math.round((elapsed / span) * 100)));
        } else if (days <= 0) {
            progress = 100;
        }
    }

    const num = days === 0 ? 'Today' : `${Math.abs(days)}`;
    const badge =
        days > 0 ? `${days}d` : days === 0 ? 'Today' : `${Math.abs(days)}d ago`;
    const sublabel =
        days > 1
            ? 'days left'
            : days === 1
              ? 'day left'
              : days === 0
                ? 'is the day'
                : 'days ago';

    return { days, num, badge, sublabel, progress };
}

function GoalBody({ activeGoal, totalGoals, onOpenModal }) {
    const { width, height } = useWidgetSize();
    const info = useMemo(() => getCountdownInfo(activeGoal), [activeGoal]);

    if (!activeGoal || !info) {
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
                    gap: 0.4,
                    cursor: 'pointer',
                    userSelect: 'none',
                    px: 1,
                    textAlign: 'center',
                }}
            >
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-text)' }}>
                    Set a Goal
                </Typography>
                <Typography sx={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
                    Tap to add a countdown
                </Typography>
            </Box>
        );
    }

    const isSingleRow = height > 0 && height < 165;
    const isCompactSingleRow = isSingleRow && width < 210;

    // 1-ROW COMPACT (e.g. 4×1 / 6×1 mobile or 3×1 desktop)
    if (isCompactSingleRow) {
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
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    userSelect: 'none',
                    px: 0.5,
                    py: 0.25,
                }}
            >
                <Typography
                    noWrap
                    sx={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text)' }}
                >
                    {activeGoal.title}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
                    <Typography
                        sx={{
                            fontSize: '1.55rem',
                            fontWeight: 800,
                            lineHeight: 1,
                            color: 'var(--color-primary)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {info.badge}
                    </Typography>
                </Box>
                <Box
                    sx={{
                        width: '100%',
                        height: 5,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--color-text) 12%, transparent)',
                        overflow: 'hidden',
                    }}
                >
                    <Box
                        sx={{
                            width: `${info.progress}%`,
                            height: '100%',
                            borderRadius: 'var(--rad-pill)',
                            background: 'var(--color-primary)',
                            transition: 'width 0.4s ease',
                        }}
                    />
                </Box>
            </Box>
        );
    }

    // 1-ROW HORIZONTAL (e.g. 12×1 mobile or 6×1+ desktop)
    if (isSingleRow) {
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
                    justifyContent: 'center',
                    gap: 0.9,
                    cursor: 'pointer',
                    userSelect: 'none',
                    px: 0.5,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography
                            noWrap
                            sx={{ fontSize: '1.02rem', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1.15 }}
                        >
                            {activeGoal.title}
                        </Typography>
                        <Typography
                            noWrap
                            sx={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', mt: 0.25 }}
                        >
                            {formatShortDate(activeGoal.targetDate)}
                        </Typography>
                    </Box>

                    <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                        <Typography
                            sx={{
                                fontSize: '1.6rem',
                                fontWeight: 800,
                                lineHeight: 1,
                                color: 'var(--color-primary)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {info.badge}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                letterSpacing: '0.04em',
                                color: 'var(--color-text-muted)',
                            }}
                        >
                            {info.sublabel}
                        </Typography>
                    </Box>
                </Box>

                <Box
                    sx={{
                        width: '100%',
                        height: 6,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--color-text) 12%, transparent)',
                        overflow: 'hidden',
                    }}
                >
                    <Box
                        sx={{
                            width: `${info.progress}%`,
                            height: '100%',
                            borderRadius: 'var(--rad-pill)',
                            background:
                                'linear-gradient(90deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 55%, var(--color-text) 45%))',
                            transition: 'width 0.4s ease',
                        }}
                    />
                </Box>
            </Box>
        );
    }

    // MULTI-ROW (X×2 and X×3): Borderless typographic hero directly on the glass surface
    const isTall = height >= 260;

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
                justifyContent: 'space-between',
                cursor: 'pointer',
                userSelect: 'none',
                px: 0.75,
                py: 0.5,
            }}
        >
            {/* Top metadata strip */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Typography
                    sx={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: 'var(--color-primary)',
                        px: 1,
                        py: 0.25,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--color-primary) 15%, transparent)',
                    }}
                >
                    Goal
                </Typography>
                <Typography
                    noWrap
                    sx={{
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        color: 'var(--color-text-muted)',
                    }}
                >
                    {formatShortDate(activeGoal.targetDate)}
                </Typography>
            </Box>

            {/* Center hero countdown + goal title */}
            <Box sx={{ my: 'auto', py: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.85, flexWrap: 'wrap' }}>
                    <Typography
                        sx={{
                            fontSize: isTall ? '3.1rem' : '2.45rem',
                            fontWeight: 800,
                            lineHeight: 0.95,
                            letterSpacing: '-0.04em',
                            color: 'var(--color-text)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {info.num}
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: isTall ? '1rem' : '0.88rem',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                        }}
                    >
                        {info.sublabel}
                    </Typography>
                </Box>

                <Typography
                    sx={{
                        fontSize: isTall ? '1.15rem' : '0.98rem',
                        fontWeight: 700,
                        color: 'var(--color-text)',
                        mt: 0.65,
                        lineHeight: 1.25,
                        display: '-webkit-box',
                        WebkitLineClamp: isTall ? 2 : 1,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                    }}
                >
                    {activeGoal.title}
                </Typography>
            </Box>

            {/* Bottom progress anchor */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.55 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography
                        sx={{
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            color: 'var(--color-text-muted)',
                        }}
                    >
                        {info.progress}% elapsed
                    </Typography>
                    {totalGoals > 1 && (
                        <Typography
                            sx={{
                                fontSize: '0.7rem',
                                fontWeight: 600,
                                color: 'var(--color-text-muted)',
                            }}
                        >
                            +{totalGoals - 1} more
                        </Typography>
                    )}
                </Box>
                <Box
                    sx={{
                        width: '100%',
                        height: isTall ? 8 : 6,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--color-text) 12%, transparent)',
                        overflow: 'hidden',
                    }}
                >
                    <Box
                        sx={{
                            width: `${info.progress}%`,
                            height: '100%',
                            borderRadius: 'var(--rad-pill)',
                            background:
                                'linear-gradient(90deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 55%, var(--color-text) 45%))',
                            transition: 'width 0.4s ease',
                        }}
                    />
                </Box>
            </Box>
        </Box>
    );
}

export default function HorizonWidget() {
    const { uid } = useContext(UserDataContext);
    const [data, setData] = useState(DEFAULT_DATA);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [draftTitle, setDraftTitle] = useState('');
    const [draftDate, setDraftDate] = useState('');
    const [toast, setToast] = useState('');

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            if (next && Array.isArray(next.goals)) {
                setData({
                    goals: next.goals,
                    activeGoalId: next.activeGoalId ?? next.goals[0]?.id ?? null,
                });
            }
        });
        return () => unsub?.();
    }, [uid]);

    const showToast = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1800);
    }, []);

    const activeGoal = useMemo(() => {
        if (!data.goals.length) return null;
        return data.goals.find((g) => g.id === data.activeGoalId) || data.goals[0];
    }, [data]);

    const persist = useCallback(
        async (nextData) => {
            setData(nextData);
            try {
                await saveWidgetDoc(uid, WIDGET_KEY, nextData);
            } catch {
                showToast('Saved locally');
            }
        },
        [uid, showToast]
    );

    const handleAddGoal = () => {
        const title = draftTitle.trim();
        if (!title || !draftDate) return;
        const newGoal = {
            id: `goal-${Date.now()}`,
            title,
            targetDate: draftDate,
            startDate: getTodayKey(),
        };
        const nextGoals = [newGoal, ...data.goals];
        persist({ goals: nextGoals, activeGoalId: newGoal.id });
        setDraftTitle('');
        setDraftDate('');
        setIsModalOpen(false);
        showToast('Goal pinned');
    };

    const handleSelectGoal = (goalId) => {
        persist({ ...data, activeGoalId: goalId });
    };

    const handleDeleteGoal = (goalId) => {
        const nextGoals = data.goals.filter((g) => g.id !== goalId);
        const nextActive =
            data.activeGoalId === goalId ? (nextGoals[0]?.id ?? null) : data.activeGoalId;
        persist({ goals: nextGoals, activeGoalId: nextActive });
    };

    return (
        <>
            <WidgetBase toastMessage={toast} minRenderWidth={110} minRenderHeight={64}>
                <GoalBody
                    activeGoal={activeGoal}
                    totalGoals={data.goals.length}
                    onOpenModal={() => setIsModalOpen(true)}
                />
            </WidgetBase>

            <SystemModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title="Goals"
                subtitle="Pin the milestone you want on your dashboard"
                onConfirm={
                    draftTitle.trim() && draftDate ? handleAddGoal : () => setIsModalOpen(false)
                }
                confirmText={draftTitle.trim() && draftDate ? 'Add & Pin' : 'Done'}
                cancelText="Close"
            >
                <Stack spacing={2}>
                    <Stack spacing={1.25}>
                        <input
                            type="search"
                            autoComplete="off"
                            autoCorrect="off"
                            spellCheck={false}
                            enterKeyHint="next"
                            data-lpignore="true"
                            data-1p-ignore="true"
                            data-form-type="other"
                            placeholder="Goal name (e.g. Finals, Goa Trip)"
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            maxLength={60}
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
                        <input
                            type="date"
                            value={draftDate}
                            onChange={(e) => setDraftDate(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '11px 14px',
                                borderRadius: 'var(--rad-md)',
                                border: '1px solid var(--color-glass-border)',
                                background: 'color-mix(in srgb, var(--color-bg) 55%, transparent)',
                                color: 'var(--color-text)',
                                fontSize: '0.92rem',
                                outline: 'none',
                                colorScheme: 'dark',
                            }}
                        />
                    </Stack>

                    {data.goals.length > 0 && (
                        <Stack spacing={1}>
                            <Typography
                                sx={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    letterSpacing: '0.06em',
                                    textTransform: 'uppercase',
                                    color: 'var(--color-text-muted)',
                                }}
                            >
                                Saved Goals
                            </Typography>
                            {data.goals.map((goal) => {
                                const isPinned = goal.id === activeGoal?.id;
                                const info = getCountdownInfo(goal);
                                return (
                                    <Box
                                        key={goal.id}
                                        onClick={() => handleSelectGoal(goal.id)}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 1,
                                            px: 1.5,
                                            py: 1.1,
                                            borderRadius: 'var(--rad-md)',
                                            cursor: 'pointer',
                                            border: isPinned
                                                ? '1px solid var(--color-primary)'
                                                : '1px solid var(--color-glass-border)',
                                            background: isPinned
                                                ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                                                : 'color-mix(in srgb, var(--color-bg) 40%, transparent)',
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
                                                {goal.title}
                                            </Typography>
                                            <Typography
                                                sx={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}
                                            >
                                                {formatShortDate(goal.targetDate)} · {info?.badge}
                                            </Typography>
                                        </Box>
                                        <Button
                                            size="small"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDeleteGoal(goal.id);
                                            }}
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
