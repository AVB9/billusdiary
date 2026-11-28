// src/components/ui/GlassInput.jsx

export default function GlassInput({
    style,
    autoComplete = 'off',
    autoCorrect = 'off',
    enterKeyHint = 'done',
    type = 'search',
    ...props
}) {
    return (
        <input
            type={type}
            autoComplete={autoComplete}
            autoCorrect={autoCorrect}
            enterKeyHint={enterKeyHint}
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            {...props}
            style={{
                padding: '12px',
                borderRadius: 'var(--rad-md)',
                border: '1px solid var(--color-glass-border)',
                background: 'var(--color-glass-bg)',
                color: 'var(--color-text)',
                fontSize: '1rem',
                outline: 'none',
                textAlign: 'center',
                fontWeight: 'bold',
                width: '100%',
                boxSizing: 'border-box',
                ...style,
            }}
        />
    );
}
