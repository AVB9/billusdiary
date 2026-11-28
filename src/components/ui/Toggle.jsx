// src/components/ui/Toggle.jsx
import { useId } from 'react';
import Box from '@mui/material/Box';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { styled } from '@mui/material/styles';

/**
 * Apple HIG-proportioned MUI Switch themed strictly with designsys.css tokens.
 * Thumb uses --color-text (never --color-bg); active track uses --color-primary.
 */
const IOSSwitch = styled(Switch)(() => ({
    width: 48,
    height: 28,
    padding: 0,
    flexShrink: 0,
    '& .MuiSwitch-switchBase': {
        padding: 0,
        margin: 2,
        transitionDuration: '240ms',
        '&.Mui-checked': {
            transform: 'translateX(20px)',
            color: 'var(--color-text)',
            '& .MuiSwitch-thumb': {
                transform: 'scale(1)',
                opacity: 1,
            },
            '& + .MuiSwitch-track': {
                backgroundColor: 'var(--color-primary)',
                opacity: 1,
                border: '1px solid var(--color-primary)',
            },
            '&.Mui-disabled + .MuiSwitch-track': {
                opacity: 0.45,
            },
        },
        '&.Mui-focusVisible .MuiSwitch-thumb': {
            boxShadow: 'var(--shadow-inset)',
        },
        '&.Mui-disabled .MuiSwitch-thumb': {
            opacity: 0.5,
        },
    },
    '& .MuiSwitch-thumb': {
        boxSizing: 'border-box',
        width: 24,
        height: 24,
        backgroundColor: 'var(--color-text)',
        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.28)',
        transform: 'scale(0.76)',
        opacity: 0.85,
        transition: 'transform 220ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms ease',
    },
    '& .MuiSwitch-track': {
        borderRadius: 14,
        backgroundColor: 'var(--color-glass-white)',
        border: '1px solid var(--color-glass-border)',
        opacity: 1,
        transition: 'background-color 240ms ease, border-color 240ms ease',
    },
}));

/**
 * Reusable iOS-style switch built on MUI Switch.
 * Calls onChange(nextChecked, event).
 */
export default function Toggle({
    checked = false,
    onChange,
    disabled = false,
    label = '',
    description = '',
    id: providedId,
    sx = {},
}) {
    const generatedId = useId();
    const inputId = providedId || generatedId;

    const handleChange = (event) => {
        if (disabled) return;
        onChange?.(event.target.checked, event);
    };

    const switchEl = (
        <IOSSwitch
            id={inputId}
            checked={checked}
            disabled={disabled}
            onChange={handleChange}
            slotProps={{ input: { 'aria-label': label || 'Toggle switch' } }}
        />
    );

    if (!label && !description) {
        return switchEl;
    }

    return (
        <Box
            component="label"
            htmlFor={inputId}
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '14px',
                width: '100%',
                cursor: disabled ? 'not-allowed' : 'pointer',
                userSelect: 'none',
                ...sx,
            }}
        >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0 }}>
                {label && (
                    <Typography
                        sx={{
                            fontWeight: 600,
                            fontSize: '0.94rem',
                            color: 'var(--color-text)',
                            lineHeight: 1.3,
                        }}
                    >
                        {label}
                    </Typography>
                )}
                {description && (
                    <Typography
                        sx={{
                            fontSize: '0.78rem',
                            color: 'var(--color-text-muted)',
                            lineHeight: 1.35,
                        }}
                    >
                        {description}
                    </Typography>
                )}
            </Box>
            {switchEl}
        </Box>
    );
}
