// src/components/ui/Button.jsx
import Stack from '@mui/material/Stack';
import MuiButton from '@mui/material/Button';

// Base properties that all our custom buttons share
const baseSx = {
    borderRadius: 'var(--rad-sm, 10px)',
    fontWeight: 800,
    boxShadow: 'none',
    textTransform: 'none',
    letterSpacing: '0.2px',
    whiteSpace: 'nowrap',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    '&:active': {
        transform: 'scale(0.96)',
    },
};

export const PrimaryButton = ({ children, sx, fullWidth, onClick, disabled, ...props }) => (
    <MuiButton
        variant="contained"
        fullWidth={fullWidth}
        onClick={onClick}
        disabled={disabled}
        {...props}
        sx={{
            ...baseSx,
            color: 'var(--color-text)',
            background: 'var(--color-primary)',

            '@media (hover: hover) and (pointer: fine)': {
                '&:hover': {
                    background: 'color-mix(in srgb, var(--color-primary) 86%, var(--glass-ink))',
                    boxShadow: 'none',
                    transform: 'translateY(-1px)',
                },
            },

            '&.Mui-disabled': {
                background: 'var(--color-glass-bg)',
                color: 'var(--color-text-muted)',
                opacity: 0.55,
            },
            ...sx,
        }}
    >
        {children}
    </MuiButton>
);

// Soft tonal secondary button
export const SecondaryButton = ({ children, sx, fullWidth, onClick, disabled, ...props }) => (
    <MuiButton
        variant="text"
        fullWidth={fullWidth}
        onClick={onClick}
        disabled={disabled}
        {...props}
        sx={{
            ...baseSx,
            color: 'var(--color-text)',
            backgroundColor: 'var(--color-glass-bg)',

            '@media (hover: hover) and (pointer: fine)': {
                '&:hover': {
                    backgroundColor: 'var(--color-glass-white)',
                    color: 'var(--color-text)',
                    transform: 'translateY(-1px)',
                },
            },

            '&.Mui-disabled': {
                color: 'var(--color-text-muted)',
                backgroundColor: 'var(--color-glass-bg)',
                opacity: 0.45,
            },
            ...sx,
        }}
    >
        {children}
    </MuiButton>
);

// The 30/70 Layout specifically for forms and dialogs
export const ActionPair = ({ onCancel, onConfirm, cancelText = 'Cancel', confirmText = 'Done' }) => (
    <Stack direction="row" spacing={1.5} sx={{ width: '100%', height: '100%', alignItems: 'center' }}>
        <MuiButton
            variant="text"
            onClick={onCancel}
            sx={{
                ...baseSx,
                flex: 3,
                color: 'var(--color-text-muted)',
                backgroundColor: 'var(--color-glass-bg)',
                '@media (hover: hover) and (pointer: fine)': {
                    '&:hover': {
                        backgroundColor: 'var(--color-glass-white)',
                        color: 'var(--color-text)',
                    },
                },
            }}
        >
            {cancelText}
        </MuiButton>

        <PrimaryButton onClick={onConfirm} sx={{ flex: 7 }}>
            {confirmText}
        </PrimaryButton>
    </Stack>
);
