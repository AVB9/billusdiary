// src/components/ui/ColorPickerSheet.jsx
import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { HexColorPicker } from 'react-colorful';
import SystemModal from '@modals/SystemModal';
import GlassInput from '@ui/GlassInput';

const QUICK_SWATCHES = [
    '#bfa536',
    '#ff3b3b',
    '#f97316',
    '#22c55e',
    '#14b8a6',
    '#3b82f6',
    '#8b5cf6',
    '#ec4899',
    '#230f2b',
    '#0a0a0a',
    '#18181b',
    '#ffffff',
];

function isValidHex(val) {
    return /^#[0-9a-fA-F]{6}$/.test(val);
}

/**
 * Custom open-source (react-colorful) frosted-glass color picker sheet.
 * Live-previews changes as you drag and supports hex typing + curated quick swatches.
 */
export default function ColorPickerSheet({
    isOpen,
    onClose,
    title = 'Pick a Color',
    value = '#bfa536',
    onChange,
}) {
    const [hexDraft, setHexDraft] = useState(null);
    const displayHex = hexDraft !== null ? hexDraft : value;

    const handleHexInput = (raw) => {
        const cleaned = raw.startsWith('#') ? raw : `#${raw}`;
        setHexDraft(cleaned.slice(0, 7));
        if (isValidHex(cleaned)) {
            onChange?.(cleaned.toLowerCase());
        }
    };

    return (
        <SystemModal
            isOpen={isOpen}
            onClose={() => {
                setHexDraft(null);
                onClose();
            }}
            onConfirm={() => {
                setHexDraft(null);
                onClose();
            }}
            title={title}
            confirmText="Done"
            cancelText="Close"
        >
            <Stack spacing={2} sx={{ alignItems: 'center', width: '100%' }}>
                {/* Custom Styled react-colorful Picker */}
                <Box
                    sx={{
                        width: '100%',
                        '& .react-colorful': {
                            width: '100%',
                            height: '188px',
                            gap: '12px',
                        },
                        '& .react-colorful__saturation': {
                            borderRadius: 'var(--rad-inner, 14px)',
                            borderBottom: 'none',
                        },
                        '& .react-colorful__hue': {
                            height: '16px',
                            borderRadius: 'var(--rad-pill)',
                        },
                        '& .react-colorful__pointer': {
                            width: '22px',
                            height: '22px',
                            border: '2.5px solid #ffffff',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
                        },
                    }}
                >
                    <HexColorPicker
                        color={isValidHex(value) ? value : '#bfa536'}
                        onChange={(next) => {
                            setHexDraft(null);
                            onChange?.(next);
                        }}
                    />
                </Box>

                {/* Live Swatch + Hex Input */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, width: '100%' }}>
                    <Box
                        sx={{
                            width: 42,
                            height: 42,
                            borderRadius: 'var(--rad-control, 12px)',
                            backgroundColor: isValidHex(value) ? value : '#bfa536',
                            border: '2px solid var(--color-glass-white)',
                            flexShrink: 0,
                        }}
                    />
                    <GlassInput
                        name="billu-hex-code"
                        maxLength={7}
                        value={displayHex.toUpperCase()}
                        onChange={(e) => handleHexInput(e.target.value)}
                        style={{
                            textAlign: 'left',
                            fontFamily: 'monospace',
                            letterSpacing: '0.08em',
                        }}
                    />
                </Box>

                {/* Quick Swatches */}
                <Box sx={{ width: '100%' }}>
                    <Typography
                        sx={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                            color: 'var(--color-text-muted)',
                            mb: 1,
                            pl: 0.25,
                        }}
                    >
                        Quick Swatches
                    </Typography>
                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(6, 1fr)',
                            gap: 1,
                            justifyItems: 'center',
                        }}
                    >
                        {QUICK_SWATCHES.map((hex) => {
                            const active = value?.toLowerCase() === hex.toLowerCase();
                            return (
                                <Box
                                    key={hex}
                                    component="button"
                                    type="button"
                                    aria-label={`Select ${hex}`}
                                    onClick={() => {
                                        setHexDraft(null);
                                        onChange?.(hex);
                                    }}
                                    sx={{
                                        width: 32,
                                        height: 32,
                                        borderRadius: '50%',
                                        backgroundColor: hex,
                                        border: active
                                            ? '2.5px solid var(--color-text)'
                                            : '1.5px solid var(--color-glass-border)',
                                        transform: active ? 'scale(1.12)' : 'scale(1)',
                                        transition: 'transform 0.16s var(--ease-spring)',
                                        cursor: 'pointer',
                                        p: 0,
                                    }}
                                />
                            );
                        })}
                    </Box>
                </Box>
            </Stack>
        </SystemModal>
    );
}
