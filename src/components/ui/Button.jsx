// src/components/ui/Button.jsx
import Stack from '@mui/material/Stack';
import MuiButton from '@mui/material/Button';

// Base properties that all our custom buttons share
const baseSx = {
    borderRadius: 'var(--rad-sm, 8px)',
    fontWeight: 900,
    boxShadow: 'none',
    textTransform: 'uppercase', 
    whiteSpace: 'nowrap', 
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)', 
    // MOBILE TACTILE FEEDBACK: Always fires on touch!
    '&:active': { 
        transform: 'scale(0.96)' 
    }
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
            color: 'var(--color-bg, #000000)',
            background: 'var(--color-primary, #EF4444)',
            
            // THE FIX: Only brighten if using a physical mouse
            '@media (hover: hover) and (pointer: fine)': {
                '&:hover': { 
                    background: 'color-mix(in srgb, var(--color-primary) 85%, white)', 
                    boxShadow: 'none',
                    transform: 'translateY(-1px)' 
                }
            },
            
            '&.Mui-disabled': {
                background: 'var(--color-glass-bg)',
                color: 'var(--color-text-muted)',
                opacity: 0.6,
            },
            ...sx 
        }}
    >
        {children}
    </MuiButton>
);

// The "Soft Tonal" aesthetic
export const SecondaryButton = ({ children, sx, fullWidth, onClick, disabled, ...props }) => (
    <MuiButton
        variant="text" 
        fullWidth={fullWidth}
        onClick={onClick}
        disabled={disabled}
        {...props}
        sx={{
            ...baseSx,
            color: 'var(--color-text-muted)', 
            backgroundColor: 'var(--color-glass-bg)', 
            
            // THE FIX: Only brighten background and text if using a physical mouse
            '@media (hover: hover) and (pointer: fine)': {
                '&:hover': { 
                    backgroundColor: 'var(--color-glass-white)', 
                    color: 'var(--color-text)', 
                    transform: 'translateY(-1px)'
                }
            },
            
            '&.Mui-disabled': {
                color: 'var(--color-text-muted)',
                backgroundColor: 'var(--color-glass-bg)',
                opacity: 0.45,
            },
            ...sx
        }}
    >
        {children}
    </MuiButton>
);

// The 30/70 Layout specifically for forms and dialogs
export const ActionPair = ({ onCancel, onConfirm, cancelText = "Cancel", confirmText = "Done" }) => (
    <Stack direction="row" spacing={1.5} sx={{ width: '100%', height: '100%', alignItems: 'center' }}>
        <MuiButton 
            variant="text" 
            onClick={onCancel}
            sx={{ 
                flex: 3, 
                borderRadius: 'var(--rad-sm, 8px)', 
                whiteSpace: 'nowrap', 
                fontWeight: 900,
                color: 'var(--color-text-muted)',
                backgroundColor: 'var(--color-glass-bg)', 
                transition: 'var(--trans-smooth)',
                '&:active': { transform: 'scale(0.96)' },
                
                // THE FIX: Only brighten if using a physical mouse
                '@media (hover: hover) and (pointer: fine)': {
                    '&:hover': { 
                        backgroundColor: 'var(--color-glass-white)', 
                        color: 'var(--color-text)' 
                    }
                }
            }}
        >
            {cancelText}
        </MuiButton>
        
        <PrimaryButton onClick={onConfirm} sx={{ flex: 7 }}>
            {confirmText}
        </PrimaryButton>
    </Stack>
);