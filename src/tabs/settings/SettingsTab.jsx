// src/tabs/settings/SettingsTab.jsx
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import GlassPanel from '@ui/GlassPanel';
import GlassInput from '@ui/GlassInput';
import Toggle from '@ui/Toggle';
import { PillButton } from '@ui/Button';
import BilluFooter from '@ui/BilluFooter';
import ColorPickerSheet from '@ui/ColorPickerSheet';
import { useToast } from '@ui/Toast';
import SystemModal from '@modals/SystemModal';
import { auth } from '@services/firebase';
import { loginWithGoogle, logoutUser } from '@services/auth';
import { DEFAULT_THEME } from '@services/userdb';
import { THEME_PRESETS, useThemeManager } from '@/hooks/useThemeManager';
import { useUserProfile } from '@/hooks/useUserProfile';
import { sanitizeName } from '@/utils/sanitize';
import SubjectManager from '@tabs/settings/SubjectManager';
import AccountControlSheet from '@tabs/settings/AccountControlSheet';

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
        borderRadius: 'var(--rad-outer, 20px)',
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
        borderRadius: 'var(--rad-inner, 14px)',
        backgroundColor: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
        '& .MuiToggleButton-root': {
            flex: 1,
            border: 'none',
            borderRadius: 'calc(var(--rad-inner, 14px) - 3px) !important',
            py: '6px',
            fontSize: '0.8rem',
            fontWeight: 700,
            textTransform: 'none',
            color: 'var(--color-text-muted)',
            transition: 'var(--trans-fast)',
            '&.Mui-selected': {
                backgroundColor: 'color-mix(in srgb, var(--color-primary) 22%, transparent)',
                color: 'var(--color-primary)',
                '&:hover': {
                    backgroundColor: 'color-mix(in srgb, var(--color-primary) 28%, transparent)',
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
        savedThemes,
        previewColor,
        previewFrost,
        previewWidgetGap,
        uploadBgImage,
        removeBgImage,
        saveTheme,
        saveNamedTheme,
        renameSavedTheme,
        applySavedTheme,
        deleteSavedTheme,
        applyPreset,
        isSaving: isSavingTheme,
    } = useThemeManager(uid);
    const { showToast } = useToast();

    const fileInputRef = useRef(null);

    const currentUser = auth.currentUser;
    const isGuest = !currentUser || currentUser.isAnonymous || !currentUser.email;
    const savedDisplayName = profile.displayName || currentUser?.displayName || '';

    const [nameDraft, setNameDraft] = useState(null);
    const [isSavingName, setIsSavingName] = useState(false);
    const [isSigningIn, setIsSigningIn] = useState(false);
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [isAccountSheetOpen, setIsAccountSheetOpen] = useState(false);
    const [isThemesSheetOpen, setIsThemesSheetOpen] = useState(false);
    const [themeNameDraft, setThemeNameDraft] = useState('');
    const [editingThemeId, setEditingThemeId] = useState(null);
    const [editingThemeName, setEditingThemeName] = useState('');
    const [colorPickerTarget, setColorPickerTarget] = useState(null);

    const displayNameValue = nameDraft !== null ? nameDraft : savedDisplayName;
    const cleanedDraft = sanitizeName(displayNameValue);
    const canSaveName =
        Boolean(cleanedDraft) && cleanedDraft !== savedDisplayName && !isSavingName;

    const avatarInitial = (savedDisplayName || 'B').trim().charAt(0).toUpperCase();
    const activePreset = detectActivePreset(theme, autoPalette, Boolean(bgImage));
    const frostValue = theme.bgFrost ?? DEFAULT_THEME.bgFrost;
    const widgetGapValue = theme.widgetGap ?? DEFAULT_THEME.widgetGap;

    const matchingSavedTheme = savedThemes.find(
        (t) =>
            t.primary?.toLowerCase() === theme.primary?.toLowerCase() &&
            t.bg?.toLowerCase() === theme.bg?.toLowerCase() &&
            t.text?.toLowerCase() === theme.text?.toLowerCase() &&
            (t.bgFrost ?? DEFAULT_THEME.bgFrost) === frostValue &&
            (t.widgetGap ?? DEFAULT_THEME.widgetGap) === widgetGapValue
    );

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

    const handleConfirmSaveThemeSheet = async () => {
        const cleanedName = themeNameDraft.trim();
        if (cleanedName && matchingSavedTheme) {
            showToast(`Already saved as "${matchingSavedTheme.name}"`, 'info');
            return;
        }
        const result = cleanedName ? await saveNamedTheme(cleanedName) : await saveTheme();
        if (!result.ok) {
            showToast(result.error, 'error');
            return;
        }
        setThemeNameDraft('');
        setEditingThemeId(null);
        setIsThemesSheetOpen(false);
        showToast(
            cleanedName ? `Saved "${cleanedName}"` : 'Theme saved for this device',
            'success'
        );
    };

    const handleCommitRenameTheme = async (id) => {
        const cleaned = editingThemeName.trim();
        if (!cleaned) {
            setEditingThemeId(null);
            return;
        }
        const res = await renameSavedTheme(id, cleaned);
        if (!res.ok) {
            showToast(res.error, 'error');
            return;
        }
        setEditingThemeId(null);
        setEditingThemeName('');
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
                    {/* 1. ACCOUNT */}
                    <Box>
                        <Typography sx={styles.sectionCaption}>Account</Typography>
                        <GlassPanel sx={styles.groupPanel}>
                            <Box sx={{ ...styles.row, py: '14px' }}>
                                {/* Clickable user identity opens Account & Data Control Sheet */}
                                <Box
                                    onClick={() => setIsAccountSheetOpen(true)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) =>
                                        (e.key === 'Enter' || e.key === ' ') &&
                                        setIsAccountSheetOpen(true)
                                    }
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '12px',
                                        minWidth: 0,
                                        flex: 1,
                                        cursor: 'pointer',
                                        borderRadius: 'var(--rad-control, 12px)',
                                        p: '4px',
                                        m: '-4px',
                                        transition: 'background-color 0.2s var(--ease-spring)',
                                        '@media (hover: hover) and (pointer: fine)': {
                                            '&:hover': {
                                                backgroundColor:
                                                    'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                                            },
                                        },
                                    }}
                                >
                                    <Avatar
                                        sx={{
                                            width: 44,
                                            height: 44,
                                            bgcolor: 'var(--color-primary)',
                                            color: 'var(--color-bg)',
                                            fontWeight: 800,
                                            fontSize: '1.05rem',
                                        }}
                                    >
                                        {avatarInitial}
                                    </Avatar>
                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '5px',
                                            }}
                                        >
                                            <Typography
                                                noWrap
                                                sx={{
                                                    fontWeight: 700,
                                                    fontSize: '1rem',
                                                    color: 'var(--color-text)',
                                                }}
                                            >
                                                {savedDisplayName || 'Feral Billu'}
                                            </Typography>
                                            <Typography
                                                component="span"
                                                sx={{
                                                    fontSize: '0.88rem',
                                                    color: 'var(--color-text-muted)',
                                                    lineHeight: 1,
                                                }}
                                            >
                                                ›
                                            </Typography>
                                        </Box>
                                        <Typography
                                            noWrap
                                            sx={{
                                                fontSize: '0.78rem',
                                                color: 'var(--color-text-muted)',
                                            }}
                                        >
                                            {currentUser?.email ||
                                                'Devices, data export & privacy'}
                                        </Typography>
                                    </Box>
                                </Box>

                                {isGuest ? (
                                    <PillButton
                                        variant="tint"
                                        size="sm"
                                        onClick={handleGoogleSignIn}
                                        disabled={isSigningIn}
                                    >
                                        {isSigningIn ? 'Connecting...' : 'Sign In'}
                                    </PillButton>
                                ) : (
                                    <PillButton
                                        variant="tint"
                                        size="sm"
                                        onClick={handleSignOut}
                                        disabled={isSigningOut}
                                    >
                                        {isSigningOut ? 'Signing out...' : 'Sign Out'}
                                    </PillButton>
                                )}
                            </Box>

                            <Divider sx={styles.rowDivider} />

                            <Box sx={{ ...styles.row, py: '10px' }}>
                                <Typography sx={{ ...styles.rowLabel, flexShrink: 0 }}>
                                    Display Name
                                </Typography>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        flex: 1,
                                        justifyContent: 'flex-end',
                                        minWidth: 0,
                                    }}
                                >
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
                                            maxWidth: canSaveName ? '72px' : '0px',
                                            ml: canSaveName ? '8px' : '0px',
                                            opacity: canSaveName ? 1 : 0,
                                            pointerEvents: canSaveName ? 'auto' : 'none',
                                            transition:
                                                'max-width 0.22s var(--ease-spring), opacity 0.18s ease, margin-left 0.22s var(--ease-spring)',
                                            flexShrink: 0,
                                        }}
                                    >
                                        <PillButton
                                            variant="tint"
                                            size="sm"
                                            onClick={handleSaveDisplayName}
                                            disabled={isSavingName || !canSaveName}
                                        >
                                            {isSavingName ? '...' : 'Save'}
                                        </PillButton>
                                    </Box>
                                </Box>
                            </Box>
                        </GlassPanel>
                    </Box>

                    {/* 2. SUBJECTS */}
                    <SubjectManager uid={uid} />

                    {/* 4. PREFERENCES */}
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
                                    label="Day Swipe"
                                    description="Swipe between days in Journal & Todo"
                                    checked={profile.preferences.globalSwipe}
                                    onChange={(next) => handlePreferenceToggle('globalSwipe', next)}
                                />
                            </Box>

                            <Divider sx={styles.rowDivider} />

                            <Box sx={styles.row}>
                                <Toggle
                                    label="Day Review"
                                    description="Show ‘How was Billu’s day today?’ in Journal"
                                    checked={profile.preferences.journalMoodPills}
                                    onChange={(next) =>
                                        handlePreferenceToggle('journalMoodPills', next)
                                    }
                                />
                            </Box>

                            <Divider sx={styles.rowDivider} />

                            <Box sx={styles.row}>
                                <Toggle
                                    label="Developer Panel"
                                    description="Widget inspector devtool"
                                    checked={Boolean(profile.preferences.devPanel)}
                                    onChange={(next) => handlePreferenceToggle('devPanel', next)}
                                />
                            </Box>
                        </GlassPanel>
                    </Box>
                </Box>

                <Box sx={styles.columnStack}>
                    {/* 3. APPEARANCE */}
                    <Box>
                        <Typography sx={styles.sectionCaption}>Appearance</Typography>
                        <GlassPanel sx={styles.groupPanel}>
                            {/* HORIZONTALLY SCROLLABLE PRESETS STRIP (Dark · Billu · Auto · Saved Themes) */}
                            <Box
                                className="billu-scroll-x"
                                sx={{
                                    px: '14px',
                                    py: '12px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                }}
                            >
                                <PillButton
                                    variant={activePreset === 'dark' && !matchingSavedTheme ? 'tint' : 'neutral'}
                                    size="sm"
                                    onClick={() => applyPreset('dark')}
                                >
                                    Dark
                                </PillButton>
                                <PillButton
                                    variant={activePreset === 'billu' && !matchingSavedTheme ? 'tint' : 'neutral'}
                                    size="sm"
                                    onClick={() => applyPreset('billu')}
                                >
                                    Billu
                                </PillButton>
                                <PillButton
                                    variant={activePreset === 'auto' && !matchingSavedTheme ? 'tint' : 'neutral'}
                                    size="sm"
                                    disabled={!bgImage}
                                    onClick={() => applyPreset('auto')}
                                >
                                    Auto
                                </PillButton>

                                {savedThemes.map((item) => {
                                    const isCurrent = matchingSavedTheme?.id === item.id;
                                    return (
                                        <PillButton
                                            key={item.id}
                                            variant={isCurrent ? 'tint' : 'neutral'}
                                            size="sm"
                                            onClick={() => applySavedTheme(item)}
                                        >
                                            <Box
                                                sx={{
                                                    width: 8,
                                                    height: 8,
                                                    borderRadius: '50%',
                                                    backgroundColor: item.primary,
                                                    flexShrink: 0,
                                                }}
                                            />
                                            {item.name}
                                        </PillButton>
                                    );
                                })}
                            </Box>

                            <Divider sx={styles.rowDivider} />

                            <Box
                                sx={{ ...styles.row, cursor: 'pointer' }}
                                onClick={() =>
                                    setColorPickerTarget({ key: 'primary', label: 'Accent Color' })
                                }
                            >
                                <Typography sx={styles.rowLabel}>Accent Color</Typography>
                                <Box
                                    sx={{
                                        ...styles.colorSwatchWrap,
                                        backgroundColor: theme.primary,
                                    }}
                                />
                            </Box>

                            <Divider sx={styles.rowDivider} />

                            <Box
                                sx={{ ...styles.row, cursor: 'pointer' }}
                                onClick={() =>
                                    setColorPickerTarget({ key: 'bg', label: 'Background Color' })
                                }
                            >
                                <Typography sx={styles.rowLabel}>Background</Typography>
                                <Box sx={{ ...styles.colorSwatchWrap, backgroundColor: theme.bg }} />
                            </Box>

                            <Divider sx={styles.rowDivider} />

                            <Box
                                sx={{ ...styles.row, cursor: 'pointer' }}
                                onClick={() =>
                                    setColorPickerTarget({ key: 'text', label: 'Text Color' })
                                }
                            >
                                <Typography sx={styles.rowLabel}>Text Color</Typography>
                                <Box
                                    sx={{ ...styles.colorSwatchWrap, backgroundColor: theme.text }}
                                />
                            </Box>

                            <Divider sx={styles.rowDivider} />

                            <Box sx={styles.row}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '10px',
                                        minWidth: 0,
                                    }}
                                >
                                    {bgImage && (
                                        <Box
                                            sx={{
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: 'var(--rad-sm, 10px)',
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

                                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleWallpaperChange}
                                        style={{ display: 'none' }}
                                    />
                                    <PillButton
                                        variant="tint"
                                        size="sm"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        {bgImage ? 'Change' : 'Choose'}
                                    </PillButton>
                                    {bgImage && (
                                        <PillButton
                                            variant="danger"
                                            size="sm"
                                            onClick={removeBgImage}
                                        >
                                            Clear
                                        </PillButton>
                                    )}
                                </Stack>
                            </Box>

                            {bgImage && (
                                <>
                                    <Divider sx={styles.rowDivider} />
                                    <Box sx={{ px: '16px', py: '12px' }}>
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                mb: 0.5,
                                            }}
                                        >
                                            <Typography sx={styles.rowLabel}>Frost Blur</Typography>
                                            <Typography
                                                sx={{
                                                    fontSize: '0.82rem',
                                                    fontWeight: 700,
                                                    color: 'var(--color-text-muted)',
                                                }}
                                            >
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

                            {/* WIDGET GAP SLIDER WITH REAL-TIME 2-WIDGET CLOSE-UP PREVIEW (saved in theme) */}
                            <Box sx={{ px: '16px', py: '12px' }}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: 1.5,
                                        mb: 0.75,
                                    }}
                                >
                                    <Typography sx={styles.rowLabel}>Widget Gap</Typography>

                                    {/* Live 4-side faded close-up of 2 frosted widgets showing exact gap */}
                                    <Box
                                        aria-label={`Widget gap preview ${widgetGapValue}px`}
                                        sx={{
                                            position: 'relative',
                                            width: '104px',
                                            height: '36px',
                                            overflow: 'hidden',
                                            display: 'flex',
                                            alignItems: 'stretch',
                                            justifyContent: 'center',
                                            gap: `${widgetGapValue}px`,
                                            flexShrink: 0,
                                            maskImage:
                                                'radial-gradient(ellipse 68% 72% at 50% 50%, black 46%, transparent 100%)',
                                            WebkitMaskImage:
                                                'radial-gradient(ellipse 68% 72% at 50% 50%, black 46%, transparent 100%)',
                                        }}
                                    >
                                        <Box
                                            sx={{
                                                flex: '0 0 56px',
                                                height: '44px',
                                                mt: '-4px',
                                                borderRadius: '10px',
                                                background:
                                                    'color-mix(in srgb, var(--glass-ink) 14%, var(--color-surface))',
                                                border: '1px solid color-mix(in srgb, var(--color-primary) 55%, var(--color-glass-white))',
                                            }}
                                        />
                                        <Box
                                            sx={{
                                                flex: '0 0 56px',
                                                height: '44px',
                                                mt: '-4px',
                                                borderRadius: '10px',
                                                background:
                                                    'color-mix(in srgb, var(--glass-ink) 14%, var(--color-surface))',
                                                border: '1px solid color-mix(in srgb, var(--color-primary) 55%, var(--color-glass-white))',
                                            }}
                                        />
                                    </Box>
                                </Box>
                                <Slider
                                    aria-label="Home widget gap"
                                    min={4}
                                    max={24}
                                    step={1}
                                    value={widgetGapValue}
                                    onChange={(_, val) => previewWidgetGap(val)}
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

                            <Divider sx={styles.rowDivider} />

                            {/* SINGLE UNIFIED SAVE THEME TRIGGER */}
                            <Box
                                sx={{
                                    px: '16px',
                                    py: '12px',
                                    display: 'flex',
                                    justifyContent: 'flex-end',
                                }}
                            >
                                <PillButton
                                    variant="tint"
                                    size="md"
                                    onClick={() => setIsThemesSheetOpen(true)}
                                    disabled={isSavingTheme}
                                >
                                    {isSavingTheme ? 'Saving...' : 'Save Theme'}
                                </PillButton>
                            </Box>
                        </GlassPanel>
                    </Box>
                </Box>
            </Box>

            <BilluFooter sx={{ pt: 1, pb: 2 }} />

            {/* ACCOUNT & DATA CONTROL SHEET */}
            <AccountControlSheet
                isOpen={isAccountSheetOpen}
                onClose={() => setIsAccountSheetOpen(false)}
                uid={uid}
                displayName={savedDisplayName}
                isGuest={isGuest}
                onSignIn={handleGoogleSignIn}
                onSignOut={handleSignOut}
                isAuthBusy={isSigningIn || isSigningOut}
            />

            {/* UNIFIED SAVE THEME SHEET (Colors + Frost Blur + Renameable Presets, Per-Device) */}
            <SystemModal
                isOpen={isThemesSheetOpen}
                onClose={() => {
                    setEditingThemeId(null);
                    setIsThemesSheetOpen(false);
                }}
                onConfirm={handleConfirmSaveThemeSheet}
                title="Save Theme"
                subtitle="Save your current palette (wallpaper is not saved!)"
                confirmText={themeNameDraft.trim() ? 'Save Preset' : 'Save Active'}
                cancelText="Close"
            >
                <Stack spacing={2}>
                    {/* Current palette + Frost Blur readout + GlassInput */}
                    <Stack spacing={1.1}>
                        <Box
                            sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 0.75,
                                px: 1.5,
                                py: 1.15,
                                borderRadius: 'var(--rad-inner, 14px)',
                                background:
                                    'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                            }}
                        >
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <Typography
                                    sx={{
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        color: 'var(--color-text-muted)',
                                    }}
                                >
                                    Current Palette
                                </Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.65 }}>
                                    {[theme.bg, theme.primary, theme.text].map((hex, i) => (
                                        <Box
                                            key={`cur-${i}`}
                                            sx={{
                                                width: 18,
                                                height: 18,
                                                borderRadius: '50%',
                                                background: hex,
                                                border: '1.5px solid var(--color-glass-white)',
                                            }}
                                        />
                                    ))}
                                </Box>
                            </Box>

                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <Typography
                                    sx={{
                                        fontSize: '0.78rem',
                                        fontWeight: 600,
                                        color: 'var(--color-text-muted)',
                                    }}
                                >
                                    Frost Blur
                                </Typography>
                                <Typography
                                    sx={{
                                        fontSize: '0.78rem',
                                        fontWeight: 700,
                                        color: 'var(--color-text)',
                                        fontVariantNumeric: 'tabular-nums',
                                    }}
                                >
                                    {frostValue}px
                                </Typography>
                            </Box>
                        </Box>

                        {matchingSavedTheme ? (
                            <Box
                                sx={{
                                    px: 1.5,
                                    py: 1,
                                    borderRadius: 'var(--rad-inner, 14px)',
                                    background:
                                        'color-mix(in srgb, var(--color-primary) 14%, transparent)',
                                    textAlign: 'center',
                                }}
                            >
                                <Typography
                                    sx={{
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        color: 'var(--color-primary)',
                                    }}
                                >
                                    Already saved as &ldquo;{matchingSavedTheme.name}&rdquo;
                                </Typography>
                            </Box>
                        ) : (
                            <GlassInput
                                name="billu-theme-label"
                                maxLength={28}
                                placeholder="Name current theme to save as preset..."
                                value={themeNameDraft}
                                onChange={(e) => setThemeNameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && themeNameDraft.trim()) {
                                        handleConfirmSaveThemeSheet();
                                    }
                                }}
                            />
                        )}
                    </Stack>

                    {/* Saved presets list with Edit & Delete */}
                    {savedThemes.length === 0 ? (
                        <Typography
                            sx={{
                                textAlign: 'center',
                                fontSize: '0.84rem',
                                color: 'var(--color-text-muted)',
                                py: 1.5,
                            }}
                        >
                            No saved presets yet. Enter a name above or tap Save Active for this
                            device.
                        </Typography>
                    ) : (
                        <Stack spacing={0.85}>
                            {savedThemes.map((item) => {
                                const isCurrent = matchingSavedTheme?.id === item.id;
                                const isEditing = editingThemeId === item.id;
                                return (
                                    <Box
                                        key={item.id}
                                        onClick={() => {
                                            if (isEditing) return;
                                            applySavedTheme(item);
                                            showToast(`Applied "${item.name}" on this device`, 'info');
                                            setIsThemesSheetOpen(false);
                                        }}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (!isEditing && (e.key === 'Enter' || e.key === ' ')) {
                                                applySavedTheme(item);
                                                setIsThemesSheetOpen(false);
                                            }
                                        }}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 1,
                                            px: 1.4,
                                            py: 1,
                                            borderRadius: 'var(--rad-inner, 14px)',
                                            cursor: isEditing ? 'default' : 'pointer',
                                            background: isCurrent
                                                ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                                                : 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                                            transition: 'background-color 0.2s var(--ease-spring)',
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
                                            <Box sx={{ display: 'flex', gap: 0.4, flexShrink: 0 }}>
                                                {[item.bg, item.primary, item.text].map((c, idx) => (
                                                    <Box
                                                        key={`${item.id}-${idx}`}
                                                        sx={{
                                                            width: 13,
                                                            height: 13,
                                                            borderRadius: '50%',
                                                            background: c,
                                                            border:
                                                                '1px solid var(--color-glass-white)',
                                                        }}
                                                    />
                                                ))}
                                            </Box>

                                            {isEditing ? (
                                                <Box
                                                    component="input"
                                                    type="search"
                                                    autoComplete="off"
                                                    autoCorrect="off"
                                                    spellCheck={false}
                                                    enterKeyHint="done"
                                                    data-lpignore="true"
                                                    data-1p-ignore="true"
                                                    data-form-type="other"
                                                    autoFocus
                                                    value={editingThemeName}
                                                    maxLength={28}
                                                    onClick={(e) => e.stopPropagation()}
                                                    onChange={(e) =>
                                                        setEditingThemeName(e.target.value)
                                                    }
                                                    onKeyDown={(e) => {
                                                        e.stopPropagation();
                                                        if (e.key === 'Enter') {
                                                            handleCommitRenameTheme(item.id);
                                                        } else if (e.key === 'Escape') {
                                                            setEditingThemeId(null);
                                                        }
                                                    }}
                                                    sx={{
                                                        flex: 1,
                                                        minWidth: 0,
                                                        background: 'transparent',
                                                        border: 'none',
                                                        borderBottom:
                                                            '1px solid var(--color-primary)',
                                                        outline: 'none',
                                                        color: 'var(--color-text)',
                                                        fontFamily: 'inherit',
                                                        fontSize: '0.86rem',
                                                        fontWeight: 700,
                                                        py: 0.25,
                                                    }}
                                                />
                                            ) : (
                                                <Box sx={{ minWidth: 0 }}>
                                                    <Typography
                                                        noWrap
                                                        sx={{
                                                            fontSize: '0.86rem',
                                                            fontWeight: 700,
                                                            color: isCurrent
                                                                ? 'var(--color-primary)'
                                                                : 'var(--color-text)',
                                                        }}
                                                    >
                                                        {item.name}
                                                    </Typography>
                                                    <Typography
                                                        sx={{
                                                            fontSize: '0.68rem',
                                                            color: 'var(--color-text-muted)',
                                                        }}
                                                    >
                                                        Blur {item.bgFrost ?? DEFAULT_THEME.bgFrost}
                                                        px
                                                    </Typography>
                                                </Box>
                                            )}
                                        </Box>

                                        <Box
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 0.6,
                                                flexShrink: 0,
                                            }}
                                        >
                                            {isEditing ? (
                                                <PillButton
                                                    variant="tint"
                                                    size="sm"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleCommitRenameTheme(item.id);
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
                                                        setEditingThemeId(item.id);
                                                        setEditingThemeName(item.name);
                                                    }}
                                                >
                                                    Edit
                                                </PillButton>
                                            )}
                                            <PillButton
                                                variant="danger"
                                                size="sm"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    deleteSavedTheme(item.id);
                                                }}
                                            >
                                                Delete
                                            </PillButton>
                                        </Box>
                                    </Box>
                                );
                            })}
                        </Stack>
                    )}
                </Stack>
            </SystemModal>

            {/* CUSTOM OPEN-SOURCE COLOR PICKER SHEET (react-colorful) */}
            <ColorPickerSheet
                isOpen={Boolean(colorPickerTarget)}
                onClose={() => setColorPickerTarget(null)}
                title={colorPickerTarget?.label || 'Pick Color'}
                value={colorPickerTarget ? theme[colorPickerTarget.key] : theme.primary}
                onChange={(hex) => {
                    if (colorPickerTarget) previewColor(colorPickerTarget.key, hex);
                }}
            />
        </Box>
    );
}
