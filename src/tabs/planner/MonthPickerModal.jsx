// src/tabs/planner/MonthPickerModal.jsx
import { useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SystemModal from '@modals/SystemModal';
import { MONTH_SHORT_NAMES } from '@tabs/planner/plannerUtils';

const yearArrowSx = {
    color: 'var(--color-text)',
    fontSize: '1.35rem',
    width: '34px',
    height: '34px',
    backgroundColor: 'transparent',
    '&:hover': { backgroundColor: 'transparent' },
    '@media (hover: hover) and (pointer: fine)': {
        '&:hover': {
            color: 'var(--color-primary)',
            backgroundColor: 'var(--color-glass-bg)',
        },
    },
    '&:active': {
        color: 'var(--color-primary)',
        transform: 'scale(0.88)',
    },
};

export default function MonthPickerModal({
    isOpen,
    activeYear,
    activeMonth,
    onClose,
    onSelectMonth,
}) {
    const [draftYear, setDraftYear] = useState(activeYear);
    const now = new Date();
    const realYear = now.getFullYear();
    const realMonth = now.getMonth();

    const handleSelect = (monthIdx) => {
        onSelectMonth?.(draftYear, monthIdx);
        onClose?.();
    };

    const handleJumpToday = () => {
        onSelectMonth?.(realYear, realMonth);
        onClose?.();
    };

    return (
        <SystemModal
            isOpen={isOpen}
            onClose={onClose}
            onConfirm={handleJumpToday}
            title="Jump to Month"
            confirmText="Today"
            cancelText="Close"
        >
            <Stack spacing={2}>
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        px: 1,
                    }}
                >
                    <IconButton
                        size="small"
                        disableRipple
                        aria-label="Previous year"
                        onClick={() => setDraftYear((y) => y - 1)}
                        sx={yearArrowSx}
                    >
                        ‹
                    </IconButton>

                    <Typography
                        sx={{
                            fontWeight: 800,
                            fontSize: '1.1rem',
                            letterSpacing: '0.8px',
                            color: 'var(--color-text)',
                        }}
                    >
                        {draftYear}
                    </Typography>

                    <IconButton
                        size="small"
                        disableRipple
                        aria-label="Next year"
                        onClick={() => setDraftYear((y) => y + 1)}
                        sx={yearArrowSx}
                    >
                        ›
                    </IconButton>
                </Box>

                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        gap: '10px',
                    }}
                >
                    {MONTH_SHORT_NAMES.map((label, idx) => {
                        const isSelected = draftYear === activeYear && idx === activeMonth;
                        const isRealCurrent = draftYear === realYear && idx === realMonth;

                        return (
                            <Box
                                key={label}
                                component="button"
                                type="button"
                                onClick={() => handleSelect(idx)}
                                sx={{
                                    py: '12px',
                                    borderRadius: 'var(--rad-md)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.92rem',
                                    fontWeight: isSelected || isRealCurrent ? 800 : 600,
                                    cursor: 'pointer',
                                    backgroundColor: isSelected
                                        ? 'var(--color-primary)'
                                        : 'var(--color-glass-bg)',
                                    color: isSelected
                                        ? 'var(--color-text)'
                                        : isRealCurrent
                                          ? 'var(--color-primary)'
                                          : 'var(--color-text)',
                                    border: isSelected
                                        ? '1px solid var(--color-primary)'
                                        : isRealCurrent
                                          ? '1.5px solid var(--color-primary)'
                                          : '1px solid var(--color-glass-border)',
                                    boxShadow: isSelected ? 'var(--shadow-sm)' : 'none',
                                    transition:
                                        'transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.18s ease',
                                    '&:active': { transform: 'scale(0.93)' },
                                }}
                            >
                                {label}
                            </Box>
                        );
                    })}
                </Box>
            </Stack>
        </SystemModal>
    );
}
