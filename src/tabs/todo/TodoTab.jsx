// src/tabs/todo/TodoTab.jsx
import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import DatePicker from '@ui/DatePicker';
import GlassInput from '@ui/GlassInput';
import GlassPanel from '@ui/GlassPanel';
import SubjectTray from '@ui/SubjectTray';
import { PrimaryButton } from '@ui/Button';
import { useToast } from '@ui/Toast';
import { useSubjects } from '@/hooks/useSubjects';
import { FUTURE_COMPLETE_WARNING, useTodos } from '@/hooks/useTodos';
import { useUserProfile } from '@/hooks/useUserProfile';
import { getDateKey, getRelativeDateLabel, isFutureDateKey } from '@/utils/dates';
import { sanitizeText } from '@/utils/sanitize';
import TaskEditModal from '@tabs/todo/TaskEditModal';
import TodoDesktop from '@tabs/todo/TodoDesktop';
import TodoMobile from '@tabs/todo/TodoMobile';
import {
    formatTasksForClipboard,
    moveTaskWithinGroup,
} from '@tabs/todo/todoUtils';

async function writeClipboardText(text) {
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
    }

    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    document.body.removeChild(helper);
}

export default function TodoTab({ uid = null }) {
    const isDesktop = useMediaQuery('(min-width: 768px)');
    const { profile } = useUserProfile(uid);
    const { groups, getSubjectById } = useSubjects(uid);
    const { showToast } = useToast();

    const [currentDate, setCurrentDate] = useState(() => new Date());
    const [newTaskText, setNewTaskText] = useState('');
    const [selectedSubjectId, setSelectedSubjectId] = useState(null);
    const [editingState, setEditingState] = useState(null);
    const [isDraggingTask, setIsDraggingTask] = useState(false);

    const swipeStartRef = useRef(null);

    const dateKey = getDateKey(currentDate);
    const dateLabel = getRelativeDateLabel(currentDate);
    const isFutureDate = isFutureDateKey(dateKey);

    const {
        tasks,
        loading,
        addTask,
        updateTask,
        cycleTaskStatus,
        setTaskStatus,
        deleteTask,
        reorderTasks,
        shiftTaskToTomorrow,
    } = useTodos(uid, dateKey);

    const activeEditingTask = editingState
        ? tasks.find((t) => t.id === editingState.taskId) || null
        : null;
    const editingGroupTasks = editingState?.groupTaskIds
        ? editingState.groupTaskIds
              .map((id) => tasks.find((t) => t.id === id))
              .filter(Boolean)
        : [];
    const editingGroupIndex = activeEditingTask
        ? editingGroupTasks.findIndex((t) => t.id === activeEditingTask.id)
        : -1;

    const handleCopyDayTasks = async () => {
        const formatted = formatTasksForClipboard(dateKey, tasks, getSubjectById);
        try {
            await writeClipboardText(formatted);
            showToast('Tasks copied', 'success');
        } catch {
            showToast('Could not copy tasks to clipboard', 'error');
        }
    };

    const handleAddTask = async () => {
        const cleaned = sanitizeText(newTaskText, 240);
        if (!cleaned) {
            showToast('Task cannot be empty', 'error');
            return;
        }

        setNewTaskText('');
        const res = await addTask(cleaned, selectedSubjectId);
        if (!res.ok) {
            showToast(res.error, 'error');
        }
    };

    const handleCycleStatus = async (taskId) => {
        const res = await cycleTaskStatus(taskId);
        if (!res.ok) {
            showToast(res.error, res.blockedFuture ? 'warning' : 'error');
        }
    };

    const handleMoveTask = async (taskId, targetStatus, nextOrdered) => {
        const res = await setTaskStatus(taskId, targetStatus, nextOrdered);
        if (!res.ok) {
            showToast(res.error, res.blockedFuture ? 'warning' : 'error');
        }
    };

    const handleSaveEdit = async (taskId, patch) => {
        const res = await updateTask(taskId, patch);
        if (!res.ok) {
            showToast(res.error, res.blockedFuture ? 'warning' : 'error');
        }
    };

    const handleDeleteTask = async (taskId) => {
        const res = await deleteTask(taskId);
        if (!res.ok) {
            showToast(res.error, 'error');
        }
    };

    const handleShiftToTomorrow = async (task) => {
        const res = await shiftTaskToTomorrow(task);
        if (!res.ok) {
            showToast(res.error, 'error');
        }
    };

    const handleReorderTasks = async (nextTasks) => {
        const res = await reorderTasks(nextTasks);
        if (!res.ok) {
            showToast(res.error, 'error');
        }
    };

    const handleMoveBy = async (taskId, delta) => {
        const nextTasks = moveTaskWithinGroup(tasks, editingGroupTasks, taskId, delta);
        if (nextTasks !== tasks) {
            await handleReorderTasks(nextTasks);
        }
    };

    const handleTouchStart = (e) => {
        if (!profile.preferences.globalSwipe || editingState || isDraggingTask) {
            swipeStartRef.current = null;
            return;
        }
        const target = e.target;
        if (
            target?.closest?.('[data-no-date-swipe="true"]') ||
            ['INPUT', 'TEXTAREA', 'BUTTON'].includes(target?.tagName)
        ) {
            swipeStartRef.current = null;
            return;
        }
        const touch = e.touches?.[0];
        if (!touch) return;
        swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
    };

    const handleTouchEnd = (e) => {
        const start = swipeStartRef.current;
        swipeStartRef.current = null;
        if (!start || !profile.preferences.globalSwipe || editingState || isDraggingTask) return;

        const touch = e.changedTouches?.[0];
        if (!touch) return;

        const dx = start.x - touch.clientX;
        const dy = start.y - touch.clientY;
        if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) {
            setCurrentDate((prev) => {
                const next = new Date(prev);
                next.setDate(next.getDate() + (dx > 0 ? 1 : -1));
                return next;
            });
        }
    };

    return (
        <Box
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            sx={{
                px: { xs: '16px', sm: '24px' },
                pt: '24px',
                pb: 'var(--nav-height)',
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                maxWidth: isDesktop ? 'var(--max-desktop-width)' : '580px',
                margin: '0 auto',
                animation: 'fadeIn 0.25s ease',
            }}
        >
            {/* Header */}
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px',
                    px: '4px',
                }}
            >
                <Box
                    component="button"
                    type="button"
                    aria-label="Copy day tasks to clipboard"
                    title="Tap to copy day's tasks"
                    onClick={handleCopyDayTasks}
                    sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        margin: 0,
                        cursor: 'pointer',
                        transition: 'var(--trans-fast)',
                        '&:active': { transform: 'scale(0.97)' },
                    }}
                >
                    <Typography
                        variant="h4"
                        sx={{
                            fontWeight: 800,
                            letterSpacing: '-0.6px',
                            color: 'var(--color-text)',
                        }}
                    >
                        Todo
                    </Typography>
                    <Box
                        component="span"
                        sx={{
                            display: 'inline-flex',
                            color: 'var(--color-text-muted)',
                            mt: '4px',
                        }}
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                    </Box>
                </Box>

                <Box data-no-date-swipe="true">
                    <DatePicker
                        value={currentDate}
                        onChange={(nextDate) => {
                            if (nextDate) setCurrentDate(nextDate);
                        }}
                    />
                </Box>
            </Box>

            {/* Task Composer + Hierarchical SubjectTray */}
            <GlassPanel
                sx={{
                    p: 0,
                    overflow: 'hidden',
                    borderRadius: 'var(--rad-lg)',
                }}
            >
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        px: '14px',
                        py: '10px',
                    }}
                >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <GlassInput
                            type="text"
                            maxLength={240}
                            placeholder="Add a task..."
                            value={newTaskText}
                            onChange={(e) => setNewTaskText(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleAddTask();
                            }}
                            style={{
                                textAlign: 'left',
                                border: 'none',
                                background: 'transparent',
                                padding: '8px 4px',
                                borderRadius: 'var(--rad-sm)',
                                fontWeight: 600,
                            }}
                        />
                    </Box>

                    <PrimaryButton
                        size="small"
                        aria-label="Add task"
                        onClick={handleAddTask}
                        sx={{
                            minWidth: '40px',
                            width: '40px',
                            height: '38px',
                            p: 0,
                            borderRadius: 'var(--rad-md)',
                            fontSize: '1.25rem',
                            lineHeight: 1,
                        }}
                    >
                        +
                    </PrimaryButton>
                </Box>

                <Divider sx={{ borderColor: 'var(--color-glass-border)' }} />

                <Box
                    data-no-date-swipe="true"
                    sx={{ px: '12px', pt: '8px', pb: '4px' }}
                >
                    <SubjectTray
                        groups={groups}
                        selectedSubjectId={selectedSubjectId}
                        onSelectSubject={(id) => setSelectedSubjectId(id)}
                        layout="horizontal"
                    />
                </Box>
            </GlassPanel>

            {/* Main Task List / Kanban */}
            {loading && tasks.length === 0 ? (
                <GlassPanel sx={{ p: 3, borderRadius: 'var(--rad-lg)' }}>
                    <Typography
                        sx={{
                            fontSize: '0.84rem',
                            color: 'var(--color-text-muted)',
                            textAlign: 'center',
                        }}
                    >
                        Loading tasks...
                    </Typography>
                </GlassPanel>
            ) : isDesktop ? (
                <TodoDesktop
                    tasks={tasks}
                    isFutureDate={isFutureDate}
                    getSubjectById={getSubjectById}
                    onCycleStatus={handleCycleStatus}
                    onMoveTask={handleMoveTask}
                    onEditTask={(task, groupTasks) =>
                        setEditingState({
                            taskId: task.id,
                            groupTaskIds: groupTasks.map((t) => t.id),
                        })
                    }
                    onShiftToTomorrow={handleShiftToTomorrow}
                    onDeleteTask={handleDeleteTask}
                    onBlockedFuture={() => showToast(FUTURE_COMPLETE_WARNING, 'warning')}
                />
            ) : (
                <TodoMobile
                    tasks={tasks}
                    dateLabel={dateLabel}
                    getSubjectById={getSubjectById}
                    onCycleStatus={handleCycleStatus}
                    onEditTask={(task, groupTasks) =>
                        setEditingState({
                            taskId: task.id,
                            groupTaskIds: groupTasks.map((t) => t.id),
                        })
                    }
                    onReorderTasks={handleReorderTasks}
                    onDragActiveChange={setIsDraggingTask}
                />
            )}

            <TaskEditModal
                task={activeEditingTask}
                isOpen={Boolean(activeEditingTask)}
                groups={groups}
                isFutureDate={isFutureDate}
                canMoveUp={editingGroupIndex > 0}
                canMoveDown={
                    editingGroupIndex !== -1 &&
                    editingGroupIndex < editingGroupTasks.length - 1
                }
                onClose={() => setEditingState(null)}
                onSave={handleSaveEdit}
                onDelete={handleDeleteTask}
                onShiftToTomorrow={handleShiftToTomorrow}
                onMoveBy={handleMoveBy}
            />
        </Box>
    );
}
