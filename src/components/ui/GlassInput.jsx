// src/components/ui/GlassInput.jsx
import { NO_AUTOFILL_INPUT_PROPS, NO_AUTOFILL_NUMERIC_PROPS } from '@/utils/inputProps';

/**
 * Canonical Billu's Diary text/numeric input (44px standard height, crisp inset focus ring,
 * zero Chrome Android autofill icon strip).
 */
export default function GlassInput({
    className = '',
    style,
    type = 'search',
    enterKeyHint = 'done',
    inputMode,
    pattern,
    ...props
}) {
    // Map `type="text"` and `type="number"` to `type="search"` so Chrome Android
    // never renders the password/address/card autofill strip above the keyboard.
    const isNumeric = type === 'number' || inputMode === 'numeric';
    const safeType = type === 'text' || type === 'number' ? 'search' : type;
    const baseProps = isNumeric ? NO_AUTOFILL_NUMERIC_PROPS : NO_AUTOFILL_INPUT_PROPS;

    return (
        <input
            {...baseProps}
            type={safeType}
            inputMode={inputMode ?? baseProps.inputMode}
            pattern={pattern ?? baseProps.pattern}
            enterKeyHint={enterKeyHint}
            {...props}
            className={`billu-glass-input ${className}`.trim()}
            style={style}
        />
    );
}
