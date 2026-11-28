// src/tabs/todo/TodoDesktop.jsx
import { Fragment, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import TaskStatusControl from '@tabs/todo/TaskStatusControl';
import {
    groupTasksBySubject,
    KANBAN_COLUMNS,
    moveTaskInList,
} from '@tabs/todo/todoUtils';

const styles = {
    grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: '16px',
        alignItems: 'start',
        width: '100%',
    },
    columnPanel: {
        p: 0,
        overflow: 'hidden',
        borderRadius: 'var(--rad-lg)',
        transition: 'var(--trans-fast)',
    },
    columnHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        px: '16px',
        py: '12px',
    },
    columnTitle: {
        fontSize: '0.78rem',
        fontWeight: 800,
        textTransform: 'uppercase',
        letterSpacing: '0.9px',
        color: 'var(--color-text)',
    },
    countChip: {
        height: '22px',
        fontSize: '0.72rem',
        fontWeight: 800,
        backgroundColor: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
        color: 'var(--color-text-muted)',
        borderRadius: 'var(--rad-pill)',
    },
    columnBody: {
        minHeight: '240px',
        py: '8px',
        display: 'flex',
        flexDirection: 'column',
    },
    subjectHeader: {
        fontSize: '0.68rem',
        fontWeight: 800,
        textTransform: 'uppercase',
        letterSpacing: '0.8px',
        px: '16px',
        pt: '10px',
        pb: '4px',
    },
    cardRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        px: '10px',
        py: '8px',
        cursor: 'grab',
        transition: 'var(--trans-fast)',
        '&:hover': {
            backgroundColor: 'var(--color-glass-bg)',
        },
        '&:hover .kanban-actions': {
            opacity: 1,
        },
    },
    titleBtn: {
        flex: 1,
        minWidth: 0,
        background: 'none',
        border: 'none',
        padding: '4px 2px',
        margin: 0,
        textAlign: 'left',
        fontFamily: 'inherit',
        cursor: 'pointer',
    },
    shiftBtn: {
        minWidth: 0,
        px: '8px',
        py: '2px',
        fontSize: '0.7rem',
        fontWeight: 700,
        textTransform: 'none',
        color: 'var(--color-text-muted)',
        backgroundColor: 'var(--color-glass-bg)',
        borderRadius: 'var(--rad-pill)',
        flexShrink: 0,
        '&:hover': {
            color: 'var(--color-primary)',
            backgroundColor: 'var(--color-glass-white)',
        },
    },
    deleteBtn: {
        width: '26px',
        height: '26px',
        color: 'var(--color-danger)',
        fontSize: '1rem',
        fontWeight: 700,
        flexShrink: 0,
        '&:hover': {
            backgroundColor: 'var(--color-danger-bg)',
        },
    },
};

export default function TodoDesktop({
    tasks,
    isFutureDate,
    getSubjectById,
    onCycleStatus,
    onMoveTask,
    onEditTask,
    onShiftToTomorrow,
    onDeleteTask,
    onBlockedFuture,
}) {
    const dragIdRef = useRef(null);
    const [dragOverCol, setDragOverCol] = useState(null);
    const [dragOverTaskId, setDragOverTaskId] = useState(null);

    const handleDragStart = (e, task) => {
        dragIdRef.current = task.id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
    };

    const handleDragEnd = () => {
        dragIdRef.current = null;
        setDragOverCol(null);
        setDragOverTaskId(null);
    };

    const handleColumnDragOver = (e, status) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverCol !== status) setDragOverCol(status);
    };

    const handleTaskDragOver = (e, status, targetTaskId) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverCol !== status) setDragOverCol(status);
        if (dragOverTaskId !== targetTaskId) setDragOverTaskId(targetTaskId);
    };

    const executeDrop = (e, targetStatus, targetTaskId = null) => {
        e.preventDefault();
        e.stopPropagation();

        const draggedId = dragIdRef.current || e.dataTransfer.getData('text/plain');
        handleDragEnd();
        if (!draggedId) return;

        if (targetStatus === 'done' && isFutureDate) {
            onBlockedFuture?.();
            return;
        }

        const nextOrdered = moveTaskInList(tasks, draggedId, targetStatus, targetTaskId);
        onMoveTask?.(draggedId, targetStatus, nextOrdered);
    };

    return (
        <Box sx={styles.grid}>
            {KANBAN_COLUMNS.map((col) => {
                const colTasks = tasks.filter((t) => t.status === col.status);
                const subjectGroups = groupTasksBySubject(colTasks, getSubjectById);
                const isDropActive = dragOverCol === col.status;

                return (
                    <GlassPanel
                        key={col.status}
                        data-kanban-column={col.status}
                        onDragOver={(e) => handleColumnDragOver(e, col.status)}
                        onDragLeave={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget)) {
                                setDragOverCol((prev) => (prev === col.status ? null : prev));
                                setDragOverTaskId(null);
                            }
                        }}
                        onDrop={(e) => executeDrop(e, col.status, null)}
                        sx={{
                            ...styles.columnPanel,
                            boxShadow: isDropActive ? 'var(--shadow-inset)' : undefined,
                        }}
                    >
                        <Box sx={styles.columnHeader}>
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                                <Box
                                    component="span"
                                    sx={{
                                        width: '9px',
                                        height: '9px',
                                        borderRadius: 'var(--rad-circle)',
                                        backgroundColor: col.dotColor,
                                    }}
                                />
                                <Typography sx={styles.columnTitle}>{col.label}</Typography>
                            </Stack>
                            <Chip size="small" label={colTasks.length} sx={styles.countChip} />
                        </Box>

                        <Divider sx={{ borderColor: 'var(--color-glass-border)' }} />

                        <Box sx={styles.columnBody}>
                            {colTasks.length === 0 ? (
                                <Typography
                                    sx={{
                                        fontSize: '0.8rem',
                                        color: 'var(--color-text-muted)',
                                        textAlign: 'center',
                                        py: 4,
                                        px: 2,
                                    }}
                                >
                                    {col.status === 'todo'
                                        ? 'No tasks queued'
                                        : col.status === 'in-progress'
                                          ? 'Drag tasks in progress here'
                                          : 'Completed tasks appear here'}
                                </Typography>
                            ) : (
                                subjectGroups.map((group) => (
                                    <Box key={group.key}>
                                        <Typography
                                            sx={{
                                                ...styles.subjectHeader,
                                                color: group.color || 'var(--color-text-muted)',
                                            }}
                                        >
                                            {group.label}
                                        </Typography>

                                        {group.tasks.map((task, idx) => {
                                            const isDone = task.status === 'done';
                                            const isRowDropTarget = dragOverTaskId === task.id;

                                            return (
                                                <Fragment key={task.id}>
                                                    {idx > 0 && (
                                                        <Divider
                                                            sx={{
                                                                ml: '48px',
                                                                borderColor:
                                                                    'var(--color-glass-border)',
                                                            }}
                                                        />
                                                    )}
                                                    <Box
                                                        draggable
                                                        data-kanban-task-id={task.id}
                                                        onDragStart={(e) => handleDragStart(e, task)}
                                                        onDragEnd={handleDragEnd}
                                                        onDragOver={(e) =>
                                                            handleTaskDragOver(
                                                                e,
                                                                col.status,
                                                                task.id
                                                            )
                                                        }
                                                        onDrop={(e) =>
                                                            executeDrop(e, col.status, task.id)
                                                        }
                                                        sx={{
                                                            ...styles.cardRow,
                                                            borderTop: isRowDropTarget
                                                                ? '2px solid var(--color-primary)'
                                                                : '2px solid transparent',
                                                        }}
                                                    >
                                                        <TaskStatusControl
                                                            compact
                                                            status={task.status}
                                                            taskText={task.text}
                                                            onClick={() => onCycleStatus?.(task.id)}
                                                        />

                                                        <Box
                                                            component="button"
                                                            type="button"
                                                            onClick={() =>
                                                                onEditTask?.(task, group.tasks)
                                                            }
                                                            sx={styles.titleBtn}
                                                        >
                                                            <Typography
                                                                sx={{
                                                                    fontSize: '0.88rem',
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

                                                        <Stack
                                                            direction="row"
                                                            spacing={0.5}
                                                            className="kanban-actions"
                                                            sx={{
                                                                alignItems: 'center',
                                                                flexShrink: 0,
                                                                opacity: { xs: 1, md: 0.85 },
                                                                transition: 'var(--trans-fast)',
                                                            }}
                                                        >
                                                            {!isDone && (
                                                                <Button
                                                                    size="small"
                                                                    variant="text"
                                                                    aria-label={`Shift ${task.text} to tomorrow`}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        onShiftToTomorrow?.(task);
                                                                    }}
                                                                    sx={styles.shiftBtn}
                                                                >
                                                                    Tomorrow ➔
                                                                </Button>
                                                            )}
                                                            <IconButton
                                                                size="small"
                                                                aria-label={`Delete ${task.text}`}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    onDeleteTask?.(task.id);
                                                                }}
                                                                sx={styles.deleteBtn}
                                                            >
                                                                ×
                                                            </IconButton>
                                                        </Stack>
                                                    </Box>
                                                </Fragment>
                                            );
                                        })}
                                    </Box>
                                ))
                            )}
                        </Box>
                    </GlassPanel>
                );
            })}
        </Box>
    );
}
