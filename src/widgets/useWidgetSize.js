// src/widgets/useWidgetSize.js
import { createContext, useContext } from 'react';

/**
 * Shared container-size context provided by WidgetBase.
 * Gives every widget exact live pixel dimensions, a semantic layout mode
 * ('compact' | 'wide' | 'tall' | 'square'), and crisp boolean tier flags.
 */
export const WidgetSizeContext = createContext({
    width: 0,
    height: 0,
    layoutMode: 'square',
    isMicro: false,
    isStrip: false,
    isCompact: false,
    isTall: false,
    isWide: false,
    isExpanded: false,
});

export function computeWidgetLayoutMode(width, height) {
    if (!width || !height) return 'square';
    if (width < 175 && height < 155) return 'compact';
    const ratio = width / Math.max(1, height);
    if (ratio >= 1.55) return 'wide';
    if (ratio <= 0.72) return 'tall';
    return 'square';
}

export function computeWidgetSizeMetrics(width, height) {
    const layoutMode = computeWidgetLayoutMode(width, height);
    const hasSize = width > 0 && height > 0;
    return {
        width,
        height,
        layoutMode,
        isMicro: hasSize && width < 175 && height < 155,
        isStrip: hasSize && height < 155 && width >= 175,
        isCompact: hasSize && width < 220 && height >= 155,
        isTall: hasSize && height >= 260,
        isWide: hasSize && width >= 340,
        isExpanded: hasSize && width >= 320 && height >= 230,
    };
}

export function useWidgetSize() {
    return useContext(WidgetSizeContext);
}
