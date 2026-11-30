// src/components/layout/AppPreloader.jsx
import { useContext, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import BilluLogo from '@ui/BilluLogo';
import { UserDataContext } from '@/hooks/userDataContext';

export const HERO_READY_EVENT = 'BILLU_HERO_READY';

function getTimeGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
}

export default function AppPreloader({ isAuthLoading, user }) {
    const { profile } = useContext(UserDataContext);
    const [heroReady, setHeroReady] = useState(false);
    const [minElapsed, setMinElapsed] = useState(false);
    const [forceReady, setForceReady] = useState(false);
    const [unmounted, setUnmounted] = useState(false);

    useEffect(() => {
        const minTimer = setTimeout(() => setMinElapsed(true), 700);
        const maxTimer = setTimeout(() => setForceReady(true), 1350);
        const onHeroReady = () => setHeroReady(true);

        window.addEventListener(HERO_READY_EVENT, onHeroReady);
        return () => {
            clearTimeout(minTimer);
            clearTimeout(maxTimer);
            window.removeEventListener(HERO_READY_EVENT, onHeroReady);
        };
    }, []);

    const isDismissed = !isAuthLoading && minElapsed && (heroReady || forceReady);

    useEffect(() => {
        if (!isDismissed) return undefined;
        const doneTimer = setTimeout(() => setUnmounted(true), 780);
        return () => clearTimeout(doneTimer);
    }, [isDismissed]);

    if (unmounted) return null;

    const displayName =
        profile?.displayName ||
        user?.displayName ||
        (typeof window !== 'undefined' ? localStorage.getItem('userDisplayName') : '') ||
        'Billu';

    const greetingText = `${getTimeGreeting()}, ${displayName}`;

    return (
        <Box
            aria-hidden={isDismissed}
            sx={{
                position: 'fixed',
                inset: 0,
                width: '100vw',
                height: '100dvh',
                background: 'var(--color-bg)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: isDismissed ? 0 : 1,
                visibility: isDismissed ? 'hidden' : 'visible',
                pointerEvents: isDismissed ? 'none' : 'auto',
                transform: isDismissed ? 'scale(1.12)' : 'scale(1)',
                filter: isDismissed ? 'blur(10px)' : 'blur(0px)',
                transition:
                    'opacity 0.72s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.72s ease, filter 0.72s ease, transform 0.72s cubic-bezier(0.22, 1, 0.36, 1)',
                '@keyframes billuBreathingGlow': {
                    '0%': { opacity: 0.14, transform: 'translate(-50%, -50%) scale(0.84)' },
                    '100%': { opacity: 0.3, transform: 'translate(-50%, -50%) scale(1.22)' },
                },
                '@keyframes billuSmoothFade': {
                    from: { opacity: 0, transform: 'translateY(14px)' },
                    to: { opacity: 1, transform: 'translateY(0)' },
                },
            }}
        >
            <Box
                sx={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '18px',
                    px: 3,
                    textAlign: 'center',
                    zIndex: 2,
                    '&::before': {
                        content: '""',
                        position: 'absolute',
                        top: '46%',
                        left: '50%',
                        width: '175px',
                        height: '175px',
                        background: 'var(--color-primary)',
                        filter: 'blur(72px)',
                        borderRadius: '50%',
                        animation: 'billuBreathingGlow 3s ease-in-out infinite alternate',
                        zIndex: -1,
                    },
                }}
            >
                <Box
                    sx={{
                        lineHeight: 0,
                        animation: 'billuSmoothFade 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) forwards',
                    }}
                >
                    <BilluLogo size={86} />
                </Box>

                <Box
                    sx={{
                        fontSize: '1.25rem',
                        fontWeight: 600,
                        letterSpacing: '0.04em',
                        color: 'var(--color-text)',
                        opacity: 0,
                        animation:
                            'billuSmoothFade 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) 0.22s forwards',
                    }}
                >
                    {greetingText}
                </Box>
            </Box>
        </Box>
    );
}
