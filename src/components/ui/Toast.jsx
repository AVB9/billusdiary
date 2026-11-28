// src/components/ui/Toast.jsx
import { createContext, useCallback, useContext, useState } from 'react';
import Box from '@mui/material/Box';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';

const ToastContext = createContext(null);

const VARIANT_STYLES = {
    info: {
        borderColor: 'var(--color-primary)',
        dotColor: 'var(--color-primary)',
    },
    success: {
        borderColor: 'var(--color-success-border)',
        dotColor: 'var(--color-success)',
    },
    error: {
        borderColor: 'var(--color-danger-border)',
        dotColor: 'var(--color-danger)',
    },
    warning: {
        borderColor: 'var(--color-wordle-present)',
        dotColor: 'var(--color-wordle-present)',
    },
};

/**
 * Presentational glassmorphic toast built on MUI Snackbar using designsys.css tokens.
 */
export function Toast({ open, message, type = 'info', duration = 2800, onDismiss }) {
    const palette = VARIANT_STYLES[type] || VARIANT_STYLES.info;

    return (
        <Snackbar
            open={open}
            autoHideDuration={duration > 0 ? duration : null}
            onClose={(_, reason) => {
                if (reason === 'clickaway') return;
                onDismiss?.();
            }}
            anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            sx={{ zIndex: 100000, mt: 1 }}
        >
            <Box
                role="status"
                aria-live="polite"
                onClick={onDismiss}
                sx={{
                    width: 'calc(100vw - 32px)',
                    maxWidth: '400px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 'var(--pad-sm)',
                    padding: '12px var(--pad-lg)',
                    borderRadius: 'var(--rad-pill)',
                    background: 'color-mix(in srgb, var(--color-surface) 88%, transparent)',
                    backdropFilter: 'var(--blur-heavy)',
                    WebkitBackdropFilter: 'var(--blur-heavy)',
                    border: '1px solid',
                    borderColor: palette.borderColor,
                    boxShadow: 'var(--shadow-lg)',
                    color: 'var(--color-text)',
                    cursor: 'pointer',
                    boxSizing: 'border-box',
                }}
            >
                <Box
                    component="span"
                    sx={{
                        width: '8px',
                        height: '8px',
                        borderRadius: 'var(--rad-circle)',
                        backgroundColor: palette.dotColor,
                        flexShrink: 0,
                    }}
                />
                <Typography
                    sx={{
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        color: 'var(--color-text)',
                        textAlign: 'center',
                        lineHeight: 1.35,
                    }}
                >
                    {message}
                </Typography>
            </Box>
        </Snackbar>
    );
}

/**
 * Provides global glassmorphic toast notifications via useToast().
 */
export function ToastProvider({ children }) {
    const [toastState, setToastState] = useState({
        open: false,
        message: '',
        type: 'info',
        duration: 2800,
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
            duration: typeof options.duration === 'number' ? options.duration : 2800,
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
