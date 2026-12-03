// src/components/layout/BottomNav.jsx
import { useState, useEffect, useRef } from 'react';
import { useTrackpadSwipe } from '@/hooks/useTrackpadSwipe';
import '@components/components.css';

export const NAV_VISIBILITY_EVENT = 'BILLU_NAV_VISIBILITY';
export const SET_NAV_VISIBLE_EVENT = 'BILLU_SET_NAV_VISIBLE';

export default function BottomNav({ activeIndex, onTabChange, tabs = [] }) {
    const [isVisible, setIsVisible] = useState(true);
    const [forceHidden, setForceHidden] = useState(false);

    const navRef = useRef(null);
    const lastScrollY = useRef(0);
    const navTouchStartX = useRef(null);
    const navTouchStartY = useRef(null);
    const isRecoveryActive = useRef(false);
    const recoveryTouchStartY = useRef(null);

    const effectiveVisible = isVisible && !forceHidden;

    // Two-finger horizontal trackpad swipe over BottomNav switches tabs smoothly
    useTrackpadSwipe({
        enabled: effectiveVisible && tabs.length > 1,
        targetRef: navRef,
        threshold: 45,
        cooldownMs: 360,
        onSwipeLeft: () => {
            if (activeIndex < tabs.length - 1) onTabChange(activeIndex + 1);
        },
        onSwipeRight: () => {
            if (activeIndex > 0) onTabChange(activeIndex - 1);
        },
    });

    // Broadcast live navbar visibility so floating tab controls (e.g. Todo composer) stay anchored
    useEffect(() => {
        window.dispatchEvent(
            new CustomEvent(NAV_VISIBILITY_EVENT, {
                detail: { isVisible: effectiveVisible },
            })
        );
    }, [effectiveVisible]);

    // Allow active tabs (e.g. focused input / inline edit) to smoothly tuck the navbar away
    useEffect(() => {
        const handleSetVisible = (e) => {
            if (typeof e.detail?.hidden === 'boolean') {
                setForceHidden(e.detail.hidden);
            }
        };
        window.addEventListener(SET_NAV_VISIBLE_EVENT, handleSetVisible);
        return () => window.removeEventListener(SET_NAV_VISIBLE_EVENT, handleSetVisible);
    }, []);

    // Reset visibility & scroll anchor on tab switch
    useEffect(() => {
        const timer = setTimeout(() => {
            setIsVisible(true);
            setForceHidden(false);
            lastScrollY.current = window.scrollY;
        }, 40);
        return () => clearTimeout(timer);
    }, [activeIndex]);

    // Global Scroll & Swipe Recovery Handler
    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;
            if (isRecoveryActive.current && currentScrollY > 5) isRecoveryActive.current = false;

            if (currentScrollY > lastScrollY.current && currentScrollY > 50) {
                setIsVisible(false);
            } else if (currentScrollY < lastScrollY.current) {
                setIsVisible(true);
            }
            lastScrollY.current = currentScrollY;
        };

        const handleGlobalTouchStart = (e) => {
            if (!isRecoveryActive.current) return;
            if (e.touches[0].clientY > window.innerHeight - 100) {
                recoveryTouchStartY.current = e.touches[0].clientY;
            }
        };

        const handleGlobalTouchEnd = (e) => {
            if (!isRecoveryActive.current || recoveryTouchStartY.current === null) return;
            if (recoveryTouchStartY.current - e.changedTouches[0].clientY > 40) {
                setIsVisible(true);
                isRecoveryActive.current = false;
            }
            recoveryTouchStartY.current = null;
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        document.addEventListener('touchstart', handleGlobalTouchStart, { passive: true });
        document.addEventListener('touchend', handleGlobalTouchEnd, { passive: true });

        return () => {
            window.removeEventListener('scroll', handleScroll);
            document.removeEventListener('touchstart', handleGlobalTouchStart);
            document.removeEventListener('touchend', handleGlobalTouchEnd);
        };
    }, []);

    // Local Nav Gestures
    const handleNavTouchStart = (e) => {
        navTouchStartX.current = e.touches[0].clientX;
        navTouchStartY.current = e.touches[0].clientY;
    };

    const handleNavTouchEnd = (e) => {
        if (navTouchStartX.current === null || navTouchStartY.current === null) return;

        const diffX = navTouchStartX.current - e.changedTouches[0].clientX;
        const diffY = navTouchStartY.current - e.changedTouches[0].clientY;

        // Swipe Down
        if (diffY < -40) {
            setIsVisible(false);
            if (window.scrollY <= 5) isRecoveryActive.current = true;
            navTouchStartX.current = null;
            navTouchStartY.current = null;
            return;
        }

        // Swipe Left/Right
        if (Math.abs(diffX) > 50) {
            if (diffX > 0 && activeIndex < tabs.length - 1) onTabChange(activeIndex + 1);
            else if (diffX < 0 && activeIndex > 0) onTabChange(activeIndex - 1);
        }

        navTouchStartX.current = null;
        navTouchStartY.current = null;
    };

    // Global Alt+1..5 keyboard shortcut for instant tab switching (ignored while typing in inputs)
    useEffect(() => {
        if (!tabs.length) return undefined;
        const handleGlobalShortcut = (e) => {
            if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
            const tag = document.activeElement?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) {
                return;
            }
            const idx = Number(e.key) - 1;
            if (Number.isInteger(idx) && idx >= 0 && idx < tabs.length) {
                e.preventDefault();
                onTabChange(idx);
            }
        };
        window.addEventListener('keydown', handleGlobalShortcut);
        return () => window.removeEventListener('keydown', handleGlobalShortcut);
    }, [tabs.length, onTabChange]);

    const handleTabKeyDown = (e, idx) => {
        if (!tabs.length) return;
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;

        if (nextIdx !== null) {
            e.preventDefault();
            onTabChange(nextIdx);
            const btns = navRef.current?.querySelectorAll('[role="tab"]');
            btns?.[nextIdx]?.focus();
        }
    };

    return (
        <nav
            ref={navRef}
            className={`bottom-pill-nav ${!effectiveVisible ? 'nav-hidden' : ''}`}
            id="bottomNav"
            role="tablist"
            aria-label="Primary navigation"
            aria-hidden={!effectiveVisible}
            inert={!effectiveVisible || undefined}
            onTouchStart={handleNavTouchStart}
            onTouchEnd={handleNavTouchEnd}
        >
            {tabs.map((tab, idx) => (
                <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeIndex === idx}
                    aria-label={tab.title}
                    tabIndex={activeIndex === idx ? 0 : -1}
                    className={`bottom-pill-btn ${activeIndex === idx ? 'active' : ''}`}
                    title={`${tab.title} (Alt+${idx + 1})`}
                    onClick={() => onTabChange(idx)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                    {tab.icon}
                </button>
            ))}
        </nav>
    );
}
