// src/widgets/horizon/HorizonWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import { PillButton } from '@ui/Button';
import GlassInput from '@ui/GlassInput';
import EditableListRow from '@ui/EditableListRow';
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

function formatCompactDate(dateKey) {
    const d = parseDateKey(dateKey);
    if (!d) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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

// Reliable, zero-jump native date trigger: compact calendar icon before picking,
// smoothly displays the chosen date inline (e.g. "Dec 25") right inside the button after picking.
function DateTriggerPill({ value, onChange, compact = false, ariaLabel = 'Select target date' }) {
    const inputRef = useRef(null);
    const hasDate = Boolean(value);
    const heightPx = compact ? 32 : 44;

    const handleOpenPicker = (e) => {
        e.stopPropagation();
        const el = inputRef.current;
        if (!el) return;
        if (typeof el.showPicker === 'function') {
            try {
                el.showPicker();
                return;
            } catch {
                // Fallback for browsers that disallow showPicker in some contexts
            }
        }
        el.focus();
        el.click();
    };

    return (
        <Box sx={{ position: 'relative', flexShrink: 0 }}>
            <Box
                component="button"
                type="button"
                aria-label={hasDate ? `${ariaLabel}: ${formatShortDate(value)}` : ariaLabel}
                onClick={handleOpenPicker}
                sx={{
                    height: `${heightPx}px`,
                    minWidth: `${heightPx}px`,
                    px: hasDate ? (compact ? 1 : 1.35) : 0,
                    borderRadius: compact ? 'var(--rad-sm, 10px)' : 'var(--rad-inner, 14px)',
                    border: hasDate
                        ? '1px solid color-mix(in srgb, var(--color-primary) 55%, transparent)'
                        : '1px solid var(--color-glass-border)',
                    background: hasDate
                        ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                        : 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                    color: hasDate ? 'var(--color-primary)' : 'var(--color-text-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 0.6,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: compact ? '0.72rem' : '0.8rem',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxSizing: 'border-box',
                    transition: 'border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease',
                }}
            >
                <svg
                    width={compact ? '13' : '16'}
                    height={compact ? '13' : '16'}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ flexShrink: 0 }}
                >
                    <rect x="3" y="4" width="18" height="18" rx="3" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                {hasDate && <span>{formatCompactDate(value)}</span>}
            </Box>

            <input
                ref={inputRef}
                type="date"
                tabIndex={-1}
                aria-hidden="true"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                style={{
                    position: 'absolute',
                    left: 0,
                    bottom: 0,
                    width: '1px',
                    height: '1px',
                    opacity: 0,
                    pointerEvents: 'none',
                }}
            />
        </Box>
    );
}

function GoalBody({ activeGoal, onOpenModal }) {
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

    const isSingleRow = height > 0 && height < 155;
    const isNarrow = width > 0 && width < 220;
    const isBoard = width >= 340 && height >= 240;

    // 1. MINI (narrow 1-row, e.g. 151x98 / 173x120 — scaled match of the wide/multi-row Goal layout)
    if (isSingleRow && isNarrow) {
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
                    px: 0.45,
                    py: 0.2,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
                    <Typography
                        sx={{
                            fontSize: '0.6rem',
                            fontWeight: 800,
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                            color: 'var(--color-primary)',
                            lineHeight: 1,
                        }}
                    >
                        Goal
                    </Typography>
                    <Typography
                        noWrap
                        sx={{
                            fontSize: '0.62rem',
                            fontWeight: 600,
                            color: 'var(--color-text-muted)',
                            lineHeight: 1,
                        }}
                    >
                        {formatCompactDate(activeGoal.targetDate)}
                    </Typography>
                </Box>

                <Box sx={{ my: 'auto', minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.45, minWidth: 0 }}>
                        <Typography
                            sx={{
                                fontSize: 'clamp(1.28rem, 16cqw, 1.62rem)',
                                fontWeight: 800,
                                lineHeight: 0.98,
                                letterSpacing: '-0.03em',
                                color: 'var(--color-text)',
                                fontVariantNumeric: 'tabular-nums',
                                flexShrink: 0,
                            }}
                        >
                            {info.num}
                        </Typography>
                        <Typography
                            noWrap
                            sx={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                color: 'var(--color-primary)',
                                lineHeight: 1,
                            }}
                        >
                            {info.sublabel}
                        </Typography>
                    </Box>
                    <Typography
                        noWrap
                        sx={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: 'var(--color-text-muted)',
                            mt: 0.25,
                            lineHeight: 1.15,
                        }}
                    >
                        {activeGoal.title}
                    </Typography>
                </Box>

                <Box
                    sx={{
                        width: '100%',
                        height: 4,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--glass-ink) 12%, transparent)',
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

    // 2. STRIP (wide 1-row — shows "<N>" + "days left", never "26d days left")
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
                    px: 0.75,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography
                            noWrap
                            sx={{
                                fontSize: '1.02rem',
                                fontWeight: 800,
                                color: 'var(--color-text)',
                                lineHeight: 1.15,
                            }}
                        >
                            {activeGoal.title}
                        </Typography>
                        <Typography
                            noWrap
                            sx={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--color-text-muted)', mt: 0.25 }}
                        >
                            {formatShortDate(activeGoal.targetDate)}
                        </Typography>
                    </Box>

                    <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                        <Typography
                            sx={{
                                fontSize: '1.65rem',
                                fontWeight: 800,
                                lineHeight: 0.98,
                                letterSpacing: '-0.03em',
                                color: 'var(--color-primary)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {info.num}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                letterSpacing: '0.05em',
                                textTransform: 'uppercase',
                                color: 'var(--color-text-muted)',
                                mt: 0.15,
                            }}
                        >
                            {info.sublabel}
                        </Typography>
                    </Box>
                </Box>

                <Box
                    sx={{
                        width: '100%',
                        height: 5,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--glass-ink) 12%, transparent)',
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

    // 3. MULTI-ROW (Bar, Tall, Wide, Board — pinned goal only)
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
                px: isBoard ? 1.25 : 0.75,
                py: isBoard ? 0.75 : 0.5,
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Typography
                    sx={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        letterSpacing: '0.09em',
                        textTransform: 'uppercase',
                        color: 'var(--color-primary)',
                    }}
                >
                    Goal
                </Typography>
                <Typography
                    noWrap
                    sx={{
                        fontSize: '0.73rem',
                        fontWeight: 600,
                        color: 'var(--color-text-muted)',
                    }}
                >
                    {formatShortDate(activeGoal.targetDate)}
                </Typography>
            </Box>

            <Box sx={{ my: 'auto', py: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.85, flexWrap: 'wrap' }}>
                    <Typography
                        sx={{
                            fontSize: isBoard
                                ? 'clamp(3.2rem, 14cqw, 4.4rem)'
                                : isTall
                                  ? '3.1rem'
                                  : '2.5rem',
                            fontWeight: 800,
                            lineHeight: 0.94,
                            letterSpacing: '-0.04em',
                            color: 'var(--color-text)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {info.num}
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: isBoard ? '1.05rem' : isTall ? '0.96rem' : '0.86rem',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                        }}
                    >
                        {info.sublabel}
                    </Typography>
                </Box>

                <Typography
                    sx={{
                        fontSize: isBoard ? '1.18rem' : isTall ? '1.08rem' : '0.96rem',
                        fontWeight: 700,
                        color: 'var(--color-text)',
                        mt: 0.65,
                        lineHeight: 1.25,
                        display: '-webkit-box',
                        WebkitLineClamp: isTall || isBoard ? 2 : 1,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                    }}
                >
                    {activeGoal.title}
                </Typography>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.55 }}>
                <Typography
                    sx={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        color: 'var(--color-text-muted)',
                        fontVariantNumeric: 'tabular-nums',
                    }}
                >
                    {info.progress}% elapsed
                </Typography>
                <Box
                    sx={{
                        width: '100%',
                        height: isTall || isBoard ? 6 : 5,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--glass-ink) 12%, transparent)',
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
        </Box>
    );
}

export default function HorizonWidget() {
    const { uid } = useContext(UserDataContext);
    const [data, setData] = useState(DEFAULT_DATA);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Add-new form state
    const [draftTitle, setDraftTitle] = useState('');
    const [draftDate, setDraftDate] = useState('');

    // Inline row edit state
    const [editingGoalId, setEditingGoalId] = useState(null);
    const [editTitle, setEditTitle] = useState('');
    const [editDate, setEditDate] = useState('');

    const [toast, setToast] = useState('');
    const pendingWriteUntilRef = useRef(0);

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            if (Date.now() < pendingWriteUntilRef.current) return;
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
            pendingWriteUntilRef.current = Date.now() + 1800;
            setData(nextData);
            try {
                await saveWidgetDoc(uid, WIDGET_KEY, nextData);
            } catch {
                showToast('Saved locally');
            }
        },
        [uid, showToast]
    );

    const handleCloseModal = () => {
        setEditingGoalId(null);
        setIsModalOpen(false);
    };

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
        setEditingGoalId(null);
        setIsModalOpen(false);
        showToast('Goal pinned');
    };

    const handleCommitEditGoal = (goalId) => {
        const cleaned = editTitle.trim();
        if (!cleaned || !editDate) {
            setEditingGoalId(null);
            return;
        }
        const nextGoals = data.goals.map((g) =>
            g.id === goalId ? { ...g, title: cleaned, targetDate: editDate } : g
        );
        persist({ ...data, goals: nextGoals });
        setEditingGoalId(null);
        showToast('Goal updated');
    };

    const handleDeleteEditingGoal = () => {
        if (!editingGoalId) return;
        const nextGoals = data.goals.filter((g) => g.id !== editingGoalId);
        const nextActive =
            data.activeGoalId === editingGoalId
                ? (nextGoals[0]?.id ?? null)
                : data.activeGoalId;
        persist({ goals: nextGoals, activeGoalId: nextActive });
        setEditingGoalId(null);
        showToast('Goal removed');
    };

    const canAdd = Boolean(draftTitle.trim() && draftDate);

    return (
        <>
            <WidgetBase toastMessage={toast}>
                <GoalBody activeGoal={activeGoal} onOpenModal={() => setIsModalOpen(true)} />
            </WidgetBase>

            <SystemModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title="Goals"
                subtitle="Pin the milestone you want on your dashboard"
                onConfirm={canAdd ? handleAddGoal : handleCloseModal}
                confirmText={canAdd ? 'Add & Pin' : 'Done'}
                cancelText="Close"
                customLeftAction={
                    editingGoalId ? (
                        <PillButton variant="danger" size="sm" onClick={handleDeleteEditingGoal}>
                            Delete
                        </PillButton>
                    ) : null
                }
            >
                <Stack spacing={2}>
                    {/* Single zero-jump Add Goal row: Name input + inline DateTriggerPill */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9 }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <GlassInput
                                name="billu-goal-title"
                                placeholder="Goal name (e.g. Finals, Trip)"
                                value={draftTitle}
                                onChange={(e) => setDraftTitle(e.target.value)}
                                maxLength={60}
                                style={{ textAlign: 'left' }}
                            />
                        </Box>
                        <DateTriggerPill
                            value={draftDate}
                            onChange={setDraftDate}
                            ariaLabel="Select goal target date"
                        />
                    </Box>

                    {/* Saved Goals list (shared EditableListRow) */}
                    {data.goals.length > 0 && (
                        <Stack spacing={0.85}>
                            <Typography
                                sx={{
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    letterSpacing: '0.08em',
                                    textTransform: 'uppercase',
                                    color: 'var(--color-text-muted)',
                                }}
                            >
                                Saved Goals
                            </Typography>
                            {data.goals.map((goal) => {
                                const isPinned = goal.id === activeGoal?.id;
                                const isEditing = editingGoalId === goal.id;
                                const info = getCountdownInfo(goal);
                                return (
                                    <EditableListRow
                                        key={goal.id}
                                        isActive={isPinned}
                                        isEditing={isEditing}
                                        title={goal.title}
                                        subtitle={`${formatShortDate(goal.targetDate)} · ${info?.badge || ''}`}
                                        onSelect={() => persist({ ...data, activeGoalId: goal.id })}
                                        onStartEdit={() => {
                                            setEditingGoalId(goal.id);
                                            setEditTitle(goal.title);
                                            setEditDate(goal.targetDate || '');
                                        }}
                                        onSaveEdit={() => handleCommitEditGoal(goal.id)}
                                        renderEditContent={() => (
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 0.75,
                                                    minWidth: 0,
                                                }}
                                            >
                                                <Box
                                                    component="input"
                                                    type="search"
                                                    autoComplete="off"
                                                    autoCorrect="off"
                                                    spellCheck={false}
                                                    enterKeyHint="done"
                                                    data-lpignore="true"
                                                    data-1p-ignore="true"
                                                    data-form-type="other"
                                                    value={editTitle}
                                                    maxLength={60}
                                                    onChange={(e) => setEditTitle(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        e.stopPropagation();
                                                        if (e.key === 'Enter') {
                                                            handleCommitEditGoal(goal.id);
                                                        } else if (e.key === 'Escape') {
                                                            setEditingGoalId(null);
                                                        }
                                                    }}
                                                    sx={{
                                                        flex: 1,
                                                        minWidth: 0,
                                                        background: 'transparent',
                                                        border: 'none',
                                                        borderBottom:
                                                            '1px solid var(--color-primary)',
                                                        outline: 'none',
                                                        color: 'var(--color-text)',
                                                        fontFamily: 'inherit',
                                                        fontSize: '0.86rem',
                                                        fontWeight: 700,
                                                        py: 0.25,
                                                    }}
                                                />
                                                <DateTriggerPill
                                                    value={editDate}
                                                    onChange={setEditDate}
                                                    compact
                                                    ariaLabel="Edit goal target date"
                                                />
                                            </Box>
                                        )}
                                    />
                                );
                            })}
                        </Stack>
                    )}
                </Stack>
            </SystemModal>
        </>
    );
}
