// src/components/ui/Pill.jsx
import ButtonBase from '@mui/material/ButtonBase';

export default function Pill({ 
    label, 
    isActive = false, 
    isDashed = false, // For Folders and "+ Add" buttons
    customColor = 'var(--color-primary)', // Fallback to primary if no color provided
    onClick 
}) {
    return (
        <ButtonBase
            onClick={onClick}
            sx={{
                borderRadius: 'var(--rad-pill)', // TRUE PILL SHAPE!
                padding: '6px 14px',
                fontSize: '0.85rem',
                fontWeight: isActive ? 800 : 600,
                whiteSpace: 'nowrap', // Prevents text from breaking into two lines
                flexShrink: 0, // Prevents squishing in horizontal scroll trays
                
                // Only transition colors/shadows to prevent layout jitter
                transition: 'var(--trans-fast)',
                
                // --- BASE STATE (Muted Grey or Dashed) ---
                backgroundColor: 'var(--color-glass-bg)',
                border: isDashed
                    ? '1px dashed var(--color-glass-white)'
                    : '1px solid var(--color-glass-border)',
                color: 'var(--color-text-muted)',

                // --- ACTIVE STATE (The "color-mix" tint from your legacy code!) ---
                ...(isActive && {
                    // Uses modern CSS color-mix to tint the background safely
                    backgroundColor: `color-mix(in srgb, ${customColor} 15%, transparent)`,
                    borderColor: customColor, 
                    color: customColor, 
                    borderStyle: 'solid', // Forces solid if a dashed pill becomes active
                }),

                // --- SQUISH PHYSICS ---
                '&:active': {
                    transform: 'scale(0.94)'
                }
            }}
        >
            {label}
        </ButtonBase>
    );
}