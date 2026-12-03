// src/components/ui/EditableListRow.jsx
import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PillButton } from '@ui/Button';

/**
 * Shared Billu's Diary editable list row for bottom sheets (Saved Themes, Goals, Booknook, Subjects).
 * - Uses `inset` box-shadow instead of `outline` so highlights are NEVER clipped by `.billu-scroll`.
 * - Full keyboard navigation: ArrowUp / ArrowDown moves between sibling rows, Enter/Space selects,
 *   and pressing `e` enters inline edit mode.
 * - Delete lives safely in SystemModal's `customLeftAction` (left of Close / Save) while editing.
 */
export default function EditableListRow({
    isActive = false,
    isEditing = false,
    onSelect,
    onStartEdit,
    onSaveEdit,
    leading = null,
    title,
    subtitle,
    renderEditContent,
}) {
    const rowRef = useRef(null);

    useEffect(() => {
        if (!isEditing || !rowRef.current) return;
        const raf = requestAnimationFrame(() => {
            rowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
        return () => cancelAnimationFrame(raf);
    }, [isEditing]);

    const handleRowKeyDown = (e) => {
        if (isEditing || e.target !== e.currentTarget) return;

        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect?.();
            return;
        }

        if (e.key === 'e' || e.key === 'E') {
            e.preventDefault();
            onStartEdit?.();
            return;
        }

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            const parent = rowRef.current?.parentElement;
            if (!parent) return;
            const rows = Array.from(parent.querySelectorAll('[data-editable-row="true"]'));
            const idx = rows.indexOf(rowRef.current);
            if (idx === -1) return;
            const nextIdx =
                e.key === 'ArrowDown'
                    ? (idx + 1) % rows.length
                    : (idx - 1 + rows.length) % rows.length;
            e.preventDefault();
            rows[nextIdx]?.focus();
        }
    };

    return (
        <Box
            ref={rowRef}
            data-editable-row="true"
            onClick={() => {
                if (isEditing) return;
                onSelect?.();
            }}
            role={isEditing ? undefined : 'button'}
            tabIndex={isEditing ? undefined : 0}
            aria-current={isActive ? 'true' : undefined}
            onKeyDown={handleRowKeyDown}
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                px: 1.4,
                py: 1,
                minHeight: '54px',
                boxSizing: 'border-box',
                borderRadius: 'var(--rad-inner, 14px)',
                cursor: isEditing ? 'default' : 'pointer',
                outline: 'none',
                background: isActive
                    ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                    : 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                boxShadow: isEditing
                    ? 'inset 0 0 0 1.5px color-mix(in srgb, var(--color-primary) 72%, transparent)'
                    : 'inset 0 0 0 1px transparent',
                transition: 'background-color 0.2s var(--ease-spring), box-shadow 0.2s ease',
                '&:focus-visible': {
                    outline: 'none',
                    boxShadow: 'inset 0 0 0 2px var(--color-primary)',
                },
            }}
        >
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    minWidth: 0,
                    flex: 1,
                }}
            >
                {leading}

                {isEditing ? (
                    <Box
                        onClick={(e) => e.stopPropagation()}
                        sx={{ flex: 1, minWidth: 0 }}
                    >
                        {typeof renderEditContent === 'function'
                            ? renderEditContent()
                            : renderEditContent}
                    </Box>
                ) : (
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography
                            noWrap
                            sx={{
                                fontSize: '0.86rem',
                                fontWeight: 700,
                                color: isActive ? 'var(--color-primary)' : 'var(--color-text)',
                            }}
                        >
                            {title}
                        </Typography>
                        {subtitle && (
                            <Typography
                                noWrap
                                sx={{
                                    fontSize: '0.72rem',
                                    color: 'var(--color-text-muted)',
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                {subtitle}
                            </Typography>
                        )}
                    </Box>
                )}
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                {isEditing ? (
                    <PillButton
                        variant="tint"
                        size="sm"
                        onClick={(e) => {
                            e.stopPropagation();
                            onSaveEdit?.();
                        }}
                    >
                        Save
                    </PillButton>
                ) : (
                    <PillButton
                        variant="neutral"
                        size="sm"
                        onClick={(e) => {
                            e.stopPropagation();
                            onStartEdit?.();
                        }}
                    >
                        Edit
                    </PillButton>
                )}
            </Box>
        </Box>
    );
}
