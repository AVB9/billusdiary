// src/App.jsx
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import BottomNav from '@layout/BottomNav';
import DevPanel from '@layout/DevPanel';
import { AppBootSkeleton } from '@ui/Skeleton';

const WordleStandalone = lazy(() => import('@widgets/wordle/Wordle'));

import { loginAsGuest, subscribeToAuthChanges } from './services/auth';
import UserDataProvider from '@/hooks/UserDataProvider';

// THE NEW REGISTRY IMPORT
import { TAB_REGISTRY } from '@tabs/TabRegistry';

const LOCAL_GUEST_USER = {
    uid: null,
    isAnonymous: true,
    isLocalGuest: true,
};

// ============================================================================
// MAIN OS WRAPPER
// ============================================================================
const MainOS = ({ activeIndex, handleTabChange, user, activeTabs }) => (
    <>
        <main id="app-container">
            <div style={{ width: '100%' }}>
                {activeTabs.map((tab, idx) => (
                    <div key={tab.id} style={{ display: activeIndex === idx ? 'block' : 'none', width: '100%' }}>
                        {React.cloneElement(tab.component, {
                            uid: user?.uid || null,
                            isActive: activeIndex === idx,
                        })}
                    </div>
                ))}
            </div>
        </main>
        <BottomNav activeIndex={activeIndex} onTabChange={handleTabChange} tabs={activeTabs} />
    </>
);

export default function App() {
    const [user, setUser] = useState(null);
    const [isAuthLoading, setIsAuthLoading] = useState(true);

    // DYNAMIC CONFIGURATION (Later, fetch these two from Firebase!)
    const [navConfig] = useState(['journal', 'planner', 'home', 'todo', 'settings']);
    const [defaultTabId] = useState('home');

    // Resolve IDs to actual component objects using the new TabRegistry
    const activeTabs = navConfig.map(id => TAB_REGISTRY[id]).filter(Boolean);

    // Initial starting index based on the defaultTabId inside the user's config
    const startingIndex = navConfig.indexOf(defaultTabId) !== -1 ? navConfig.indexOf(defaultTabId) : 0;
    const [activeIndex, setActiveIndex] = useState(startingIndex);

    const scrollPositions = useRef({});
    const guestAttemptedRef = useRef(false);

    useEffect(() => {
        let isMounted = true;

        const unsubscribe = subscribeToAuthChanges((currentUser) => {
            if (!isMounted) return;

            if (currentUser) {
                setUser(currentUser);
                setIsAuthLoading(false);
                return;
            }

            // No signed-in user: silently create an anonymous guest session once,
            // and fall back to instant local guest access if auth/emulator is unavailable.
            if (!guestAttemptedRef.current) {
                guestAttemptedRef.current = true;
                loginAsGuest()
                    .then((guestUser) => {
                        if (!isMounted) return;
                        setUser(guestUser);
                        setIsAuthLoading(false);
                    })
                    .catch(() => {
                        if (!isMounted) return;
                        setUser(LOCAL_GUEST_USER);
                        setIsAuthLoading(false);
                    });
            } else {
                setUser(LOCAL_GUEST_USER);
                setIsAuthLoading(false);
            }
        });

        return () => {
            isMounted = false;
            unsubscribe();
        };
    }, []);

    const handleTabChange = (newIndex) => {
        scrollPositions.current[activeIndex] = window.scrollY;
        setActiveIndex(newIndex);
    };

    // Cross-tab navigation event (e.g., "+ Add Subject" in Todo jumps straight to Settings -> Subjects)
    useEffect(() => {
        const handleNavigateTab = (e) => {
            const { tabId, sectionId } = e.detail || {};
            if (!tabId) return;
            const targetIdx = navConfig.indexOf(tabId);
            if (targetIdx === -1) return;

            scrollPositions.current[activeIndex] = window.scrollY;
            setActiveIndex(targetIdx);

            if (sectionId) {
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        const el = document.getElementById(sectionId);
                        if (el) {
                            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                    });
                });
            }
        };

        window.addEventListener('BILLU_NAVIGATE_TAB', handleNavigateTab);
        return () => window.removeEventListener('BILLU_NAVIGATE_TAB', handleNavigateTab);
    }, [activeIndex, navConfig]);

    useEffect(() => {
        if (!user) return;
        // Look up by dynamic ID string instead of fixed position
        if (navConfig[activeIndex] === 'home') {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        } else {
            const savedScroll = scrollPositions.current[activeIndex] || 0;
            window.scrollTo({ top: savedScroll, left: 0, behavior: 'instant' });
        }
    }, [activeIndex, user, navConfig]);

    if (isAuthLoading) {
        return <AppBootSkeleton />;
    }

    const activeUser = user || LOCAL_GUEST_USER;

    return (
        <UserDataProvider uid={activeUser.uid}>
            <DevPanel user={activeUser} />

            <Suspense fallback={<AppBootSkeleton />}>
                <Routes>
                    <Route path="/" element={<MainOS activeIndex={activeIndex} handleTabChange={handleTabChange} user={activeUser} activeTabs={activeTabs} />} />
                    <Route path="/wordle" element={<WordleStandalone user={activeUser} />} />
                </Routes>
            </Suspense>
        </UserDataProvider>
    );
}
