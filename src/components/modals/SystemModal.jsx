// src/components/modals/SystemModal.jsx
import { useEffect, useId, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import SwipeableDrawer from '@mui/material/SwipeableDrawer';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { ActionPair } from '@ui/Button';

const mobileBackdropSx = {
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
};

const desktopBackdropSx = {
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
};

const iOS =
    typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);

let nextModalSeq = 1;
const openModalStack = [];

export default function SystemModal({
    isOpen,
    onClose,
    title,
    subtitle,
    children,
    onConfirm,
    confirmText = 'Save',
    cancelText = 'Cancel',
    customLeftAction = null,
}) {
    const isMobile = useMediaQuery('(max-width: 767px)');
    const titleId = useId();
    const subtitleId = useId();
    const historyGuardActiveRef = useRef(false);
    const modalIdRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const onConfirmRef = useRef(onConfirm);
    const scrollRef = useRef(null);
    const touchStartYRef = useRef(0);
    const [viewportMetrics, setViewportMetrics] = useState({ keyboardOffset: 0, availHeight: 0 });

    // Lift mobile bottom sheet cleanly above virtual keyboard (keeps interactive-widget=overlays-content wallpaper locked)
    useEffect(() => {
        if (!isOpen || !isMobile || typeof window === 'undefined' || !window.visualViewport) {
            return undefined;
        }
        const vv = window.visualViewport;
        const syncViewport = () => {
            const offset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
            setViewportMetrics({
                keyboardOffset: offset > 40 ? offset : 0,
                availHeight: Math.round(vv.height),
            });
        };
        syncViewport();
        vv.addEventListener('resize', syncViewport);
        vv.addEventListener('scroll', syncViewport);
        return () => {
            vv.removeEventListener('resize', syncViewport);
            vv.removeEventListener('scroll', syncViewport);
            setViewportMetrics({ keyboardOffset: 0, availHeight: 0 });
        };
    }, [isOpen, isMobile]);

    useEffect(() => {
        onCloseRef.current = onClose;
        onConfirmRef.current = onConfirm;
    });

    // Lock background viewport scroll while bottom sheet / modal is open
    useEffect(() => {
        if (!isOpen) return undefined;
        const prevOverflow = document.body.style.overflow;
        const prevHtmlOverflow = document.documentElement.style.overflow;
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
            document.documentElement.style.overflow = prevHtmlOverflow;
        };
    }, [isOpen]);

    // Cmd/Ctrl + Enter confirms ONLY the top-most stacked modal
    useEffect(() => {
        if (!isOpen) return undefined;
        const stackToken = Symbol('modal');
        openModalStack.push(stackToken);
        const handleKeyDown = (e) => {
            if (openModalStack[openModalStack.length - 1] !== stackToken) return;
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && onConfirmRef.current) {
                e.preventDefault();
                onConfirmRef.current();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            const idx = openModalStack.lastIndexOf(stackToken);
            if (idx !== -1) openModalStack.splice(idx, 1);
        };
    }, [isOpen]);

    // System / browser Back button closes the open sheet or modal cleanly
    useEffect(() => {
        if (!isOpen) return undefined;

        const id = nextModalSeq++;
        modalIdRef.current = id;
        window.history.pushState(
            { ...(window.history.state || {}), billuModalId: id },
            ''
        );
        historyGuardActiveRef.current = true;

        const handlePopState = () => {
            if (
                historyGuardActiveRef.current &&
                window.history.state?.billuModalId !== modalIdRef.current
            ) {
                historyGuardActiveRef.current = false;
                onCloseRef.current?.();
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => {
            window.removeEventListener('popstate', handlePopState);
            if (historyGuardActiveRef.current) {
                historyGuardActiveRef.current = false;
                if (window.history.state?.billuModalId === id) {
                    window.history.back();
                }
            }
        };
    }, [isOpen]);

    // Prevent SwipeableDrawer from hijacking vertical scroll inside the modal body
    const handleScrollTouchStart = (e) => {
        touchStartYRef.current = e.touches?.[0]?.clientY ?? 0;
    };

    const handleScrollTouchMove = (e) => {
        const el = scrollRef.current;
        if (!el || el.scrollHeight <= el.clientHeight) return;
        const currentY = e.touches?.[0]?.clientY ?? 0;
        const pullingDown = currentY > touchStartYRef.current;
        if (!(pullingDown && el.scrollTop <= 0)) {
            e.stopPropagation();
        }
    };

    const mobileSheetMaxH =
        viewportMetrics.keyboardOffset > 0 && viewportMetrics.availHeight > 0
            ? `${Math.max(240, viewportMetrics.availHeight - 16)}px`
            : '88dvh';

    const content = (
        <Box
            sx={{
                p: isMobile
                    ? viewportMetrics.keyboardOffset > 0
                        ? '10px 20px 14px'
                        : '10px 20px calc(20px + env(safe-area-inset-bottom, 12px))'
                    : 3,
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                maxWidth: '100%',
                maxHeight: isMobile ? mobileSheetMaxH : '82vh',
                boxSizing: 'border-box',
                overflow: 'hidden',
            }}
        >
            {/* Mobile Bottom Sheet Grabber Handle */}
            {isMobile && (
                <Box
                    sx={{
                        width: '100%',
                        py: '4px',
                        mb: '10px',
                        display: 'flex',
                        justifyContent: 'center',
                        flexShrink: 0,
                        touchAction: 'none',
                    }}
                >
                    <Box
                        sx={{
                            width: '40px',
                            height: '4.5px',
                            borderRadius: 'var(--rad-pill)',
                            backgroundColor:
                                'color-mix(in srgb, var(--glass-ink) 28%, transparent)',
                        }}
                    />
                </Box>
            )}

            {/* 1. TITLE & SUBTITLE */}
            <Box sx={{ textAlign: 'center', mb: 2, flexShrink: 0 }}>
                {title && (
                    <Typography
                        id={titleId}
                        variant="h6"
                        sx={{
                            fontWeight: 700,
                            color: 'var(--color-text)',
                            letterSpacing: '-0.4px',
                            fontSize: isMobile ? '1.08rem' : '1.2rem',
                        }}
                    >
                        {title}
                    </Typography>
                )}
                {subtitle && (
                    <Typography
                        id={subtitleId}
                        variant="body2"
                        sx={{ color: 'var(--color-text-muted)', mt: 0.4, fontSize: '0.84rem' }}
                    >
                        {subtitle}
                    </Typography>
                )}
            </Box>

            <Divider sx={{ borderColor: 'var(--color-glass-border)', mb: 1.5, flexShrink: 0 }} />

            {/* 2. SCROLLABLE BODY (Global .billu-scroll + 2px safe gutter so focus rings never clip) */}
            <Box
                ref={scrollRef}
                className="billu-scroll"
                onTouchStart={isMobile ? handleScrollTouchStart : undefined}
                onTouchMove={isMobile ? handleScrollTouchMove : undefined}
                sx={{
                    width: '100%',
                    minWidth: 0,
                    minHeight: 0,
                    flex: '1 1 auto',
                    boxSizing: 'border-box',
                    px: '2px',
                    mb: 1.5,
                    touchAction: 'pan-y',
                    overscrollBehavior: 'contain',
                    WebkitOverflowScrolling: 'touch',
                }}
            >
                {children}
            </Box>

            <Divider sx={{ borderColor: 'var(--color-glass-border)', mb: 2, flexShrink: 0 }} />

            {/* 3. ACTION PAIR */}
            <Stack
                direction="row"
                spacing={1.5}
                sx={{ justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}
            >
                <Box sx={{ flexShrink: 0 }}>{customLeftAction}</Box>

                <Box sx={{ ml: 'auto', minWidth: 0 }}>
                    <ActionPair
                        onCancel={onClose}
                        onConfirm={onConfirm}
                        cancelText={cancelText}
                        confirmText={confirmText}
                    />
                </Box>
            </Stack>
        </Box>
    );

    if (isMobile) {
        return (
            <SwipeableDrawer
                anchor="bottom"
                open={isOpen}
                onClose={onClose}
                onOpen={() => {}}
                disableSwipeToOpen
                disableBackdropTransition={false}
                disableDiscovery={iOS}
                disableAutoFocus
                disableRestoreFocus
                transitionDuration={{ enter: 260, exit: 200 }}
                ModalProps={{ keepMounted: false }}
                slotProps={{
                    backdrop: { sx: mobileBackdropSx },
                    paper: {
                        'aria-labelledby': title ? titleId : undefined,
                        'aria-describedby': subtitle ? subtitleId : undefined,
                        sx: {
                            background: 'color-mix(in srgb, var(--color-surface) 96%, transparent)',
                            backdropFilter: 'var(--blur-heavy)',
                            WebkitBackdropFilter: 'var(--blur-heavy)',
                            borderTop: '1px solid var(--color-glass-white)',
                            borderLeft: '1px solid var(--color-glass-border)',
                            borderRight: '1px solid var(--color-glass-border)',
                            borderRadius: '26px 26px 0 0',
                            boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.55)',
                            backgroundImage: 'none',
                            bottom: `${viewportMetrics.keyboardOffset}px`,
                            maxHeight: mobileSheetMaxH,
                            overflow: 'hidden',
                            transition: 'bottom 180ms cubic-bezier(0.22, 1, 0.36, 1), max-height 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                        },
                    },
                }}
            >
                {content}
            </SwipeableDrawer>
        );
    }

    return (
        <Dialog
            open={isOpen}
            onClose={onClose}
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={subtitle ? subtitleId : undefined}
            slotProps={{
                backdrop: { sx: desktopBackdropSx },
                paper: {
                    sx: {
                        width: '90vw',
                        maxWidth: '400px',
                        maxHeight: '82vh',
                        background: 'color-mix(in srgb, var(--color-surface) 94%, transparent)',
                        backdropFilter: 'var(--blur-heavy)',
                        WebkitBackdropFilter: 'var(--blur-heavy)',
                        border: '1px solid var(--color-glass-border)',
                        borderRadius: 'var(--rad-lg)',
                        boxShadow: 'var(--shadow-lg)',
                        backgroundImage: 'none',
                        overflow: 'hidden',
                        m: 2,
                    },
                },
            }}
        >
            {content}
        </Dialog>
    );
}
