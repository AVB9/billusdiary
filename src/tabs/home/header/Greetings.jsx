// src/tabs/home/header/Greetings.jsx
import { useEffect, useState } from 'react';
import { Sun, Moon } from '@ui/Icons';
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
    icons: {
        day: <Sun />,
        night: <Moon />,
    },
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
        'avb';

    const greeting = HOME_ASSETS.greetings(savedName)[greetingIndex];
    const icon =
        mountHour >= 6 && mountHour < 18 ? HOME_ASSETS.icons.day : HOME_ASSETS.icons.night;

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
        <div className="greeting-header">
            <div className="greeting-icon">{icon}</div>
            <div className="greeting-text">
                <h2>{greeting}</h2>
                <p
                    style={{
                        transition: 'opacity 0.5s ease',
                        opacity: isFading ? 0 : 1,
                    }}
                >
                    {subGreeting}
                </p>
            </div>
        </div>
    );
}
