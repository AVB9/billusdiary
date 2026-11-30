// src/components/modals/SystemModal.jsx
import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import SwipeableDrawer from '@mui/material/SwipeableDrawer';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { ActionPair } from '@ui/Button';

const backdropSx = {
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
};

const iOS =
    typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);

let nextModalSeq = 1;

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
    const historyGuardActiveRef = useRef(false);
    const modalIdRef = useRef(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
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

    // System / browser Back button closes the open sheet or modal cleanly
    // Tagged with a unique modalId so swapping between modals never triggers a stale popstate close.
    useEffect(() => {
        if (!isOpen) {
            if (historyGuardActiveRef.current) {
                const closingId = modalIdRef.current;
                historyGuardActiveRef.current = false;
                if (window.history.state?.billuModalId === closingId) {
                    window.history.back();
                }
            }
            return undefined;
        }

        const id = nextModalSeq++;
        modalIdRef.current = id;
        window.history.pushState({ billuModalId: id }, '');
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
        return () => window.removeEventListener('popstate', handlePopState);
    }, [isOpen]);

    const content = (
        <Box
            sx={{
                p: isMobile ? '10px 20px calc(20px + env(safe-area-inset-bottom, 12px))' : 3,
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box',
                overflowX: 'hidden',
                touchAction: isMobile ? 'pan-y' : 'auto',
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
            <Box sx={{ textAlign: 'center', mb: 2 }}>
                {title && (
                    <Typography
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
                        variant="body2"
                        sx={{ color: 'var(--color-text-muted)', mt: 0.4, fontSize: '0.84rem' }}
                    >
                        {subtitle}
                    </Typography>
                )}
            </Box>

            <Divider sx={{ borderColor: 'var(--color-glass-border)', mb: 2.5 }} />

            {/* 2. MODAL CONTENT (Global 3-rule scroll: custom bar + edge fade + dead space) */}
            <Box
                className="billu-scroll"
                sx={{
                    width: '100%',
                    minWidth: 0,
                    boxSizing: 'border-box',
                    mb: 2,
                    maxHeight: '58vh',
                }}
            >
                {children}
            </Box>

            <Divider sx={{ borderColor: 'var(--color-glass-border)', mb: 2 }} />

            {/* 3. ACTION PAIR */}
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>{customLeftAction}</Box>

                <Box sx={{ ml: 'auto' }}>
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
                    backdrop: { sx: backdropSx },
                    paper: {
                        sx: {
                            background: 'color-mix(in srgb, var(--color-surface) 94%, transparent)',
                            backdropFilter: 'var(--blur-heavy)',
                            WebkitBackdropFilter: 'var(--blur-heavy)',
                            borderTop: '1px solid var(--color-glass-white)',
                            borderLeft: '1px solid var(--color-glass-border)',
                            borderRight: '1px solid var(--color-glass-border)',
                            borderRadius: '26px 26px 0 0',
                            boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.55)',
                            backgroundImage: 'none',
                            maxHeight: '88vh',
                            overflow: 'hidden',
                            touchAction: 'none',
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
            slotProps={{
                backdrop: { sx: backdropSx },
                paper: {
                    sx: {
                        width: '90vw',
                        maxWidth: '400px',
                        background: 'color-mix(in srgb, var(--color-surface) 92%, transparent)',
                        backdropFilter: 'var(--blur-heavy)',
                        WebkitBackdropFilter: 'var(--blur-heavy)',
                        border: '1px solid var(--color-glass-border)',
                        borderRadius: 'var(--rad-lg)',
                        boxShadow: 'var(--shadow-lg)',
                        backgroundImage: 'none',
                        m: 2,
                    },
                },
            }}
        >
            {content}
        </Dialog>
    );
}
