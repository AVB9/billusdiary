// src/tabs/planner/PlannerTab.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { SET_NAV_VISIBLE_EVENT } from '@layout/BottomNav';
import GlassPanel from '@ui/GlassPanel';
import { PlannerSkeleton } from '@ui/Skeleton';
import { useToast } from '@ui/Toast';
import { PLANNER_FUTURE_WARNING, usePlanner } from '@/hooks/usePlanner';
import { useSubjects } from '@/hooks/useSubjects';
import { useTrackpadSwipe } from '@/hooks/useTrackpadSwipe';
import { getTodayKey } from '@/utils/dates';
import MonthPickerModal from '@tabs/planner/MonthPickerModal';
import PlannerDesktop from '@tabs/planner/PlannerDesktop';
import PlannerMobile from '@tabs/planner/PlannerMobile';
import PlannerTargetModal from '@tabs/planner/PlannerTargetModal';
import { generateMonthData } from '@tabs/planner/plannerUtils';

const arrowButtonSx = {
    color: 'var(--color-text)',
    fontSize: '1.35rem',
    lineHeight: 1,
    width: '32px',
    height: '32px',
    padding: 0,
    flexShrink: 0,
    backgroundColor: 'transparent',
    transition: 'color 0.16s ease, transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1)',
    '&:hover': { backgroundColor: 'transparent' },
    '@media (hover: hover) and (pointer: fine)': {
        '&:hover': {
            color: 'var(--color-primary)',
            backgroundColor: 'var(--color-glass-bg)',
        },
    },
    '&:active': {
        color: 'var(--color-primary)',
        transform: 'scale(0.88)',
    },
};

export default function PlannerTab({ uid = null, isActive = true }) {
    const isDesktop = useMediaQuery('(min-width: 768px)');
    const { groups, getSubjectById } = useSubjects(uid);
    const { targets, completed, loading, saveTarget, clearTarget, toggleComplete } =
        usePlanner(uid);
    const { showToast } = useToast();

    const [viewDate, setViewDate] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return d;
    });
    const [selectedDateKey, setSelectedDateKey] = useState(() => getTodayKey());
    const [editorState, setEditorState] = useState(null); // { dateKey, dateObj }
    const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
    const [justCompletedDateKey, setJustCompletedDateKey] = useState(null);

    const scratchTimerRef = useRef(null);
    const monthSwipeRef = useRef({ startX: 0, isSwiping: false });

    const monthData = useMemo(
        () => generateMonthData(viewDate, targets, completed, getSubjectById),
        [viewDate, targets, completed, getSubjectById]
    );

    // Tuck BottomNav away while editing a target on mobile
    useEffect(() => {
        if (!isActive) return undefined;
        const shouldHideNav = Boolean(editorState && !isDesktop);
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
    }, [isActive, editorState, isDesktop]);

    useEffect(() => () => clearTimeout(scratchTimerRef.current), []);

    const handleStepMonth = (delta) => {
        setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    };

    // Desktop two-finger trackpad horizontal swipe -> change month
    useTrackpadSwipe({
        enabled: Boolean(isActive && isDesktop && !editorState && !isMonthPickerOpen),
        onSwipeLeft: () => handleStepMonth(1),
        onSwipeRight: () => handleStepMonth(-1),
    });

    const handleSelectMonth = (year, month) => {
        setViewDate(new Date(year, month, 1));
    };

    const handleReturnToday = () => {
        const now = new Date();
        setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
        setSelectedDateKey(getTodayKey());
    };

    const handleOpenEditor = (dateKey, dateObj) => {
        setSelectedDateKey(dateKey);
        setEditorState({ dateKey, dateObj });
    };

    const handleSaveTarget = async ({ topic, subjectId }) => {
        if (!editorState) return;
        const cleaned = topic.trim();
        if (!cleaned) {
            showToast('Enter a target to save', 'warning');
            return;
        }
        const targetKey = editorState.dateKey;
        setEditorState(null);
        const res = await saveTarget(targetKey, { topic: cleaned, subjectId });
        if (!res.ok) showToast(res.error, 'error');
    };

    const handleClearTarget = async () => {
        if (!editorState) return;
        const targetKey = editorState.dateKey;
        setEditorState(null);
        const res = await clearTarget(targetKey);
        if (!res.ok) showToast(res.error, 'error');
    };

    const handleToggleComplete = async (dateKey) => {
        const res = await toggleComplete(dateKey);
        if (!res.ok) {
            if (res.blockedFuture) showToast(PLANNER_FUTURE_WARNING, 'warning');
            else if (res.error) showToast(res.error, 'error');
            return;
        }

        if (res.completed) {
            clearTimeout(scratchTimerRef.current);
            setJustCompletedDateKey(dateKey);
            if (navigator.vibrate) navigator.vibrate(50);
            showToast('MUUWWAHAAAA!!!', 'success');
            scratchTimerRef.current = setTimeout(() => {
                setJustCompletedDateKey(null);
            }, 450);
        } else {
            setJustCompletedDateKey(null);
        }
    };

    const activeEditorTarget = editorState ? targets[editorState.dateKey] || null : null;

    // Unified Fixed Full-Width Blur-Fade Header (matches TodoTab 1:1)
    const fixedTopHeader =
        isActive && typeof document !== 'undefined'
            ? createPortal(
                  <Box
                      sx={{
                          position: 'fixed',
                          top: 0,
                          left: 0,
                          right: 0,
                          zIndex: 950,
                          pointerEvents: 'none',
                          '&::before': {
                              content: '""',
                              position: 'absolute',
                              inset: 0,
                              bottom: '-18px',
                              zIndex: -1,
                              pointerEvents: 'none',
                              background:
                                  'linear-gradient(to bottom, color-mix(in srgb, var(--color-bg) 82%, transparent) 0%, color-mix(in srgb, var(--color-bg) 44%, transparent) 66%, transparent 100%)',
                              backdropFilter: 'blur(14px)',
                              WebkitBackdropFilter: 'blur(14px)',
                              maskImage: 'linear-gradient(to bottom, black 70%, transparent 100%)',
                              WebkitMaskImage:
                                  'linear-gradient(to bottom, black 70%, transparent 100%)',
                          },
                      }}
                  >
                      <Box
                          sx={{
                              maxWidth: isDesktop ? 'var(--max-desktop-width)' : '580px',
                              margin: '0 auto',
                              px: { xs: '20px', sm: '28px' },
                              pt: 'calc(18px + env(safe-area-inset-top, 0px))',
                              pb: '14px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'nowrap',
                              gap: '12px',
                              pointerEvents: 'auto',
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
                              Planner
                          </Typography>

                          {/* Swipeable Month Navigator Pill */}
                          <GlassPanel
                              onTouchStart={(e) => {
                                  const t = e.touches?.[0];
                                  if (!t) return;
                                  monthSwipeRef.current = { startX: t.clientX, isSwiping: false };
                              }}
                              onTouchMove={(e) => {
                                  const t = e.touches?.[0];
                                  if (!t) return;
                                  if (Math.abs(t.clientX - monthSwipeRef.current.startX) > 10) {
                                      monthSwipeRef.current.isSwiping = true;
                                  }
                              }}
                              onTouchEnd={(e) => {
                                  if (!monthSwipeRef.current.isSwiping) return;
                                  const t = e.changedTouches?.[0];
                                  if (!t) return;
                                  const diffX = monthSwipeRef.current.startX - t.clientX;
                                  if (diffX > 40) handleStepMonth(1);
                                  else if (diffX < -40) handleStepMonth(-1);
                                  setTimeout(() => {
                                      monthSwipeRef.current.isSwiping = false;
                                  }, 40);
                              }}
                              sx={{
                                  display: 'flex',
                                  flexDirection: 'row',
                                  flexWrap: 'nowrap',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  borderRadius: 'var(--rad-pill)',
                                  padding: '4px 8px',
                                  minWidth: '164px',
                                  width: 'fit-content',
                                  flex: 'none',
                                  height: 'auto',
                              }}
                          >
                              <IconButton
                                  size="small"
                                  type="button"
                                  disableRipple
                                  aria-label="Previous month"
                                  onClick={(e) => {
                                      e.currentTarget.blur();
                                      handleStepMonth(-1);
                                  }}
                                  sx={arrowButtonSx}
                              >
                                  ‹
                              </IconButton>

                              <Typography
                                  component="button"
                                  type="button"
                                  aria-label="Open month picker"
                                  onClick={(e) => {
                                      e.currentTarget.blur();
                                      if (monthSwipeRef.current.isSwiping) return;
                                      setIsMonthPickerOpen(true);
                                  }}
                                  sx={{
                                      background: 'none',
                                      border: 'none',
                                      padding: '2px 8px',
                                      fontFamily: 'inherit',
                                      fontWeight: 800,
                                      letterSpacing: '0.5px',
                                      color: 'var(--color-text)',
                                      fontSize: '0.84rem',
                                      textTransform: 'uppercase',
                                      cursor: 'pointer',
                                      textAlign: 'center',
                                      whiteSpace: 'nowrap',
                                      flexGrow: 1,
                                      transition:
                                          'color 0.16s ease, transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1)',
                                      '@media (hover: hover) and (pointer: fine)': {
                                          '&:hover': { color: 'var(--color-primary)' },
                                      },
                                      '&:active': {
                                          color: 'var(--color-primary)',
                                          transform: 'scale(0.94)',
                                      },
                                  }}
                              >
                                  {isDesktop ? monthData.monthLabel : monthData.shortMonthLabel}
                              </Typography>

                              <IconButton
                                  size="small"
                                  type="button"
                                  disableRipple
                                  aria-label="Next month"
                                  onClick={(e) => {
                                      e.currentTarget.blur();
                                      handleStepMonth(1);
                                  }}
                                  sx={arrowButtonSx}
                              >
                                  ›
                              </IconButton>
                          </GlassPanel>
                      </Box>
                  </Box>,
                  document.body
              )
            : null;

    const bottomBlurMask =
        isActive && typeof document !== 'undefined'
            ? createPortal(
                  <Box
                      aria-hidden="true"
                      sx={{
                          position: 'fixed',
                          left: 0,
                          right: 0,
                          bottom: 0,
                          height: 'calc(84px + env(safe-area-inset-bottom, 0px))',
                          pointerEvents: 'none',
                          zIndex: 900,
                          background:
                              'linear-gradient(to top, color-mix(in srgb, var(--color-bg) 76%, transparent) 0%, color-mix(in srgb, var(--color-bg) 32%, transparent) 55%, transparent 100%)',
                          backdropFilter: 'blur(12px)',
                          WebkitBackdropFilter: 'blur(12px)',
                          maskImage: 'linear-gradient(to top, black 46%, transparent 100%)',
                          WebkitMaskImage: 'linear-gradient(to top, black 46%, transparent 100%)',
                      }}
                  />,
                  document.body
              )
            : null;

    return (
        <Box
            sx={{
                px: { xs: '16px', sm: '24px' },
                pt: 'calc(84px + env(safe-area-inset-top, 0px))',
                pb: 'calc(110px + var(--safe-bottom))',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                maxWidth: isDesktop ? 'var(--max-desktop-width)' : '580px',
                margin: '0 auto',
            }}
        >
            {fixedTopHeader}
            {bottomBlurMask}

            {loading ? (
                <PlannerSkeleton isDesktop={isDesktop} />
            ) : isDesktop ? (
                <PlannerDesktop
                    monthData={monthData}
                    justCompletedDateKey={justCompletedDateKey}
                    onOpenEditor={handleOpenEditor}
                    onToggleComplete={handleToggleComplete}
                />
            ) : (
                <PlannerMobile
                    monthData={monthData}
                    selectedDateKey={selectedDateKey}
                    justCompletedDateKey={justCompletedDateKey}
                    isActive={isActive}
                    isSheetOpen={Boolean(editorState)}
                    onSelectDay={setSelectedDateKey}
                    onOpenEditor={handleOpenEditor}
                    onToggleComplete={handleToggleComplete}
                    onStepMonth={handleStepMonth}
                    onReturnToday={handleReturnToday}
                />
            )}

            {/* Keyed by dateKey so draft state resets cleanly on every open without effects */}
            <PlannerTargetModal
                key={editorState?.dateKey || 'closed'}
                isOpen={Boolean(editorState)}
                dateObj={editorState?.dateObj || null}
                initialTopic={activeEditorTarget?.topic || ''}
                initialSubjectId={activeEditorTarget?.subjectId || null}
                hasExistingTask={Boolean(activeEditorTarget?.topic)}
                groups={groups}
                onClose={() => setEditorState(null)}
                onSave={handleSaveTarget}
                onClear={handleClearTarget}
            />

            <MonthPickerModal
                key={isMonthPickerOpen ? `${monthData.year}-${monthData.month}` : 'closed'}
                isOpen={isMonthPickerOpen}
                activeYear={monthData.year}
                activeMonth={monthData.month}
                onClose={() => setIsMonthPickerOpen(false)}
                onSelectMonth={handleSelectMonth}
            />
        </Box>
    );
}
