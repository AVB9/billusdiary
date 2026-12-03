// src/utils/glassSupport.js

export const GLASS_FALLBACK_STORAGE_KEY = 'billu_solid_cards_v1';
export const GLASS_MODE_EVENT = 'BILLU_GLASS_MODE_UPDATED';

const SOFTWARE_RENDERER_REGEX =
    /swiftshader|llvmpipe|softpipe|software|basic render driver|mesa offscreen|subzero/i;

let cachedProbe = null;

function probeGpuCompositor() {
    if (typeof document === 'undefined') return { ok: true, reason: null };
    try {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const gl =
            canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
            canvas.getContext('experimental-webgl');

        if (!gl) {
            return { ok: false, reason: 'no-webgl' };
        }

        let renderer = '';
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
            renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
        }
        gl.getExtension('WEBGL_lose_context')?.loseContext();

        if (renderer && SOFTWARE_RENDERER_REGEX.test(renderer)) {
            return { ok: false, reason: 'software-renderer' };
        }
        return { ok: true, reason: null };
    } catch {
        return { ok: true, reason: null };
    }
}

/**
 * 2-layer automatic glass capability detection:
 * 1) CSS feature support (backdrop-filter, color-mix, prefers-reduced-transparency)
 * 2) Runtime GPU compositor & low-memory probe
 */
export function detectGlassCapability() {
    if (cachedProbe) return cachedProbe;
    if (typeof window === 'undefined') {
        cachedProbe = { supported: true, reason: null };
        return cachedProbe;
    }

    const supportsCss = typeof CSS !== 'undefined' && typeof CSS.supports === 'function';
    if (supportsCss) {
        const hasBackdrop =
            CSS.supports('backdrop-filter', 'blur(1px)') ||
            CSS.supports('-webkit-backdrop-filter', 'blur(1px)');
        if (!hasBackdrop) {
            cachedProbe = { supported: false, reason: 'no-backdrop-filter' };
            return cachedProbe;
        }
        const hasColorMix = CSS.supports('color', 'color-mix(in srgb, #000 50%, #fff)');
        if (!hasColorMix) {
            cachedProbe = { supported: false, reason: 'no-color-mix' };
            return cachedProbe;
        }
    }

    if (
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-transparency: reduce)').matches
    ) {
        cachedProbe = { supported: false, reason: 'reduced-transparency' };
        return cachedProbe;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2) {
        cachedProbe = { supported: false, reason: 'low-memory' };
        return cachedProbe;
    }

    const gpu = probeGpuCompositor();
    if (!gpu.ok) {
        cachedProbe = { supported: false, reason: gpu.reason };
        return cachedProbe;
    }

    cachedProbe = { supported: true, reason: null };
    return cachedProbe;
}

export function getManualSolidCards() {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(GLASS_FALLBACK_STORAGE_KEY);
        if (raw === 'true') return true;
        if (raw === 'false') return false;
        return null;
    } catch {
        return null;
    }
}

export function isGlassFallbackActive() {
    const manual = getManualSolidCards();
    if (manual !== null) return manual;
    return !detectGlassCapability().supported;
}

export function applyGlassModeToDOM() {
    if (typeof document === 'undefined') return false;
    const fallback = isGlassFallbackActive();
    if (fallback) {
        document.documentElement.dataset.glass = 'fallback';
    } else {
        delete document.documentElement.dataset.glass;
    }
    return fallback;
}

export function setManualSolidCards(enabled) {
    if (typeof window !== 'undefined') {
        try {
            if (enabled === null || enabled === undefined) {
                localStorage.removeItem(GLASS_FALLBACK_STORAGE_KEY);
            } else {
                localStorage.setItem(GLASS_FALLBACK_STORAGE_KEY, enabled ? 'true' : 'false');
            }
        } catch {
            // ignore storage errors
        }
    }
    const fallback = applyGlassModeToDOM();
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(GLASS_MODE_EVENT, { detail: { fallback } }));
    }
    return fallback;
}

export function initGlassSupport() {
    if (typeof window === 'undefined') return;
    applyGlassModeToDOM();

    if (typeof window.matchMedia === 'function') {
        const mq = window.matchMedia('(prefers-reduced-transparency: reduce)');
        const onChange = () => {
            cachedProbe = null;
            const fallback = applyGlassModeToDOM();
            window.dispatchEvent(new CustomEvent(GLASS_MODE_EVENT, { detail: { fallback } }));
        };
        mq.addEventListener?.('change', onChange);
    }
}
