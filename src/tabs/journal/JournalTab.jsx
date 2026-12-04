// src/tabs/journal/JournalTab.jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { NAV_VISIBILITY_EVENT, SET_NAV_VISIBLE_EVENT } from '@layout/BottomNav';
import SystemModal from '@modals/SystemModal';
import { SUBJECT_COLOR_PALETTE } from '@services/userdb';
import { PrimaryButton } from '@ui/Button';
import DatePicker from '@ui/DatePicker';
import GlassInput from '@ui/GlassInput';
import GlassPanel from '@ui/GlassPanel';
import Pill from '@ui/Pill';
import { JournalSkeleton } from '@ui/Skeleton';
import { useToast } from '@ui/Toast';
import { useJournal } from '@/hooks/useJournal';
import { useTrackpadSwipe } from '@/hooks/useTrackpadSwipe';
import { useUserProfile } from '@/hooks/useUserProfile';
import { getDateKey, getTodayKey } from '@/utils/dates';
import { sanitizeName } from '@/utils/sanitize';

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

export default function JournalTab({ uid = null, isActive = true }) {
    const isDesktop = useMediaQuery('(min-width: 768px)');
    const { profile } = useUserProfile(uid);
    const { showToast } = useToast();

    const [currentDate, setCurrentDate] = useState(() => new Date());
    const [isFocused, setIsFocused] = useState(false);
    const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
    const [isMoodCollapsed, setIsMoodCollapsed] = useState(true);
    const [isNavVisible, setIsNavVisible] = useState(true);
    const [editPillsModal, setEditPillsModal] = useState(null); // { label, color }

    // Short-lived local typing buffer (cleared automatically once remote/local sync catches up)
    const [localTyping, setLocalTyping] = useState(null); // { dateKey, content, ts }

    const textareaRef = useRef(null);
    const baselineHeightRef = useRef(
        typeof window !== 'undefined'
            ? Math.max(window.innerHeight, window.visualViewport?.height || 0)
            : 800
    );
    const syncTimerRef = useRef(null);
    const swipeStartRef = useRef(null);
    const hasHistoryGuardRef = useRef(false);
    const pendingSyncRef = useRef(null); // { dateKey, content, moods }

    const dateKey = getDateKey(currentDate);
    const todayKey = getTodayKey();
    const isNotToday = dateKey !== todayKey;

    const { entry, pills, loading, persistEntry, addPill, deletePill } = useJournal(uid, dateKey);
    const persistRef = useRef(persistEntry);
    useEffect(() => {
        persistRef.current = persistEntry;
    });

    // Live cross-device merge: show local typing while actively typing,
    // but immediately accept any newer remote update from another device
    const useLocalBuffer =
        localTyping &&
        localTyping.dateKey === dateKey &&
        localTyping.ts >= entry.clientUpdatedAt;
    const activeContent = useLocalBuffer ? localTyping.content : entry.content;
    const activeMoods = entry.moods || [];

    const resizeTextarea = useCallback(
        (el) => {
            if (!el) return;
            const scrollPos = window.scrollY;
            el.style.height = '0px';
            const minH = isDesktop ? 180 : 150;
            el.style.height = `${Math.max(minH, el.scrollHeight)}px`;
            if (window.scrollY !== scrollPos) {
                window.scrollTo(0, scrollPos);
            }
        },
        [isDesktop]
    );

    // Auto-grow free-flowing textarea cleanly whenever content, date, or viewport changes
    useEffect(() => {
        resizeTextarea(textareaRef.current);
    }, [activeContent, dateKey, loading, resizeTextarea]);

    // Detect actual mobile soft-keyboard visibility (works on both Android resizes-content & iOS visualViewport)
    useEffect(() => {
        if (!isActive || isDesktop) return undefined;

        const updateKeyboardState = () => {
            const currentH = window.visualViewport?.height || window.innerHeight;
            if (currentH > baselineHeightRef.current) {
                baselineHeightRef.current = currentH;
            }
            const open = baselineHeightRef.current - currentH > 120;
            setIsKeyboardOpen(open);
        };

        updateKeyboardState();
        window.addEventListener('resize', updateKeyboardState);
        window.visualViewport?.addEventListener('resize', updateKeyboardState);
        return () => {
            window.removeEventListener('resize', updateKeyboardState);
            window.visualViewport?.removeEventListener('resize', updateKeyboardState);
            setIsKeyboardOpen(false);
        };
    }, [isActive, isDesktop]);

    const flushPendingSync = useCallback(() => {
        clearTimeout(syncTimerRef.current);
        const pending = pendingSyncRef.current;
        if (!pending) return;
        pendingSyncRef.current = null;
        persistRef.current(
            { content: pending.content, moods: pending.moods },
            pending.dateKey
        ).then((res) => {
            if (!res.ok) showToast(res.error, 'error');
        });
    }, [showToast]);

    const scheduleRealtimeSync = (nextDateKey, nextContent, nextMoods) => {
        pendingSyncRef.current = {
            dateKey: nextDateKey,
            content: nextContent,
            moods: nextMoods,
        };
        clearTimeout(syncTimerRef.current);
        // 1200ms debounce prevents excessive Firestore writes while typing (flushes immediately on blur/date change)
        syncTimerRef.current = setTimeout(() => {
            flushPendingSync();
        }, 1200);
    };

    useEffect(() => {
        return () => {
            clearTimeout(syncTimerRef.current);
            const pending = pendingSyncRef.current;
            if (pending) {
                pendingSyncRef.current = null;
                persistRef.current(
                    { content: pending.content, moods: pending.moods },
                    pending.dateKey
                );
            }
        };
    }, []);

    // Track live BottomNav visibility so the floating mood dock shifts down identically to Todo's float
    useEffect(() => {
        const onNavVisibility = (e) => {
            if (typeof e.detail?.isVisible === 'boolean') {
                setIsNavVisible(e.detail.isVisible);
            }
        };
        window.addEventListener(NAV_VISIBILITY_EVENT, onNavVisibility);
        return () => window.removeEventListener(NAV_VISIBILITY_EVENT, onNavVisibility);
    }, []);

    // Hide BottomNav ONLY while the mobile soft keyboard is actually open
    useEffect(() => {
        if (!isActive) return undefined;
        const shouldHideNav = Boolean(isKeyboardOpen && !isDesktop);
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
    }, [isActive, isKeyboardOpen, isDesktop]);

    // Hardware / browser Back button state machine
    const needsBackGuard = isActive && (isFocused || isNotToday);

    useEffect(() => {
        if (needsBackGuard && !hasHistoryGuardRef.current) {
            window.history.pushState(
                { ...(window.history.state || {}), billuJournalGuard: true },
                ''
            );
            hasHistoryGuardRef.current = true;
        }
    }, [needsBackGuard]);

    useEffect(() => {
        if (!isActive) return undefined;

        const handlePopState = () => {
            // Ignore popstate events caused by a child modal/picker closing back to our guard
            if (window.history.state?.billuJournalGuard) return;
            if (!hasHistoryGuardRef.current) return;
            hasHistoryGuardRef.current = false;

            if (isFocused || document.activeElement === textareaRef.current) {
                textareaRef.current?.blur?.();
                setIsFocused(false);
                if (isNotToday) {
                    window.history.pushState(
                        { ...(window.history.state || {}), billuJournalGuard: true },
                        ''
                    );
                    hasHistoryGuardRef.current = true;
                }
                return;
            }

            if (isNotToday) {
                flushPendingSync();
                setCurrentDate(new Date());
                window.scrollTo({ top: 0, behavior: 'instant' });
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [isActive, isFocused, isNotToday, flushPendingSync]);

    const changeDate = (nextDate) => {
        flushPendingSync();
        setLocalTyping(null);
        setCurrentDate(nextDate);
        window.scrollTo({ top: 0, behavior: 'instant' });
    };

    const stepDay = (delta) => {
        const next = new Date(currentDate);
        next.setDate(next.getDate() + delta);
        changeDate(next);
    };

    const handleContentChange = (e) => {
        const nextText = e.target.value;
        resizeTextarea(e.target);
        const ts = Date.now();
        setLocalTyping({ dateKey, content: nextText, ts });
        scheduleRealtimeSync(dateKey, nextText, activeMoods);
    };

    const handleToggleMood = (moodId) => {
        const exists = activeMoods.includes(moodId);
        const nextMoods = exists
            ? activeMoods.filter((m) => m !== moodId)
            : [...activeMoods, moodId];

        clearTimeout(syncTimerRef.current);
        pendingSyncRef.current = { dateKey, content: activeContent, moods: nextMoods };
        flushPendingSync();
    };

    const handleAddPillInSheet = () => {
        if (!editPillsModal) return;
        const cleaned = sanitizeName(editPillsModal.label);
        if (!cleaned) {
            showToast('Enter a mood label to add', 'warning');
            return;
        }
        const payload = { label: cleaned, color: editPillsModal.color };
        setEditPillsModal((prev) => ({ ...prev, label: '' }));

        addPill(payload).then((res) => {
            if (!res.ok) showToast(res.error, 'error');
        });
    };

    const handleDeletePillInSheet = (pillId) => {
        deletePill(pillId).then((res) => {
            if (!res.ok) showToast(res.error, 'error');
        });
        if (activeMoods.includes(pillId)) {
            const nextMoods = activeMoods.filter((m) => m !== pillId);
            clearTimeout(syncTimerRef.current);
            pendingSyncRef.current = { dateKey, content: activeContent, moods: nextMoods };
            flushPendingSync();
        }
    };

    const handleCopyEntry = async () => {
        if (!activeContent.trim()) return;
        const dateHeading = currentDate.toLocaleDateString('en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
        const activeLabels = pills
            .filter((p) => activeMoods.includes(p.id))
            .map((p) => p.label);
        const header =
            activeLabels.length > 0
                ? `${dateHeading} · ${activeLabels.join(', ')}\n\n`
                : `${dateHeading}\n\n`;
        try {
            await writeClipboardText(`${header}${activeContent.trim()}`);
            showToast('Entry Copied!!', 'info');
        } catch {
            showToast('Could not copy entry', 'error');
        }
    };

    // Mobile horizontal swipe between days (disabled while typing or sheet open)
    const handleTouchStart = (e) => {
        if (!profile.preferences.globalSwipe || isFocused || editPillsModal) {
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
        if (!start || !profile.preferences.globalSwipe || isFocused || editPillsModal) return;

        const touch = e.changedTouches?.[0];
        if (!touch) return;

        const dx = start.x - touch.clientX;
        const dy = start.y - touch.clientY;
        if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) {
            stepDay(dx > 0 ? 1 : -1);
        }
    };

    // Desktop two-finger trackpad horizontal swipe -> change day
    useTrackpadSwipe({
        enabled: Boolean(
            isActive &&
                isDesktop &&
                profile.preferences.globalSwipe &&
                !isFocused &&
                !editPillsModal
        ),
        onSwipeLeft: () => stepDay(1),
        onSwipeRight: () => stepDay(-1),
    });

    const fixedTopHeader =
        isActive && typeof document !== 'undefined'
            ? createPortal(
                  <Box
                      data-no-date-swipe="true"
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
                          <Box
                              component="button"
                              type="button"
                              aria-label="Copy journal entry"
                              title="Tap to copy journal entry"
                              onClick={handleCopyEntry}
                              sx={{
                                  background: 'none',
                                  border: 'none',
                                  padding: 0,
                                  margin: 0,
                                  cursor: activeContent.trim() ? 'pointer' : 'default',
                                  transition: 'transform 0.12s ease',
                                  '&:active': activeContent.trim()
                                      ? { transform: 'scale(0.92)' }
                                      : undefined,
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
                                  Journal
                              </Typography>
                          </Box>

                          <Box data-no-date-swipe="true">
                              <DatePicker
                                  value={currentDate}
                                  onChange={(nextDate) => {
                                      if (nextDate) changeDate(nextDate);
                                  }}
                              />
                          </Box>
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

    const hideMoodBox = Boolean(
        !profile.preferences.journalMoodPills || (isKeyboardOpen && !isDesktop)
    );
    const selectedMoodPills = pills.filter((p) => activeMoods.includes(p.id));

    const floatingMoodDock = (
        isActive &&
        !loading &&
        !hideMoodBox &&
        typeof document !== 'undefined'
    )
        ? createPortal(
              <Box
                  data-no-date-swipe="true"
                  sx={{
                      position: 'fixed',
                      bottom: isNavVisible
                          ? isDesktop
                              ? '102px'
                              : 'calc(88px + env(safe-area-inset-bottom, 0px))'
                          : 'calc(14px + env(safe-area-inset-bottom, 0px))',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      zIndex: 1005,
                      width: isMoodCollapsed ? 'auto' : 'min(calc(100vw - 28px), 520px)',
                      maxWidth: 'calc(100vw - 28px)',
                      transition: 'bottom 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
              >
                  {isMoodCollapsed ? (
                      <Box
                          component="button"
                          type="button"
                          aria-label="Expand mood pills"
                          onClick={() => setIsMoodCollapsed(false)}
                          sx={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '10px',
                              pl: '16px',
                              pr: '7px',
                              py: '6px',
                              borderRadius: 'var(--rad-pill)',
                              background:
                                  'color-mix(in srgb, var(--color-surface) 88%, transparent)',
                              backdropFilter: 'var(--shielded-blur-nav)',
                              WebkitBackdropFilter: 'var(--shielded-blur-nav)',
                              border: '1px solid var(--color-glass-border)',
                              borderTop: '1px solid var(--color-glass-white)',
                              boxShadow: 'var(--shadow-lg)',
                              color: 'var(--color-text)',
                              fontFamily: 'inherit',
                              cursor: 'pointer',
                              transition:
                                  'transform 0.2s var(--ease-spring), background-color 0.2s ease',
                              '&:active': { transform: 'scale(0.96)' },
                          }}
                      >
                          <Typography
                              noWrap
                              sx={{
                                  fontSize: '0.82rem',
                                  fontWeight: selectedMoodPills.length > 0 ? 700 : 600,
                                  color:
                                      selectedMoodPills.length > 0
                                          ? 'var(--color-text)'
                                          : 'var(--color-text-muted)',
                                  maxWidth: '210px',
                              }}
                          >
                              {selectedMoodPills.length > 0
                                  ? `${selectedMoodPills
                                        .slice(0, 2)
                                        .map((m) => m.label)
                                        .join(', ')}${
                                        selectedMoodPills.length > 2
                                            ? ` +${selectedMoodPills.length - 2}`
                                            : ''
                                    }`
                                  : 'How was Billu’s day?'}
                          </Typography>

                          <Box
                              sx={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '50%',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  background:
                                      'color-mix(in srgb, var(--color-primary) 18%, transparent)',
                                  color: 'var(--color-primary)',
                                  flexShrink: 0,
                              }}
                          >
                              <svg
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.4"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                              >
                                  <polyline points="18 15 12 9 6 15" />
                              </svg>
                          </Box>
                      </Box>
                  ) : (
                      <GlassPanel
                          sx={{
                              flex: '0 0 auto',
                              height: 'auto',
                              p: '12px 14px 14px',
                              borderRadius: 'var(--rad-outer, 20px)',
                              background:
                                  'color-mix(in srgb, var(--color-surface) 90%, transparent)',
                              border: '1px solid var(--color-glass-border)',
                              borderTop: '1px solid var(--color-glass-white)',
                              boxShadow: 'var(--shadow-lg)',
                              gap: '10px',
                              position: 'relative',
                          }}
                      >
                          <Box
                              sx={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  position: 'relative',
                                  minHeight: '26px',
                              }}
                          >
                              <Typography
                                  sx={{
                                      fontSize: '0.74rem',
                                      fontWeight: 800,
                                      textTransform: 'uppercase',
                                      letterSpacing: '0.9px',
                                      color: 'var(--color-text-muted)',
                                      textAlign: 'center',
                                      px: '32px',
                                  }}
                              >
                                  How was Billu’s day today?
                              </Typography>

                              <Box
                                  component="button"
                                  type="button"
                                  aria-label="Collapse mood pills"
                                  onClick={() => setIsMoodCollapsed(true)}
                                  sx={{
                                      position: 'absolute',
                                      right: 0,
                                      top: '50%',
                                      transform: 'translateY(-50%)',
                                      width: '26px',
                                      height: '26px',
                                      borderRadius: '50%',
                                      border: 'none',
                                      background:
                                          'color-mix(in srgb, var(--glass-ink) 10%, transparent)',
                                      color: 'var(--color-text-muted)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      p: 0,
                                      transition:
                                          'background-color 0.2s var(--ease-spring), color 0.2s ease, transform 0.16s var(--ease-spring)',
                                      '&:active': {
                                          transform: 'translateY(-50%) scale(0.9)',
                                      },
                                      '@media (hover: hover) and (pointer: fine)': {
                                          '&:hover': {
                                              background:
                                                  'color-mix(in srgb, var(--glass-ink) 16%, transparent)',
                                              color: 'var(--color-text)',
                                          },
                                      },
                                  }}
                              >
                                  <svg
                                      width="14"
                                      height="14"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2.4"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                  >
                                      <polyline points="6 9 12 15 18 9" />
                                  </svg>
                              </Box>
                          </Box>

                          <Box
                              sx={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'center',
                                  alignItems: 'center',
                                  gap: '8px',
                                  width: '100%',
                              }}
                          >
                              {pills.map((p) => (
                                  <Pill
                                      key={p.id}
                                      label={p.label}
                                      isActive={activeMoods.includes(p.id)}
                                      customColor={p.color}
                                      preserveFocus
                                      onClick={() => handleToggleMood(p.id)}
                                  />
                              ))}

                              <Pill
                                  label="Edit"
                                  isDashed
                                  customColor="var(--color-primary)"
                                  onClick={() =>
                                      setEditPillsModal({
                                          label: '',
                                          color: SUBJECT_COLOR_PALETTE[0],
                                      })
                                  }
                              />
                          </Box>
                      </GlassPanel>
                  )}
              </Box>,
              document.body
          )
        : null;

    return (
        <Box
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            sx={{
                px: { xs: '20px', sm: '28px' },
                pt: 'calc(88px + env(safe-area-inset-top, 0px))',
                pb: 'calc(185px + var(--safe-bottom))',
                minHeight: '100dvh',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                maxWidth: isDesktop ? '760px' : '580px',
                margin: '0 auto',
            }}
        >
            {fixedTopHeader}
            {bottomBlurMask}
            {floatingMoodDock}

            {loading ? (
                <JournalSkeleton />
            ) : (
                /* 1. FREE, BORDERLESS AUTO-EXPANDING JOURNAL CANVAS (natural reading font) */
                <Box sx={{ flex: 1, minHeight: isDesktop ? '180px' : '150px' }}>
                    <Box
                        ref={textareaRef}
                        component="textarea"
                        rows={1}
                        name="billu-journal-entry"
                        autoComplete="off"
                        autoCorrect="on"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-form-type="other"
                        placeholder="What are you meowndering today?"
                        value={activeContent}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => {
                            setIsFocused(false);
                            flushPendingSync();
                        }}
                        onChange={handleContentChange}
                        sx={{
                            width: '100%',
                            minHeight: isDesktop ? '180px' : '150px',
                            background: 'transparent',
                            border: 'none',
                            outline: 'none',
                            resize: 'none',
                            overflow: 'hidden',
                            color: 'var(--color-text)',
                            caretColor: 'var(--color-primary)',
                            fontFamily:
                                '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif',
                            fontSize: { xs: '1.05rem', sm: '1.1rem' },
                            fontWeight: 400,
                            lineHeight: 1.75,
                            letterSpacing: '0.01em',
                            p: 0,
                            m: 0,
                            '&::placeholder': {
                                color: 'var(--color-text-muted)',
                                fontStyle: 'italic',
                                opacity: 0.65,
                            },
                        }}
                    />
                </Box>
            )}

            {/* Edit Mood Pills Bottom Sheet (Add new pills + Delete existing pills) */}
            <SystemModal
                isOpen={Boolean(editPillsModal)}
                onClose={() => setEditPillsModal(null)}
                onConfirm={() => {
                    if (editPillsModal?.label?.trim()) {
                        handleAddPillInSheet();
                    }
                    setEditPillsModal(null);
                }}
                title="Edit Mood Pills"
                subtitle="Add new mood tags or remove ones you don’t use."
                confirmText="Done"
                cancelText="Close"
            >
                <Stack spacing={2}>
                    {/* Add New Pill Row */}
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <GlassInput
                                name="billu-journal-pill-label"
                                maxLength={24}
                                placeholder="e.g. focused, calm..."
                                value={editPillsModal?.label || ''}
                                onChange={(e) =>
                                    setEditPillsModal((prev) => ({
                                        ...prev,
                                        label: e.target.value,
                                    }))
                                }
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddPillInSheet();
                                    }
                                }}
                                style={{ textAlign: 'left' }}
                            />
                        </Box>
                        <PrimaryButton
                            size="small"
                            onClick={handleAddPillInSheet}
                            sx={{ px: 2, height: '44px', flexShrink: 0 }}
                        >
                            + Add
                        </PrimaryButton>
                    </Stack>

                    {/* Color Swatches */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexWrap: 'wrap',
                            gap: 1,
                        }}
                    >
                        {SUBJECT_COLOR_PALETTE.map((hex) => {
                            const isSelected =
                                editPillsModal?.color?.toLowerCase() === hex.toLowerCase();
                            return (
                                <Box
                                    key={hex}
                                    component="button"
                                    type="button"
                                    aria-label={`Select color ${hex}`}
                                    onClick={() =>
                                        setEditPillsModal((prev) => ({ ...prev, color: hex }))
                                    }
                                    sx={{
                                        width: '26px',
                                        height: '26px',
                                        borderRadius: 'var(--rad-circle)',
                                        backgroundColor: hex,
                                        border: isSelected
                                            ? '2px solid var(--color-text)'
                                            : '1px solid var(--color-glass-border)',
                                        transform: isSelected ? 'scale(1.15)' : 'scale(1)',
                                        transition: 'var(--trans-fast)',
                                        cursor: 'pointer',
                                        p: 0,
                                    }}
                                />
                            );
                        })}
                    </Box>

                    {pills.length > 0 && (
                        <>
                            <Divider sx={{ borderColor: 'var(--color-glass-border)' }} />
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    justifyContent: 'center',
                                    gap: '8px',
                                }}
                            >
                                {pills.map((p) => (
                                    <Chip
                                        key={p.id}
                                        label={p.label}
                                        onDelete={() => handleDeletePillInSheet(p.id)}
                                        sx={{
                                            height: '32px',
                                            borderRadius: 'var(--rad-pill)',
                                            backgroundColor: `color-mix(in srgb, ${p.color} 18%, var(--color-glass-bg))`,
                                            border: `1px solid color-mix(in srgb, ${p.color} 42%, var(--color-glass-border))`,
                                            color: 'var(--color-text)',
                                            fontWeight: 600,
                                            fontSize: '0.82rem',
                                            '& .MuiChip-deleteIcon': {
                                                color: 'var(--color-text-muted)',
                                                fontSize: '1rem',
                                                '&:hover': { color: 'var(--color-danger)' },
                                            },
                                        }}
                                    />
                                ))}
                            </Box>
                        </>
                    )}
                </Stack>
            </SystemModal>
        </Box>
    );
}
