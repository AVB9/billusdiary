// src/tabs/home/header/Greetings.jsx
import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import useMediaQuery from '@mui/material/useMediaQuery';
import BotanicalCanopy from '@layout/BotanicalCanopy';
import FloatingBouquet from '@layout/FloatingBouquet';
import SleepingCat from '@layout/SleepingCat';
import { auth } from '@services/firebase';
import { useUserProfile } from '@/hooks/useUserProfile';

const HOME_ASSETS = {
    greetings: (name) => [
        `How are you ${name}... :)`,
        `Kashi ahes ${name}... :)`,
        `Kemon acho ${name}... :)`,
        `Kem cho ${name}... :)`,
        `Kese ho ${name}... :)`,
        `Kya haal hai bodmos... :)`,
        `Padhle bodmos... :)`,
    ],
    getSubGreeting: (hour) => {
        if (hour >= 7 && hour < 12) return 'gumiimornin';
        if (hour >= 12 && hour < 15) return 'Good Afternoon';
        if (hour >= 15 && hour < 17) return 'napi wapi';
        if (hour >= 17 && hour < 20) return 'Good evening';
        if (hour >= 20 && hour < 23) return 'sleepii time';
        if (hour >= 23 || hour < 5) return 'gumiinini';
        return 'waki waki'; // 5 AM to 7 AM
    },
};

export default function Greetings() {
    const isDesktop = useMediaQuery('(min-width: 768px)');
    const { profile } = useUserProfile();
    const [mountHour] = useState(() => new Date().getHours());
    const [greetingIndex] = useState(() =>
        Math.floor(Math.random() * HOME_ASSETS.greetings('').length)
    );
    const [subGreeting, setSubGreeting] = useState(() =>
        HOME_ASSETS.getSubGreeting(mountHour)
    );
    const [isFading, setIsFading] = useState(false);

    const savedName =
        profile.displayName ||
        auth.currentUser?.displayName ||
        localStorage.getItem('userDisplayName') ||
        'Feral Billu';

    const greeting = HOME_ASSETS.greetings(savedName)[greetingIndex];

    useEffect(() => {
        let textChangeTimer = null;

        const fadeOutTimer = setTimeout(() => {
            setIsFading(true);
            textChangeTimer = setTimeout(() => {
                setSubGreeting('gummi luck');
                setIsFading(false);
            }, 500);
        }, 3500);

        return () => {
            clearTimeout(fadeOutTimer);
            if (textChangeTimer) clearTimeout(textChangeTimer);
        };
    }, []);

    return (
        <Box
            sx={{
                position: 'relative',
                width: '100%',
                mt: '-20px',
                pt: isDesktop ? '20px' : '46px',
                pb: isDesktop ? '6px' : '2px',
            }}
        >
            {/* Illustrated 2D SVG hanging money-plant vines & accent flower racemes framing Billu */}
            <BotanicalCanopy isDesktop={isDesktop} />

            {/* Mobile: floating 3D golden-yellow & lavender bouquet behind SleepingCat */}
            {!isDesktop && (
                <FloatingBouquet
                    width={104}
                    height={104}
                    style={{
                        position: 'absolute',
                        top: '2px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        zIndex: 1,
                    }}
                />
            )}

            {/* Desktop: side-by-side greeting + scaled-up Billu | Mobile: tight centered stack */}
            <Box
                className="greeting-header"
                sx={{
                    position: 'relative',
                    zIndex: 2,
                    display: 'flex',
                    flexDirection: isDesktop ? 'row' : 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: isDesktop ? 'left' : 'center',
                    gap: isDesktop ? '28px' : '0px',
                    py: isDesktop ? '8px' : '0px',
                    px: '10px',
                }}
            >
                {!isDesktop && (
                    <Box sx={{ mb: '-22px', lineHeight: 0 }}>
                        <SleepingCat compact showBouquet={false} width={214} height={138} />
                    </Box>
                )}

                <Box
                    className="greeting-text"
                    sx={{
                        textAlign: isDesktop ? 'left' : 'center',
                    }}
                >
                    <h2
                        style={{
                            fontSize: isDesktop ? '2.15rem' : undefined,
                            marginBottom: '4px',
                            textShadow: '0 2px 14px rgba(0, 0, 0, 0.45)',
                        }}
                    >
                        {greeting}
                    </h2>
                    <p
                        style={{
                            transition: 'opacity 0.5s ease',
                            opacity: isFading ? 0 : 1,
                            textShadow: '0 1px 10px rgba(0, 0, 0, 0.4)',
                        }}
                    >
                        {subGreeting}
                    </p>
                </Box>

                {isDesktop && <SleepingCat compact width={295} height={206} />}
            </Box>
        </Box>
    );
}
