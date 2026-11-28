// src/components/ui/Pill.jsx
import { useRef } from 'react';
import ButtonBase from '@mui/material/ButtonBase';

export default function Pill({
    label,
    isActive = false,
    isDashed = false, // For Folders and "+ Add" buttons
    customColor = 'var(--color-primary)', // Fallback to primary if no color provided
    preserveFocus = false, // Keep keyboard open when tapping pills above a focused input
    onClick,
}) {
    const handledByTouchRef = useRef(false);

    const handleMouseDown = (e) => {
        if (preserveFocus) {
            // Prevents desktop/Android browsers from blurring the focused input
            e.preventDefault();
        }
    };

    const handleTouchEnd = (e) => {
        if (!preserveFocus) return;
        // Prevents iOS Safari from blurring the focused input & dismissing the keyboard
        e.preventDefault();
        e.stopPropagation();
        handledByTouchRef.current = true;
        onClick?.(e);
        setTimeout(() => {
            handledByTouchRef.current = false;
        }, 350);
    };

    const handleClick = (e) => {
        if (handledByTouchRef.current) return;
        onClick?.(e);
    };

    return (
        <ButtonBase
            onMouseDown={handleMouseDown}
            onTouchEnd={handleTouchEnd}
            onClick={handleClick}
            sx={{
                borderRadius: 'var(--rad-pill)',
                padding: '6px 14px',
                fontSize: '0.85rem',
                fontWeight: isActive ? 800 : 600,
                whiteSpace: 'nowrap',
                flexShrink: 0,
                transition: 'transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease',

                backgroundColor: 'color-mix(in srgb, var(--color-surface) 88%, transparent)',
                backdropFilter: 'var(--blur-glass)',
                WebkitBackdropFilter: 'var(--blur-glass)',
                border: isDashed
                    ? '1px dashed var(--color-glass-white)'
                    : '1px solid var(--color-glass-border)',
                color: 'var(--color-text-muted)',

                ...(isActive && {
                    backgroundColor: `color-mix(in srgb, ${customColor} 22%, var(--color-surface))`,
                    borderColor: customColor,
                    color: customColor,
                    borderStyle: 'solid',
                }),

                '&:active': {
                    transform: 'scale(0.92)',
                },
            }}
        >
            {label}
        </ButtonBase>
    );
}
