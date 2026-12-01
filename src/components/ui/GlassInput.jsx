// src/components/ui/GlassInput.jsx
import { NO_AUTOFILL_INPUT_PROPS, NO_AUTOFILL_NUMERIC_PROPS } from '@/utils/inputProps';

export default function GlassInput({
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
            style={{
                padding: '12px 14px',
                borderRadius: 'var(--rad-inner, 14px)',
                border: '1px solid var(--color-glass-border)',
                background: 'var(--color-glass-bg)',
                color: 'var(--color-text)',
                fontFamily: 'inherit',
                fontSize: '0.94rem',
                outline: 'none',
                textAlign: 'center',
                fontWeight: 700,
                width: '100%',
                boxSizing: 'border-box',
                ...style,
            }}
        />
    );
}
