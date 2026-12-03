// src/App.jsx
import React, { useContext, useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';
import BottomNav from '@layout/BottomNav';
import DevPanel from '@layout/DevPanel';
import AppPreloader from '@layout/AppPreloader';
import TouchPaws from '@layout/TouchPaws';
import { AppBootSkeleton } from '@ui/Skeleton';
import { loginAsGuest, subscribeToAuthChanges } from './services/auth';
import UserDataProvider from '@/hooks/UserDataProvider';
import { UserDataContext } from '@/hooks/userDataContext';
import { TAB_REGISTRY } from '@tabs/TabRegistry';

const WordleStandalone = lazy(() => import('@widgets/wordle/Wordle'));
const TriviaStandalone = lazy(() => import('@widgets/trivia/Trivia'));
const FocusStandalone = lazy(() => import('@widgets/focus/Focus'));
const GoalStandalone = lazy(() => import('@widgets/horizon/Goal'));
const TodoStandalone = lazy(() => import('@widgets/todays-masti/TodoStandalone'));
const ScratchpadStandalone = lazy(() => import('@widgets/scratchpad/Scratchpad'));
const HabitsStandalone = lazy(() => import('@widgets/habits/Habits'));
const BooknookStandalone = lazy(() => import('@widgets/booknook/Booknook'));
const MeoartistStandalone = lazy(() => import('@widgets/meoartist/Meoartist'));
const BillusBlog = lazy(() => import('@/blog/BillusBlog'));
const BillusBlogPost = lazy(() => import('@/blog/BillusBlogPost'));
const DevelopersPage = lazy(() => import('@/developers/DevelopersPage'));

const LOCAL_GUEST_USER = {
    uid: null,
    isAnonymous: true,
    isLocalGuest: true,
};

const ConditionalDevPanel = ({ user }) => {
    const { profile } = useContext(UserDataContext);
    if (!profile?.preferences?.devPanel) return null;
    return <DevPanel user={user} />;
};

// ============================================================================
// MAIN OS WRAPPER (Lazy-mounts tabs on first visit to avoid unused Firestore listeners)
// ============================================================================
const MainOS = ({ activeIndex, visitedIndices, handleTabChange, user, activeTabs }) => (
    <>
        <main id="app-container">
            <div style={{ width: '100%' }}>
                {activeTabs.map((tab, idx) => {
                    if (!visitedIndices.has(idx)) return null;
                    return (
                        <div
                            key={tab.id}
                            className={activeIndex === idx ? 'billu-tab-enter' : undefined}
                            style={{ display: activeIndex === idx ? 'block' : 'none', width: '100%' }}
                        >
                            {React.cloneElement(tab.component, {
                                uid: user?.uid || null,
                                isActive: activeIndex === idx,
                            })}
                        </div>
                    );
                })}
            </div>
        </main>
        <BottomNav activeIndex={activeIndex} onTabChange={handleTabChange} tabs={activeTabs} />
    </>
);

export default function App() {
    const [user, setUser] = useState(null);
    const [isAuthLoading, setIsAuthLoading] = useState(true);

    const [navConfig] = useState(['journal', 'planner', 'home', 'todo', 'settings']);
    const [defaultTabId] = useState(() => {
        if (typeof window === 'undefined') return 'home';
        const param = new URLSearchParams(window.location.search).get('tab');
        return param && ['journal', 'planner', 'home', 'todo', 'settings'].includes(param)
            ? param
            : 'home';
    });

    const activeTabs = navConfig.map((id) => TAB_REGISTRY[id]).filter(Boolean);

    const startingIndex =
        navConfig.indexOf(defaultTabId) !== -1 ? navConfig.indexOf(defaultTabId) : 0;
    const [activeIndex, setActiveIndex] = useState(startingIndex);
    const [visitedIndices, setVisitedIndices] = useState(() => new Set([startingIndex]));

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
        setVisitedIndices((prev) => (prev.has(newIndex) ? prev : new Set(prev).add(newIndex)));
        setActiveIndex(newIndex);
    };

    useEffect(() => {
        const handleNavigateTab = (e) => {
            const { tabId, sectionId } = e.detail || {};
            if (!tabId) return;
            const targetIdx = navConfig.indexOf(tabId);
            if (targetIdx === -1) return;

            scrollPositions.current[activeIndex] = window.scrollY;
            setVisitedIndices((prev) =>
                prev.has(targetIdx) ? prev : new Set(prev).add(targetIdx)
            );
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

    // Guard against OnePlus OxygenOS Alert Slider emitting F3 (Find-in-Page) on mobile browsers
    useEffect(() => {
        const isTouchDevice =
            typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
        if (!isTouchDevice) return undefined;
        const blockAlertSliderF3 = (e) => {
            if (e.key === 'F3' || e.keyCode === 114) {
                e.preventDefault();
                e.stopPropagation();
            }
        };
        window.addEventListener('keydown', blockAlertSliderF3, { capture: true });
        return () => window.removeEventListener('keydown', blockAlertSliderF3, { capture: true });
    }, []);

    useEffect(() => {
        if (!user) return;
        if (navConfig[activeIndex] === 'home') {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
            // Trigger synchronous 3D canvas repaint so Cat & Bouquet never flash on tab return
            window.dispatchEvent(new CustomEvent('BILLU_HOME_ACTIVE'));
        } else {
            const savedScroll = scrollPositions.current[activeIndex] || 0;
            window.scrollTo({ top: savedScroll, left: 0, behavior: 'instant' });
        }
    }, [activeIndex, user, navConfig]);

    const activeUser = user || LOCAL_GUEST_USER;

    return (
        <UserDataProvider uid={activeUser.uid}>
            <AppPreloader isAuthLoading={isAuthLoading} user={activeUser} />
            <TouchPaws />
            <ConditionalDevPanel user={activeUser} />

            <Suspense fallback={<AppBootSkeleton />}>
                <Routes>
                    <Route
                        path="/"
                        element={
                            <MainOS
                                activeIndex={activeIndex}
                                visitedIndices={visitedIndices}
                                handleTabChange={handleTabChange}
                                user={activeUser}
                                activeTabs={activeTabs}
                            />
                        }
                    />
                    <Route path="/wordle" element={<WordleStandalone user={activeUser} />} />
                    <Route path="/trivia" element={<TriviaStandalone user={activeUser} />} />
                    <Route path="/focus" element={<FocusStandalone user={activeUser} />} />
                    <Route path="/goal" element={<GoalStandalone user={activeUser} />} />
                    <Route path="/goals" element={<GoalStandalone user={activeUser} />} />
                    <Route path="/todo" element={<TodoStandalone user={activeUser} />} />
                    <Route path="/scratchpad" element={<ScratchpadStandalone user={activeUser} />} />
                    <Route path="/habits" element={<HabitsStandalone user={activeUser} />} />
                    <Route path="/booknook" element={<BooknookStandalone user={activeUser} />} />
                    <Route path="/meoartist" element={<MeoartistStandalone user={activeUser} />} />
                    <Route path="/billusblog" element={<BillusBlog />} />
                    <Route path="/billusblog/:slug" element={<BillusBlogPost />} />
                    <Route path="/developers" element={<DevelopersPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Suspense>
        </UserDataProvider>
    );
}
