// src/tabs/settings/SettingsTab.jsx
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import GlassPanel from '@ui/GlassPanel';
import Toggle from '@ui/Toggle';
import { PrimaryButton } from '@ui/Button';
import { useToast } from '@ui/Toast';
import { auth } from '@services/firebase';
import { loginWithGoogle, logoutUser } from '@services/auth';
import { DEFAULT_THEME } from '@services/userdb';
import { THEME_PRESETS, useThemeManager } from '@/hooks/useThemeManager';
import { useUserProfile } from '@/hooks/useUserProfile';
import { sanitizeName } from '@/utils/sanitize';
import SubjectManager from '@tabs/settings/SubjectManager';

const styles = {
    container: {
        px: { xs: '16px', sm: '24px' },
        pt: 'calc(84px + env(safe-area-inset-top, 0px))',
        pb: 'var(--nav-height)',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        maxWidth: { xs: '580px', md: 'var(--max-desktop-width)' },
        margin: '0 auto',
    },
    desktopGrid: {
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.05fr) minmax(0, 0.95fr)' },
        gap: '24px',
        alignItems: 'start',
    },
    columnStack: {
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        minWidth: 0,
    },
    sectionCaption: {
        color: 'var(--color-text-muted)',
        textTransform: 'uppercase',
        letterSpacing: '0.8px',
        fontSize: '0.72rem',
        fontWeight: 700,
        px: '14px',
        mb: '6px',
    },
    groupPanel: {
        p: 0,
        overflow: 'hidden',
        borderRadius: 'var(--rad-lg)',
    },
    row: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '12px',
        px: '16px',
        py: '13px',
        minHeight: '52px',
        boxSizing: 'border-box',
    },
    rowDivider: {
        ml: '16px',
        borderColor: 'var(--color-glass-border)',
    },
    rowLabel: {
        fontWeight: 600,
        fontSize: '0.94rem',
        color: 'var(--color-text)',
    },
    colorSwatchWrap: {
        width: '30px',
        height: '30px',
        borderRadius: 'var(--rad-circle)',
        border: '2px solid var(--color-glass-white)',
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
    segmentedGroup: {
        width: '100%',
        p: '3px',
        borderRadius: 'var(--rad-md)',
        backgroundColor: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
        '& .MuiToggleButton-root': {
            flex: 1,
            border: 'none',
            borderRadius: 'calc(var(--rad-md) - 3px) !important',
            py: '6px',
            fontSize: '0.8rem',
            fontWeight: 700,
            textTransform: 'none',
            color: 'var(--color-text-muted)',
            transition: 'var(--trans-fast)',
            '&.Mui-selected': {
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-text)',
                '&:hover': {
                    backgroundColor: 'var(--color-primary)',
                },
            },
            '&.Mui-disabled': {
                color: 'var(--color-text-muted)',
                opacity: 0.35,
                border: 'none',
            },
        },
    },
};

function detectActivePreset(theme, autoPalette, hasBgImage) {
    if (
        hasBgImage &&
        autoPalette &&
        autoPalette.primary?.toLowerCase() === theme.primary?.toLowerCase() &&
        autoPalette.bg?.toLowerCase() === theme.bg?.toLowerCase() &&
        autoPalette.text?.toLowerCase() === theme.text?.toLowerCase()
    ) {
        return 'auto';
    }
    const match = Object.entries(THEME_PRESETS).find(
        ([, preset]) =>
            preset.primary.toLowerCase() === theme.primary?.toLowerCase() &&
            preset.bg.toLowerCase() === theme.bg?.toLowerCase() &&
            preset.text.toLowerCase() === theme.text?.toLowerCase()
    );
    return match ? match[0] : null;
}

export default function SettingsTab({ uid, isActive = true }) {
    const isDesktop = useMediaQuery('(min-width: 768px)');
    const { profile, updateDisplayName, updatePreferences } = useUserProfile(uid);
    const {
        theme,
        bgImage,
        autoPalette,
        previewColor,
        previewFrost,
        uploadBgImage,
        removeBgImage,
        saveTheme,
        applyPreset,
        isSaving: isSavingTheme,
    } = useThemeManager(uid);
    const { showToast } = useToast();

    const fileInputRef = useRef(null);

    const currentUser = auth.currentUser;
    const isGuest = !currentUser || currentUser.isAnonymous || !currentUser.email;
    const savedDisplayName =
        profile.displayName || currentUser?.displayName || '';

    const [nameDraft, setNameDraft] = useState(null);
    const [isSavingName, setIsSavingName] = useState(false);
    const [isSigningIn, setIsSigningIn] = useState(false);
    const [isSigningOut, setIsSigningOut] = useState(false);

    const displayNameValue = nameDraft !== null ? nameDraft : savedDisplayName;
    const cleanedDraft = sanitizeName(displayNameValue);
    const canSaveName =
        Boolean(cleanedDraft) && cleanedDraft !== savedDisplayName && !isSavingName;

    const avatarInitial = (savedDisplayName || 'B').trim().charAt(0).toUpperCase();
    const activePreset = detectActivePreset(theme, autoPalette, Boolean(bgImage));
    const frostValue = theme.bgFrost ?? DEFAULT_THEME.bgFrost;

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
    };

    const handleSaveTheme = async () => {
        const result = await saveTheme();
        if (!result.ok) {
            showToast(result.error, 'error');
        }
    };

    const handleWallpaperChange = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        const result = await uploadBgImage(file);
        if (!result.ok) {
            showToast(result.error, 'error');
        }
    };

    const handlePreferenceToggle = async (key, nextValue) => {
        const result = await updatePreferences({
            ...profile.preferences,
            [key]: nextValue,
        });
        if (!result.ok) {
            showToast(result.error, 'error');
        }
    };

    const handleGoogleSignIn = async () => {
        setIsSigningIn(true);
        try {
            await loginWithGoogle();
            showToast('Signed in with Google', 'success');
        } catch {
            showToast('Failed to sign in with Google', 'error');
        } finally {
            setIsSigningIn(false);
        }
    };

    const handleSignOut = async () => {
        setIsSigningOut(true);
        try {
            await logoutUser();
            showToast('Signed out', 'info');
        } catch {
            showToast('Failed to sign out', 'error');
        } finally {
            setIsSigningOut(false);
        }
    };

    const fixedTopHeader =
        isActive && typeof document !== 'undefined'
            ? createPortal(
                  <Box
                      sx={{
                          position: 'fixed',
                          top: 0,
                          left: 0,
                          right: 0,
                          zIndex: 950,
                          pointerEvents: 'none',
                          '&::before': {
                              content: '""',
                              position: 'absolute',
                              inset: 0,
                              bottom: '-18px',
                              zIndex: -1,
                              pointerEvents: 'none',
                              background:
                                  'linear-gradient(to bottom, color-mix(in srgb, var(--color-bg) 82%, transparent) 0%, color-mix(in srgb, var(--color-bg) 44%, transparent) 66%, transparent 100%)',
                              backdropFilter: 'blur(14px)',
                              WebkitBackdropFilter: 'blur(14px)',
                              maskImage: 'linear-gradient(to bottom, black 70%, transparent 100%)',
                              WebkitMaskImage:
                                  'linear-gradient(to bottom, black 70%, transparent 100%)',
                          },
                      }}
                  >
                      <Box
                          sx={{
                              maxWidth: isDesktop ? 'var(--max-desktop-width)' : '580px',
                              margin: '0 auto',
                              px: { xs: '20px', sm: '28px' },
                              pt: 'calc(18px + env(safe-area-inset-top, 0px))',
                              pb: '14px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              pointerEvents: 'auto',
                          }}
                      >
                          <Typography
                              variant="h4"
                              sx={{
                                  fontWeight: 800,
                                  letterSpacing: '-0.6px',
                                  color: 'var(--color-text)',
                              }}
                          >
                              Settings
                          </Typography>
                      </Box>
                  </Box>,
                  document.body
              )
            : null;

    const bottomBlurMask =
        isActive && typeof document !== 'undefined'
            ? createPortal(
                  <Box
                      aria-hidden="true"
                      sx={{
                          position: 'fixed',
                          left: 0,
                          right: 0,
                          bottom: 0,
                          height: 'calc(84px + env(safe-area-inset-bottom, 0px))',
                          pointerEvents: 'none',
                          zIndex: 900,
                          background:
                              'linear-gradient(to top, color-mix(in srgb, var(--color-bg) 76%, transparent) 0%, color-mix(in srgb, var(--color-bg) 32%, transparent) 55%, transparent 100%)',
                          backdropFilter: 'blur(12px)',
                          WebkitBackdropFilter: 'blur(12px)',
                          maskImage: 'linear-gradient(to top, black 46%, transparent 100%)',
                          WebkitMaskImage: 'linear-gradient(to top, black 46%, transparent 100%)',
                      }}
                  />,
                  document.body
              )
            : null;

    return (
        <Box sx={styles.container}>
            {fixedTopHeader}
            {bottomBlurMask}

            <Box sx={styles.desktopGrid}>
            <Box sx={styles.columnStack}>
            {/* 1. ACCOUNT (Apple HIG Grouped Profile Card) */}
            <Box>
                <Typography sx={styles.sectionCaption}>Account</Typography>
                <GlassPanel sx={styles.groupPanel}>
                    <Box sx={{ ...styles.row, py: '14px' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                            <Avatar
                                sx={{
                                    width: 44,
                                    height: 44,
                                    bgcolor: 'var(--color-primary)',
                                    color: 'var(--color-text)',
                                    fontWeight: 800,
                                    fontSize: '1.05rem',
                                }}
                            >
                                {avatarInitial}
                            </Avatar>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Typography
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: '1rem',
                                        color: 'var(--color-text)',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {savedDisplayName || 'Billu User'}
                                </Typography>
                                <Typography
                                    sx={{
                                        fontSize: '0.78rem',
                                        color: 'var(--color-text-muted)',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {currentUser?.email || 'Guest · Sign in to sync across devices'}
                                </Typography>
                            </Box>
                        </Box>

                        {isGuest ? (
                            <Button
                                size="small"
                                variant="text"
                                onClick={handleGoogleSignIn}
                                disabled={isSigningIn}
                                sx={{
                                    color: 'var(--color-primary)',
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    flexShrink: 0,
                                }}
                            >
                                {isSigningIn ? 'Connecting...' : 'Sign in'}
                            </Button>
                        ) : (
                            <Button
                                size="small"
                                variant="text"
                                onClick={handleSignOut}
                                disabled={isSigningOut}
                                sx={{
                                    color: 'var(--color-danger)',
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    flexShrink: 0,
                                }}
                            >
                                {isSigningOut ? 'Signing out...' : 'Sign Out'}
                            </Button>
                        )}
                    </Box>

                    <Divider sx={styles.rowDivider} />

                    <Box sx={{ ...styles.row, py: '10px' }}>
                        <Typography sx={{ ...styles.rowLabel, flexShrink: 0 }}>
                            Display Name
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', flex: 1, justifyContent: 'flex-end', minWidth: 0 }}>
                            <Box
                                component="input"
                                type="search"
                                name="billu-profile-alias"
                                autoComplete="off"
                                autoCorrect="off"
                                enterKeyHint="done"
                                data-lpignore="true"
                                data-1p-ignore="true"
                                data-form-type="other"
                                maxLength={40}
                                placeholder="Display alias"
                                value={displayNameValue}
                                onChange={(e) => setNameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && canSaveName) {
                                        handleSaveDisplayName();
                                    }
                                }}
                                sx={{
                                    width: '100%',
                                    maxWidth: '185px',
                                    height: '32px',
                                    background: 'transparent',
                                    border: 'none',
                                    outline: 'none',
                                    color: 'var(--color-text-muted)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.92rem',
                                    fontWeight: 600,
                                    textAlign: 'right',
                                    '&:focus': { color: 'var(--color-text)' },
                                }}
                            />
                            <Box
                                sx={{
                                    overflow: 'hidden',
                                    maxWidth: canSaveName ? '58px' : '0px',
                                    ml: canSaveName ? '6px' : '0px',
                                    opacity: canSaveName ? 1 : 0,
                                    pointerEvents: canSaveName ? 'auto' : 'none',
                                    transition:
                                        'max-width 0.2s ease, opacity 0.18s ease, margin-left 0.2s ease',
                                    flexShrink: 0,
                                }}
                            >
                                <Button
                                    size="small"
                                    variant="text"
                                    onClick={handleSaveDisplayName}
                                    disabled={isSavingName || !canSaveName}
                                    sx={{
                                        color: 'var(--color-primary)',
                                        fontWeight: 800,
                                        textTransform: 'none',
                                        minWidth: 0,
                                        height: '28px',
                                        lineHeight: 1,
                                        py: 0,
                                        px: 1,
                                    }}
                                >
                                    {isSavingName ? '...' : 'Save'}
                                </Button>
                            </Box>
                        </Box>
                    </Box>
                </GlassPanel>
            </Box>

            {/* 2. SUBJECTS (Apple HIG Grouped List with MUI Chips) */}
            <SubjectManager uid={uid} />

            {/* 4. PREFERENCES (Apple HIG Grouped Inset List) */}
            <Box>
                <Typography sx={styles.sectionCaption}>Preferences</Typography>
                <GlassPanel sx={styles.groupPanel}>
                    <Box sx={styles.row}>
                        <Toggle
                            label="Touch Paws"
                            description="Mastikhor Billu’s paw prints on click"
                            checked={profile.preferences.touchPaws}
                            onChange={(next) => handlePreferenceToggle('touchPaws', next)}
                        />
                    </Box>

                    <Divider sx={styles.rowDivider} />

                    <Box sx={styles.row}>
                        <Toggle
                            label="Global Swipe"
                            description="Swipe between days in specific tabs"
                            checked={profile.preferences.globalSwipe}
                            onChange={(next) => handlePreferenceToggle('globalSwipe', next)}
                        />
                    </Box>

                    <Divider sx={styles.rowDivider} />

                    <Box sx={styles.row}>
                        <Toggle
                            label="Journal Mood Pills"
                            description="Show the ‘How was Billu’s day today?’ pill box"
                            checked={profile.preferences.journalMoodPills}
                            onChange={(next) => handlePreferenceToggle('journalMoodPills', next)}
                        />
                    </Box>
                </GlassPanel>
            </Box>
            </Box>

            <Box sx={styles.columnStack}>
            {/* 3. APPEARANCE (Apple HIG Grouped Inset List) */}
            <Box>
                <Typography sx={styles.sectionCaption}>Appearance</Typography>
                <GlassPanel sx={styles.groupPanel}>
                    <Box sx={{ px: '16px', py: '12px' }}>
                        <ToggleButtonGroup
                            exclusive
                            value={activePreset}
                            onChange={(_, value) => {
                                if (value) applyPreset(value);
                            }}
                            aria-label="Theme preset"
                            sx={styles.segmentedGroup}
                        >
                            <ToggleButton value="dark">Dark</ToggleButton>
                            <ToggleButton value="light">Light</ToggleButton>
                            <ToggleButton value="auto" disabled={!bgImage}>
                                Auto
                            </ToggleButton>
                        </ToggleButtonGroup>
                    </Box>

                    <Divider sx={styles.rowDivider} />

                    <Box sx={styles.row}>
                        <Typography sx={styles.rowLabel}>Accent Color</Typography>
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

                    <Divider sx={styles.rowDivider} />

                    <Box sx={styles.row}>
                        <Typography sx={styles.rowLabel}>Background</Typography>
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

                    <Divider sx={styles.rowDivider} />

                    <Box sx={styles.row}>
                        <Typography sx={styles.rowLabel}>Text Color</Typography>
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

                    <Divider sx={styles.rowDivider} />

                    <Box sx={styles.row}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                            {bgImage && (
                                <Box
                                    sx={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '8px',
                                        backgroundImage: `url(${bgImage})`,
                                        backgroundSize: 'cover',
                                        backgroundPosition: 'center',
                                        border: '1px solid var(--color-glass-border)',
                                        flexShrink: 0,
                                    }}
                                />
                            )}
                            <Typography sx={styles.rowLabel}>Wallpaper</Typography>
                        </Box>

                        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleWallpaperChange}
                                style={{ display: 'none' }}
                            />
                            <Button
                                size="small"
                                variant="text"
                                onClick={() => fileInputRef.current?.click()}
                                sx={{
                                    color: 'var(--color-primary)',
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    minWidth: 0,
                                }}
                            >
                                {bgImage ? 'Change' : 'Choose'}
                            </Button>
                            {bgImage && (
                                <Button
                                    size="small"
                                    variant="text"
                                    onClick={removeBgImage}
                                    sx={{
                                        color: 'var(--color-danger)',
                                        fontWeight: 700,
                                        textTransform: 'none',
                                        minWidth: 0,
                                    }}
                                >
                                    Clear
                                </Button>
                            )}
                        </Stack>
                    </Box>

                    {bgImage && (
                        <>
                            <Divider sx={styles.rowDivider} />
                            <Box sx={{ px: '16px', py: '12px' }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                                    <Typography sx={styles.rowLabel}>Frost Blur</Typography>
                                    <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-text-muted)' }}>
                                        {frostValue}px
                                    </Typography>
                                </Box>
                                <Slider
                                    aria-label="Background frost blur"
                                    min={0}
                                    max={36}
                                    step={1}
                                    value={frostValue}
                                    onChange={(_, val) => previewFrost(val)}
                                    sx={{
                                        color: 'var(--color-primary)',
                                        py: 1,
                                        '& .MuiSlider-thumb': {
                                            backgroundColor: 'var(--color-text)',
                                            width: 20,
                                            height: 20,
                                        },
                                        '& .MuiSlider-rail': {
                                            opacity: 0.25,
                                            backgroundColor: 'var(--glass-ink)',
                                        },
                                    }}
                                />
                            </Box>
                        </>
                    )}

                    <Divider sx={styles.rowDivider} />

                    <Box sx={{ px: '16px', py: '12px', display: 'flex', justifyContent: 'flex-end' }}>
                        <PrimaryButton
                            size="small"
                            onClick={handleSaveTheme}
                            disabled={isSavingTheme}
                            sx={{ px: 3 }}
                        >
                            {isSavingTheme ? 'Saving...' : 'Save Theme'}
                        </PrimaryButton>
                    </Box>
                </GlassPanel>
            </Box>

            </Box>
            </Box>
        </Box>
    );
}
