// src/tabs/todo/TodoDesktop.jsx
import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import InlineTaskEditor, { TomorrowShiftPill } from '@tabs/todo/InlineTaskEditor';
import TaskStatusControl from '@tabs/todo/TaskStatusControl';
import {
    GENERAL_GROUP_KEY,
    groupTasksBySubject,
    KANBAN_COLUMNS,
    moveTaskInList,
    moveTaskToSubjectAndSlot,
} from '@tabs/todo/todoUtils';
import { sanitizeText } from '@/utils/sanitize';

const styles = {
    grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: '18px',
        alignItems: 'start',
        width: '100%',
    },
    columnPanel: {
        p: 0,
        borderRadius: 'var(--rad-lg)',
        transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
    },
    columnHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        px: '16px',
        py: '12px',
    },
    columnTitle: {
        fontSize: '0.8rem',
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
        minHeight: '320px',
        p: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
    },
    subjectHeader: {
        fontSize: '0.72rem',
        fontWeight: 800,
        textTransform: 'uppercase',
        letterSpacing: '1px',
        pl: '4px',
        mb: '6px',
        userSelect: 'none',
    },
    taskCard: {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        px: '12px',
        py: '11px',
        borderRadius: 'var(--rad-md)',
        background: 'var(--color-glass-tint)',
        backdropFilter: 'var(--blur-glass)',
        WebkitBackdropFilter: 'var(--blur-glass)',
        border: '1px solid var(--color-glass-border)',
        cursor: 'grab',
        userSelect: 'none',
        transition:
            'background-color 0.2s ease, transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease, filter 0.2s ease, margin-bottom 0.24s cubic-bezier(0.4, 0, 0.2, 1)',
        '&:active': {
            cursor: 'grabbing',
            transform: 'scale(0.97)',
        },
    },
    deleteBtn: {
        width: '26px',
        height: '26px',
        color: 'var(--color-text-muted)',
        fontSize: '1.05rem',
        fontWeight: 600,
        flexShrink: 0,
        '&:hover': {
            color: 'var(--color-danger)',
            backgroundColor: 'var(--color-danger-bg)',
        },
    },
};

export default function TodoDesktop({
    tasks,
    isFutureDate,
    shiftLabel = 'Tomorrow ➔',
    editingTaskId,
    editSaveRef,
    getSubjectById,
    onCycleStatus,
    onMoveTask,
    onStartEdit,
    onCommitEdit,
    onShiftToTomorrow,
    onDeleteTask,
    onBlockedFuture,
}) {
    const dragIdRef = useRef(null);
    const dragSourceStatusRef = useRef(null);
    const liveTasksRef = useRef(null);
    const lastSwapKeyRef = useRef(null);
    const editDraftRef = useRef('');

    const [draggingId, setDraggingId] = useState(null);
    const [dragSourceStatus, setDragSourceStatus] = useState(null);
    const [dragOverCol, setDragOverCol] = useState(null);
    // Live-reordered list during drag so the dashed placeholder physically moves to the target slot
    const [liveDragTasks, setLiveDragTasks] = useState(null);

    const renderedTasks = liveDragTasks || tasks;

    const resetDragState = () => {
        dragIdRef.current = null;
        dragSourceStatusRef.current = null;
        liveTasksRef.current = null;
        lastSwapKeyRef.current = null;
        setDraggingId(null);
        setDragSourceStatus(null);
        setDragOverCol(null);
        setLiveDragTasks(null);
    };

    const handleDragStart = (e, task) => {
        if (editingTaskId === task.id) {
            e.preventDefault();
            return;
        }
        dragIdRef.current = task.id;
        dragSourceStatusRef.current = task.status;
        const initial = [...tasks];
        liveTasksRef.current = initial;
        setLiveDragTasks(initial);
        setDraggingId(task.id);
        setDragSourceStatus(task.status);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
    };

    const handleDragEnd = () => {
        resetDragState();
    };

    const handleColumnDragOver = (e, status) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverCol !== status) setDragOverCol(status);
    };

    const handleTaskDragOver = (e, status, targetTaskId, targetSubjectId) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverCol !== status) setDragOverCol(status);

        const draggedId = dragIdRef.current;
        const sourceStatus = dragSourceStatusRef.current;
        if (!draggedId || draggedId === targetTaskId) return;

        // Live-swap the dashed placeholder within the same column (exact GOS-CodeBase behavior!)
        if (sourceStatus === status) {
            const rect = e.currentTarget.getBoundingClientRect();
            const insertAfter = e.clientY > rect.top + rect.height / 2;
            const swapKey = `${targetTaskId}|${targetSubjectId ?? '__null__'}|${insertAfter}`;
            if (lastSwapKeyRef.current !== swapKey) {
                lastSwapKeyRef.current = swapKey;
                const currentList = liveTasksRef.current || tasks;
                const nextList = moveTaskToSubjectAndSlot(
                    currentList,
                    draggedId,
                    targetSubjectId,
                    targetTaskId,
                    insertAfter
                );
                if (nextList !== currentList) {
                    liveTasksRef.current = nextList;
                    setLiveDragTasks(nextList);
                }
            }
        }
    };

    const executeDrop = (e, targetStatus) => {
        e.preventDefault();
        e.stopPropagation();

        const draggedId = dragIdRef.current || e.dataTransfer.getData('text/plain');
        const sourceStatus = dragSourceStatusRef.current;
        const latestLive = liveTasksRef.current || tasks;
        resetDragState();

        if (!draggedId) return;

        if (targetStatus === 'done' && isFutureDate) {
            onBlockedFuture?.();
            return;
        }

        if (sourceStatus === targetStatus) {
            onMoveTask?.(draggedId, targetStatus, latestLive);
            return;
        }

        const nextOrdered = moveTaskInList(latestLive, draggedId, targetStatus, null, undefined);
        onMoveTask?.(draggedId, targetStatus, nextOrdered);
    };

    return (
        <Box sx={styles.grid}>
            {KANBAN_COLUMNS.map((col) => {
                const colTasks = renderedTasks.filter((t) => t.status === col.status);
                const subjectGroups = groupTasksBySubject(colTasks, getSubjectById);
                const isInterDragTarget =
                    Boolean(draggingId) &&
                    dragOverCol === col.status &&
                    dragSourceStatus !== col.status;
                const hasEditingItem = colTasks.some((t) => t.id === editingTaskId);

                return (
                    <GlassPanel
                        key={col.status}
                        data-kanban-column={col.status}
                        onDragOver={(e) => handleColumnDragOver(e, col.status)}
                        onDragLeave={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget)) {
                                setDragOverCol((prev) => (prev === col.status ? null : prev));
                            }
                        }}
                        onDrop={(e) => executeDrop(e, col.status)}
                        sx={{
                            ...styles.columnPanel,
                            overflow: hasEditingItem ? 'visible' : 'hidden',
                            ...(isInterDragTarget
                                ? {
                                      borderColor: 'var(--color-primary) !important',
                                      boxShadow:
                                          'inset 0 0 0 1px var(--color-primary), 0 0 25px color-mix(in srgb, var(--color-primary) 18%, transparent)',
                                  }
                                : {}),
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

                        <Box
                            sx={{
                                ...styles.columnBody,
                                // Exact GOS-CodeBase inter-column drag matrix blur!
                                '& > *': isInterDragTarget
                                    ? {
                                          filter: 'blur(4px)',
                                          opacity: 0.4,
                                          pointerEvents: 'none',
                                          transition: 'filter 0.2s ease, opacity 0.2s ease',
                                      }
                                    : {
                                          transition: 'filter 0.2s ease, opacity 0.2s ease',
                                      },
                            }}
                        >
                            {colTasks.length === 0 ? (
                                <Typography
                                    sx={{
                                        fontSize: '0.82rem',
                                        color: 'var(--color-text-muted)',
                                        textAlign: 'center',
                                        py: 4,
                                    }}
                                >
                                    {col.status === 'todo'
                                        ? 'No tasks'
                                        : col.status === 'in-progress'
                                          ? 'Drop in-progress tasks here'
                                          : 'Completed tasks appear here'}
                                </Typography>
                            ) : (
                                subjectGroups.map((group) => {
                                    const isGeneral = group.key === GENERAL_GROUP_KEY;
                                    const subjectAttr = group.subjectId ?? '__null__';

                                    return (
                                        <Box key={group.key}>
                                            {!isGeneral && (
                                                <Typography
                                                    data-kanban-subject-header="true"
                                                    data-subject-id={subjectAttr}
                                                    sx={{
                                                        ...styles.subjectHeader,
                                                        color:
                                                            group.color ||
                                                            'var(--color-text-muted)',
                                                    }}
                                                >
                                                    {group.label}
                                                </Typography>
                                            )}

                                            {/* Separate rounded glass cards with live dashed placeholder */}
                                            <Stack spacing={1}>
                                                {group.tasks.map((task) => {
                                                    const isDone = task.status === 'done';
                                                    const isEditing = editingTaskId === task.id;
                                                    const isBeingDragged = draggingId === task.id;

                                                    return (
                                                        <Box
                                                            key={task.id}
                                                            draggable={!isEditing}
                                                            data-kanban-task-id={task.id}
                                                            data-subject-id={subjectAttr}
                                                            onDragStart={(e) =>
                                                                handleDragStart(e, task)
                                                            }
                                                            onDragEnd={handleDragEnd}
                                                            onDragOver={(e) =>
                                                                handleTaskDragOver(
                                                                    e,
                                                                    col.status,
                                                                    task.id,
                                                                    group.subjectId
                                                                )
                                                            }
                                                            onDrop={(e) =>
                                                                executeDrop(e, col.status)
                                                            }
                                                            sx={{
                                                                ...styles.taskCard,
                                                                cursor: isEditing
                                                                    ? 'default'
                                                                    : 'grab',
                                                                zIndex: isEditing ? 100 : 'auto',
                                                                mb:
                                                                    isEditing && !isDone
                                                                        ? '44px !important'
                                                                        : 0,
                                                                ...(isBeingDragged
                                                                    ? {
                                                                          opacity: 0.22,
                                                                          border: '2px dashed var(--color-glass-border)',
                                                                          background: 'transparent',
                                                                          backdropFilter: 'none',
                                                                          WebkitBackdropFilter:
                                                                              'none',
                                                                          boxShadow: 'none',
                                                                      }
                                                                    : {}),
                                                                ...(isEditing
                                                                    ? {
                                                                          borderColor:
                                                                              'var(--color-primary)',
                                                                          '&:active': {
                                                                              transform: 'none',
                                                                              cursor: 'default',
                                                                          },
                                                                      }
                                                                    : {}),
                                                            }}
                                                        >
                                                            <TaskStatusControl
                                                                compact
                                                                status={task.status}
                                                                taskText={task.text}
                                                                onClick={() =>
                                                                    onCycleStatus?.(task.id)
                                                                }
                                                            />

                                                            {isEditing ? (
                                                                <InlineTaskEditor
                                                                    task={task}
                                                                    registerSaveRef={editSaveRef}
                                                                    draftRef={editDraftRef}
                                                                    onCommit={(nextText) =>
                                                                        onCommitEdit?.(
                                                                            task.id,
                                                                            nextText
                                                                        )
                                                                    }
                                                                />
                                                            ) : (
                                                                <Typography
                                                                    onDoubleClick={() => {
                                                                        editDraftRef.current =
                                                                            task.text;
                                                                        onStartEdit?.(task.id);
                                                                    }}
                                                                    sx={{
                                                                        flex: 1,
                                                                        minWidth: 0,
                                                                        fontSize: '0.9rem',
                                                                        fontWeight: 600,
                                                                        lineHeight: 1.38,
                                                                        color: isDone
                                                                            ? 'var(--color-primary)'
                                                                            : 'var(--color-text)',
                                                                        opacity: isDone ? 0.65 : 1,
                                                                        textDecoration: isDone
                                                                            ? 'line-through'
                                                                            : 'none',
                                                                        wordBreak: 'break-word',
                                                                        cursor: 'inherit',
                                                                    }}
                                                                >
                                                                    {task.text}
                                                                </Typography>
                                                            )}

                                                            <IconButton
                                                                size="small"
                                                                aria-label={`Delete ${task.text}`}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (isEditing) {
                                                                        editSaveRef?.current?.();
                                                                        return;
                                                                    }
                                                                    onDeleteTask?.(task.id);
                                                                }}
                                                                sx={styles.deleteBtn}
                                                            >
                                                                ×
                                                            </IconButton>

                                                            {isEditing && !isDone && (
                                                                <TomorrowShiftPill
                                                                    label={shiftLabel}
                                                                    onShift={() => {
                                                                        const nextText =
                                                                            sanitizeText(
                                                                                editDraftRef.current,
                                                                                240
                                                                            ) || task.text;
                                                                        onShiftToTomorrow?.({
                                                                            ...task,
                                                                            text: nextText,
                                                                        });
                                                                    }}
                                                                />
                                                            )}
                                                        </Box>
                                                    );
                                                })}
                                            </Stack>
                                        </Box>
                                    );
                                })
                            )}
                        </Box>
                    </GlassPanel>
                );
            })}
        </Box>
    );
}
