// src/widgets/meoartist/MeoartistWidget.jsx
import { useCallback, useContext, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import SystemModal from '@modals/SystemModal';
import { UserDataContext } from '@/hooks/userDataContext';
import { useUserProfile } from '@/hooks/useUserProfile';
import { applyThemeToDOM } from '@services/userdb';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';

const WIDGET_KEY = 'meoartist';
const DEFAULT_DATA = { saved: [] };

function hslToHex(h, s, l) {
    const hue = ((h % 360) + 360) % 360;
    const sat = Math.max(0, Math.min(100, s)) / 100;
    const lig = Math.max(0, Math.min(100, l)) / 100;
    const a = sat * Math.min(lig, 1 - lig);
    const f = (n) => {
        const k = (n + hue / 30) % 12;
        const color = lig - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
        return Math.round(255 * color)
            .toString(16)
            .padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
}

function getContrastInk(hex) {
    if (!hex || hex.length < 7) return '#ffffff';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.58 ? '#18181b' : '#f8f8fa';
}

function generateHarmoniousPalette() {
    const isLight = Math.random() < 0.25;
    const baseHue = Math.floor(Math.random() * 360);
    const accentShift = [28, 45, 140, 180, 210, 315][Math.floor(Math.random() * 6)];
    const accentHue = (baseHue + accentShift) % 360;

    if (isLight) {
        return {
            bg: hslToHex(baseHue, 24 + Math.random() * 16, 92 + Math.random() * 4),
            primary: hslToHex(accentHue, 58 + Math.random() * 20, 44 + Math.random() * 10),
            text: hslToHex(baseHue, 22, 14 + Math.random() * 6),
        };
    }

    return {
        bg: hslToHex(baseHue, 18 + Math.random() * 16, 8 + Math.random() * 6),
        primary: hslToHex(accentHue, 62 + Math.random() * 22, 62 + Math.random() * 12),
        text: hslToHex(baseHue, 18, 92 + Math.random() * 5),
    };
}

export default function MeoartistWidget() {
    const { uid } = useContext(UserDataContext);
    const { profile, updateTheme } = useUserProfile(uid);
    const [palette, setPalette] = useState(() => ({
        bg: profile?.theme?.bg || '#14171c',
        primary: profile?.theme?.primary || '#e5a96b',
        text: profile?.theme?.text || '#f2efe9',
    }));
    const [saved, setSaved] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [toast, setToast] = useState('');

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            if (Array.isArray(next?.saved)) {
                setSaved(next.saved);
            }
        });
        return () => unsub?.();
    }, [uid]);

    const showToast = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1600);
    }, []);

    const persistSaved = useCallback(
        async (nextSaved) => {
            setSaved(nextSaved);
            try {
                await saveWidgetDoc(uid, WIDGET_KEY, { saved: nextSaved });
            } catch {
                showToast('Saved locally');
            }
        },
        [uid, showToast]
    );

    const handleRoll = () => {
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate(12);
        }
        setPalette(generateHarmoniousPalette());
    };

    const handleCopyHex = async (hex) => {
        try {
            await navigator.clipboard.writeText(hex.toUpperCase());
            showToast(`Copied ${hex.toUpperCase()}`);
        } catch {
            showToast(hex.toUpperCase());
        }
    };

    const handleApplyTheme = async (targetPalette = palette) => {
        const nextTheme = {
            ...(profile?.theme || {}),
            bg: targetPalette.bg,
            primary: targetPalette.primary,
            text: targetPalette.text,
        };
        applyThemeToDOM(nextTheme);
        try {
            await updateTheme(nextTheme);
            showToast('Theme applied');
        } catch {
            showToast('Applied locally');
        }
    };

    const handleSavePalette = () => {
        const key = `${palette.bg}|${palette.primary}|${palette.text}`;
        if (saved.some((p) => `${p.bg}|${p.primary}|${p.text}` === key)) {
            showToast('Already saved');
            return;
        }
        const entry = {
            id: `pal-${Date.now()}`,
            ...palette,
        };
        persistSaved([entry, ...saved]);
        showToast('Palette saved');
    };

    const handleDeletePalette = (id) => {
        persistSaved(saved.filter((p) => p.id !== id));
    };

    const swatches = [
        { label: 'BG', hex: palette.bg },
        { label: 'Accent', hex: palette.primary },
        { label: 'Text', hex: palette.text },
    ];

    return (
        <>
            <WidgetBase toastMessage={toast}>
                <Box
                    sx={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 0.9,
                        minHeight: 0,
                    }}
                >
                    {/* Top bar */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 0.75,
                            flexShrink: 0,
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '0.84rem',
                                fontWeight: 700,
                                color: 'var(--color-text-muted)',
                                letterSpacing: '-0.01em',
                                pl: 0.25,
                            }}
                        >
                            Meoartist
                        </Typography>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                            <Box
                                component="button"
                                type="button"
                                onClick={handleRoll}
                                sx={{
                                    border: 'none',
                                    outline: 'none',
                                    cursor: 'pointer',
                                    px: 1.25,
                                    py: 0.42,
                                    borderRadius: '14px',
                                    background: 'color-mix(in srgb, var(--color-text) 10%, transparent)',
                                    color: 'var(--color-text)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.73rem',
                                    fontWeight: 700,
                                    '&:active': { transform: 'scale(0.94)' },
                                }}
                            >
                                Roll
                            </Box>
                            <Box
                                component="button"
                                type="button"
                                onClick={() => handleApplyTheme(palette)}
                                sx={{
                                    border: 'none',
                                    outline: 'none',
                                    cursor: 'pointer',
                                    px: 1.25,
                                    py: 0.42,
                                    borderRadius: '14px',
                                    background: 'var(--color-primary)',
                                    color: 'var(--color-bg)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.73rem',
                                    fontWeight: 700,
                                    '&:active': { transform: 'scale(0.94)' },
                                }}
                            >
                                Apply
                            </Box>
                        </Box>
                    </Box>

                    {/* 3-Color Interactive Swatch Strip */}
                    <Box
                        sx={{
                            flex: 1,
                            minHeight: 0,
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: 0.75,
                        }}
                    >
                        {swatches.map((s) => {
                            const ink = getContrastInk(s.hex);
                            return (
                                <Box
                                    key={s.label}
                                    component="button"
                                    type="button"
                                    onClick={() => handleCopyHex(s.hex)}
                                    title={`Copy ${s.hex}`}
                                    sx={{
                                        border: '1px solid color-mix(in srgb, var(--color-text) 14%, transparent)',
                                        outline: 'none',
                                        cursor: 'pointer',
                                        borderRadius: '14px',
                                        background: s.hex,
                                        color: ink,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'flex-end',
                                        p: 0.85,
                                        gap: 0.15,
                                        minHeight: 0,
                                        transition: 'transform 0.16s ease',
                                        '&:active': { transform: 'scale(0.96)' },
                                    }}
                                >
                                    <Typography
                                        sx={{
                                            fontSize: '0.64rem',
                                            fontWeight: 700,
                                            opacity: 0.72,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.04em',
                                        }}
                                    >
                                        {s.label}
                                    </Typography>
                                    <Typography
                                        noWrap
                                        sx={{
                                            fontSize: '0.72rem',
                                            fontWeight: 800,
                                            fontVariantNumeric: 'tabular-nums',
                                            maxWidth: '100%',
                                        }}
                                    >
                                        {s.hex.toUpperCase()}
                                    </Typography>
                                </Box>
                            );
                        })}
                    </Box>

                    {/* Bottom utility strip */}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexShrink: 0,
                            gap: 0.75,
                        }}
                    >
                        <Box
                            component="button"
                            type="button"
                            onClick={handleSavePalette}
                            sx={{
                                border: 'none',
                                outline: 'none',
                                cursor: 'pointer',
                                px: 1.15,
                                py: 0.35,
                                borderRadius: '12px',
                                background: 'color-mix(in srgb, var(--color-text) 8%, transparent)',
                                color: 'var(--color-text-muted)',
                                fontFamily: 'inherit',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                            }}
                        >
                            + Save Palette
                        </Box>

                        <Box
                            component="button"
                            type="button"
                            onClick={() => setIsModalOpen(true)}
                            sx={{
                                border: 'none',
                                outline: 'none',
                                cursor: 'pointer',
                                px: 1.15,
                                py: 0.35,
                                borderRadius: '12px',
                                background: 'transparent',
                                color: 'var(--color-text-muted)',
                                fontFamily: 'inherit',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                            }}
                        >
                            Saved ({saved.length})
                        </Box>
                    </Box>
                </Box>
            </WidgetBase>

            <SystemModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title="Saved Palettes"
                subtitle="Tap any palette to load it into Meoartist"
                onConfirm={() => setIsModalOpen(false)}
                confirmText="Done"
                cancelText="Close"
            >
                {saved.length === 0 ? (
                    <Typography
                        sx={{
                            textAlign: 'center',
                            color: 'var(--color-text-muted)',
                            fontSize: '0.86rem',
                            py: 2,
                        }}
                    >
                        No saved palettes yet. Roll until you find one you love!
                    </Typography>
                ) : (
                    <Stack spacing={1}>
                        {saved.map((item) => (
                            <Box
                                key={item.id}
                                onClick={() => {
                                    setPalette({
                                        bg: item.bg,
                                        primary: item.primary,
                                        text: item.text,
                                    });
                                    setIsModalOpen(false);
                                }}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 1.25,
                                    p: 1.1,
                                    borderRadius: 'var(--rad-md)',
                                    border: '1px solid var(--color-glass-border)',
                                    background: 'color-mix(in srgb, var(--color-bg) 42%, transparent)',
                                    cursor: 'pointer',
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.65 }}>
                                    {[item.bg, item.primary, item.text].map((hex, i) => (
                                        <Box
                                            key={`${item.id}-${i}`}
                                            sx={{
                                                width: 26,
                                                height: 26,
                                                borderRadius: '8px',
                                                background: hex,
                                                border:
                                                    '1px solid color-mix(in srgb, var(--color-text) 18%, transparent)',
                                            }}
                                        />
                                    ))}
                                </Box>

                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <Button
                                        size="small"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleApplyTheme(item);
                                            setIsModalOpen(false);
                                        }}
                                        sx={{
                                            minWidth: 0,
                                            px: 1.2,
                                            color: 'var(--color-primary)',
                                            fontSize: '0.74rem',
                                            fontWeight: 700,
                                            textTransform: 'none',
                                            borderRadius: 'var(--rad-pill)',
                                        }}
                                    >
                                        Apply
                                    </Button>
                                    <Button
                                        size="small"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeletePalette(item.id);
                                        }}
                                        sx={{
                                            minWidth: 0,
                                            px: 1,
                                            color: 'var(--color-text-muted)',
                                            fontSize: '0.74rem',
                                            fontWeight: 700,
                                            textTransform: 'none',
                                            borderRadius: 'var(--rad-pill)',
                                        }}
                                    >
                                        Remove
                                    </Button>
                                </Box>
                            </Box>
                        ))}
                    </Stack>
                )}
            </SystemModal>
        </>
    );
}
