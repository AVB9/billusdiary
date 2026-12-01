// src/components/layout/TouchPaws.jsx
import { useContext, useEffect, useRef } from 'react';
import { CAT_PAW_PATH } from '@ui/BilluLogo';
import { UserDataContext } from '@/hooks/userDataContext';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Zero-rerender global Touch Paws overlay.
 * Stamps a delicate, organic alternating left/right Billu paw print on clean taps
 * (never fires during scroll drags) and softly dissolves into the glass.
 */
export default function TouchPaws() {
    const { profile } = useContext(UserDataContext);
    const enabled = Boolean(profile?.preferences?.touchPaws);
    const stepFlipRef = useRef(1);

    useEffect(() => {
        if (!enabled || typeof document === 'undefined') return undefined;

        let downPos = null;

        const spawnPaw = (x, y) => {
            const flip = stepFlipRef.current;
            stepFlipRef.current = flip === 1 ? -1 : 1;

            const baseTilt = flip === 1 ? 10 : -10;
            const jitter = Math.round((Math.random() - 0.5) * 14);
            const size = 25 + Math.round(Math.random() * 5);

            const paw = document.createElement('div');
            paw.className = 'billu-touch-paw';
            paw.style.left = `${x}px`;
            paw.style.top = `${y}px`;
            paw.style.setProperty('--paw-rot', `${baseTilt + jitter}deg`);
            paw.style.setProperty('--paw-flip', String(flip));

            const svg = document.createElementNS(SVG_NS, 'svg');
            svg.setAttribute('viewBox', '334 388 96 72');
            svg.setAttribute('width', String(size));
            svg.setAttribute('height', String(Math.round(size * 0.76)));
            svg.setAttribute('aria-hidden', 'true');

            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', CAT_PAW_PATH);
            path.setAttribute('fill', 'var(--color-primary)');

            svg.appendChild(path);
            paw.appendChild(svg);
            document.body.appendChild(paw);

            window.setTimeout(() => {
                paw.remove();
            }, 720);
        };

        const handlePointerDown = (e) => {
            if (e.button !== undefined && e.button !== 0) return;
            downPos = { x: e.clientX, y: e.clientY, time: performance.now() };
        };

        const handlePointerUp = (e) => {
            if (!downPos) return;
            const dx = e.clientX - downPos.x;
            const dy = e.clientY - downPos.y;
            const dt = performance.now() - downPos.time;
            downPos = null;
            // Ignore scrolls/swipes and long-presses so paw prints feel intentional & calm
            if (Math.hypot(dx, dy) > 12 || dt > 380) return;
            spawnPaw(e.clientX, e.clientY);
        };

        const handlePointerCancel = () => {
            downPos = null;
        };

        window.addEventListener('pointerdown', handlePointerDown, { passive: true });
        window.addEventListener('pointerup', handlePointerUp, { passive: true });
        window.addEventListener('pointercancel', handlePointerCancel, { passive: true });
        return () => {
            window.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('pointerup', handlePointerUp);
            window.removeEventListener('pointercancel', handlePointerCancel);
        };
    }, [enabled]);

    return null;
}
