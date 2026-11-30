// src/tabs/home/grid/EditGridBar.jsx
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { Reset } from '@ui/Icons';

/**
 * Floating top frosted-glass Edit Mode dock.
 * Portaled to document.body so entering/exiting Edit Mode causes ZERO vertical layout shift,
 * and stays reachable while scrolling tall Home layouts.
 */
export default function EditGridBar({ onOpenModal, onReset, onCancel, onSave }) {
    if (typeof document === 'undefined') return null;

    return createPortal(
        <Box
            role="toolbar"
            aria-label="Edit home layout controls"
            sx={{
                position: 'fixed',
                top: 'max(12px, env(safe-area-inset-top, 12px))',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 1100,
                width: 'fit-content',
                maxWidth: 'calc(100vw - 20px)',
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 0.75, sm: 1 },
                px: { xs: 1.1, sm: 1.5 },
                py: 0.85,
                borderRadius: 'var(--rad-pill)',
                background: 'color-mix(in srgb, var(--color-bg) 76%, transparent)',
                backdropFilter: 'var(--blur-heavy)',
                WebkitBackdropFilter: 'var(--blur-heavy)',
                border: '1px solid var(--color-glass-border)',
                boxShadow: 'var(--shadow-lg)',
                animation: 'editDockDrop 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                '@keyframes editDockDrop': {
                    from: { opacity: 0, transform: 'translate(-50%, -14px) scale(0.96)' },
                    to: { opacity: 1, transform: 'translate(-50%, 0) scale(1)' },
                },
            }}
        >
            <Button
                size="small"
                disableRipple
                onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenModal();
                }}
                sx={{
                    textTransform: 'none',
                    borderRadius: 'var(--rad-pill)',
                    px: { xs: 1.4, sm: 1.75 },
                    py: 0.65,
                    minWidth: 'auto',
                    fontSize: { xs: '0.76rem', sm: '0.8rem' },
                    fontWeight: 700,
                    color: 'var(--color-text)',
                    background: 'var(--color-glass-white)',
                    border: '1px solid var(--color-glass-border)',
                    whiteSpace: 'nowrap',
                    '@media (hover: hover) and (pointer: fine)': {
                        '&:hover': {
                            borderColor: 'var(--color-primary)',
                            background:
                                'color-mix(in srgb, var(--color-primary) 16%, var(--color-glass-white))',
                        },
                    },
                }}
            >
                + Widgets
            </Button>

            <Tooltip title="Reset Layout" placement="bottom" arrow>
                <IconButton
                    size="small"
                    disableRipple
                    onClick={(e) => {
                        e.currentTarget.blur();
                        onReset();
                    }}
                    aria-label="Reset Layout"
                    sx={{
                        width: 32,
                        height: 32,
                        borderRadius: 'var(--rad-circle)',
                        border: '1px solid var(--color-glass-border)',
                        background: 'var(--color-glass-white)',
                        color: 'var(--color-text)',
                        '@media (hover: hover) and (pointer: fine)': {
                            '&:hover': {
                                background:
                                    'color-mix(in srgb, var(--color-primary) 16%, var(--color-glass-white))',
                                borderColor: 'var(--color-primary)',
                            },
                        },
                    }}
                >
                    <Reset />
                </IconButton>
            </Tooltip>

            <Box
                sx={{
                    width: '1px',
                    height: 18,
                    background: 'var(--color-glass-border)',
                    mx: 0.25,
                    flexShrink: 0,
                }}
            />

            <Button
                size="small"
                disableRipple
                onClick={(e) => {
                    e.currentTarget.blur();
                    onCancel();
                }}
                sx={{
                    textTransform: 'none',
                    borderRadius: 'var(--rad-pill)',
                    px: { xs: 1.25, sm: 1.6 },
                    py: 0.65,
                    minWidth: 'auto',
                    fontSize: { xs: '0.76rem', sm: '0.8rem' },
                    fontWeight: 600,
                    color: 'var(--color-text-muted)',
                    whiteSpace: 'nowrap',
                    '@media (hover: hover) and (pointer: fine)': {
                        '&:hover': {
                            color: 'var(--color-text)',
                            background: 'var(--color-glass-white)',
                        },
                    },
                }}
            >
                Cancel
            </Button>

            <Button
                size="small"
                variant="contained"
                disableRipple
                onClick={(e) => {
                    e.currentTarget.blur();
                    onSave();
                }}
                sx={{
                    textTransform: 'none',
                    borderRadius: 'var(--rad-pill)',
                    px: { xs: 1.6, sm: 2 },
                    py: 0.65,
                    minWidth: 'auto',
                    fontSize: { xs: '0.76rem', sm: '0.8rem' },
                    fontWeight: 800,
                    color: 'var(--color-text)',
                    background: 'var(--color-primary)',
                    boxShadow: 'none',
                    whiteSpace: 'nowrap',
                    '@media (hover: hover) and (pointer: fine)': {
                        '&:hover': {
                            background: 'var(--color-primary)',
                            filter: 'brightness(1.08)',
                            boxShadow: 'none',
                        },
                    },
                }}
            >
                Save
            </Button>
        </Box>,
        document.body
    );
}
