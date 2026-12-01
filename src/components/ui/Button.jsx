// src/components/ui/Button.jsx
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';

const SIZE_STYLES = {
    sm: {
        height: '30px',
        px: '13px',
        borderRadius: 'var(--rad-control, 12px)',
        fontSize: '0.76rem',
    },
    md: {
        height: '36px',
        px: '18px',
        borderRadius: 'var(--rad-md, 14px)',
        fontSize: '0.82rem',
    },
};

const VARIANT_STYLES = {
    // Signature Billu staple (Habits "+ Add" look): borderless tinted accent pill
    tint: {
        backgroundColor: 'color-mix(in srgb, var(--color-primary) 18%, transparent)',
        color: 'var(--color-primary)',
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover:not(:disabled)': {
                backgroundColor: 'color-mix(in srgb, var(--color-primary) 26%, transparent)',
            },
        },
    },
    // High-emphasis primary action
    solid: {
        backgroundColor: 'var(--color-primary)',
        color: 'var(--color-bg)',
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover:not(:disabled)': {
                filter: 'brightness(1.08)',
            },
        },
    },
    // Subtle neutral tonal pill
    neutral: {
        backgroundColor: 'color-mix(in srgb, var(--glass-ink) 9%, transparent)',
        color: 'var(--color-text-muted)',
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover:not(:disabled)': {
                backgroundColor: 'color-mix(in srgb, var(--glass-ink) 15%, transparent)',
                color: 'var(--color-text)',
            },
        },
    },
    // Destructive tinted pill
    danger: {
        backgroundColor: 'var(--color-danger-bg)',
        color: 'var(--color-danger)',
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover:not(:disabled)': {
                backgroundColor: 'color-mix(in srgb, var(--color-danger) 24%, transparent)',
            },
        },
    },
};

/**
 * Canonical Billu's Diary borderless pill button.
 * Single source of truth for heights, radii, tints, disabled states, and spring press motion.
 */
export function PillButton({
    children,
    variant = 'tint',
    size = 'sm',
    fullWidth = false,
    disabled = false,
    onClick,
    type = 'button',
    sx = {},
    ...props
}) {
    const sizeSx = SIZE_STYLES[size] || SIZE_STYLES.sm;
    const variantSx = VARIANT_STYLES[variant] || VARIANT_STYLES.tint;

    return (
        <Box
            component="button"
            type={type}
            disabled={disabled}
            onClick={onClick}
            {...props}
            sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                width: fullWidth ? '100%' : 'auto',
                flex: fullWidth ? '1 1 0%' : '0 0 auto',
                minWidth: 0,
                maxWidth: '100%',
                boxSizing: 'border-box',
                border: 'none',
                outline: 'none',
                boxShadow: 'none',
                fontFamily: 'inherit',
                fontWeight: 700,
                lineHeight: 1,
                letterSpacing: '0.01em',
                whiteSpace: 'nowrap',
                userSelect: 'none',
                WebkitTapHighlightColor: 'transparent',
                cursor: disabled ? 'default' : 'pointer',
                transition:
                    'transform 0.18s var(--ease-spring, cubic-bezier(0.22, 1, 0.36, 1)), background-color 0.2s var(--ease-spring, ease), color 0.2s ease, opacity 0.2s ease, filter 0.2s ease',
                ...sizeSx,
                ...variantSx,
                '&:active:not(:disabled)': {
                    transform: 'scale(0.95)',
                },
                '&:focus-visible': {
                    outline: 'none',
                    boxShadow:
                        'inset 0 0 0 2px var(--color-primary), 0 0 0 2px color-mix(in srgb, var(--color-primary) 32%, transparent)',
                },
                '&:disabled': {
                    opacity: 0.38,
                    filter: 'brightness(0.65) saturate(0.45)',
                    pointerEvents: 'none',
                },
                ...sx,
            }}
        >
            {children}
        </Box>
    );
}

export const PrimaryButton = ({ children, sx, fullWidth, onClick, disabled, size = 'md', ...props }) => (
    <PillButton
        variant="solid"
        size={size === 'small' ? 'sm' : size}
        fullWidth={fullWidth}
        onClick={onClick}
        disabled={disabled}
        sx={sx}
        {...props}
    >
        {children}
    </PillButton>
);

export const SecondaryButton = ({ children, sx, fullWidth, onClick, disabled, size = 'md', ...props }) => (
    <PillButton
        variant="neutral"
        size={size === 'small' ? 'sm' : size}
        fullWidth={fullWidth}
        onClick={onClick}
        disabled={disabled}
        sx={sx}
        {...props}
    >
        {children}
    </PillButton>
);

export const ActionPair = ({ onCancel, onConfirm, cancelText = 'Cancel', confirmText = 'Done' }) => (
    <Stack direction="row" spacing={1.25} sx={{ width: '100%', alignItems: 'center' }}>
        <PillButton variant="neutral" size="md" onClick={onCancel} sx={{ flex: 3 }}>
            {cancelText}
        </PillButton>
        <PillButton variant="tint" size="md" onClick={onConfirm} sx={{ flex: 7 }}>
            {confirmText}
        </PillButton>
    </Stack>
);

export default PillButton;
