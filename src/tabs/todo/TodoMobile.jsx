// src/tabs/todo/TodoMobile.jsx
import { Fragment, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import TaskStatusControl from '@tabs/todo/TaskStatusControl';
import { groupTasksBySubject, reorderTasksPair } from '@tabs/todo/todoUtils';

const styles = {
    sectionHeader: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        px: '14px',
        mb: '6px',
    },
    sectionCaption: {
        textTransform: 'uppercase',
        letterSpacing: '0.8px',
        fontSize: '0.72rem',
        fontWeight: 800,
    },
    sectionCount: {
        fontSize: '0.72rem',
        fontWeight: 700,
        color: 'var(--color-text-muted)',
    },
    groupPanel: {
        p: 0,
        overflow: 'hidden',
        borderRadius: 'var(--rad-lg)',
    },
    taskRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        px: '10px',
        py: '8px',
        minHeight: '52px',
        boxSizing: 'border-box',
        transition: 'var(--trans-fast)',
    },
    titleButton: {
        flex: 1,
        minWidth: 0,
        background: 'none',
        border: 'none',
        padding: '6px 4px',
        margin: 0,
        textAlign: 'left',
        fontFamily: 'inherit',
        cursor: 'pointer',
    },
    dragHandle: {
        width: '32px',
        height: '36px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--color-text-muted)',
        cursor: 'grab',
        touchAction: 'none',
        userSelect: 'none',
        flexShrink: 0,
        borderRadius: 'var(--rad-sm)',
        '&:active': {
            cursor: 'grabbing',
            backgroundColor: 'var(--color-glass-bg)',
            color: 'var(--color-text)',
        },
    },
    rowDivider: {
        ml: '54px',
        borderColor: 'var(--color-glass-border)',
    },
};

export default function TodoMobile({
    tasks,
    dateLabel,
    getSubjectById,
    onCycleStatus,
    onEditTask,
    onReorderTasks,
    onDragActiveChange,
}) {
    const [draggingId, setDraggingId] = useState(null);
    const dragRef = useRef(null);

    const groups = groupTasksBySubject(tasks, getSubjectById);

    const handleHandlePointerDown = (e, task, groupKey) => {
        e.stopPropagation();
        dragRef.current = { taskId: task.id, groupKey };
        setDraggingId(task.id);
        onDragActiveChange?.(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
    };

    const handleHandlePointerMove = (e) => {
        const active = dragRef.current;
        if (!active) return;

        const candidates = document.querySelectorAll(
            `[data-todo-row="true"][data-group-key="${active.groupKey}"]`
        );

        let targetId = null;
        for (const el of candidates) {
            const rect = el.getBoundingClientRect();
            if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
                targetId = el.getAttribute('data-task-id');
                break;
            }
        }

        if (targetId && targetId !== active.taskId) {
            const reordered = reorderTasksPair(tasks, active.taskId, targetId);
            if (reordered !== tasks) {
                onReorderTasks?.(reordered);
            }
        }
    };

    const finishDrag = (e) => {
        if (!dragRef.current) return;
        dragRef.current = null;
        setDraggingId(null);
        onDragActiveChange?.(false);
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    if (groups.length === 0) {
        return (
            <GlassPanel sx={styles.groupPanel}>
                <Box sx={{ py: 4, px: 2.5, textAlign: 'center' }}>
                    <Typography
                        sx={{
                            fontWeight: 700,
                            fontSize: '0.96rem',
                            color: 'var(--color-text)',
                            mb: 0.5,
                        }}
                    >
                        No tasks for {dateLabel}
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: '0.8rem',
                            color: 'var(--color-text-muted)',
                        }}
                    >
                        Add a task above and tag a subject if needed.
                    </Typography>
                </Box>
            </GlassPanel>
        );
    }

    return (
        <Stack spacing={2.5}>
            {groups.map((group) => {
                const doneCount = group.tasks.filter((t) => t.status === 'done').length;

                return (
                    <Box key={group.key}>
                        <Box sx={styles.sectionHeader}>
                            <Typography
                                sx={{
                                    ...styles.sectionCaption,
                                    color: group.color || 'var(--color-text-muted)',
                                }}
                            >
                                {group.label}
                            </Typography>
                            <Typography sx={styles.sectionCount}>
                                {doneCount}/{group.tasks.length}
                            </Typography>
                        </Box>

                        <GlassPanel sx={styles.groupPanel}>
                            {group.tasks.map((task, idx) => {
                                const isDone = task.status === 'done';
                                const isDragging = draggingId === task.id;

                                return (
                                    <Fragment key={task.id}>
                                        {idx > 0 && <Divider sx={styles.rowDivider} />}
                                        <Box
                                            data-todo-row="true"
                                            data-task-id={task.id}
                                            data-group-key={group.key}
                                            sx={{
                                                ...styles.taskRow,
                                                backgroundColor: isDragging
                                                    ? 'var(--color-glass-white)'
                                                    : 'transparent',
                                                boxShadow: isDragging ? 'var(--shadow-inset)' : 'none',
                                            }}
                                        >
                                            <TaskStatusControl
                                                status={task.status}
                                                taskText={task.text}
                                                onClick={() => onCycleStatus?.(task.id)}
                                            />

                                            <Box
                                                component="button"
                                                type="button"
                                                onClick={() => onEditTask?.(task, group.tasks)}
                                                sx={styles.titleButton}
                                            >
                                                <Typography
                                                    sx={{
                                                        fontSize: '0.94rem',
                                                        fontWeight: 600,
                                                        lineHeight: 1.35,
                                                        color: 'var(--color-text)',
                                                        opacity: isDone ? 0.5 : 1,
                                                        textDecoration: isDone
                                                            ? 'line-through'
                                                            : 'none',
                                                        wordBreak: 'break-word',
                                                    }}
                                                >
                                                    {task.text}
                                                </Typography>
                                            </Box>

                                            {group.tasks.length > 1 && (
                                                <Box
                                                    component="span"
                                                    role="img"
                                                    aria-label={`Reorder ${task.text}`}
                                                    data-no-date-swipe="true"
                                                    onPointerDown={(e) =>
                                                        handleHandlePointerDown(e, task, group.key)
                                                    }
                                                    onPointerMove={handleHandlePointerMove}
                                                    onPointerUp={finishDrag}
                                                    onPointerCancel={finishDrag}
                                                    sx={styles.dragHandle}
                                                >
                                                    <svg
                                                        width="14"
                                                        height="14"
                                                        viewBox="0 0 24 24"
                                                        fill="currentColor"
                                                        style={{ pointerEvents: 'none' }}
                                                    >
                                                        <circle cx="9" cy="6" r="1.8" />
                                                        <circle cx="9" cy="12" r="1.8" />
                                                        <circle cx="9" cy="18" r="1.8" />
                                                        <circle cx="15" cy="6" r="1.8" />
                                                        <circle cx="15" cy="12" r="1.8" />
                                                        <circle cx="15" cy="18" r="1.8" />
                                                    </svg>
                                                </Box>
                                            )}
                                        </Box>
                                    </Fragment>
                                );
                            })}
                        </GlassPanel>
                    </Box>
                );
            })}
        </Stack>
    );
}
