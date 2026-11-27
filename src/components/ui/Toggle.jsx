// src/components/ui/Toggle.jsx
import { useId } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

/**
 * Token-driven glassmorphic switch built strictly on designsys.css variables.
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

    const switchControl = (
        <Box
            component="span"
            sx={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                width: '50px',
                height: '28px',
                flexShrink: 0,
                borderRadius: 'var(--rad-pill)',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.5 : 1,
                '&:active .toggle-track': disabled ? undefined : { transform: 'scale(0.95)' },
            }}
        >
            <Box
                component="input"
                id={inputId}
                type="checkbox"
                role="switch"
                aria-checked={checked}
                checked={checked}
                disabled={disabled}
                onChange={handleChange}
                sx={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    margin: 0,
                    opacity: 0,
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    zIndex: 2,
                    '&:focus-visible + .toggle-track': {
                        boxShadow: 'var(--shadow-inset)',
                    },
                }}
            />
            <Box
                component="span"
                className="toggle-track"
                sx={{
                    position: 'relative',
                    width: '100%',
                    height: '100%',
                    borderRadius: 'var(--rad-pill)',
                    backgroundColor: checked ? 'var(--color-primary)' : 'var(--color-glass-bg)',
                    border: checked
                        ? '1px solid var(--color-primary)'
                        : '1px solid var(--color-glass-border)',
                    backdropFilter: 'var(--blur-glass)',
                    WebkitBackdropFilter: 'var(--blur-glass)',
                    boxShadow: checked ? 'var(--shadow-sm)' : 'none',
                    transition: 'var(--trans-smooth)',
                    display: 'flex',
                    alignItems: 'center',
                    boxSizing: 'border-box',
                }}
            >
                <Box
                    component="span"
                    sx={{
                        width: '20px',
                        height: '20px',
                        borderRadius: 'var(--rad-circle)',
                        backgroundColor: checked ? 'var(--color-bg)' : 'var(--color-text-muted)',
                        boxShadow: 'var(--shadow-sm)',
                        transform: checked ? 'translateX(24px)' : 'translateX(3px)',
                        transition: 'var(--trans-smooth)',
                    }}
                />
            </Box>
        </Box>
    );

    if (!label && !description) {
        return (
            <Box component="label" htmlFor={inputId} sx={{ display: 'inline-flex', ...sx }}>
                {switchControl}
            </Box>
        );
    }

    return (
        <Box
            component="label"
            htmlFor={inputId}
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--pad-md)',
                width: '100%',
                cursor: disabled ? 'not-allowed' : 'pointer',
                userSelect: 'none',
                ...sx,
            }}
        >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                {label && (
                    <Typography
                        sx={{
                            fontWeight: 700,
                            fontSize: '0.95rem',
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
                            fontSize: '0.8rem',
                            color: 'var(--color-text-muted)',
                            lineHeight: 1.35,
                        }}
                    >
                        {description}
                    </Typography>
                )}
            </Box>
            {switchControl}
        </Box>
    );
}
