// src/tabs/todo/TodoMobile.jsx
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
        transition:
            'background-color 0.2s ease, opacity 0.2s ease, transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), margin-bottom 0.24s cubic-bezier(0.4, 0, 0.2, 1)',
        userSelect: 'none',
        WebkitTouchCallout: 'none',
        '&:active': {
            transform: 'scale(0.965)',
        },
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
    const [dragGhost, setDragGhost] = useState(null);
    const [draggingId, setDraggingId] = useState(null);
    const [liveDragTasks, setLiveDragTasks] = useState(null);

    const ghostElRef = useRef(null);
    const editDraftRef = useRef('');
    const tasksRef = useRef(tasks);
    const liveTasksRef = useRef(null);
    const onReorderRef = useRef(onReorderTasks);
    const onDragActiveRef = useRef(onDragActiveChange);
    const clickTimerRef = useRef(null);

    useEffect(() => {
        tasksRef.current = tasks;
        onReorderRef.current = onReorderTasks;
        onDragActiveRef.current = onDragActiveChange;
    });

    const dragRuntimeRef = useRef({
        holdTimer: null,
        singleTapTimer: null,
        tapCount: 0,
        lastTapTaskId: null,
        isHolding: false,
        isDragging: false,
        hasMovedDuringDrag: false,
        activeTask: null,
        activeRowEl: null,
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        dragStartX: 0,
        dragStartY: 0,
        ghostLeft: 0,
        ghostWidth: 0,
        startTime: 0,
        lastSwapKey: null,
        scrollRaf: null,
    });

    // Lock page scroll & selection cleanly in an effect while a task is actively being dragged
    useEffect(() => {
        if (!draggingId) return undefined;
        const prevTouchAction = document.body.style.touchAction;
        const prevOverscroll = document.documentElement.style.overscrollBehavior;
        const prevUserSelect = document.body.style.userSelect;
        document.body.style.touchAction = 'none';
        document.documentElement.style.overscrollBehavior = 'none';
        document.body.style.userSelect = 'none';
        return () => {
            document.body.style.touchAction = prevTouchAction;
            document.documentElement.style.overscrollBehavior = prevOverscroll;
            document.body.style.userSelect = prevUserSelect;
        };
    }, [draggingId]);

    // Persistent non-passive window touch listeners registered on mount so mobile browsers
    // ALWAYS honor preventDefault() the instant long-press drag activates without racing scroll.
    useEffect(() => {
        const rt = dragRuntimeRef.current;

        const finishDrag = (commit) => {
            clearTimeout(rt.holdTimer);
            rt.holdTimer = null;
            rt.isHolding = false;

            if (!rt.isDragging) return;

            if (rt.scrollRaf) {
                cancelAnimationFrame(rt.scrollRaf);
                rt.scrollRaf = null;
            }

            const finalOrder = liveTasksRef.current;
            rt.isDragging = false;
            rt.hasMovedDuringDrag = false;
            rt.activeTask = null;
            rt.activeRowEl = null;
            rt.lastSwapKey = null;
            liveTasksRef.current = null;

            setDraggingId(null);
            setDragGhost(null);
            setLiveDragTasks(null);
            onDragActiveRef.current?.(false);

            if (commit && finalOrder) {
                onReorderRef.current?.(finalOrder);
            }
        };

        const handleWindowTouchMove = (ev) => {
            if (!rt.isHolding && !rt.isDragging) return;

            const touch = ev.touches?.[0];
            if (!touch) return;

            rt.lastX = touch.clientX;
            rt.lastY = touch.clientY;

            // Before 380ms hold completes: cancel hold if finger scrolls, let native scroll run freely
            if (!rt.isDragging) {
                const moveX = Math.abs(touch.clientX - rt.startX);
                const moveY = Math.abs(touch.clientY - rt.startY);
                if (moveX > 8 || moveY > 8) {
                    clearTimeout(rt.holdTimer);
                    rt.holdTimer = null;
                    rt.isHolding = false;
                }
                return;
            }

            // Active drag: strictly block browser scrolling & bounce
            if (ev.cancelable) ev.preventDefault();
            ev.stopPropagation();

            const rawDx = touch.clientX - rt.dragStartX;
            const dy = touch.clientY - rt.dragStartY;
            if (!rt.hasMovedDuringDrag && (Math.abs(rawDx) > 6 || Math.abs(dy) > 6)) {
                rt.hasMovedDuringDrag = true;
            }

            // Clamp horizontal drift inside viewport so mobile browsers never auto-zoom
            const minDx = -rt.ghostLeft + 8;
            const maxDx = window.innerWidth - (rt.ghostLeft + rt.ghostWidth) - 8;
            const dx = Math.max(minDx, Math.min(maxDx, rawDx));

            if (ghostElRef.current) {
                ghostElRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.03)`;
            }

            const draggedTask = rt.activeTask;
            if (!draggedTask) return;

            const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
            const overRow = elUnder?.closest?.(
                '[data-mobile-todo-row="true"]:not([data-is-placeholder="true"])'
            );

            if (overRow) {
                const overId = overRow.getAttribute('data-task-id');
                const overSubjectRaw = overRow.getAttribute('data-subject-id');
                const overSubjectId = overSubjectRaw === '__null__' ? null : overSubjectRaw;

                if (overId && overId !== draggedTask.id) {
                    // Midpoint hysteresis prevents rapid back-and-forth jitter on card boundaries
                    const overRect = overRow.getBoundingClientRect();
                    const relY = (touch.clientY - overRect.top) / Math.max(1, overRect.height);
                    if (relY >= 0.44 && relY <= 0.56) return;

                    const insertAfter = relY > 0.56;
                    const swapKey = `${overId}|${overSubjectRaw}|${insertAfter}`;

                    if (rt.lastSwapKey !== swapKey) {
                        rt.lastSwapKey = swapKey;
                        const currentList = liveTasksRef.current || tasksRef.current;
                        const nextList = moveTaskToSubjectAndSlot(
                            currentList,
                            draggedTask.id,
                            overSubjectId,
                            overId,
                            insertAfter
                        );
                        if (nextList !== currentList) {
                            liveTasksRef.current = nextList;
                            setLiveDragTasks(nextList);
                        }
                    }
                }
                return;
            }

            const overHeader = elUnder?.closest?.('[data-mobile-subject-header="true"]');
            if (overHeader) {
                const headerSubjRaw = overHeader.getAttribute('data-subject-id');
                const headerSubjId = headerSubjRaw === '__null__' ? null : headerSubjRaw;
                const swapKey = `hdr|${headerSubjRaw}`;

                if (rt.lastSwapKey !== swapKey) {
                    rt.lastSwapKey = swapKey;
                    const currentList = liveTasksRef.current || tasksRef.current;
                    const nextList = moveTaskToSubjectAndSlot(
                        currentList,
                        draggedTask.id,
                        headerSubjId,
                        null,
                        true
                    );
                    if (nextList !== currentList) {
                        liveTasksRef.current = nextList;
                        setLiveDragTasks(nextList);
                    }
                }
            }
        };

        const handleWindowTouchEnd = () => finishDrag(true);
        const handleWindowTouchCancel = () => finishDrag(false);

        window.addEventListener('touchmove', handleWindowTouchMove, { passive: false });
        window.addEventListener('touchend', handleWindowTouchEnd, { passive: true });
        window.addEventListener('touchcancel', handleWindowTouchCancel, { passive: true });

        return () => {
            clearTimeout(rt.holdTimer);
            clearTimeout(rt.singleTapTimer);
            clearTimeout(clickTimerRef.current);
            if (rt.scrollRaf) cancelAnimationFrame(rt.scrollRaf);
            window.removeEventListener('touchmove', handleWindowTouchMove);
            window.removeEventListener('touchend', handleWindowTouchEnd);
            window.removeEventListener('touchcancel', handleWindowTouchCancel);
        };
    }, []);

    const renderedTasks = liveDragTasks || tasks;
    const groups = groupTasksBySubject(renderedTasks, getSubjectById);

    const activateDragSession = (task, rowEl) => {
        const rt = dragRuntimeRef.current;
        if (!rowEl || !rt.isHolding) return;

        // Re-measure live viewport rect right when drag starts so ghost never spawns offset
        const liveRect = rowEl.getBoundingClientRect();

        rt.isHolding = false;
        rt.isDragging = true;
        rt.hasMovedDuringDrag = false;
        rt.activeTask = task;
        rt.dragStartX = rt.lastX;
        rt.dragStartY = rt.lastY;
        rt.ghostLeft = liveRect.left;
        rt.ghostWidth = liveRect.width;
        rt.tapCount = 0;
        rt.lastSwapKey = null;
        clearTimeout(rt.singleTapTimer);

        if (navigator.vibrate) navigator.vibrate(45);

        const initialList = [...tasksRef.current];
        liveTasksRef.current = initialList;
        setLiveDragTasks(initialList);
        setDraggingId(task.id);
        onDragActiveRef.current?.(true);
        setDragGhost({
            text: task.text,
            status: task.status,
            width: liveRect.width,
            height: liveRect.height,
            left: liveRect.left,
            top: liveRect.top,
        });

        // Smooth proportional edge auto-scroll (only after user actually starts moving finger)
        const autoScrollLoop = () => {
            if (!rt.isDragging) return;
            if (rt.hasMovedDuringDrag) {
                const y = rt.lastY;
                const vh = window.innerHeight;
                const topZone = 72;
                const bottomZone = 115;

                if (y < topZone) {
                    const intensity = Math.max(0.25, (topZone - y) / topZone);
                    window.scrollBy(0, -Math.round(2 + intensity * 6));
                } else if (y > vh - bottomZone) {
                    const intensity = Math.max(0.25, (y - (vh - bottomZone)) / bottomZone);
                    window.scrollBy(0, Math.round(2 + intensity * 6));
                }
            }
            rt.scrollRaf = requestAnimationFrame(autoScrollLoop);
        };
        rt.scrollRaf = requestAnimationFrame(autoScrollLoop);
    };

    const handleTouchStart = (e, task) => {
        if (editingTaskId === task.id) return;
        if (e.target.closest('[data-todo-control="true"]')) return;

        const touch = e.touches?.[0];
        if (!touch) return;

        const rt = dragRuntimeRef.current;
        clearTimeout(rt.holdTimer);

        const rowEl = e.currentTarget;
        rt.isHolding = true;
        rt.isDragging = false;
        rt.activeRowEl = rowEl;
        rt.startX = touch.clientX;
        rt.startY = touch.clientY;
        rt.lastX = touch.clientX;
        rt.lastY = touch.clientY;
        rt.startTime = e.timeStamp;

        rt.holdTimer = setTimeout(() => {
            activateDragSession(task, rowEl);
        }, 380);
    };

    const handleTouchEnd = (e, task) => {
        if (editingTaskId === task.id) return;
        const rt = dragRuntimeRef.current;
        clearTimeout(rt.holdTimer);
        rt.holdTimer = null;
        rt.isHolding = false;

        if (rt.isDragging) return;
        if (e.target.closest('[data-todo-control="true"]')) return;

        const touch = e.changedTouches?.[0];
        if (!touch) return;

        const duration = e.timeStamp - rt.startTime;
        const deltaX = Math.abs(touch.clientX - rt.startX);
        const deltaY = Math.abs(touch.clientY - rt.startY);

        if (duration < 420 && deltaX < 14 && deltaY < 14) {
            e.preventDefault();
            if (rt.tapCount === 1 && rt.lastTapTaskId === task.id) {
                clearTimeout(rt.singleTapTimer);
                rt.tapCount = 0;
                rt.lastTapTaskId = null;
                editDraftRef.current = task.text;
                onStartEdit?.(task.id);
            } else {
                rt.tapCount = 1;
                rt.lastTapTaskId = task.id;
                rt.singleTapTimer = setTimeout(() => {
                    rt.tapCount = 0;
                    rt.lastTapTaskId = null;
                    onCycleStatus?.(task.id);
                }, 230);
            }
        }
    };

    const handleRowClick = (e, task) => {
        if (editingTaskId === task.id) return;
        if (e.target.closest('[data-todo-control="true"]')) return;

        if (e.detail === 1) {
            clearTimeout(clickTimerRef.current);
            clickTimerRef.current = setTimeout(() => {
                onCycleStatus?.(task.id);
            }, 220);
        } else if (e.detail >= 2) {
            clearTimeout(clickTimerRef.current);
            editDraftRef.current = task.text;
            onStartEdit?.(task.id);
        }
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
                    No tasks for {dateLabel}.
                </Typography>
            </Box>
        );
    }

    return (
        <>
            <Stack spacing={1.5}>
                {groups.map((group) => {
                    const isGeneral = group.key === GENERAL_GROUP_KEY;
                    const subjectAttr = group.subjectId ?? '__null__';

                    return (
                        <Box key={group.key}>
                            {!isGeneral && (
                                <Typography
                                    data-mobile-subject-header="true"
                                    data-subject-id={subjectAttr}
                                    sx={{
                                        ...styles.subjectHeader,
                                        color: group.color || 'var(--color-text-muted)',
                                    }}
                                >
                                    {group.label}
                                </Typography>
                            )}

                            <Stack spacing={1.25}>
                                {group.tasks.map((task) => {
                                    const isDone = task.status === 'done';
                                    const isEditing = editingTaskId === task.id;
                                    const isDragging = draggingId === task.id;

                                    return (
                                        <Box
                                            key={task.id}
                                            data-mobile-todo-row="true"
                                            data-task-id={task.id}
                                            data-subject-id={subjectAttr}
                                            data-is-placeholder={isDragging ? 'true' : 'false'}
                                            onContextMenu={(e) => {
                                                if (!isEditing) e.preventDefault();
                                            }}
                                            onTouchStart={(e) => handleTouchStart(e, task)}
                                            onTouchEnd={(e) => handleTouchEnd(e, task)}
                                            onClick={(e) => handleRowClick(e, task)}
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
                                                          transform: 'scale(0.98)',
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
                                            <Box data-todo-control="true">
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
                                                    onCommit={(nextText) =>
                                                        onCommitEdit?.(task.id, nextText)
                                                    }
                                                />
                                            ) : (
                                                <Typography
                                                    sx={{
                                                        flex: 1,
                                                        minWidth: 0,
                                                        fontSize: '0.96rem',
                                                        fontWeight: 600,
                                                        lineHeight: 1.4,
                                                        color: isDone
                                                            ? 'var(--color-primary)'
                                                            : 'var(--color-text)',
                                                        opacity: isDone ? 0.65 : 1,
                                                        textDecoration: isDone
                                                            ? 'line-through'
                                                            : 'none',
                                                        wordBreak: 'break-word',
                                                    }}
                                                >
                                                    {task.text}
                                                </Typography>
                                            )}

                                            <Box data-todo-control="true">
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
                                                            sanitizeText(editDraftRef.current, 240) ||
                                                            task.text;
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
                })}
            </Stack>

            {/* Portaled Flying-Glass Card (locked to viewport coordinates) */}
            {dragGhost && typeof document !== 'undefined'
                ? createPortal(
                      <Box
                          ref={ghostElRef}
                          sx={{
                              position: 'fixed',
                              left: `${dragGhost.left}px`,
                              top: `${dragGhost.top}px`,
                              width: `${dragGhost.width}px`,
                              minHeight: `${dragGhost.height}px`,
                              transform: 'translate3d(0, 0, 0) scale(1.03)',
                              willChange: 'transform',
                              zIndex: 99999,
                              pointerEvents: 'none',
                              borderRadius: '14px',
                              px: '12px',
                              py: '12px',
                              background: 'color-mix(in srgb, var(--color-surface) 92%, transparent)',
                              backdropFilter: 'blur(20px)',
                              WebkitBackdropFilter: 'blur(20px)',
                              border: '1px solid var(--color-primary)',
                              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.72)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              boxSizing: 'border-box',
                          }}
                      >
                          <TaskStatusControl status={dragGhost.status} taskText={dragGhost.text} />
                          <Typography
                              sx={{
                                  flex: 1,
                                  fontSize: '0.96rem',
                                  fontWeight: 600,
                                  color: 'var(--color-text)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                              }}
                          >
                              {dragGhost.text}
                          </Typography>
                      </Box>,
                      document.body
                  )
                : null}
        </>
    );
}
