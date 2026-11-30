// src/components/ui/Skeleton.jsx
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import GlassPanel from '@ui/GlassPanel';

const baseSkeletonSx = {
    backgroundColor: 'color-mix(in srgb, var(--glass-ink) 9%, transparent)',
    '&::after': {
        background:
            'linear-gradient(90deg, transparent, color-mix(in srgb, var(--glass-ink) 14%, transparent), transparent)',
    },
};

export function GlassSkeleton({ sx = {}, variant = 'rounded', animation = 'wave', ...props }) {
    return (
        <Skeleton
            variant={variant}
            animation={animation}
            sx={{ ...baseSkeletonSx, ...sx }}
            {...props}
        />
    );
}

const mobileCardSx = {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    px: '12px',
    py: '12px',
    minHeight: '52px',
    borderRadius: '14px',
    background: 'var(--color-glass-tint)',
    backdropFilter: 'var(--blur-glass)',
    WebkitBackdropFilter: 'var(--blur-glass)',
    border: '1px solid var(--color-glass-border)',
    boxSizing: 'border-box',
};

export function TaskListSkeleton({ isDesktop = false }) {
    if (isDesktop) {
        const colCounts = [3, 2, 2];
        return (
            <Box
                aria-label="Loading tasks"
                sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '18px',
                    alignItems: 'start',
                    width: '100%',
                }}
            >
                {colCounts.map((count, colIdx) => (
                    <GlassPanel key={colIdx} sx={{ p: 0, borderRadius: 'var(--rad-lg)', overflow: 'hidden' }}>
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                px: '16px',
                                py: '12px',
                            }}
                        >
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                                <GlassSkeleton variant="circular" width={9} height={9} />
                                <GlassSkeleton width={76 + colIdx * 12} height={14} />
                            </Stack>
                            <GlassSkeleton width={26} height={20} sx={{ borderRadius: 'var(--rad-pill)' }} />
                        </Box>
                        <Divider sx={{ borderColor: 'var(--color-glass-border)' }} />
                        <Stack spacing={1.25} sx={{ p: '14px', minHeight: '300px' }}>
                            {Array.from({ length: count }).map((_, rowIdx) => (
                                <Box key={rowIdx} sx={{ ...mobileCardSx, minHeight: '48px', borderRadius: 'var(--rad-md)' }}>
                                    <GlassSkeleton variant="circular" width={22} height={22} />
                                    <GlassSkeleton
                                        width={`${62 + ((colIdx * 13 + rowIdx * 17) % 28)}%`}
                                        height={15}
                                    />
                                </Box>
                            ))}
                        </Stack>
                    </GlassPanel>
                ))}
            </Box>
        );
    }

    return (
        <Stack spacing={1.5} aria-label="Loading tasks">
            <Stack spacing={1.25}>
                {[78, 56, 68].map((w, i) => (
                    <Box key={`g-${i}`} sx={mobileCardSx}>
                        <GlassSkeleton variant="circular" width={26} height={26} />
                        <GlassSkeleton width={`${w}%`} height={16} />
                    </Box>
                ))}
            </Stack>

            <Box sx={{ pt: '6px' }}>
                <GlassSkeleton width={84} height={12} sx={{ ml: '6px', mb: '8px' }} />
                <Stack spacing={1.25}>
                    {[72, 48].map((w, i) => (
                        <Box key={`s-${i}`} sx={mobileCardSx}>
                            <GlassSkeleton variant="circular" width={26} height={26} />
                            <GlassSkeleton width={`${w}%`} height={16} />
                        </Box>
                    ))}
                </Stack>
            </Box>
        </Stack>
    );
}

export function SettingsListSkeleton({ rows = 2 }) {
    return (
        <Box aria-label="Loading settings">
            {Array.from({ length: rows }).map((_, idx) => (
                <Box key={idx}>
                    {idx > 0 && (
                        <Divider sx={{ ml: '16px', borderColor: 'var(--color-glass-border)' }} />
                    )}
                    <Box sx={{ px: '16px', py: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <GlassSkeleton width={92 + idx * 24} height={16} />
                            <GlassSkeleton variant="circular" width={26} height={26} />
                        </Box>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {[74, 96, 64].map((w, chipIdx) => (
                                <GlassSkeleton
                                    key={chipIdx}
                                    width={w}
                                    height={30}
                                    sx={{ borderRadius: 'var(--rad-pill)' }}
                                />
                            ))}
                        </Box>
                    </Box>
                </Box>
            ))}
        </Box>
    );
}

export function WorkspaceGridSkeleton() {
    return (
        <Box
            aria-label="Loading workspace"
            sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: '16px',
                width: '100%',
                mt: '12px',
            }}
        >
            {[0, 1, 2, 3].map((idx) => (
                <GlassPanel
                    key={idx}
                    sx={{
                        p: '20px',
                        minHeight: '132px',
                        borderRadius: 'var(--rad-lg)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '12px',
                    }}
                >
                    <GlassSkeleton width={96} height={12} />
                    <GlassSkeleton width={idx % 2 === 0 ? '48%' : '66%'} height={34} />
                    <GlassSkeleton width="72%" height={12} />
                </GlassPanel>
            ))}
        </Box>
    );
}

export function AppBootSkeleton() {
    return (
        <Box
            aria-label="Loading Billu's Diary"
            sx={{
                minHeight: '100dvh',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '14px',
                background: 'var(--color-bg)',
                color: 'var(--color-text)',
                '@keyframes billuBootPulse': {
                    '0%, 100%': { transform: 'scale(1)', opacity: 0.85 },
                    '50%': { transform: 'scale(1.06)', opacity: 1 },
                },
            }}
        >
            <Box
                sx={{
                    animation: 'billuBootPulse 1.8s ease-in-out infinite',
                    lineHeight: 0,
                }}
            >
                <svg width="54" height="54" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                    <path
                        d="M16 26 L12 10 L26 18 Q32 16 38 18 L52 10 L48 26 Q54 34 52 44 Q48 54 32 54 Q16 54 12 44 Q10 34 16 26 Z"
                        fill="color-mix(in srgb, var(--color-primary) 20%, transparent)"
                        stroke="var(--color-primary)"
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M22 36 Q25 39 28 36"
                        stroke="var(--color-text)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                    />
                    <path
                        d="M36 36 Q39 39 42 36"
                        stroke="var(--color-text)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                    />
                    <circle cx="32" cy="42" r="2" fill="var(--color-primary)" />
                </svg>
            </Box>
            <Box
                sx={{
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    color: 'var(--color-text)',
                    opacity: 0.82,
                }}
            >
                Billu&apos;s Diary
            </Box>
        </Box>
    );
}

export function PlannerSkeleton({ isDesktop = false }) {
    if (isDesktop) {
        return (
            <Stack spacing={2} aria-label="Loading planner">
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                        gap: '10px',
                    }}
                >
                    {Array.from({ length: 28 }).map((_, idx) => (
                        <GlassPanel
                            key={idx}
                            sx={{
                                p: '12px',
                                minHeight: '142px',
                                borderRadius: 'var(--rad-md)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px',
                            }}
                        >
                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                <GlassSkeleton
                                    width={48}
                                    height={16}
                                    sx={{ borderRadius: 'var(--rad-pill)' }}
                                />
                                <GlassSkeleton width={18} height={18} />
                            </Box>
                            <GlassSkeleton width="82%" height={14} />
                            <GlassSkeleton width="58%" height={14} />
                        </GlassPanel>
                    ))}
                </Box>
            </Stack>
        );
    }

    return (
        <Stack spacing={2} aria-label="Loading planner">
            <GlassPanel sx={{ p: '16px', borderRadius: 'var(--rad-lg)' }}>
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(7, 1fr)',
                        gap: '8px',
                        justifyItems: 'center',
                    }}
                >
                    {Array.from({ length: 35 }).map((_, idx) => (
                        <GlassSkeleton key={idx} variant="circular" width={30} height={30} />
                    ))}
                </Box>
            </GlassPanel>
            <GlassPanel sx={{ p: '18px', minHeight: '128px', borderRadius: '18px' }}>
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center', height: '100%' }}>
                    <Stack spacing={1} sx={{ alignItems: 'center', minWidth: '64px' }}>
                        <GlassSkeleton width={32} height={12} />
                        <GlassSkeleton width={36} height={32} />
                    </Stack>
                    <Stack spacing={1} sx={{ flex: 1 }}>
                        <GlassSkeleton
                            width={76}
                            height={20}
                            sx={{ borderRadius: 'var(--rad-pill)' }}
                        />
                        <GlassSkeleton width="88%" height={16} />
                        <GlassSkeleton width="62%" height={16} />
                    </Stack>
                </Stack>
            </GlassPanel>
        </Stack>
    );
}

export function JournalSkeleton() {
    return (
        <Stack spacing={2.5} aria-label="Loading journal">
            <Stack spacing={1.5} sx={{ py: 1 }}>
                {[94, 88, 96, 76, 84, 52].map((w, i) => (
                    <GlassSkeleton key={i} width={`${w}%`} height={15} />
                ))}
            </Stack>
            <GlassPanel sx={{ p: '14px 16px', borderRadius: 'var(--rad-lg)' }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px' }}>
                    {[58, 72, 76, 54, 68, 60].map((w, i) => (
                        <GlassSkeleton
                            key={i}
                            width={w}
                            height={28}
                            sx={{ borderRadius: 'var(--rad-pill)' }}
                        />
                    ))}
                </Box>
            </GlassPanel>
        </Stack>
    );
}

export default GlassSkeleton;
