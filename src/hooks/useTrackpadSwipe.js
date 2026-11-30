// src/hooks/useTrackpadSwipe.js
import { useEffect, useRef } from 'react';

function isInsideHorizontalScrollable(target, boundaryEl) {
    let el = target instanceof Element ? target : null;
    while (el && el !== boundaryEl && el !== document.body && el !== document.documentElement) {
        const style = window.getComputedStyle(el);
        const overflowX = style.overflowX;
        if (
            (overflowX === 'auto' || overflowX === 'scroll') &&
            el.scrollWidth > el.clientWidth + 2
        ) {
            return true;
        }
        el = el.parentElement;
    }
    return false;
}

/**
 * macOS / laptop two-finger horizontal trackpad swipe hook.
 * Handles wheel momentum inertia cleanly so one flick always triggers exactly one step,
 * and prevents accidental browser back/forward navigation on horizontal trackpad swipes.
 */
export function useTrackpadSwipe({
    enabled = true,
    targetRef = null,
    onSwipeLeft,
    onSwipeRight,
    threshold = 65,
    cooldownMs = 420,
}) {
    const callbacksRef = useRef({ onSwipeLeft, onSwipeRight });

    useEffect(() => {
        callbacksRef.current = { onSwipeLeft, onSwipeRight };
    });

    useEffect(() => {
        if (!enabled) return undefined;

        const targetEl = targetRef ? targetRef.current : window;
        if (!targetEl) return undefined;

        let accumX = 0;
        let idleTimer = null;
        let lockedUntil = 0;

        const handleWheel = (e) => {
            // Ignore pinch-to-zoom or vertical scrolling
            if (e.ctrlKey) return;
            const absX = Math.abs(e.deltaX);
            const absY = Math.abs(e.deltaY);
            if (absX < 3 || absX <= absY * 1.35) return;

            // Ignore when focused in an editable field or over a genuinely horizontally scrollable child
            const activeTag = document.activeElement?.tagName;
            if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
            if (isInsideHorizontalScrollable(e.target, targetEl === window ? null : targetEl)) {
                return;
            }

            // Prevent browser back/forward swipe gesture on macOS Safari & Chrome
            if (e.cancelable) e.preventDefault();
            if (targetRef) e.stopPropagation();

            const now = e.timeStamp;
            clearTimeout(idleTimer);
            idleTimer = setTimeout(() => {
                accumX = 0;
            }, 130);

            // Swallow trailing trackpad momentum events until cooldown clears
            if (now < lockedUntil) {
                return;
            }

            accumX += e.deltaX;

            if (Math.abs(accumX) >= threshold) {
                const swipedForward = accumX > 0; // two-finger drag left -> deltaX > 0 -> Next
                accumX = 0;
                lockedUntil = now + cooldownMs;

                if (swipedForward) {
                    callbacksRef.current.onSwipeLeft?.();
                } else {
                    callbacksRef.current.onSwipeRight?.();
                }
            }
        };

        targetEl.addEventListener('wheel', handleWheel, { passive: false });
        return () => {
            clearTimeout(idleTimer);
            targetEl.removeEventListener('wheel', handleWheel);
        };
    }, [enabled, targetRef, threshold, cooldownMs]);
}
