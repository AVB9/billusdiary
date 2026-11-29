// src/tabs/planner/PlannerDesktop.jsx
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import { WEEKDAY_LABELS } from '@tabs/planner/plannerUtils';

export default function PlannerDesktop({
    monthData,
    justCompletedDateKey,
    onOpenEditor,
    onToggleComplete,
}) {
    const emptySpacers = Array.from({ length: Math.max(0, monthData.startDay - 1) });
    const progressPct =
        monthData.totalTargets === 0
            ? 0
            : Math.round((monthData.completedTargets / monthData.totalTargets) * 100);

    return (
        <Stack spacing={2}>
            {/* Weekday Caption Row */}
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                    gap: '10px',
                    textAlign: 'center',
                }}
            >
                {WEEKDAY_LABELS.map((day) => (
                    <Typography
                        key={day}
                        sx={{
                            fontSize: '0.76rem',
                            fontWeight: 800,
                            letterSpacing: '1px',
                            textTransform: 'uppercase',
                            color: 'var(--color-text-muted)',
                        }}
                    >
                        {day}
                    </Typography>
                ))}
            </Box>

            {/* Full 7-Column Month Grid */}
            <Box className="calendar-grid">
                {emptySpacers.map((_, i) => (
                    <div key={`empty-${i}`} className="day-cell empty" />
                ))}

                {monthData.days.map((day) => {
                    const cellClasses = [
                        'day-cell',
                        day.isToday ? 'today' : '',
                        day.isCompleted ? 'completed' : '',
                        day.dateKey === justCompletedDateKey ? 'just-completed' : '',
                        day.isOverdue ? 'overdue' : '',
                    ]
                        .filter(Boolean)
                        .join(' ');

                    return (
                        <Box
                            key={day.dateKey}
                            className={cellClasses}
                            onClick={() => {
                                if (day.hasTask) onToggleComplete?.(day.dateKey);
                                else onOpenEditor?.(day.dateKey, day.dateObj);
                            }}
                            sx={{
                                background: 'var(--color-glass-bg)',
                            }}
                        >
                            <div className="date-num">{day.dayNum}</div>

                            {day.hasTask && day.subject && (
                                <span
                                    className="subject-tag desktop-tag"
                                    style={{
                                        backgroundColor: `color-mix(in srgb, ${day.subject.color} 20%, var(--color-surface))`,
                                        color: day.subject.color,
                                        borderColor: day.subject.color,
                                    }}
                                >
                                    {day.subject.name}
                                </span>
                            )}

                            {day.hasTask && (
                                <div
                                    className="task-content"
                                    style={{ marginTop: day.subject ? '24px' : '12px' }}
                                >
                                    <span className="desktop-task-topic">{day.taskTopic}</span>
                                </div>
                            )}

                            <button
                                type="button"
                                className="day-edit-btn"
                                title={day.hasTask ? 'Edit Plan' : 'Add Plan'}
                                aria-label={day.hasTask ? `Edit plan for ${day.dateKey}` : `Add plan for ${day.dateKey}`}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenEditor?.(day.dateKey, day.dateObj);
                                }}
                            >
                                {day.hasTask ? '✎' : '＋'}
                            </button>
                        </Box>
                    );
                })}
            </Box>

            {/* Monthly Progress Bar Footer */}
            <GlassPanel
                sx={{
                    p: '18px 20px',
                    borderRadius: 'var(--rad-lg)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                }}
            >
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                >
                    <Typography
                        sx={{
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            textTransform: 'uppercase',
                            letterSpacing: '1px',
                            color: 'var(--color-text-muted)',
                        }}
                    >
                        Monthly Target Progress
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: '0.88rem',
                            fontWeight: 800,
                            color: 'var(--color-text)',
                        }}
                    >
                        {monthData.completedTargets} / {monthData.totalTargets} Targets
                    </Typography>
                </Box>

                <div className="progress-container">
                    <div
                        className="progress-fill"
                        style={{ width: `${progressPct}%` }}
                    />
                </div>
            </GlassPanel>
        </Stack>
    );
}
