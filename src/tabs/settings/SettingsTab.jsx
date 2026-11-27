// src/tabs/settings/SettingsTab.jsx
import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import GlassInput from '@ui/GlassInput';
import Toggle from '@ui/Toggle';
import { PrimaryButton, SecondaryButton } from '@ui/Button';
import { useToast } from '@ui/Toast';
import { auth } from '@services/firebase';
import { logoutUser } from '@services/auth';
import { useThemeManager } from '@/hooks/useThemeManager';
import { useUserProfile } from '@/hooks/useUserProfile';
import { sanitizeName } from '@/utils/sanitize';
import SubjectManager from '@tabs/settings/SubjectManager';

const styles = {
    container: {
        p: 'var(--pad-lg)',
        pb: 'var(--nav-height)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--pad-lg)',
        maxWidth: '640px',
        margin: '0 auto',
        animation: 'fadeIn 0.3s ease',
    },
    panel: {
        p: 'var(--pad-lg)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--pad-md)',
    },
    sectionLabel: {
        color: 'var(--color-text-muted)',
        textTransform: 'uppercase',
        letterSpacing: '1px',
        fontSize: '0.75rem',
        fontWeight: 800,
    },
    rowBox: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 'var(--pad-md)',
        p: 'var(--pad-md)',
        borderRadius: 'var(--rad-md)',
        backgroundColor: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
    },
    colorSwatchWrap: {
        width: '44px',
        height: '44px',
        borderRadius: 'var(--rad-circle)',
        border: '2px solid var(--color-glass-border)',
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: 'var(--shadow-sm)',
    },
    hiddenColorInput: {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        opacity: 0,
        cursor: 'pointer',
        border: 'none',
        padding: 0,
        margin: 0,
    },
};

export default function SettingsTab({ uid }) {
    const { profile, updateDisplayName, updatePreferences } = useUserProfile(uid);
    const { theme, previewColor, saveTheme, applyPreset, isSaving: isSavingTheme } =
        useThemeManager(uid);
    const { showToast } = useToast();

    const currentUser = auth.currentUser;
    const isGuest = !currentUser || currentUser.isAnonymous || !currentUser.email;
    const savedDisplayName =
        profile.displayName || currentUser?.displayName || '';

    const [nameDraft, setNameDraft] = useState(null);
    const [isSavingName, setIsSavingName] = useState(false);
    const [isSigningOut, setIsSigningOut] = useState(false);

    const displayNameValue = nameDraft !== null ? nameDraft : savedDisplayName;
    const cleanedDraft = sanitizeName(displayNameValue);
    const canSaveName =
        Boolean(cleanedDraft) && cleanedDraft !== savedDisplayName && !isSavingName;

    const handleSaveDisplayName = async () => {
        const cleaned = sanitizeName(displayNameValue);
        if (!cleaned) {
            showToast('Display name cannot be empty', 'error');
            return;
        }

        setIsSavingName(true);
        const result = await updateDisplayName(cleaned);
        setIsSavingName(false);

        if (!result.ok) {
            showToast(result.error, 'error');
            return;
        }

        setNameDraft(null);
        showToast('Display name updated', 'success');
    };

    const handleSaveTheme = async () => {
        const result = await saveTheme();
        if (!result.ok) {
            showToast(result.error, 'error');
            return;
        }
        showToast('Theme saved', 'success');
    };

    const handlePreferenceToggle = async (key, nextValue, label) => {
        const result = await updatePreferences({
            ...profile.preferences,
            [key]: nextValue,
        });
        if (!result.ok) {
            showToast(result.error, 'error');
            return;
        }
        showToast(`${label} ${nextValue ? 'enabled' : 'disabled'}`, 'success');
    };

    const handleSignOut = async () => {
        setIsSigningOut(true);
        try {
            await logoutUser();
        } catch {
            setIsSigningOut(false);
            showToast('Failed to sign out', 'error');
        }
    };

    return (
        <Box sx={styles.container}>
            <Typography variant="h4" sx={{ fontWeight: 800, color: 'var(--color-text)' }}>
                Settings
            </Typography>

            {/* 1. PROFILE & ACCOUNT */}
            <GlassPanel sx={styles.panel}>
                <Typography sx={styles.sectionLabel}>Profile &amp; Account</Typography>

                <Box sx={{ ...styles.rowBox, flexWrap: 'wrap' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Typography
                                sx={{
                                    fontWeight: 800,
                                    fontSize: '1rem',
                                    color: 'var(--color-text)',
                                }}
                            >
                                {savedDisplayName || 'Billu User'}
                            </Typography>
                            <Box
                                component="span"
                                sx={{
                                    fontSize: '0.68rem',
                                    fontWeight: 800,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.6px',
                                    px: 1.25,
                                    py: '2px',
                                    borderRadius: 'var(--rad-pill)',
                                    backgroundColor: isGuest
                                        ? 'var(--color-glass-white)'
                                        : 'var(--color-success-bg)',
                                    border: isGuest
                                        ? '1px solid var(--color-glass-border)'
                                        : '1px solid var(--color-success-border)',
                                    color: isGuest
                                        ? 'var(--color-text-muted)'
                                        : 'var(--color-success)',
                                }}
                            >
                                {isGuest ? 'Guest' : 'Google'}
                            </Box>
                        </Box>
                        <Typography
                            sx={{
                                fontSize: '0.8rem',
                                color: 'var(--color-text-muted)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}
                        >
                            {currentUser?.email || 'Anonymous guest session'}
                        </Typography>
                    </Box>

                    <SecondaryButton
                        onClick={handleSignOut}
                        disabled={isSigningOut}
                        sx={{
                            color: 'var(--color-danger)',
                            backgroundColor: 'var(--color-danger-bg)',
                            border: '1px solid var(--color-danger-border)',
                            px: 2,
                        }}
                    >
                        {isSigningOut ? 'Signing out...' : 'Sign Out'}
                    </SecondaryButton>
                </Box>

                <Box>
                    <Typography sx={{ ...styles.sectionLabel, mb: 1 }}>
                        Display Name
                    </Typography>
                    <Box
                        sx={{
                            display: 'flex',
                            gap: 'var(--pad-sm)',
                            alignItems: 'stretch',
                            flexWrap: 'wrap',
                        }}
                    >
                        <Box sx={{ flex: '1 1 200px' }}>
                            <GlassInput
                                type="text"
                                maxLength={40}
                                placeholder="Your display name..."
                                value={displayNameValue}
                                onChange={(e) => setNameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && canSaveName) {
                                        handleSaveDisplayName();
                                    }
                                }}
                                style={{
                                    textAlign: 'left',
                                    borderRadius: 'var(--rad-md)',
                                    background: 'var(--color-glass-tint)',
                                }}
                            />
                        </Box>
                        <PrimaryButton
                            onClick={handleSaveDisplayName}
                            disabled={!canSaveName}
                            sx={{ px: 3 }}
                        >
                            {isSavingName ? 'Saving...' : 'Save Name'}
                        </PrimaryButton>
                    </Box>
                </Box>
            </GlassPanel>

            {/* 2. SUBJECT & FOLDER MANAGER */}
            <SubjectManager uid={uid} />

            {/* 3. APPEARANCE */}
            <GlassPanel sx={styles.panel}>
                <Typography sx={styles.sectionLabel}>Appearance</Typography>

                <Stack spacing={1.5}>
                    <Box sx={styles.rowBox}>
                        <Typography sx={{ fontWeight: 700, color: 'var(--color-text)' }}>
                            Accent Color
                        </Typography>
                        <Box sx={{ ...styles.colorSwatchWrap, backgroundColor: theme.primary }}>
                            <input
                                type="color"
                                aria-label="Accent color"
                                value={theme.primary}
                                onChange={(e) => previewColor('primary', e.target.value)}
                                style={styles.hiddenColorInput}
                            />
                        </Box>
                    </Box>

                    <Box sx={styles.rowBox}>
                        <Typography sx={{ fontWeight: 700, color: 'var(--color-text)' }}>
                            Background
                        </Typography>
                        <Box sx={{ ...styles.colorSwatchWrap, backgroundColor: theme.bg }}>
                            <input
                                type="color"
                                aria-label="Background color"
                                value={theme.bg}
                                onChange={(e) => previewColor('bg', e.target.value)}
                                style={styles.hiddenColorInput}
                            />
                        </Box>
                    </Box>

                    <Box sx={styles.rowBox}>
                        <Typography sx={{ fontWeight: 700, color: 'var(--color-text)' }}>
                            Text Color
                        </Typography>
                        <Box sx={{ ...styles.colorSwatchWrap, backgroundColor: theme.text }}>
                            <input
                                type="color"
                                aria-label="Text color"
                                value={theme.text}
                                onChange={(e) => previewColor('text', e.target.value)}
                                style={styles.hiddenColorInput}
                            />
                        </Box>
                    </Box>
                </Stack>

                <Box sx={{ display: 'flex', gap: 'var(--pad-sm)', flexWrap: 'wrap' }}>
                    <SecondaryButton onClick={() => applyPreset('dark')}>
                        Default Dark
                    </SecondaryButton>
                    <SecondaryButton onClick={() => applyPreset('light')}>
                        Clean Light
                    </SecondaryButton>
                    <SecondaryButton onClick={() => applyPreset('hacker')}>
                        Terminal
                    </SecondaryButton>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <PrimaryButton
                        onClick={handleSaveTheme}
                        disabled={isSavingTheme}
                        sx={{ px: 4 }}
                    >
                        {isSavingTheme ? 'Saving...' : 'Save Theme'}
                    </PrimaryButton>
                </Box>
            </GlassPanel>

            {/* 4. PREFERENCES */}
            <GlassPanel sx={styles.panel}>
                <Typography sx={styles.sectionLabel}>Preferences</Typography>

                <Stack spacing={1.5}>
                    <Box sx={styles.rowBox}>
                        <Toggle
                            label="Touch Paws"
                            description="Show playful paw prints on tap interactions"
                            checked={profile.preferences.touchPaws}
                            onChange={(next) => handlePreferenceToggle('touchPaws', next, 'Touch Paws')}
                        />
                    </Box>

                    <Box sx={styles.rowBox}>
                        <Toggle
                            label="Global Swipe"
                            description="Enable swipe gestures to navigate between tabs"
                            checked={profile.preferences.globalSwipe}
                            onChange={(next) => handlePreferenceToggle('globalSwipe', next, 'Global Swipe')}
                        />
                    </Box>
                </Stack>
            </GlassPanel>
        </Box>
    );
}
