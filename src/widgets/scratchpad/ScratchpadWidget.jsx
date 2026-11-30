// src/widgets/scratchpad/ScratchpadWidget.jsx
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';

const WIDGET_KEY = 'scratchpad';
const DEFAULT_DATA = { text: '' };

export default function ScratchpadWidget() {
    const { uid } = useContext(UserDataContext);
    const [text, setText] = useState('');
    const [saveState, setSaveState] = useState('idle'); // idle | saving | saved
    const [toast, setToast] = useState('');
    const debounceRef = useRef(null);
    const isTypingRef = useRef(false);

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            if (!isTypingRef.current && typeof next?.text === 'string') {
                setText(next.text);
            }
        });
        return () => unsub?.();
    }, [uid]);

    useEffect(
        () => () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        },
        []
    );

    const showToast = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1600);
    }, []);

    const persistText = useCallback(
        (nextText) => {
            setSaveState('saving');
            if (debounceRef.current) clearTimeout(debounceRef.current);
            debounceRef.current = setTimeout(async () => {
                try {
                    await saveWidgetDoc(uid, WIDGET_KEY, { text: nextText });
                    setSaveState('saved');
                } catch {
                    setSaveState('idle');
                } finally {
                    isTypingRef.current = false;
                }
            }, 450);
        },
        [uid]
    );

    const handleChange = (e) => {
        const val = e.target.value;
        isTypingRef.current = true;
        setText(val);
        persistText(val);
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
        isTypingRef.current = true;
        setText('');
        persistText('');
        showToast('Cleared');
    };

    return (
        <WidgetBase toastMessage={toast}>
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
                {/* TOP CORNER BAR: Left = Scratchpad label -> Clear button, Right = Copy button */}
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
                    {/* Upper-Left: plain text "Scratchpad" when empty, transforms into Clear pill-radius button when typing */}
                    {hasContent ? (
                        <Box
                            component="button"
                            type="button"
                            onClick={handleClear}
                            aria-label="Clear scratchpad"
                            sx={{
                                border: 'none',
                                outline: 'none',
                                cursor: 'pointer',
                                px: 1.45,
                                py: 0.5,
                                borderRadius: '14px',
                                background: 'var(--color-primary)',
                                color: 'var(--color-bg)',
                                fontFamily: 'inherit',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                lineHeight: 1.2,
                                letterSpacing: '0.01em',
                                transition: 'transform 0.16s ease, filter 0.16s ease, opacity 0.2s ease',
                                '&:active': { transform: 'scale(0.94)' },
                                '@media (hover: hover) and (pointer: fine)': {
                                    '&:hover': { filter: 'brightness(1.08)' },
                                },
                            }}
                        >
                            Clear
                        </Box>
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

                    {/* Upper-Right: Copy button (disabled with dark dimmed overlay when empty, enabled accent when typing) */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        {saveState === 'saving' && (
                            <Box
                                aria-label="Saving"
                                sx={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    background: 'var(--color-primary)',
                                    opacity: 0.85,
                                }}
                            />
                        )}
                        <Box
                            component="button"
                            type="button"
                            disabled={!hasContent}
                            onClick={handleCopy}
                            aria-label="Copy scratchpad"
                            sx={{
                                position: 'relative',
                                overflow: 'hidden',
                                border: 'none',
                                outline: 'none',
                                cursor: hasContent ? 'pointer' : 'default',
                                px: 1.45,
                                py: 0.5,
                                borderRadius: '14px',
                                background: 'var(--color-primary)',
                                color: 'var(--color-bg)',
                                fontFamily: 'inherit',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                lineHeight: 1.2,
                                letterSpacing: '0.01em',
                                opacity: hasContent ? 1 : 0.42,
                                filter: hasContent ? 'none' : 'brightness(0.55) saturate(0.65)',
                                transition:
                                    'transform 0.16s ease, filter 0.2s ease, opacity 0.2s ease',
                                '&:active': hasContent ? { transform: 'scale(0.94)' } : {},
                                '@media (hover: hover) and (pointer: fine)': {
                                    '&:hover': hasContent ? { filter: 'brightness(1.08)' } : {},
                                },
                            }}
                        >
                            Copy
                        </Box>
                    </Box>
                </Box>

                {/* BORDERLESS WRITING SURFACE */}
                <Box
                    component="textarea"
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
