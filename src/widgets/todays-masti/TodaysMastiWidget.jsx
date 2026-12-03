// src/widgets/todays-masti/TodaysMastiWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import { UserDataContext } from '@/hooks/userDataContext';
import { getNextStatus, saveTodosForDate, subscribeToTodos } from '@services/tododb';
import { getTodayKey } from '@/utils/dates';

function navigateToTodo() {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.location.assign('/?tab=todo');
        return;
    }
    window.dispatchEvent(
        new CustomEvent('BILLU_NAVIGATE_TAB', { detail: { tabId: 'todo' } })
    );
}

// Pure solid-accent circular progress ring (zero gradient, zero 0% flash)
function CircularProgressRing({ percent, size = 66, strokeWidth = 6, done, total }) {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percent / 100) * circumference;

    return (
        <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="color-mix(in srgb, var(--glass-ink) 12%, transparent)"
                    strokeWidth={strokeWidth}
                />
                {percent > 0 && (
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke="var(--color-primary)"
                        strokeWidth={strokeWidth}
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        transform={`rotate(-90 ${size / 2} ${size / 2})`}
                        style={{
                            transition: 'stroke-dashoffset 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                    />
                )}
            </svg>
            <Box
                sx={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                }}
            >
                <Typography
                    sx={{
                        fontWeight: 800,
                        fontSize: size >= 92 ? '1.25rem' : size >= 76 ? '1.05rem' : '0.88rem',
                        color: 'var(--color-text)',
                        lineHeight: 1,
                        letterSpacing: '-0.02em',
                        fontVariantNumeric: 'tabular-nums',
                    }}
                >
                    {done}/{total}
                </Typography>
            </Box>
        </Box>
    );
}

// Tappable borderless tonal task row (tap status circle to cycle todo -> in-progress -> done)
function TaskPreviewRow({ task, compact = false, onCycleStatus }) {
    const isActive = task.status === 'in-progress';
    const isDone = task.status === 'done';

    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                gap: compact ? 0.75 : 0.9,
                px: compact ? 0.9 : 1.15,
                py: compact ? 0.55 : 0.7,
                borderRadius: 'var(--rad-sm, 10px)',
                background: isActive
                    ? 'color-mix(in srgb, var(--color-primary) 13%, transparent)'
                    : 'color-mix(in srgb, var(--glass-ink) 5%, transparent)',
                border: isActive
                    ? '1px solid color-mix(in srgb, var(--color-primary) 30%, transparent)'
                    : '1px solid color-mix(in srgb, var(--glass-ink) 8%, transparent)',
                minWidth: 0,
                transition: 'background 0.18s ease, border-color 0.18s ease',
            }}
        >
            <Box
                component="button"
                type="button"
                aria-label={`Advance "${task.text}" status`}
                onClick={(e) => {
                    e.stopPropagation();
                    onCycleStatus(task.id);
                }}
                sx={{
                    width: compact ? 16 : 18,
                    height: compact ? 16 : 18,
                    borderRadius: '50%',
                    flexShrink: 0,
                    p: 0,
                    border: isDone
                        ? 'none'
                        : isActive
                          ? '2px solid var(--color-primary)'
                          : '1.5px solid color-mix(in srgb, var(--color-text-muted) 55%, transparent)',
                    background: isDone ? 'var(--color-primary)' : 'transparent',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    WebkitTapHighlightColor: 'transparent',
                }}
            >
                {isActive && (
                    <Box
                        sx={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: 'var(--color-primary)',
                        }}
                    />
                )}
                {isDone && (
                    <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="var(--color-bg)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                )}
            </Box>

            <Typography
                noWrap
                sx={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: compact ? '0.76rem' : '0.82rem',
                    fontWeight: isActive ? 700 : 500,
                    color: 'var(--color-text)',
                    opacity: isDone ? 0.5 : isActive ? 1 : 0.88,
                    textDecoration: isDone ? 'line-through' : 'none',
                    lineHeight: 1.25,
                }}
            >
                {task.text}
            </Typography>

            {isActive && !compact && (
                <Typography
                    sx={{
                        fontSize: '0.6rem',
                        fontWeight: 800,
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        color: 'var(--color-primary)',
                        flexShrink: 0,
                    }}
                >
                    Now
                </Typography>
            )}
        </Box>
    );
}

function TodoWidgetBody({ tasks, onCycleStatus }) {
    const { width, height } = useWidgetSize();

    const stats = useMemo(() => {
        const total = tasks.length;
        const done = tasks.filter((t) => t.status === 'done').length;
        const remaining = total - done;
        const percent = total > 0 ? Math.round((done / total) * 100) : 0;
        const inProgress = tasks.filter((t) => t.status === 'in-progress');
        const todo = tasks.filter((t) => t.status === 'todo');
        const pendingTasks = [...inProgress, ...todo];
        return { total, done, remaining, percent, inProgress, pendingTasks };
    }, [tasks]);

    const statusCaption =
        stats.total === 0
            ? '0 TODO'
            : stats.remaining === 0
              ? 'All Done'
              : `${stats.remaining} LEFT`;

    const isAllDone = stats.total > 0 && stats.remaining === 0;
    const isSingleRow = height > 0 && height < 155;
    const isNarrow = width > 0 && width < 235;
    const isBoard = width >= 340 && height >= 240;

    // 1. MINI (narrow 1-row — pure centered circular ring + status label)
    if ((isSingleRow && isNarrow) || (width === 0 && height === 0)) {
        const ringSize =
            height > 0
                ? Math.max(54, Math.min(82, Math.round(Math.min(width || 110, height - 24) * 0.88)))
                : 64;

        return (
            <Box
                onClick={navigateToTodo}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && navigateToTodo()}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 0.65,
                    cursor: 'pointer',
                    userSelect: 'none',
                    textAlign: 'center',
                }}
            >
                <CircularProgressRing
                    percent={stats.percent}
                    size={ringSize}
                    strokeWidth={ringSize >= 74 ? 6.5 : 5.5}
                    done={stats.done}
                    total={stats.total}
                />
                <Typography
                    noWrap
                    sx={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        letterSpacing: '0.05em',
                        color: isAllDone ? 'var(--color-primary)' : 'var(--color-text-muted)',
                        lineHeight: 1.1,
                        maxWidth: '100%',
                    }}
                >
                    {statusCaption}
                </Typography>
            </Box>
        );
    }

    // 2. STRIP (wide 1-row — circular ring on left + current/next task spotlight on right)
    if (isSingleRow) {
        const currentTask = stats.pendingTasks[0] || null;
        const extraCount = Math.max(0, stats.pendingTasks.length - 1);
        const ringSize = Math.max(58, Math.min(76, height - 18));

        return (
            <Box
                onClick={navigateToTodo}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && navigateToTodo()}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.75,
                    px: 0.75,
                    cursor: 'pointer',
                    userSelect: 'none',
                }}
            >
                <CircularProgressRing
                    percent={stats.percent}
                    size={ringSize}
                    strokeWidth={6}
                    done={stats.done}
                    total={stats.total}
                />

                <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.4 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                        <Typography
                            sx={{
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                letterSpacing: '0.09em',
                                textTransform: 'uppercase',
                                color:
                                    currentTask?.status === 'in-progress' || isAllDone
                                        ? 'var(--color-primary)'
                                        : 'var(--color-text-muted)',
                            }}
                        >
                            {currentTask
                                ? currentTask.status === 'in-progress'
                                    ? 'In Progress'
                                    : 'Up Next'
                                : isAllDone
                                  ? 'All Done'
                                  : 'Today'}
                        </Typography>
                        {extraCount > 0 && (
                            <Typography
                                sx={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    color: 'var(--color-text-muted)',
                                    flexShrink: 0,
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                +{extraCount} more
                            </Typography>
                        )}
                    </Box>

                    {currentTask ? (
                        <TaskPreviewRow
                            task={currentTask}
                            compact
                            onCycleStatus={onCycleStatus}
                        />
                    ) : (
                        <Typography
                            noWrap
                            sx={{
                                fontSize: '0.84rem',
                                fontWeight: 600,
                                color: 'var(--color-text-muted)',
                            }}
                        >
                            {isAllDone ? 'Everything cleared for today' : 'Tap to add a task'}
                        </Typography>
                    )}
                </Box>
            </Box>
        );
    }

    // 3. BAR & TALL (narrow multi-row — centered circular ring + 1 to 3 upcoming tasks below)
    if (isNarrow) {
        const isTall = height >= 260;
        const maxTasks = isTall ? 3 : 2;
        const visibleTasks = stats.pendingTasks.slice(0, maxTasks);
        const overflowCount = Math.max(0, stats.pendingTasks.length - visibleTasks.length);
        const ringSize = isTall ? 84 : 72;

        return (
            <Box
                onClick={navigateToTodo}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && navigateToTodo()}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 1.1,
                    p: 0.5,
                    cursor: 'pointer',
                    userSelect: 'none',
                }}
            >
                {/* Header */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
                    <Typography
                        sx={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                            color: 'var(--color-primary)',
                        }}
                    >
                        TODO
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: isAllDone ? 'var(--color-primary)' : 'var(--color-text-muted)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {statusCaption}
                    </Typography>
                </Box>

                {/* Centered circular ring */}
                <Box sx={{ display: 'flex', justifyContent: 'center', my: 'auto' }}>
                    <CircularProgressRing
                        percent={stats.percent}
                        size={ringSize}
                        strokeWidth={6.5}
                        done={stats.done}
                        total={stats.total}
                    />
                </Box>

                {/* Upcoming tasks */}
                <Stack spacing={0.55} sx={{ minWidth: 0 }}>
                    {visibleTasks.length > 0 ? (
                        <>
                            {visibleTasks.map((task) => (
                                <TaskPreviewRow
                                    key={task.id}
                                    task={task}
                                    compact
                                    onCycleStatus={onCycleStatus}
                                />
                            ))}
                            {overflowCount > 0 && (
                                <Typography
                                    sx={{
                                        fontSize: '0.66rem',
                                        fontWeight: 700,
                                        color: 'var(--color-text-muted)',
                                        textAlign: 'center',
                                        pt: 0.15,
                                    }}
                                >
                                    +{overflowCount} more
                                </Typography>
                            )}
                        </>
                    ) : (
                        <Typography
                            noWrap
                            sx={{
                                fontSize: '0.74rem',
                                fontWeight: 600,
                                color: 'var(--color-text-muted)',
                                textAlign: 'center',
                                py: 0.5,
                            }}
                        >
                            {isAllDone ? 'All clear today' : 'Tap to add a task'}
                        </Typography>
                    )}
                </Stack>
            </Box>
        );
    }

    // 4. WIDE & BOARD (spacious 2-column layout: circular ring pillar on left + scrollable full queue on right)
    const ringSize = isBoard ? 104 : 86;

    return (
        <Box
            onClick={navigateToTodo}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && navigateToTodo()}
            sx={{
                width: '100%',
                height: '100%',
                display: 'grid',
                gridTemplateColumns: isBoard
                    ? 'minmax(124px, 0.4fr) minmax(0, 1fr)'
                    : 'minmax(108px, 0.42fr) minmax(0, 1fr)',
                gap: isBoard ? 2 : 1.5,
                p: isBoard ? 1 : 0.65,
                alignItems: 'stretch',
                cursor: 'pointer',
                userSelect: 'none',
            }}
        >
            {/* Left Ring Pillar */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 0.5,
                    px: 0.75,
                    borderRadius: 'var(--rad-md, 14px)',
                    background: 'color-mix(in srgb, var(--glass-ink) 4%, transparent)',
                    border: '1px solid color-mix(in srgb, var(--glass-ink) 8%, transparent)',
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        letterSpacing: '0.09em',
                        textTransform: 'uppercase',
                        color: 'var(--color-primary)',
                    }}
                >
                    TODO
                </Typography>

                <CircularProgressRing
                    percent={stats.percent}
                    size={ringSize}
                    strokeWidth={isBoard ? 7.5 : 6.5}
                    done={stats.done}
                    total={stats.total}
                />

                <Typography
                    noWrap
                    sx={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        letterSpacing: '0.04em',
                        color: isAllDone ? 'var(--color-primary)' : 'var(--color-text-muted)',
                        fontVariantNumeric: 'tabular-nums',
                    }}
                >
                    {statusCaption}
                </Typography>
            </Box>

            {/* Right Upcoming Tasks Queue (scrollable, shows all pending tasks) */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    minWidth: 0,
                    minHeight: 0,
                    py: 0.25,
                }}
            >
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                        mb: 0.85,
                        flexShrink: 0,
                    }}
                >
                    <Typography
                        sx={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            color: 'var(--color-text-muted)',
                        }}
                    >
                        {stats.inProgress.length > 0 ? 'Current & Upcoming' : 'Upcoming'}
                    </Typography>
                </Box>

                {stats.pendingTasks.length > 0 ? (
                    <Box
                        className="billu-scroll"
                        onPointerDown={(e) => e.stopPropagation()}
                        sx={{
                            flex: 1,
                            minHeight: 0,
                            touchAction: 'pan-y',
                            pr: 0.35,
                        }}
                    >
                        <Stack spacing={isBoard ? 0.7 : 0.6} sx={{ minWidth: 0 }}>
                            {stats.pendingTasks.map((task) => (
                                <TaskPreviewRow
                                    key={task.id}
                                    task={task}
                                    compact={!isBoard}
                                    onCycleStatus={onCycleStatus}
                                />
                            ))}
                        </Stack>
                    </Box>
                ) : (
                    <Box
                        sx={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textAlign: 'center',
                            borderRadius: 'var(--rad-md, 14px)',
                            border: '1px dashed color-mix(in srgb, var(--glass-ink) 12%, transparent)',
                            px: 1.5,
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '0.84rem',
                                fontWeight: 700,
                                color: isAllDone ? 'var(--color-primary)' : 'var(--color-text)',
                            }}
                        >
                            {isAllDone ? 'All caught up' : 'No tasks yet'}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.72rem',
                                fontWeight: 500,
                                color: 'var(--color-text-muted)',
                                mt: 0.3,
                            }}
                        >
                            {isAllDone ? 'Enjoy the calm' : 'Tap to plan your day'}
                        </Typography>
                    </Box>
                )}
            </Box>
        </Box>
    );
}

export default function TodaysMastiWidget() {
    const { uid } = useContext(UserDataContext);
    const todayKey = getTodayKey();
    const [tasks, setTasks] = useState([]);
    const tasksRef = useRef([]);

    useEffect(() => {
        const unsub = subscribeToTodos(uid, todayKey, (nextTasks) => {
            const clean = Array.isArray(nextTasks) ? nextTasks : [];
            tasksRef.current = clean;
            setTasks(clean);
        });
        return () => unsub?.();
    }, [uid, todayKey]);

    const handleCycleStatus = useCallback(
        (taskId) => {
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(10);
            }
            const next = tasksRef.current.map((t) =>
                t.id === taskId ? { ...t, status: getNextStatus(t.status) } : t
            );
            tasksRef.current = next;
            setTasks(next);
            saveTodosForDate(uid, todayKey, next).catch(() => {});
        },
        [uid, todayKey]
    );

    return (
        <WidgetBase>
            <TodoWidgetBody tasks={tasks} onCycleStatus={handleCycleStatus} />
        </WidgetBase>
    );
}
