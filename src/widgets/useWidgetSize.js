// src/widgets/useWidgetSize.js
import { createContext, useContext } from 'react';

/**
 * Shared container-size context provided by WidgetBase.
 * Gives every widget exact live pixel dimensions and a semantic layout mode
 * ('compact' | 'wide' | 'tall' | 'square') so it adapts cleanly to any free-form size.
 */
export const WidgetSizeContext = createContext({
    width: 0,
    height: 0,
    layoutMode: 'square',
});

export function computeWidgetLayoutMode(width, height) {
    if (!width || !height) return 'square';
    if (width < 175 && height < 155) return 'compact';
    const ratio = width / Math.max(1, height);
    if (ratio >= 1.55) return 'wide';
    if (ratio <= 0.72) return 'tall';
    return 'square';
}

export function useWidgetSize() {
    return useContext(WidgetSizeContext);
}
