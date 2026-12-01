// src/widgets/todays-masti/TodaysMastiWidget.jsx
import { useContext, useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import { UserDataContext } from '@/hooks/userDataContext';
import { subscribeToTodos } from '@services/tododb';
import { getTodayKey } from '@/utils/dates';

function navigateToTodo() {
    window.dispatchEvent(
        new CustomEvent('BILLU_NAVIGATE_TAB', { detail: { tabId: 'todo' } })
    );
}

function CircularProgressRing({ percent, size = 66, strokeWidth = 6, done, total }) {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percent / 100) * circumference;

    return (
        <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <defs>
                    <linearGradient id="todoRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="var(--color-primary)" />
                        <stop
                            offset="100%"
                            stopColor="color-mix(in srgb, var(--color-primary) 55%, var(--color-text) 45%)"
                        />
                    </linearGradient>
                </defs>
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="color-mix(in srgb, var(--color-text) 14%, transparent)"
                    strokeWidth={strokeWidth}
                />
                {percent > 0 && (
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke="url(#todoRingGrad)"
                        strokeWidth={strokeWidth}
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        transform={`rotate(-90 ${size / 2} ${size / 2})`}
                        style={{ transition: 'stroke-dashoffset 0.35s cubic-bezier(0.22, 1, 0.36, 1)' }}
                    />
                )}
            </svg>
            <Box
                sx={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                }}
            >
                <Typography
                    sx={{
                        fontWeight: 800,
                        fontSize: size >= 84 ? '1.12rem' : '0.92rem',
                        color: 'var(--color-text)',
                        lineHeight: 1,
                        fontVariantNumeric: 'tabular-nums',
                    }}
                >
                    {done}/{total}
                </Typography>
            </Box>
        </Box>
    );
}

function TodoWidgetBody({ tasks }) {
    const { width, height } = useWidgetSize();

    const stats = useMemo(() => {
        const total = tasks.length;
        const done = tasks.filter((t) => t.status === 'done').length;
        const remaining = total - done;
        const percent = total > 0 ? Math.round((done / total) * 100) : 0;
        const pendingTasks = [
            ...tasks.filter((t) => t.status === 'in-progress'),
            ...tasks.filter((t) => t.status === 'todo'),
        ];
        return { total, done, remaining, percent, pendingTasks };
    }, [tasks]);

    const bottomLabel =
        stats.total === 0
            ? '0 TODO'
            : stats.remaining === 0
              ? 'All Done'
              : `${stats.remaining} TODO`;

    // Small / compact square-ish sizes (e.g. 5×1, 6×1 mobile or 2×1, 3×1 desktop):
    // Circular progress ring with x/x inside + "<N> TODO" / "All Done" bottom-center
    const isCircularMode = (width > 0 && width < 220 && height < 185) || (width === 0 && height === 0);

    if (isCircularMode) {
        const ringSize =
            height > 0
                ? Math.max(54, Math.min(82, Math.round(Math.min(width || 110, height - 22) * 0.86)))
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
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        letterSpacing: '0.02em',
                        color:
                            stats.total > 0 && stats.remaining === 0
                                ? 'var(--color-primary)'
                                : 'var(--color-text-muted)',
                        lineHeight: 1.1,
                        maxWidth: '100%',
                    }}
                >
                    {bottomLabel}
                </Typography>
            </Box>
        );
    }

    // Larger versions (wide 1-row or multi-row 2×/3×): Horizontal progress bar + optional task list
    const isMultiRow = height >= 165;
    const maxVisibleTasks = height >= 260 ? 4 : isMultiRow ? 2 : 1;
    const previewTasks = stats.pendingTasks.slice(0, maxVisibleTasks);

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
                justifyContent: isMultiRow ? 'space-between' : 'center',
                gap: isMultiRow ? 1.25 : 0.9,
                cursor: 'pointer',
                userSelect: 'none',
                px: 0.5,
                py: 0.25,
            }}
        >
            {/* Top summary row */}
            <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.85, minWidth: 0 }}>
                    <Typography
                        sx={{
                            fontSize: isMultiRow ? '1.6rem' : '1.38rem',
                            fontWeight: 800,
                            lineHeight: 1,
                            color: 'var(--color-text)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {stats.done}/{stats.total}
                    </Typography>
                    <Typography
                        noWrap
                        sx={{
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color:
                                stats.total > 0 && stats.remaining === 0
                                    ? 'var(--color-primary)'
                                    : 'var(--color-text-muted)',
                        }}
                    >
                        {bottomLabel}
                    </Typography>
                </Box>

                <Typography
                    sx={{
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        color: 'var(--color-primary)',
                        px: 1.1,
                        py: 0.25,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--color-primary) 16%, transparent)',
                        fontVariantNumeric: 'tabular-nums',
                        flexShrink: 0,
                    }}
                >
                    {stats.percent}%
                </Typography>
            </Box>

            {/* Horizontal progress bar */}
            <Box
                sx={{
                    width: '100%',
                    height: isMultiRow ? 9 : 8,
                    borderRadius: 'var(--rad-pill)',
                    background: 'color-mix(in srgb, var(--color-text) 12%, transparent)',
                    overflow: 'hidden',
                    flexShrink: 0,
                }}
            >
                <Box
                    sx={{
                        width: `${stats.percent}%`,
                        height: '100%',
                        borderRadius: 'var(--rad-pill)',
                        background:
                            'linear-gradient(90deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 60%, var(--color-text) 40%))',
                        transition: 'width 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                />
            </Box>

            {/* Pending tasks preview on larger cards */}
            {previewTasks.length > 0 && height >= 82 && (
                <Stack spacing={0.6} sx={{ minWidth: 0, mt: isMultiRow ? 0.25 : 0 }}>
                    {previewTasks.map((task) => (
                        <Box
                            key={task.id}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 0.75,
                                minWidth: 0,
                            }}
                        >
                            <Box
                                sx={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    flexShrink: 0,
                                    background:
                                        task.status === 'in-progress'
                                            ? 'var(--color-primary)'
                                            : 'color-mix(in srgb, var(--color-text) 32%, transparent)',
                                }}
                            />
                            <Typography
                                noWrap
                                sx={{
                                    fontSize: '0.78rem',
                                    fontWeight: 500,
                                    color: 'var(--color-text)',
                                    opacity: 0.88,
                                }}
                            >
                                {task.text}
                            </Typography>
                        </Box>
                    ))}
                </Stack>
            )}
        </Box>
    );
}

export default function TodaysMastiWidget() {
    const { uid } = useContext(UserDataContext);
    const todayKey = getTodayKey();
    const [tasks, setTasks] = useState([]);

    useEffect(() => {
        const unsub = subscribeToTodos(uid, todayKey, (nextTasks) => {
            setTasks(Array.isArray(nextTasks) ? nextTasks : []);
        });
        return () => unsub?.();
    }, [uid, todayKey]);

    return (
        <WidgetBase minRenderWidth={96} minRenderHeight={64}>
            <TodoWidgetBody tasks={tasks} />
        </WidgetBase>
    );
}
