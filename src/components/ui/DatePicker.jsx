// src/components/ui/DatePicker.jsx
import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import SwipeableDrawer from '@mui/material/SwipeableDrawer';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import dayjs from 'dayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import GlassPanel from '@components/ui/GlassPanel';
import { getRelativeDateLabel } from '@/utils/dates';

const iOS =
    typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);

const PAW_WATERMARK_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='330 380 100 80'%3E%3Cpath fill='%23000' d='M386.6 414.8c5.1-.8 9.8 0 13.6 1.3 9 3 15.8 12.3 13.6 22.3l-.7 2.6q-1 3.3-3.4 5.6a9 9 0 0 1-5.6 2l-5.3-.4q-2.8-.5-6.5-.5c-4.3 0-7 1.7-10.3 3.4-1.4.8-3.5 1.8-5.8 2q-4 0-7.1-3c-8-7.2-6.8-19.3-.4-27 1.6-1.8 3-3.9 6-5.3 2.5-1.3 6-2 12-3m11 8.9q-4.4-1.7-9.6-1c-6.2 1-8.5 1.6-9.8 2.3-1 .5-1.3.9-3.3 3.3-4.5 5.3-4.4 12.3-.4 16 .9.8 1.2.7 1.3.7q.4.1 2.5-1c2.8-1.4 7.3-4.3 14-4.3q4.5.1 7.4.5l4.2.4.6-.1q.2.1 1-2l.5-1.8c1.2-5.3-2.4-11-8.4-13m-49.5-4.5c1.5-2 6-1.4 10 1.5l.5.3c3.8 2.8 5.8 6.7 4.3 8.7-1.4 2-6 1.4-10-1.5l-.4-.3c-3.8-2.9-5.8-6.7-4.4-8.7m67.7-7.3c3.3-3.5 7.3-5 9.1-3.4 2 1.7.8 6-2.5 9.8l-.3.4c-3.3 3.5-7.3 5-9.2 3.4s-.7-6 2.6-9.8zm-49.5-13.8c2-1.5 6.1.5 9.2 4.5l.3.3c2.8 4 3.5 8.2 1.5 9.7s-6-.5-9.1-4.5l-.3-.4c-2.8-3.9-3.5-8.1-1.6-9.6m35.2-3.3c2.5.2 4.2 4.4 3.8 9.4v.5c-.5 4.7-2.8 8.4-5.2 8.2-2.6-.2-4.3-4.4-3.9-9.4v-.5c.5-4.7 2.8-8.4 5.3-8.2'/%3E%3C/svg%3E")`;

const calendarSx = {
    width: '100%',
    maxWidth: '336px',
    margin: '0 auto',
    color: 'var(--color-text)',
    fontFamily: 'var(--font-main)',
    '& .MuiPickersCalendarHeader-root': {
        px: '8px',
        mt: 0,
        mb: '6px',
        color: 'var(--color-text)',
    },
    '& .MuiPickersCalendarHeader-label': {
        fontWeight: 800,
        fontSize: '0.96rem',
        letterSpacing: '0.4px',
        textTransform: 'uppercase',
    },
    '& .MuiPickersCalendarHeader-switchViewButton, & .MuiPickersArrowSwitcher-button': {
        color: 'var(--color-primary)',
        '&:hover': { backgroundColor: 'transparent' },
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover': { backgroundColor: 'var(--color-glass-white)' },
        },
    },
    '& .MuiDayCalendar-weekDayLabel': {
        color: 'var(--color-text-muted)',
        fontWeight: 800,
        fontSize: '0.72rem',
        letterSpacing: '0.6px',
    },
    '& .MuiPickersDay-root': {
        color: 'var(--color-text)',
        fontWeight: 700,
        fontSize: '0.9rem',
        borderRadius: 'var(--rad-circle)',
        transition: 'background-color 0.16s ease, transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1)',
        '&:hover': { backgroundColor: 'transparent' },
        '&:focus': {
            backgroundColor: 'color-mix(in srgb, var(--color-primary) 18%, transparent)',
        },
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover': { backgroundColor: 'var(--color-glass-white)' },
        },
        '&:active': {
            transform: 'scale(0.9)',
        },
    },
    '& .MuiPickersDay-today:not(.Mui-selected)': {
        border: '1.5px solid var(--color-primary) !important',
        color: 'var(--color-primary) !important',
        fontWeight: 800,
    },
    '& .MuiPickersDay-root.Mui-selected, & .MuiPickersDay-root.Mui-selected:hover, & .MuiPickersDay-root.Mui-selected:focus': {
        backgroundColor: 'var(--color-primary) !important',
        color: 'var(--color-bg) !important',
        fontWeight: 900,
        boxShadow: '0 4px 14px color-mix(in srgb, var(--color-primary) 42%, transparent)',
    },
    '& .Mui-disabled': {
        color: 'var(--color-text-muted)',
        opacity: 0.35,
    },
    '& .MuiPickersYear-yearButton, & .MuiPickersMonth-monthButton, & .MuiYearCalendar-button, & .MuiMonthCalendar-button': {
        color: 'var(--color-text)',
        fontWeight: 700,
        borderRadius: 'var(--rad-pill)',
        '&:focus': {
            backgroundColor: 'color-mix(in srgb, var(--color-primary) 18%, transparent)',
        },
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover': { backgroundColor: 'var(--color-glass-white)' },
        },
        '&.Mui-selected, &.Mui-selected:hover, &.Mui-selected:focus': {
            backgroundColor: 'var(--color-primary) !important',
            color: 'var(--color-bg) !important',
        },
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
    backgroundColor: 'transparent',
    transition: 'color 0.16s ease, transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1)',
    '&:hover': {
        backgroundColor: 'transparent',
    },
    '@media (hover: hover) and (pointer: fine)': {
        '&:hover:not(:disabled)': {
            color: 'var(--color-primary)',
            backgroundColor: 'var(--color-glass-bg)',
        },
    },
    '&:active:not(:disabled)': {
        color: 'var(--color-primary)',
        transform: 'scale(0.88)',
    },
    '&.Mui-disabled': {
        color: 'var(--color-text-muted)',
        opacity: 0.4,
    },
};

export default function DatePicker({ value, onChange, disableFuture = false }) {
    const isMobile = useMediaQuery('(max-width: 767px)');
    const [open, setOpen] = useState(false);
    const [anchorEl, setAnchorEl] = useState(null);
    const historyGuardRef = useRef(false);

    const currentValue = dayjs(value);
    const today = dayjs().startOf('day');
    const targetDay = currentValue.startOf('day');
    const isToday = targetDay.isSame(today);

    // System Back button closes the open mobile calendar sheet cleanly
    useEffect(() => {
        if (!open || !isMobile) {
            if (historyGuardRef.current) {
                historyGuardRef.current = false;
                if (window.history.state?.billuDatePickerGuard) {
                    window.history.back();
                }
            }
            return undefined;
        }

        if (!historyGuardRef.current) {
            window.history.pushState({ billuDatePickerGuard: true }, '');
            historyGuardRef.current = true;
        }

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handlePopState = () => {
            if (historyGuardRef.current) {
                historyGuardRef.current = false;
                setOpen(false);
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('popstate', handlePopState);
        };
    }, [open, isMobile]);

    const handlePrevDay = (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        onChange(currentValue.subtract(1, 'day').toDate());
    };

    const handleNextDay = (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        if (disableFuture && isToday) return;
        onChange(currentValue.add(1, 'day').toDate());
    };

    const handleSelectDate = (newValue) => {
        if (newValue && newValue.isValid()) {
            onChange(newValue.toDate());
        }
        setOpen(false);
    };

    const calendarSurface = (
        <Box
            sx={{
                position: 'relative',
                overflow: 'hidden',
                px: isMobile ? '16px' : '12px',
                pt: isMobile ? '10px' : '12px',
                pb: isMobile ? 'calc(18px + env(safe-area-inset-bottom, 12px))' : '10px',
            }}
        >
            {/* Subtle Billu Cat Paw Imprint Watermark (ready for future paw signatures) */}
            <Box
                aria-hidden="true"
                sx={{
                    position: 'absolute',
                    right: '-14px',
                    bottom: '-10px',
                    width: '132px',
                    height: '110px',
                    backgroundColor: 'var(--color-primary)',
                    opacity: 0.06,
                    transform: 'rotate(-16deg)',
                    WebkitMaskImage: PAW_WATERMARK_SVG,
                    maskImage: PAW_WATERMARK_SVG,
                    WebkitMaskSize: 'contain',
                    maskSize: 'contain',
                    WebkitMaskRepeat: 'no-repeat',
                    maskRepeat: 'no-repeat',
                    WebkitMaskPosition: 'center',
                    maskPosition: 'center',
                    pointerEvents: 'none',
                }}
            />

            {isMobile && (
                <Box
                    sx={{
                        width: '100%',
                        py: '4px',
                        mb: '8px',
                        display: 'flex',
                        justifyContent: 'center',
                        touchAction: 'none',
                    }}
                >
                    <Box
                        sx={{
                            width: '40px',
                            height: '4.5px',
                            borderRadius: 'var(--rad-pill)',
                            backgroundColor:
                                'color-mix(in srgb, var(--glass-ink) 28%, transparent)',
                        }}
                    />
                </Box>
            )}

            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: '10px',
                    mb: '4px',
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        letterSpacing: '1px',
                        textTransform: 'uppercase',
                        color: 'var(--color-text-muted)',
                    }}
                >
                    {currentValue.format('ddd, D MMM YYYY')}
                </Typography>

                {!isToday && (
                    <Button
                        size="small"
                        variant="text"
                        onClick={() => handleSelectDate(today)}
                        sx={{
                            minWidth: 0,
                            px: 1.25,
                            py: 0.25,
                            borderRadius: 'var(--rad-pill)',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            textTransform: 'uppercase',
                            letterSpacing: '0.6px',
                            color: 'var(--color-primary)',
                            backgroundColor:
                                'color-mix(in srgb, var(--color-primary) 12%, transparent)',
                        }}
                    >
                        Today
                    </Button>
                )}
            </Box>

            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <DateCalendar
                    value={currentValue}
                    onChange={handleSelectDate}
                    disableFuture={disableFuture}
                    views={['year', 'month', 'day']}
                    sx={calendarSx}
                />
            </LocalizationProvider>
        </Box>
    );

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
                    disableRipple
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
                    onClick={(e) => {
                        e.currentTarget.blur();
                        setOpen(true);
                    }}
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
                        transition:
                            'color 0.16s ease, transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1)',
                        '@media (hover: hover) and (pointer: fine)': {
                            '&:hover': { color: 'var(--color-primary)' },
                        },
                        '&:active': {
                            color: 'var(--color-primary)',
                            transform: 'scale(0.94)',
                        },
                    }}
                >
                    {getRelativeDateLabel(currentValue.toDate())}
                </Typography>

                <IconButton
                    size="small"
                    type="button"
                    disableRipple
                    aria-label="Next day"
                    onClick={handleNextDay}
                    disabled={disableFuture && isToday}
                    sx={arrowButtonSx}
                >
                    ›
                </IconButton>
            </GlassPanel>

            {isMobile ? (
                <SwipeableDrawer
                    anchor="bottom"
                    open={open}
                    onClose={() => setOpen(false)}
                    onOpen={() => {}}
                    disableSwipeToOpen
                    disableBackdropTransition={!iOS}
                    disableDiscovery={iOS}
                    transitionDuration={{ enter: 240, exit: 180 }}
                    slotProps={{
                        backdrop: {
                            sx: {
                                backgroundColor: 'rgba(0, 0, 0, 0.56)',
                                backdropFilter: 'blur(10px)',
                                WebkitBackdropFilter: 'blur(10px)',
                            },
                        },
                        paper: {
                            sx: {
                                background:
                                    'color-mix(in srgb, var(--color-surface) 94%, transparent)',
                                backdropFilter: 'var(--blur-heavy)',
                                WebkitBackdropFilter: 'var(--blur-heavy)',
                                borderTop: '1px solid var(--color-glass-white)',
                                borderLeft: '1px solid var(--color-glass-border)',
                                borderRight: '1px solid var(--color-glass-border)',
                                borderRadius: '26px 26px 0 0',
                                boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.55)',
                                backgroundImage: 'none',
                                overflow: 'hidden',
                            },
                        },
                    }}
                >
                    {calendarSurface}
                </SwipeableDrawer>
            ) : (
                <Popover
                    open={open}
                    anchorEl={anchorEl}
                    onClose={() => setOpen(false)}
                    marginThreshold={16}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'center' }}
                    slotProps={{
                        paper: {
                            sx: {
                                mt: 1,
                                background:
                                    'color-mix(in srgb, var(--color-surface) 94%, transparent)',
                                backdropFilter: 'var(--blur-heavy)',
                                WebkitBackdropFilter: 'var(--blur-heavy)',
                                border: '1px solid var(--color-glass-border)',
                                borderTop: '1px solid var(--color-glass-white)',
                                borderRadius: 'var(--rad-lg)',
                                boxShadow: 'var(--shadow-lg)',
                                backgroundImage: 'none',
                                overflow: 'hidden',
                            },
                        },
                    }}
                >
                    {calendarSurface}
                </Popover>
            )}
        </Box>
    );
}
