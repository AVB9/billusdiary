// src/components/ui/DatePicker.jsx
import { useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import dayjs from 'dayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker as MuiDatePicker } from '@mui/x-date-pickers/DatePicker';
import GlassPanel from '@components/ui/GlassPanel';
import { getRelativeDateLabel } from '@/utils/dates';

const pickerCalendarSx = {
    backgroundImage: 'none',
    backgroundColor: 'color-mix(in srgb, var(--color-surface) 92%, transparent)',
    backdropFilter: 'var(--blur-heavy)',
    WebkitBackdropFilter: 'var(--blur-heavy)',
    border: '1px solid var(--color-glass-border)',
    borderRadius: 'var(--rad-lg)',
    boxShadow: 'var(--shadow-lg)',
    padding: 'var(--pad-sm)',
    '& .MuiPickersCalendarHeader-root': { color: 'var(--color-text)', mt: 1 },
    '& .MuiIconButton-root': { color: 'var(--color-primary)' },
    '& .MuiDayCalendar-weekDayLabel': {
        color: 'var(--color-text-muted)',
        fontWeight: 700,
    },
    '& .MuiPickersDay-root': {
        color: 'var(--color-text)',
        fontWeight: 700,
        '&:hover': { backgroundColor: 'var(--color-glass-white)' },
    },
    '& .Mui-selected': {
        backgroundColor: 'var(--color-primary) !important',
        color: 'var(--color-text) !important',
        fontWeight: 900,
    },
    '& .MuiPickersDay-today': {
        border: '1px solid var(--color-primary)',
    },
    '& .Mui-disabled': { color: 'var(--color-text-muted)', opacity: 0.4 },
    '& .MuiPickersYear-yearButton': {
        color: 'var(--color-text)',
        '&:hover': { background: 'var(--color-glass-white)' },
    },
    '& .MuiPickersYear-yearButton.Mui-selected': {
        background: 'var(--color-primary) !important',
        color: 'var(--color-text)',
    },
    '& .MuiPickersMonth-monthButton': {
        color: 'var(--color-text)',
        '&:hover': { background: 'var(--color-glass-white)' },
    },
    '& .MuiPickersMonth-monthButton.Mui-selected': {
        background: 'var(--color-primary) !important',
        color: 'var(--color-text)',
    },
    '& .MuiPickersToolbar-root, & .MuiDialogActions-root .MuiButton-root': {
        color: 'var(--color-primary)',
    },
};

const arrowButtonSx = {
    color: 'var(--color-text)',
    fontSize: '1.35rem',
    lineHeight: 1,
    width: '32px',
    height: '32px',
    padding: 0,
    flexShrink: 0,
    transition: 'var(--trans-fast)',
    '&:hover:not(:disabled)': {
        color: 'var(--color-primary)',
        backgroundColor: 'var(--color-glass-bg)',
    },
    '&.Mui-disabled': {
        color: 'var(--color-text-muted)',
        opacity: 0.4,
    },
};

export default function DatePicker({ value, onChange, disableFuture = false }) {
    const [open, setOpen] = useState(false);
    const [anchorEl, setAnchorEl] = useState(null);

    const currentValue = dayjs(value);
    const today = dayjs().startOf('day');
    const targetDay = currentValue.startOf('day');
    const isToday = targetDay.isSame(today);

    const handlePrevDay = (e) => {
        e.stopPropagation();
        onChange(currentValue.subtract(1, 'day').toDate());
    };

    const handleNextDay = (e) => {
        e.stopPropagation();
        if (disableFuture && isToday) return;
        onChange(currentValue.add(1, 'day').toDate());
    };

    return (
        <Box
            ref={setAnchorEl}
            sx={{
                position: 'relative',
                width: 'fit-content',
            }}
        >
            <GlassPanel
                sx={{
                    display: 'flex',
                    flexDirection: 'row',
                    flexWrap: 'nowrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderRadius: 'var(--rad-pill)',
                    padding: '4px 8px',
                    minWidth: '154px',
                    height: 'auto',
                }}
            >
                <IconButton
                    size="small"
                    type="button"
                    aria-label="Previous day"
                    onClick={handlePrevDay}
                    sx={arrowButtonSx}
                >
                    ‹
                </IconButton>

                <Typography
                    component="button"
                    type="button"
                    aria-label="Open date picker"
                    onClick={() => setOpen(true)}
                    sx={{
                        background: 'none',
                        border: 'none',
                        padding: '2px 8px',
                        fontFamily: 'inherit',
                        fontWeight: 800,
                        letterSpacing: '0.6px',
                        color: 'var(--color-text)',
                        fontSize: '0.85rem',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                        flexGrow: 1,
                        transition: 'var(--trans-fast)',
                        '&:hover': { color: 'var(--color-primary)' },
                    }}
                >
                    {getRelativeDateLabel(currentValue.toDate())}
                </Typography>

                <IconButton
                    size="small"
                    type="button"
                    aria-label="Next day"
                    onClick={handleNextDay}
                    disabled={disableFuture && isToday}
                    sx={arrowButtonSx}
                >
                    ›
                </IconButton>
            </GlassPanel>

            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <MuiDatePicker
                    open={open}
                    onClose={() => setOpen(false)}
                    value={currentValue}
                    onChange={(newValue) => {
                        if (newValue && newValue.isValid()) {
                            onChange(newValue.toDate());
                        }
                        setOpen(false);
                    }}
                    disableFuture={disableFuture}
                    slotProps={{
                        textField: {
                            sx: {
                                position: 'absolute',
                                opacity: 0,
                                width: 0,
                                height: 0,
                                pointerEvents: 'none',
                            },
                        },
                        popper: {
                            anchorEl,
                            sx: { zIndex: 10000 },
                        },
                        desktopPaper: {
                            sx: {
                                mt: 1,
                                ...pickerCalendarSx,
                            },
                        },
                        mobilePaper: {
                            sx: pickerCalendarSx,
                        },
                    }}
                />
            </LocalizationProvider>
        </Box>
    );
}
