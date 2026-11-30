// src/widgets/WidgetBase.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import GlassPanel from '@components/ui/GlassPanel';
import { WidgetSizeContext, computeWidgetLayoutMode } from './useWidgetSize';

export default function WidgetBase({
    title,
    onTitleClick,
    headerActions,
    children,
    overlays,
    toastMessage,
    noPadding = false,
}) {
    const contentRef = useRef(null);
    const [size, setSize] = useState({ width: 0, height: 0 });

    useEffect(() => {
        const el = contentRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;

        const observer = new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (!rect) return;
            const w = Math.round(rect.width);
            const h = Math.round(rect.height);
            setSize((prev) =>
                Math.abs(prev.width - w) < 2 && Math.abs(prev.height - h) < 2
                    ? prev
                    : { width: w, height: h }
            );
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const sizeContextValue = useMemo(
        () => ({
            width: size.width,
            height: size.height,
            layoutMode: computeWidgetLayoutMode(size.width, size.height),
        }),
        [size.width, size.height]
    );

    return (
        <GlassPanel
            className="widget-outer-area"
            sx={{
                height: '100%',
                width: '100%',
                minWidth: 0,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                p: noPadding ? 0 : 1.25,
                background: 'var(--color-glass-bg)',
                backdropFilter: 'var(--blur-glass)',
                borderRadius: 'var(--rad-lg)',
                border: '1px solid var(--color-glass-border)',
                position: 'relative',
                overflow: 'hidden',
            }}
        >
            {/* UNIFIED HEADER BAR */}
            {(title || headerActions) && (
                <Box
                    className="widget-header-area"
                    sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        mb: 1,
                        height: '28px',
                        flexShrink: 0,
                        overflow: 'hidden',
                        gap: 1,
                    }}
                >
                    <Typography
                        variant="subtitle2"
                        onClick={onTitleClick}
                        noWrap
                        sx={{
                            fontWeight: 700,
                            fontSize: '0.84rem',
                            letterSpacing: '-0.01em',
                            color: 'var(--color-text-muted)',
                            textTransform: 'none',
                            cursor: onTitleClick ? 'pointer' : 'default',
                            transition: 'color 0.2s ease',
                            lineHeight: 1.2,
                            minWidth: 0,
                            pl: 0.25,
                            '@media (hover: hover) and (pointer: fine)': {
                                '&:hover': onTitleClick ? { color: 'var(--color-text)' } : {},
                            },
                        }}
                    >
                        {title}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: '100%', flexShrink: 0 }}>
                        {headerActions}
                    </Box>
                </Box>
            )}

            {/* RESPONSIVE CONTAINER-QUERY CONTENT SPACE (width + height aware) */}
            <Box
                ref={contentRef}
                className="widget-content-area"
                sx={{
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    position: 'relative',
                    minWidth: 0,
                    minHeight: 0,
                    height: '100%',
                    overflow: 'hidden',
                    containerType: 'size',
                }}
            >
                <WidgetSizeContext.Provider value={sizeContextValue}>
                    {children}
                </WidgetSizeContext.Provider>
            </Box>

            {/* OVERLAY LAYER */}
            {overlays}

            {/* UNIVERSAL WIDGET TOAST (Smoked Glass Apple HIG Pill) */}
            {toastMessage && (
                <Box
                    sx={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        pointerEvents: 'none',
                        zIndex: 9999,
                        p: 1.5,
                    }}
                >
                    <Box
                        sx={{
                            background: 'color-mix(in srgb, var(--color-bg) 82%, transparent)',
                            backdropFilter: 'var(--blur-heavy)',
                            WebkitBackdropFilter: 'var(--blur-heavy)',
                            border: '1px solid var(--color-glass-border)',
                            boxShadow: 'var(--shadow-lg)',
                            color: 'var(--color-text)',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            letterSpacing: '0.6px',
                            px: 2.25,
                            py: 1,
                            borderRadius: 'var(--rad-pill)',
                            maxWidth: '90%',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {toastMessage}
                    </Box>
                </Box>
            )}
        </GlassPanel>
    );
}
