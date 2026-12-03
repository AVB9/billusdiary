// src/tabs/todo/InlineTaskEditor.jsx
import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { sanitizeText } from '@/utils/sanitize';

/**
 * Pure inline auto-growing textarea editor (keeps the task row crisp & single-row).
 * Exposes current draft text via draftRef so the external TomorrowShiftPill below
 * the task card can shift the edited text cleanly.
 */
export default function InlineTaskEditor({
    task,
    onCommit,
    registerSaveRef,
    draftRef,
}) {
    const [draft, setDraft] = useState(task.text || '');
    const textareaRef = useRef(null);
    const finalizedRef = useRef(false);
    const blurTimerRef = useRef(null);

    const resize = (el) => {
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
    };

    const commitEdit = () => {
        if (blurTimerRef.current) {
            clearTimeout(blurTimerRef.current);
            blurTimerRef.current = null;
        }
        if (finalizedRef.current) return;
        finalizedRef.current = true;
        const cleaned = sanitizeText(draft, 240);
        onCommit?.(cleaned || task.text);
    };

    useEffect(
        () => () => {
            if (blurTimerRef.current) {
                clearTimeout(blurTimerRef.current);
                blurTimerRef.current = null;
            }
        },
        []
    );

    useEffect(() => {
        if (draftRef) draftRef.current = draft;
    }, [draft, draftRef]);

    useEffect(() => {
        if (registerSaveRef) {
            registerSaveRef.current = commitEdit;
            return () => {
                if (registerSaveRef.current === commitEdit) {
                    registerSaveRef.current = null;
                }
            };
        }
        return undefined;
    });

    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        resize(el);
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
    }, []);

    return (
        <Box
            data-no-date-swipe="true"
            onClick={(e) => e.stopPropagation()}
            sx={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center',
            }}
        >
            <Box
                component="textarea"
                ref={textareaRef}
                rows={1}
                value={draft}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                data-lpignore="true"
                data-1p-ignore="true"
                data-form-type="other"
                onChange={(e) => {
                    setDraft(e.target.value);
                    resize(e.target);
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        commitEdit();
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        if (blurTimerRef.current) {
                            clearTimeout(blurTimerRef.current);
                            blurTimerRef.current = null;
                        }
                        finalizedRef.current = true;
                        onCommit?.(task.text);
                    }
                }}
                onBlur={() => {
                    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
                    blurTimerRef.current = setTimeout(() => {
                        blurTimerRef.current = null;
                        commitEdit();
                    }, 90);
                }}
                sx={{
                    width: '100%',
                    resize: 'none',
                    overflow: 'hidden',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: '1.5px solid var(--color-primary)',
                    borderRadius: 0,
                    outline: 'none',
                    p: '2px 0 3px 0',
                    m: 0,
                    fontFamily: 'inherit',
                    fontSize: '0.94rem',
                    fontWeight: 600,
                    lineHeight: 1.38,
                    color: 'var(--color-text)',
                    caretColor: 'var(--color-primary)',
                }}
            />
        </Box>
    );
}

/**
 * Floating "Tomorrow ➔" pill appended BELOW the editing task card (GOS-CodeBase signature UX).
 */
export function TomorrowShiftPill({ onShift, label = 'Tomorrow ➔' }) {
    const handleTrigger = (e) => {
        e.preventDefault();
        e.stopPropagation();
        onShift?.();
    };

    return (
        <Box
            data-no-date-swipe="true"
            data-todo-control="true"
            sx={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 120,
                animation: 'billuTomorrowPop 0.24s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards',
                '@keyframes billuTomorrowPop': {
                    '0%': { opacity: 0, transform: 'translate(-50%, -10px) scale(0.88)' },
                    '100%': { opacity: 1, transform: 'translate(-50%, 0) scale(1)' },
                },
            }}
        >
            <Button
                size="small"
                variant="text"
                onMouseDown={handleTrigger}
                onTouchStart={handleTrigger}
                sx={{
                    minWidth: 0,
                    px: '16px',
                    py: '5px',
                    borderRadius: 'var(--rad-pill)',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    letterSpacing: '0.6px',
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                    color: 'var(--color-primary)',
                    backgroundColor: 'color-mix(in srgb, var(--color-surface) 88%, transparent)',
                    backdropFilter: 'var(--blur-heavy)',
                    WebkitBackdropFilter: 'var(--blur-heavy)',
                    border: '1px solid var(--color-primary)',
                    boxShadow: 'var(--shadow-md)',
                    '&:hover': {
                        backgroundColor: 'color-mix(in srgb, var(--color-primary) 16%, var(--color-surface))',
                    },
                    '&:active': {
                        transform: 'scale(0.94)',
                    },
                }}
            >
                {label}
            </Button>
        </Box>
    );
}
