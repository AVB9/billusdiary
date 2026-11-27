// src/components/ui/Toast.jsx
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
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
 * Presentational glassmorphic toast banner using designsys.css tokens only.
 */
export function Toast({ open, message, type = 'info', onDismiss }) {
    if (typeof document === 'undefined') return null;

    const palette = VARIANT_STYLES[type] || VARIANT_STYLES.info;

    return createPortal(
        <Box
            role="status"
            aria-live="polite"
            onClick={open ? onDismiss : undefined}
            sx={{
                position: 'fixed',
                top: 'var(--pad-md)',
                left: '50%',
                zIndex: 100000,
                width: 'calc(100% - 32px)',
                maxWidth: '420px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 'var(--pad-sm)',
                padding: '12px var(--pad-lg)',
                borderRadius: 'var(--rad-md)',
                background: 'color-mix(in srgb, var(--color-surface) 84%, transparent)',
                backdropFilter: 'var(--blur-heavy)',
                WebkitBackdropFilter: 'var(--blur-heavy)',
                border: '1px solid',
                borderColor: palette.borderColor,
                boxShadow: 'var(--shadow-lg)',
                color: 'var(--color-text)',
                cursor: open ? 'pointer' : 'default',
                pointerEvents: open ? 'auto' : 'none',
                transform: open
                    ? 'translate(-50%, 0) scale(1)'
                    : 'translate(-50%, -140%) scale(0.96)',
                opacity: open ? 1 : 0,
                transition: 'var(--trans-smooth)',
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
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    letterSpacing: '0.4px',
                    color: 'var(--color-text)',
                    textAlign: 'center',
                    lineHeight: 1.35,
                }}
            >
                {message}
            </Typography>
        </Box>,
        document.body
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
    });
    const timerRef = useRef(null);

    const dismissToast = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        setToastState((prev) => ({ ...prev, open: false }));
    }, []);

    const showToast = useCallback((message, typeOrOptions = 'info') => {
        if (!message) return;

        const options =
            typeof typeOrOptions === 'string'
                ? { type: typeOrOptions }
                : typeOrOptions || {};
        const type = options.type || 'info';
        const duration = typeof options.duration === 'number' ? options.duration : 2800;

        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }

        setToastState({
            open: true,
            message: String(message),
            type,
        });

        if (duration > 0) {
            timerRef.current = setTimeout(() => {
                setToastState((prev) => ({ ...prev, open: false }));
                timerRef.current = null;
            }, duration);
        }
    }, []);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    return (
        <ToastContext.Provider value={{ showToast, dismissToast }}>
            {children}
            <Toast
                open={toastState.open}
                message={toastState.message}
                type={toastState.type}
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
