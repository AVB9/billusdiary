// src/components/ui/GlassInput.jsx

export default function GlassInput({
    style,
    autoComplete = 'new-password',
    autoCorrect = 'off',
    spellCheck = false,
    enterKeyHint = 'done',
    type = 'text',
    ...props
}) {
    return (
        <input
            type={type}
            autoComplete={autoComplete}
            autoCorrect={autoCorrect}
            spellCheck={spellCheck}
            aria-autocomplete="none"
            enterKeyHint={enterKeyHint}
            data-lpignore="true"
            data-1p-ignore="true"
            data-bwignore="true"
            data-form-type="other"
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
