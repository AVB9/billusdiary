// src/widgets/scratchpad/ScratchpadWidget.jsx
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { PillButton } from '@ui/Button';
import { NO_AUTOFILL_TEXTAREA_PROPS } from '@/utils/inputProps';

const LOCAL_STORAGE_KEY = 'billu_scratchpad_local_v1';

function readLocalScratchpad() {
    if (typeof window === 'undefined') return '';
    try {
        return localStorage.getItem(LOCAL_STORAGE_KEY) || '';
    } catch {
        return '';
    }
}

function writeLocalScratchpad(value) {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(LOCAL_STORAGE_KEY, value);
    } catch {
        // ignore quota errors
    }
}

export default function ScratchpadWidget() {
    const [text, setText] = useState(() => readLocalScratchpad());
    const [toast, setToast] = useState('');

    const showToast = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1600);
    }, []);

    const handleChange = (e) => {
        const val = e.target.value;
        setText(val);
        writeLocalScratchpad(val);
    };

    const hasContent = text.length > 0;

    const handleCopy = async (e) => {
        e.stopPropagation();
        if (!hasContent) return;
        try {
            await navigator.clipboard.writeText(text);
            showToast('Copied');
        } catch {
            showToast('Copy unavailable');
        }
    };

    const handleClear = (e) => {
        e.stopPropagation();
        if (!hasContent) return;
        setText('');
        writeLocalScratchpad('');
        showToast('Cleared');
    };

    return (
        <WidgetBase toastMessage={toast} minRenderWidth={145} minRenderHeight={115}>
            <Box
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: 0,
                    gap: 0.75,
                }}
            >
                {/* TOP CORNER BAR: Left = Scratchpad label -> Clear pill, Right = Copy pill */}
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        minHeight: '30px',
                        flexShrink: 0,
                        gap: 1,
                    }}
                >
                    {hasContent ? (
                        <PillButton
                            variant="tint"
                            size="sm"
                            onClick={handleClear}
                            aria-label="Clear scratchpad"
                        >
                            Clear
                        </PillButton>
                    ) : (
                        <Typography
                            sx={{
                                fontSize: '0.84rem',
                                fontWeight: 700,
                                color: 'var(--color-text-muted)',
                                letterSpacing: '-0.01em',
                                pl: 0.35,
                                userSelect: 'none',
                            }}
                        >
                            Scratchpad
                        </Typography>
                    )}

                    <PillButton
                        variant="tint"
                        size="sm"
                        disabled={!hasContent}
                        onClick={handleCopy}
                        aria-label="Copy scratchpad"
                    >
                        Copy
                    </PillButton>
                </Box>

                {/* BORDERLESS WRITING SURFACE (strictly device-local, zero Firebase overwrites) */}
                <Box
                    component="textarea"
                    {...NO_AUTOFILL_TEXTAREA_PROPS}
                    value={text}
                    onChange={handleChange}
                    placeholder="Start typing..."
                    aria-label="Scratchpad note"
                    sx={{
                        flex: 1,
                        width: '100%',
                        minHeight: 0,
                        resize: 'none',
                        border: 'none',
                        outline: 'none',
                        background: 'transparent',
                        color: 'var(--color-text)',
                        fontFamily: 'inherit',
                        fontSize: '0.88rem',
                        lineHeight: 1.55,
                        px: 0.35,
                        py: 0.15,
                        m: 0,
                        overflowY: 'auto',
                        '&::placeholder': {
                            color: 'color-mix(in srgb, var(--color-text-muted) 65%, transparent)',
                        },
                    }}
                />
            </Box>
        </WidgetBase>
    );
}
