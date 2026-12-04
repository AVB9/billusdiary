// src/tabs/settings/AccountControlSheet.jsx
import { useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SystemModal from '@modals/SystemModal';
import { PillButton } from '@ui/Button';
import { useToast } from '@ui/Toast';
import { auth } from '@services/firebase';
import { getTodayKey } from '@/utils/dates';

export default function AccountControlSheet({
    isOpen,
    onClose,
    uid,
    displayName,
    isGuest,
    onSignIn,
    onSignOut,
    isAuthBusy,
}) {
    const { showToast } = useToast();
    const [confirmWipe, setConfirmWipe] = useState(false);

    const currentUser = auth.currentUser;

    const isAppLocalKey = (k) =>
        Boolean(k) &&
        (k.startsWith('billu_') || k.startsWith('wordle_save_v1_') || k === 'userDisplayName');

    const handleDownloadData = () => {
        try {
            const localDump = {};
            for (let i = 0; i < localStorage.length; i += 1) {
                const k = localStorage.key(i);
                if (isAppLocalKey(k)) {
                    try {
                        localDump[k] = JSON.parse(localStorage.getItem(k));
                    } catch {
                        localDump[k] = localStorage.getItem(k);
                    }
                }
            }
            const payload = {
                exportedAt: new Date().toISOString(),
                app: "Billu's Diary",
                scope: 'local_device_storage',
                account: {
                    displayName: displayName || 'Feral Billu',
                    email: currentUser?.email || null,
                    isGuest,
                    uid: uid || null,
                },
                data: localDump,
            };
            const blob = new Blob([JSON.stringify(payload, null, 2)], {
                type: 'application/json',
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `billus-diary-backup-${getTodayKey()}.json`;
            a.click();
            URL.revokeObjectURL(url);
            showToast('Local device backup downloaded', 'success');
        } catch {
            showToast('Failed to export data', 'error');
        }
    };

    const handleClearLocalCache = () => {
        const keys = [];
        for (let i = 0; i < localStorage.length; i += 1) {
            const k = localStorage.key(i);
            if (k && k.startsWith('billu_widget_')) keys.push(k);
        }
        keys.forEach((k) => localStorage.removeItem(k));
        showToast('Local widget cache cleared', 'info');
    };

    const handleDeleteAllData = () => {
        if (!confirmWipe) {
            setConfirmWipe(true);
            return;
        }
        const keys = [];
        for (let i = 0; i < localStorage.length; i += 1) {
            const k = localStorage.key(i);
            if (isAppLocalKey(k)) keys.push(k);
        }
        keys.forEach((k) => localStorage.removeItem(k));
        setConfirmWipe(false);
        showToast(
            isGuest
                ? 'All local device data wiped'
                : 'Local device data wiped (cloud data unchanged)',
            'info'
        );
        onClose();
    };

    const avatarInitial = (displayName || 'B').trim().charAt(0).toUpperCase();

    return (
        <SystemModal
            isOpen={isOpen}
            onClose={() => {
                setConfirmWipe(false);
                onClose();
            }}
            onConfirm={() => {
                setConfirmWipe(false);
                onClose();
            }}
            title="Account & Data"
            subtitle="Manage your account and data"
            confirmText="Done"
            cancelText="Close"
        >
            <Stack spacing={2.25} sx={{ width: '100%' }}>
                {/* Profile Card */}
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1.5,
                        p: 1.5,
                        borderRadius: 'var(--rad-inner, 14px)',
                        background: 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                        <Avatar
                            sx={{
                                width: 42,
                                height: 42,
                                bgcolor: 'var(--color-primary)',
                                color: 'var(--color-bg)',
                                fontWeight: 800,
                                fontSize: '1rem',
                            }}
                        >
                            {avatarInitial}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography
                                noWrap
                                sx={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--color-text)' }}
                            >
                                {displayName || 'Feral Billu'}
                            </Typography>
                            <Typography
                                noWrap
                                sx={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}
                            >
                                {currentUser?.email || 'Guest Session'}
                            </Typography>
                        </Box>
                    </Box>

                    {isGuest ? (
                        <PillButton
                            variant="tint"
                            size="sm"
                            disabled={isAuthBusy}
                            onClick={onSignIn}
                        >
                            {isAuthBusy ? '...' : 'Sign In'}
                        </PillButton>
                    ) : (
                        <PillButton
                            variant="danger"
                            size="sm"
                            disabled={isAuthBusy}
                            onClick={onSignOut}
                        >
                            {isAuthBusy ? '...' : 'Sign Out'}
                        </PillButton>
                    )}
                </Box>

                {/* Data Controls */}
                <Stack spacing={1.1}>
                    <Typography
                        sx={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                            color: 'var(--color-text-muted)',
                            pl: 0.5,
                        }}
                    >
                        Data Controls
                    </Typography>

                    <Box sx={{ display: 'flex', gap: 1, width: '100%' }}>
                        <PillButton
                            variant="tint"
                            size="md"
                            fullWidth
                            onClick={handleDownloadData}
                        >
                            Download Data
                        </PillButton>
                        <PillButton
                            variant="neutral"
                            size="md"
                            fullWidth
                            onClick={handleClearLocalCache}
                        >
                            Clear Cache
                        </PillButton>
                    </Box>

                    <PillButton
                        variant="danger"
                        size="md"
                        fullWidth
                        onClick={handleDeleteAllData}
                        sx={{ minHeight: '38px' }}
                    >
                        {confirmWipe ? 'Tap Again to Permanently Wipe Data' : 'Delete All Data'}
                    </PillButton>
                </Stack>
            </Stack>
        </SystemModal>
    );
}
