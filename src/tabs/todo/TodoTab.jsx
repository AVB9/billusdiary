// src/tabs/todo/TodoTab.jsx
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import {
    NAV_VISIBILITY_EVENT,
    SET_NAV_VISIBLE_EVENT,
} from '@layout/BottomNav';
import DatePicker from '@ui/DatePicker';
import GlassInput from '@ui/GlassInput';
import GlassPanel from '@ui/GlassPanel';
import { TaskListSkeleton } from '@ui/Skeleton';
import SubjectTray from '@ui/SubjectTray';
import { PrimaryButton } from '@ui/Button';
import { useToast } from '@ui/Toast';
import { useSubjects } from '@/hooks/useSubjects';
import { FUTURE_COMPLETE_WARNING, useTodos } from '@/hooks/useTodos';
import { useUserProfile } from '@/hooks/useUserProfile';
import {
    getDateKey,
    getRelativeDateLabel,
    getTodayKey,
    isFutureDateKey,
} from '@/utils/dates';
import { sanitizeText } from '@/utils/sanitize';
import TodoDesktop from '@tabs/todo/TodoDesktop';
import TodoMobile from '@tabs/todo/TodoMobile';
import { formatTasksForClipboard } from '@tabs/todo/todoUtils';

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

export default function TodoTab({ uid = null, isActive = true }) {
    const isDesktop = useMediaQuery('(min-width: 768px)');
    const { profile } = useUserProfile(uid);
    const { groups, getSubjectById } = useSubjects(uid);
    const { showToast } = useToast();

    const [currentDate, setCurrentDate] = useState(() => new Date());
    const [newTaskText, setNewTaskText] = useState('');
    const [selectedSubjectId, setSelectedSubjectId] = useState(null);
    const [isTrayOpen, setIsTrayOpen] = useState(false);
    const [editingTaskId, setEditingTaskId] = useState(null);
    const [isDraggingTask, setIsDraggingTask] = useState(false);
    const [isNavVisible, setIsNavVisible] = useState(true);

    const swipeStartRef = useRef(null);
    const composerDockRef = useRef(null);
    const subjectTrayRef = useRef(null);
    const inputRef = useRef(null);
    const editSaveRef = useRef(null);
    const hasHistoryGuardRef = useRef(false);
    const scrollTimerRef = useRef(null);
    const addBtnTouchedRef = useRef(false);

    const dateKey = getDateKey(currentDate);
    const todayKey = getTodayKey();
    const isNotToday = dateKey !== todayKey;
    const dateLabel = getRelativeDateLabel(currentDate);
    const isFutureDate = isFutureDateKey(dateKey);
    const nextDayDate = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        currentDate.getDate() + 1
    );
    const shiftLabel = `${getRelativeDateLabel(nextDayDate)} ➔`;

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

    // Track live BottomNav visibility so the portal composer stays strictly above it
    useEffect(() => {
        const onNavVisibility = (e) => {
            if (typeof e.detail?.isVisible === 'boolean') {
                setIsNavVisible(e.detail.isVisible);
            }
        };
        window.addEventListener(NAV_VISIBILITY_EVENT, onNavVisibility);
        return () => window.removeEventListener(NAV_VISIBILITY_EVENT, onNavVisibility);
    }, []);

    // Tuck BottomNav away while typing or editing on active Todo tab
    useEffect(() => {
        if (!isActive) return undefined;
        const shouldHideNav = Boolean(isTrayOpen || editingTaskId);
        window.dispatchEvent(
            new CustomEvent(SET_NAV_VISIBLE_EVENT, {
                detail: { hidden: shouldHideNav },
            })
        );
        return () => {
            if (shouldHideNav) {
                window.dispatchEvent(
                    new CustomEvent(SET_NAV_VISIBLE_EVENT, {
                        detail: { hidden: false },
                    })
                );
            }
        };
    }, [isActive, isTrayOpen, editingTaskId]);

    // Close slide-up brick subject tray when tapping outside the floating pill dock
    useEffect(() => {
        if (!isActive || !isTrayOpen) return undefined;

        const handleOutsidePointer = (e) => {
            if (composerDockRef.current?.contains(e.target)) return;
            inputRef.current?.blur?.();
            setIsTrayOpen(false);
        };

        document.addEventListener('pointerdown', handleOutsidePointer);
        return () => document.removeEventListener('pointerdown', handleOutsidePointer);
    }, [isActive, isTrayOpen]);

    // Hardware / browser Back button state machine:
    // 1) If editing task -> exit edit; 2) If focused in float input -> blur & close tray;
    // 3) If on another date -> jump back to Today; 4) Otherwise let browser close the webapp.
    const needsBackGuard = isActive && (Boolean(editingTaskId) || isTrayOpen || isNotToday);

    useEffect(() => {
        if (needsBackGuard && !hasHistoryGuardRef.current) {
            window.history.pushState({ billuTodoGuard: true }, '');
            hasHistoryGuardRef.current = true;
        }
    }, [needsBackGuard]);

    useEffect(() => {
        if (!isActive) return undefined;

        const handlePopState = () => {
            hasHistoryGuardRef.current = false;

            // Priority 1: Exit inline task editing
            if (editingTaskId) {
                if (editSaveRef.current) editSaveRef.current();
                else setEditingTaskId(null);

                // If still on a non-Today date, re-arm one guard so next Back returns to Today
                if (isNotToday) {
                    window.history.pushState({ billuTodoGuard: true }, '');
                    hasHistoryGuardRef.current = true;
                }
                return;
            }

            // Priority 2: Exit focused float input / open subject tray
            if (isTrayOpen || document.activeElement === inputRef.current) {
                inputRef.current?.blur?.();
                setIsTrayOpen(false);

                if (isNotToday) {
                    window.history.pushState({ billuTodoGuard: true }, '');
                    hasHistoryGuardRef.current = true;
                }
                return;
            }

            // Priority 3: On a non-Today date -> jump back to Today (no re-arm, so next Back exits app)
            if (isNotToday) {
                setCurrentDate(new Date());
                window.scrollTo({ top: 0, behavior: 'instant' });
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [isActive, editingTaskId, isTrayOpen, isNotToday]);

    useEffect(() => () => clearTimeout(scrollTimerRef.current), []);

    // TSE (Targeted Scroll Engine): scroll to the bottom of the selected subject's list (or General if none)
    const scrollToSubjectBottom = (subjectId, delay = 0) => {
        clearTimeout(scrollTimerRef.current);

        const performScroll = () => {
            const attr = subjectId ?? '__null__';

            if (!isDesktop) {
                const rows = Array.from(
                    document.querySelectorAll('[data-mobile-todo-row="true"]')
                ).filter((el) => el.getAttribute('data-subject-id') === attr);

                let targetEl = rows.length > 0 ? rows[rows.length - 1] : null;
                if (!targetEl) {
                    targetEl =
                        Array.from(
                            document.querySelectorAll('[data-mobile-subject-header="true"]')
                        ).find((el) => el.getAttribute('data-subject-id') === attr) || null;
                }
                if (!targetEl) return;

                const rect = targetEl.getBoundingClientRect();
                const dockRect = composerDockRef.current?.getBoundingClientRect();
                const trayRect = subjectTrayRef.current?.getBoundingClientRect();
                const trayVisible = Boolean(trayRect && trayRect.height > 0);
                const uiTopEdge = trayVisible
                    ? Math.min(dockRect ? dockRect.top : trayRect.top, trayRect.top)
                    : dockRect
                      ? dockRect.top
                      : window.innerHeight - 140;

                const delta = rect.bottom - uiTopEdge + 18;
                if (Math.abs(delta) > 4) {
                    window.scrollBy({ top: delta, behavior: 'smooth' });
                }
                return;
            }

            const todoCards = Array.from(
                document.querySelectorAll('[data-kanban-column="todo"] [data-kanban-task-id]')
            ).filter((el) => el.getAttribute('data-subject-id') === attr);
            const fallbackCards =
                todoCards.length > 0
                    ? todoCards
                    : Array.from(document.querySelectorAll('[data-kanban-task-id]')).filter(
                          (el) => el.getAttribute('data-subject-id') === attr
                      );

            let targetEl =
                fallbackCards.length > 0 ? fallbackCards[fallbackCards.length - 1] : null;
            if (!targetEl) {
                targetEl =
                    Array.from(
                        document.querySelectorAll('[data-kanban-subject-header="true"]')
                    ).find((el) => el.getAttribute('data-subject-id') === attr) || null;
            }
            if (!targetEl) return;

            const rect = targetEl.getBoundingClientRect();
            const targetTop = Math.max(
                0,
                window.scrollY + rect.top - window.innerHeight / 2 + rect.height / 2
            );
            window.scrollTo({ top: targetTop, behavior: 'smooth' });
        };

        if (delay <= 0) {
            requestAnimationFrame(() => requestAnimationFrame(performScroll));
        } else {
            scrollTimerRef.current = setTimeout(performScroll, delay);
        }
    };

    const handleCopyDayTasks = async () => {
        if (tasks.length === 0) return;
        const formatted = formatTasksForClipboard(dateKey, tasks, getSubjectById);
        try {
            await writeClipboardText(formatted);
            showToast('Tasks Copied!!', 'info');
        } catch {
            showToast('Could not copy tasks', 'error');
        }
    };

    const handleAddTask = () => {
        const cleaned = sanitizeText(newTaskText, 240);
        if (!cleaned) return;

        const targetSubject = selectedSubjectId;
        setNewTaskText('');
        const pending = addTask(cleaned, targetSubject);
        // Scroll immediately on the next paint frame after optimistic insert (zero Firestore wait)
        scrollToSubjectBottom(targetSubject, 0);
        pending.then((res) => {
            if (!res.ok) showToast(res.error, 'error');
        });
    };

    const handleCycleStatus = async (taskId) => {
        const target = tasks.find((t) => t.id === taskId);
        const willComplete = target?.status === 'in-progress';
        const res = await cycleTaskStatus(taskId);
        if (!res.ok) {
            if (res.blockedFuture) showToast(res.error, 'warning');
            else showToast(res.error, 'error');
            return;
        }
        if (willComplete) {
            showToast('MUUWWAHAAAA!!!', 'success');
        }
    };

    const handleMoveTask = async (taskId, targetStatus, nextOrdered) => {
        const prev = tasks.find((t) => t.id === taskId);
        const res = await setTaskStatus(taskId, targetStatus, nextOrdered);
        if (!res.ok) {
            if (res.blockedFuture) showToast(res.error, 'warning');
            else showToast(res.error, 'error');
            return;
        }
        if (targetStatus === 'done' && prev?.status !== 'done') {
            showToast('MUUWWAHAAAA!!!', 'success');
        }
    };

    const handleCommitEdit = async (taskId, nextText) => {
        setEditingTaskId(null);
        const existing = tasks.find((t) => t.id === taskId);
        if (!existing || !nextText || nextText === existing.text) return;
        const res = await updateTask(taskId, { text: nextText });
        if (!res.ok) {
            showToast(res.error, 'error');
        }
    };

    const handleDeleteTask = async (taskId) => {
        if (editingTaskId === taskId) setEditingTaskId(null);
        const res = await deleteTask(taskId);
        if (!res.ok) {
            showToast(res.error, 'error');
        }
    };

    const handleShiftToTomorrow = async (task) => {
        setEditingTaskId(null);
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

    const handleTouchStart = (e) => {
        if (!profile.preferences.globalSwipe || editingTaskId || isDraggingTask) {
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
        if (!start || !profile.preferences.globalSwipe || editingTaskId || isDraggingTask) return;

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
            window.scrollTo({ top: 0, behavior: 'instant' });
        }
    };

    // Anchored strictly above BottomNav (bottom: 30px + ~66px height + 14px gap = 110px)
    // and glides smoothly down to 20px when BottomNav hides on scroll or input focus.
    const composerBottom =
        isNavVisible && !isTrayOpen
            ? 'calc(110px + var(--safe-bottom))'
            : 'calc(20px + var(--safe-bottom))';

    const floatingDock =
        isActive && typeof document !== 'undefined'
            ? createPortal(
                  editingTaskId ? (
                      <Box
                          data-no-date-swipe="true"
                          sx={{
                              position: 'fixed',
                              bottom: 'calc(24px + var(--safe-bottom))',
                              left: '50%',
                              transform: 'translateX(-50%)',
                              zIndex: 1010,
                          }}
                      >
                          <PrimaryButton
                              onMouseDown={(e) => {
                                  e.preventDefault();
                                  editSaveRef.current?.();
                              }}
                              onTouchStart={(e) => {
                                  e.preventDefault();
                                  editSaveRef.current?.();
                              }}
                              sx={{
                                  borderRadius: 'var(--rad-pill)',
                                  px: 4,
                                  py: 1.1,
                                  fontSize: '0.9rem',
                                  fontWeight: 800,
                                  letterSpacing: '0.8px',
                                  textTransform: 'uppercase',
                                  boxShadow: 'var(--shadow-lg)',
                              }}
                          >
                              Done
                          </PrimaryButton>
                      </Box>
                  ) : (
                      <Box
                          ref={composerDockRef}
                          data-no-date-swipe="true"
                          sx={{
                              position: 'fixed',
                              bottom: composerBottom,
                              left: '50%',
                              transform: 'translateX(-50%)',
                              width: 'min(calc(100vw - 28px), 520px)',
                              zIndex: 1005,
                              transition: 'bottom 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                          }}
                      >
                          {/* Bare floating brick-pattern Subject Pills (NO outer rectangle) */}
                          <Box
                              ref={subjectTrayRef}
                              sx={{
                                  position: 'absolute',
                                  bottom: 'calc(100% + 10px)',
                                  left: 0,
                                  right: 0,
                                  opacity: isTrayOpen ? 1 : 0,
                                  transform: isTrayOpen ? 'translateY(0)' : 'translateY(12px)',
                                  pointerEvents: isTrayOpen ? 'auto' : 'none',
                                  visibility: isTrayOpen ? 'visible' : 'hidden',
                                  transition:
                                      'opacity 0.22s ease, transform 0.26s cubic-bezier(0.4, 0, 0.2, 1), visibility 0.22s ease',
                              }}
                          >
                              <SubjectTray
                                  groups={groups}
                                  selectedSubjectId={selectedSubjectId}
                                  onSelectSubject={(id) => {
                                      setSelectedSubjectId(id);
                                      scrollToSubjectBottom(id, 0);
                                  }}
                                  layout="brick"
                                  preserveFocus
                              />
                          </Box>

                          {/* True Pill Input Bar anchored strictly above BottomNav */}
                          <GlassPanel
                              sx={{
                                  p: '6px 8px 6px 18px',
                                  borderRadius: 'var(--rad-pill)',
                                  background:
                                      'color-mix(in srgb, var(--color-surface) 88%, transparent)',
                                  border: '1px solid var(--color-glass-border)',
                                  borderTop: '1px solid var(--color-glass-white)',
                                  boxShadow: 'var(--shadow-lg)',
                                  display: 'flex',
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: '8px',
                              }}
                          >
                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                  <GlassInput
                                      ref={inputRef}
                                      name="billu-task-composer"
                                      maxLength={240}
                                      placeholder="Add a task..."
                                      enterKeyHint="send"
                                      value={newTaskText}
                                      onFocus={() => {
                                          setIsTrayOpen(true);
                                          scrollToSubjectBottom(selectedSubjectId, 280);
                                      }}
                                      onClick={() => setIsTrayOpen(true)}
                                      onChange={(e) => setNewTaskText(e.target.value)}
                                      onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                              e.preventDefault();
                                              handleAddTask();
                                          }
                                      }}
                                      style={{
                                          textAlign: 'left',
                                          border: 'none',
                                          background: 'transparent',
                                          padding: '6px 2px',
                                          fontWeight: 600,
                                      }}
                                  />
                              </Box>

                              <PrimaryButton
                                  size="small"
                                  aria-label="Add task"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onTouchStart={(e) => e.preventDefault()}
                                  onTouchEnd={(e) => {
                                      e.preventDefault();
                                      addBtnTouchedRef.current = true;
                                      handleAddTask();
                                      inputRef.current?.focus?.({ preventScroll: true });
                                  }}
                                  onClick={() => {
                                      if (addBtnTouchedRef.current) {
                                          addBtnTouchedRef.current = false;
                                          return;
                                      }
                                      handleAddTask();
                                      inputRef.current?.focus?.({ preventScroll: true });
                                  }}
                                  sx={{
                                      minWidth: '36px',
                                      width: '36px',
                                      height: '36px',
                                      p: 0,
                                      borderRadius: 'var(--rad-circle)',
                                      fontSize: '1.25rem',
                                      lineHeight: 1,
                                      flexShrink: 0,
                                  }}
                              >
                                  +
                              </PrimaryButton>
                          </GlassPanel>
                      </Box>
                  ),
                  document.body
              )
            : null;

    return (
        <Box
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            sx={{
                px: { xs: '16px', sm: '24px' },
                pt: '24px',
                pb: 'calc(185px + var(--safe-bottom))',
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                maxWidth: isDesktop ? 'var(--max-desktop-width)' : '580px',
                margin: '0 auto',
            }}
        >
            {/* Header: Tap Todo title to copy tasks (GOS-CodeBase) + Date Pill */}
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
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        margin: 0,
                        cursor: tasks.length > 0 ? 'pointer' : 'default',
                        transition: 'transform 0.12s ease',
                        '&:active': tasks.length > 0 ? { transform: 'scale(0.92)' } : undefined,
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
                </Box>

                <Box data-no-date-swipe="true">
                    <DatePicker
                        value={currentDate}
                        onChange={(nextDate) => {
                            if (nextDate) {
                                setCurrentDate(nextDate);
                                window.scrollTo({ top: 0, behavior: 'instant' });
                            }
                        }}
                    />
                </Box>
            </Box>

            {/* Main Task List / Kanban */}
            {loading && tasks.length === 0 ? (
                <TaskListSkeleton isDesktop={isDesktop} />
            ) : isDesktop ? (
                <TodoDesktop
                    tasks={tasks}
                    isFutureDate={isFutureDate}
                    shiftLabel={shiftLabel}
                    editingTaskId={editingTaskId}
                    editSaveRef={editSaveRef}
                    getSubjectById={getSubjectById}
                    onCycleStatus={handleCycleStatus}
                    onMoveTask={handleMoveTask}
                    onStartEdit={(id) => {
                        setIsTrayOpen(false);
                        setEditingTaskId(id);
                    }}
                    onCommitEdit={handleCommitEdit}
                    onShiftToTomorrow={handleShiftToTomorrow}
                    onDeleteTask={handleDeleteTask}
                    onBlockedFuture={() => showToast(FUTURE_COMPLETE_WARNING, 'warning')}
                />
            ) : (
                <TodoMobile
                    tasks={tasks}
                    dateLabel={dateLabel}
                    shiftLabel={shiftLabel}
                    editingTaskId={editingTaskId}
                    editSaveRef={editSaveRef}
                    getSubjectById={getSubjectById}
                    onCycleStatus={handleCycleStatus}
                    onStartEdit={(id) => {
                        setIsTrayOpen(false);
                        setEditingTaskId(id);
                    }}
                    onCommitEdit={handleCommitEdit}
                    onShiftToTomorrow={handleShiftToTomorrow}
                    onDeleteTask={handleDeleteTask}
                    onReorderTasks={handleReorderTasks}
                    onDragActiveChange={setIsDraggingTask}
                />
            )}

            {floatingDock}
        </Box>
    );
}
