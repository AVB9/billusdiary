// src/components/ui/Toast.jsx
import { createContext, useCallback, useContext, useState } from 'react';
import Box from '@mui/material/Box';
import Fade from '@mui/material/Fade';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';

const ToastContext = createContext(null);

const ACCENT_BY_TYPE = {
    info: 'var(--color-glass-border)',
    success: 'var(--color-success-border)',
    error: 'var(--color-danger-border)',
    warning: 'var(--color-wordle-present)',
};

/**
 * Compact Apple HIG floating pill notification built on MUI Snackbar.
 */
export function Toast({ open, message, type = 'info', duration = 1800, onDismiss }) {
    const borderColor = ACCENT_BY_TYPE[type] || ACCENT_BY_TYPE.info;

    return (
        <Snackbar
            open={open}
            autoHideDuration={duration > 0 ? duration : null}
            onClose={(_, reason) => {
                if (reason === 'clickaway') return;
                onDismiss?.();
            }}
            anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            TransitionComponent={Fade}
            sx={{
                zIndex: 100000,
                top: '14px !important',
                pointerEvents: 'none',
            }}
        >
            <Box
                role="status"
                aria-live="polite"
                onClick={onDismiss}
                sx={{
                    pointerEvents: 'auto',
                    width: 'fit-content',
                    maxWidth: 'min(84vw, 300px)',
                    px: '16px',
                    py: '7px',
                    borderRadius: 'var(--rad-pill)',
                    background: 'color-mix(in srgb, var(--color-surface) 88%, transparent)',
                    backdropFilter: 'var(--blur-heavy)',
                    WebkitBackdropFilter: 'var(--blur-heavy)',
                    border: '1px solid',
                    borderColor,
                    boxShadow: 'var(--shadow-md)',
                    color: 'var(--color-text)',
                    cursor: 'pointer',
                    userSelect: 'none',
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        letterSpacing: '0.2px',
                        color: 'var(--color-text)',
                        textAlign: 'center',
                        lineHeight: 1.3,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    }}
                >
                    {message}
                </Typography>
            </Box>
        </Snackbar>
    );
}

/**
 * Provides global compact toast notifications via useToast().
 */
export function ToastProvider({ children }) {
    const [toastState, setToastState] = useState({
        open: false,
        message: '',
        type: 'info',
        duration: 1800,
    });

    const dismissToast = useCallback(() => {
        setToastState((prev) => ({ ...prev, open: false }));
    }, []);

    const showToast = useCallback((message, typeOrOptions = 'info') => {
        if (!message) return;

        const options =
            typeof typeOrOptions === 'string'
                ? { type: typeOrOptions }
                : typeOrOptions || {};

        setToastState({
            open: true,
            message: String(message),
            type: options.type || 'info',
            duration: typeof options.duration === 'number' ? options.duration : 1800,
        });
    }, []);

    return (
        <ToastContext.Provider value={{ showToast, dismissToast }}>
            {children}
            <Toast
                open={toastState.open}
                message={toastState.message}
                type={toastState.type}
                duration={toastState.duration}
                onDismiss={dismissToast}
            />
        </ToastContext.Provider>
    );
}

/**
 * Access global showToast(message, typeOrOptions) and dismissToast().
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        return {
            showToast: (msg) => console.warn('[Toast] ToastProvider not mounted:', msg),
            dismissToast: () => {},
        };
    }
    return context;
}
