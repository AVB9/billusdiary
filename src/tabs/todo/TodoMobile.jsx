// src/tabs/todo/TodoMobile.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    closestCorners,
    defaultDropAnimationSideEffects,
    DndContext,
    DragOverlay,
    MouseSensor,
    TouchSensor,
    useDroppable,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    defaultAnimateLayoutChanges,
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import InlineTaskEditor, { TomorrowShiftPill } from '@tabs/todo/InlineTaskEditor';
import TaskStatusControl from '@tabs/todo/TaskStatusControl';
import {
    GENERAL_GROUP_KEY,
    groupTasksBySubject,
    moveTaskToSubjectAndSlot,
} from '@tabs/todo/todoUtils';
import { sanitizeText } from '@/utils/sanitize';

const styles = {
    subjectHeader: {
        textTransform: 'uppercase',
        letterSpacing: '1.2px',
        fontSize: '0.78rem',
        fontWeight: 800,
        pl: '6px',
        pt: '6px',
        mb: '6px',
        userSelect: 'none',
        WebkitUserSelect: 'none',
    },
    taskCard: {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        px: '12px',
        py: '12px',
        minHeight: '52px',
        borderRadius: '14px',
        background: 'var(--color-glass-tint)',
        backdropFilter: 'var(--blur-glass)',
        WebkitBackdropFilter: 'var(--blur-glass)',
        border: '1px solid var(--color-glass-border)',
        boxSizing: 'border-box',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        touchAction: 'manipulation',
    },
    deleteBtn: {
        width: '28px',
        height: '28px',
        color: 'var(--color-text-muted)',
        fontSize: '1.15rem',
        fontWeight: 600,
        flexShrink: 0,
        '&:hover': {
            color: 'var(--color-danger)',
            backgroundColor: 'var(--color-danger-bg)',
        },
    },
};

const dropAnimationConfig = {
    duration: 200,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    sideEffects: defaultDropAnimationSideEffects({
        styles: {
            active: { opacity: '0.35' },
        },
    }),
};

const animateLayoutChanges = (args) =>
    defaultAnimateLayoutChanges({ ...args, wasDragging: true });

function DroppableSubjectGroup({
    group,
    isGeneral,
    subjectAttr,
    isActiveTargetGroup,
    children,
}) {
    const { setNodeRef } = useDroppable({
        id: `group::${subjectAttr}`,
        data: { isGroupContainer: true, subjectId: group.subjectId },
    });

    return (
        <Box
            ref={setNodeRef}
            data-mobile-subject-group={subjectAttr}
            sx={{
                borderRadius: '16px',
                transition: 'background-color 0.2s ease',
            }}
        >
            {!isGeneral && (
                <Typography
                    data-mobile-subject-header="true"
                    data-subject-id={subjectAttr}
                    sx={{
                        ...styles.subjectHeader,
                        color: group.color || 'var(--color-text-muted)',
                        transform: isActiveTargetGroup ? 'translateX(4px)' : 'none',
                        opacity: isActiveTargetGroup ? 1 : 0.88,
                        transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease',
                    }}
                >
                    {group.label}
                </Typography>
            )}
            {children}
        </Box>
    );
}

function SortableTaskCard({
    task,
    subjectId,
    subjectAttr,
    shiftLabel,
    isEditing,
    editSaveRef,
    editDraftRef,
    onCardTap,
    onCycleStatus,
    onCommitEdit,
    onShiftToTomorrow,
    onDeleteTask,
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: task.id,
        disabled: isEditing,
        animateLayoutChanges,
        data: { subjectId },
    });

    const isDone = task.status === 'done';
    const dndStyle = {
        transform: CSS.Translate.toString(transform),
        transition: transition || 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
    };

    const stopControlPropagation = {
        onPointerDown: (e) => e.stopPropagation(),
        onTouchStart: (e) => e.stopPropagation(),
        onMouseDown: (e) => e.stopPropagation(),
    };

    return (
        <Box
            ref={setNodeRef}
            style={dndStyle}
            {...attributes}
            {...listeners}
            data-mobile-todo-row="true"
            data-task-id={task.id}
            data-subject-id={subjectAttr}
            data-is-placeholder={isDragging ? 'true' : 'false'}
            onContextMenu={(e) => {
                if (!isEditing) e.preventDefault();
            }}
            onClick={(e) => onCardTap(e, task)}
            sx={{
                ...styles.taskCard,
                zIndex: isEditing ? 100 : 'auto',
                mb: isEditing && !isDone ? '44px !important' : 0,
                ...(isDragging
                    ? {
                          opacity: 0.25,
                          border: '2px dashed var(--color-glass-border)',
                          background: 'transparent',
                          backdropFilter: 'none',
                          WebkitBackdropFilter: 'none',
                      }
                    : {}),
                ...(isEditing
                    ? {
                          borderColor: 'var(--color-primary)',
                          background:
                              'color-mix(in srgb, var(--color-surface) 82%, transparent)',
                      }
                    : {}),
            }}
        >
            <Box data-todo-control="true" {...stopControlPropagation}>
                <TaskStatusControl
                    status={task.status}
                    taskText={task.text}
                    onClick={() => onCycleStatus?.(task.id)}
                />
            </Box>

            {isEditing ? (
                <InlineTaskEditor
                    task={task}
                    registerSaveRef={editSaveRef}
                    draftRef={editDraftRef}
                    onCommit={(nextText) => onCommitEdit?.(task.id, nextText)}
                />
            ) : (
                <Typography
                    sx={{
                        flex: 1,
                        minWidth: 0,
                        fontSize: '0.96rem',
                        fontWeight: 600,
                        lineHeight: 1.4,
                        color: isDone ? 'var(--color-primary)' : 'var(--color-text)',
                        opacity: isDone ? 0.65 : 1,
                        textDecoration: isDone ? 'line-through' : 'none',
                        wordBreak: 'break-word',
                    }}
                >
                    {task.text}
                </Typography>
            )}

            <Box data-todo-control="true" {...stopControlPropagation}>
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
            </Box>

            {isEditing && !isDone && (
                <TomorrowShiftPill
                    label={shiftLabel}
                    onShift={() => {
                        const nextText =
                            sanitizeText(editDraftRef.current, 240) || task.text;
                        onShiftToTomorrow?.({
                            ...task,
                            text: nextText,
                        });
                    }}
                />
            )}
        </Box>
    );
}

export default function TodoMobile({
    tasks,
    dateLabel,
    shiftLabel = 'Tomorrow ➔',
    editingTaskId,
    editSaveRef,
    getSubjectById,
    onCycleStatus,
    onStartEdit,
    onCommitEdit,
    onShiftToTomorrow,
    onDeleteTask,
    onReorderTasks,
    onDragActiveChange,
}) {
    const [activeId, setActiveId] = useState(null);
    const [liveDragTasks, setLiveDragTasks] = useState(null);

    const editDraftRef = useRef('');
    const liveTasksRef = useRef(null);
    const lastCrossOverRef = useRef(null);
    const tapStateRef = useRef({ taskId: null, timer: null });

    const sensors = useSensors(
        useSensor(TouchSensor, {
            activationConstraint: {
                delay: 250,
                tolerance: 6,
            },
        }),
        useSensor(MouseSensor, {
            activationConstraint: {
                distance: 6,
            },
        })
    );

    useEffect(() => {
        if (!activeId) return undefined;
        const prevOverscroll = document.documentElement.style.overscrollBehavior;
        const prevUserSelect = document.body.style.userSelect;
        document.documentElement.style.overscrollBehavior = 'none';
        document.body.style.userSelect = 'none';
        return () => {
            document.documentElement.style.overscrollBehavior = prevOverscroll;
            document.body.style.userSelect = prevUserSelect;
        };
    }, [activeId]);

    useEffect(() => {
        const tapState = tapStateRef.current;
        return () => clearTimeout(tapState.timer);
    }, []);

    const renderedTasks = liveDragTasks || tasks;
    const groups = useMemo(
        () => groupTasksBySubject(renderedTasks, getSubjectById),
        [renderedTasks, getSubjectById]
    );

    const activeTask = useMemo(
        () => (activeId ? renderedTasks.find((t) => t.id === activeId) || null : null),
        [activeId, renderedTasks]
    );

    const handleCardTap = (e, task) => {
        if (editingTaskId === task.id || activeId) return;
        if (e.target.closest('[data-todo-control="true"]')) return;

        const tap = tapStateRef.current;
        if (tap.taskId === task.id && tap.timer) {
            clearTimeout(tap.timer);
            tap.timer = null;
            tap.taskId = null;
            editDraftRef.current = task.text;
            onStartEdit?.(task.id);
            return;
        }

        clearTimeout(tap.timer);
        tap.taskId = task.id;
        tap.timer = setTimeout(() => {
            tap.timer = null;
            tap.taskId = null;
            onCycleStatus?.(task.id);
        }, 230);
    };

    const handleDragStart = (event) => {
        clearTimeout(tapStateRef.current.timer);
        tapStateRef.current.timer = null;
        tapStateRef.current.taskId = null;
        lastCrossOverRef.current = null;

        if (navigator.vibrate) navigator.vibrate(35);

        // Normalize into exact visual group order so array indices match screen order 1:1
        const visualOrder = groupTasksBySubject(tasks, getSubjectById).flatMap((g) => g.tasks);
        liveTasksRef.current = visualOrder;
        setLiveDragTasks(visualOrder);
        setActiveId(event.active.id);
        onDragActiveChange?.(true);
    };

    const handleDragOver = (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const currentList = liveTasksRef.current || tasks;
        const activeItem = currentList.find((t) => t.id === active.id);
        if (!activeItem) return;

        const activeSubj = activeItem.subjectId ?? null;

        // Case 1: Dragged over a subject group container (e.g., its header/padding)
        if (over.data?.current?.isGroupContainer) {
            const targetSubj = over.data.current.subjectId ?? null;
            if (activeSubj === targetSubj) return;

            const guardKey = `grp|${targetSubj ?? '__null__'}`;
            if (lastCrossOverRef.current === guardKey) return;
            lastCrossOverRef.current = guardKey;

            const nextList = moveTaskToSubjectAndSlot(
                currentList,
                active.id,
                targetSubj,
                null,
                true
            );
            liveTasksRef.current = nextList;
            setLiveDragTasks(nextList);
            return;
        }

        // Case 2: Dragged over a task card in a DIFFERENT subject -> smooth multi-container handoff
        const overItem = currentList.find((t) => t.id === over.id);
        if (!overItem) return;

        const overSubj = overItem.subjectId ?? null;
        if (activeSubj === overSubj) {
            // Within same subject: let @dnd-kit's SortableContext handle smooth GPU displacement
            lastCrossOverRef.current = null;
            return;
        }

        // Official @dnd-kit multi-container midpoint check prevents boundary bounce/oscillation
        const activeTranslated = active.rect.current.translated;
        const isBelowOverItem = Boolean(
            activeTranslated &&
                over.rect &&
                activeTranslated.top + activeTranslated.height * 0.5 >
                    over.rect.top + over.rect.height * 0.5
        );
        const guardKey = `item|${over.id}|${overSubj ?? '__null__'}|${isBelowOverItem}`;
        if (lastCrossOverRef.current === guardKey) return;
        lastCrossOverRef.current = guardKey;

        const nextList = moveTaskToSubjectAndSlot(
            currentList,
            active.id,
            overSubj,
            over.id,
            isBelowOverItem
        );
        liveTasksRef.current = nextList;
        setLiveDragTasks(nextList);
    };

    const handleDragEnd = (event) => {
        const { active, over } = event;
        let finalOrder = liveTasksRef.current || tasks;

        if (over && active.id !== over.id && !over.data?.current?.isGroupContainer) {
            const overItem = finalOrder.find((t) => t.id === over.id);
            if (overItem) {
                const activeIdx = finalOrder.findIndex((t) => t.id === active.id);
                const overIdx = finalOrder.findIndex((t) => t.id === over.id);
                if (activeIdx !== -1 && overIdx !== -1 && activeIdx !== overIdx) {
                    finalOrder = moveTaskToSubjectAndSlot(
                        finalOrder,
                        active.id,
                        overItem.subjectId ?? null,
                        over.id,
                        activeIdx < overIdx
                    );
                }
            }
        }

        liveTasksRef.current = null;
        lastCrossOverRef.current = null;
        setActiveId(null);
        setLiveDragTasks(null);
        onDragActiveChange?.(false);

        if (finalOrder !== tasks) {
            onReorderTasks?.(finalOrder);
        }
    };

    const handleDragCancel = () => {
        liveTasksRef.current = null;
        lastCrossOverRef.current = null;
        setActiveId(null);
        setLiveDragTasks(null);
        onDragActiveChange?.(false);
    };

    if (groups.length === 0) {
        return (
            <Box
                sx={{
                    minHeight: '42vh',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    px: 2,
                }}
            >
                <Typography
                    sx={{
                        fontWeight: 600,
                        fontSize: '0.96rem',
                        fontStyle: 'italic',
                        color: 'var(--color-text-muted)',
                    }}
                >
                    No masti for {dateLabel}.
                </Typography>
            </Box>
        );
    }

    const overlayPortal =
        typeof document !== 'undefined'
            ? createPortal(
                  <DragOverlay dropAnimation={dropAnimationConfig} zIndex={99999}>
                      {activeTask ? (
                          <Box
                              sx={{
                                  ...styles.taskCard,
                                  transform: 'scale(1.03)',
                                  pointerEvents: 'none',
                                  background:
                                      'color-mix(in srgb, var(--color-surface) 92%, transparent)',
                                  backdropFilter: 'blur(20px)',
                                  WebkitBackdropFilter: 'blur(20px)',
                                  border: '1px solid var(--color-primary)',
                                  boxShadow: '0 20px 40px rgba(0, 0, 0, 0.72)',
                              }}
                          >
                              <TaskStatusControl
                                  status={activeTask.status}
                                  taskText={activeTask.text}
                              />
                              <Typography
                                  sx={{
                                      flex: 1,
                                      minWidth: 0,
                                      fontSize: '0.96rem',
                                      fontWeight: 600,
                                      color: 'var(--color-text)',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                  }}
                              >
                                  {activeTask.text}
                              </Typography>
                          </Box>
                      ) : null}
                  </DragOverlay>,
                  document.body
              )
            : null;

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            autoScroll={{ threshold: { x: 0, y: 0.16 }, acceleration: 8 }}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
        >
            <Stack spacing={1.5}>
                {groups.map((group) => {
                    const isGeneral = group.key === GENERAL_GROUP_KEY;
                    const subjectAttr = group.subjectId ?? '__null__';
                    const isActiveTargetGroup = Boolean(
                        activeTask && (activeTask.subjectId ?? null) === (group.subjectId ?? null)
                    );

                    return (
                        <DroppableSubjectGroup
                            key={group.key}
                            group={group}
                            isGeneral={isGeneral}
                            subjectAttr={subjectAttr}
                            isActiveTargetGroup={isActiveTargetGroup}
                        >
                            <SortableContext
                                id={group.key}
                                items={group.tasks.map((t) => t.id)}
                                strategy={verticalListSortingStrategy}
                            >
                                <Stack spacing={1.25}>
                                    {group.tasks.map((task) => (
                                        <SortableTaskCard
                                            key={task.id}
                                            task={task}
                                            subjectId={group.subjectId}
                                            subjectAttr={subjectAttr}
                                            shiftLabel={shiftLabel}
                                            isEditing={editingTaskId === task.id}
                                            editSaveRef={editSaveRef}
                                            editDraftRef={editDraftRef}
                                            onCardTap={handleCardTap}
                                            onCycleStatus={onCycleStatus}
                                            onCommitEdit={onCommitEdit}
                                            onShiftToTomorrow={onShiftToTomorrow}
                                            onDeleteTask={onDeleteTask}
                                        />
                                    ))}
                                </Stack>
                            </SortableContext>
                        </DroppableSubjectGroup>
                    );
                })}
            </Stack>

            {overlayPortal}
        </DndContext>
    );
}
