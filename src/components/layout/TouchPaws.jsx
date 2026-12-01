// src/components/layout/TouchPaws.jsx
import { useContext, useEffect } from 'react';
import { CAT_PAW_PATH } from '@ui/BilluLogo';
import { UserDataContext } from '@/hooks/userDataContext';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Zero-rerender global Touch Paws overlay.
 * When enabled in Preferences, stamps a subtle accent-colored Billu paw print
 * at every pointer tap/click and fades it cleanly away.
 */
export default function TouchPaws() {
    const { profile } = useContext(UserDataContext);
    const enabled = Boolean(profile?.preferences?.touchPaws);

    useEffect(() => {
        if (!enabled || typeof document === 'undefined') return undefined;

        const handlePointerDown = (e) => {
            if (e.button !== undefined && e.button !== 0) return;

            const paw = document.createElement('div');
            const rot = Math.round((Math.random() - 0.5) * 52);
            paw.className = 'billu-touch-paw';
            paw.style.left = `${e.clientX}px`;
            paw.style.top = `${e.clientY}px`;
            paw.style.setProperty('--paw-rot', `${rot}deg`);

            const svg = document.createElementNS(SVG_NS, 'svg');
            svg.setAttribute('viewBox', '334 388 96 72');
            svg.setAttribute('width', '34');
            svg.setAttribute('height', '26');
            svg.setAttribute('aria-hidden', 'true');

            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', CAT_PAW_PATH);
            path.setAttribute('fill', 'var(--color-primary)');

            svg.appendChild(path);
            paw.appendChild(svg);
            document.body.appendChild(paw);

            window.setTimeout(() => {
                paw.remove();
            }, 760);
        };

        window.addEventListener('pointerdown', handlePointerDown, { passive: true });
        return () => window.removeEventListener('pointerdown', handlePointerDown);
    }, [enabled]);

    return null;
}
