// src/tabs/settings/AccountControlSheet.jsx
import { useEffect, useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SystemModal from '@modals/SystemModal';
import { PillButton } from '@ui/Button';
import BilluLogo from '@ui/BilluLogo';
import { useToast } from '@ui/Toast';
import { auth } from '@services/firebase';
import { subscribeToWidgetDoc } from '@services/widgetdb';
import { getCurrentDeviceInfo, registerCurrentDevice } from '@/utils/deviceInfo';
import { getTodayKey } from '@/utils/dates';

const DEVICES_KEY = 'devices';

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
    const [devices, setDevices] = useState([]);
    const [confirmWipe, setConfirmWipe] = useState(false);

    const currentUser = auth.currentUser;
    const currentDevice = getCurrentDeviceInfo();

    // Subscribe to deviceId-keyed Firestore map so all signed-in devices appear in real time
    useEffect(() => {
        if (!isOpen) return undefined;
        if (uid) registerCurrentDevice(uid);

        const unsub = subscribeToWidgetDoc(uid, DEVICES_KEY, { devicesMap: {} }, (data) => {
            const mapObj = data?.devicesMap && typeof data.devicesMap === 'object' ? data.devicesMap : {};
            const all = Object.values(mapObj).filter((d) => d && d.id);
            if (!all.some((d) => d.id === currentDevice.id)) {
                all.unshift(currentDevice);
            }
            all.sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
            setDevices(all.slice(0, 8));
        });
        return () => unsub?.();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, uid]);

    const handleDownloadData = () => {
        try {
            const localDump = {};
            for (let i = 0; i < localStorage.length; i += 1) {
                const k = localStorage.key(i);
                if (k && k.startsWith('billu_')) {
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
                account: {
                    displayName: displayName || 'Billu User',
                    email: currentUser?.email || null,
                    isGuest,
                    uid: uid || null,
                },
                devices,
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
            showToast('Backup downloaded', 'success');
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
            if (k && k.startsWith('billu_')) keys.push(k);
        }
        keys.forEach((k) => localStorage.removeItem(k));
        setConfirmWipe(false);
        showToast('All local app data wiped', 'info');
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
            subtitle="Manage your session, devices, and personal data"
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
                                {displayName || 'Billu User'}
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

                {/* Connected Devices */}
                <Stack spacing={0.85}>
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
                        Connected Devices ({devices.length})
                    </Typography>
                    {devices.map((dev) => {
                        const isThis = dev.id === currentDevice.id;
                        return (
                            <Box
                                key={dev.id}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 1,
                                    px: 1.5,
                                    py: 1.1,
                                    borderRadius: 'var(--rad-inner, 14px)',
                                    background: 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                                }}
                            >
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography
                                        noWrap
                                        sx={{
                                            fontSize: '0.84rem',
                                            fontWeight: 700,
                                            color: 'var(--color-text)',
                                        }}
                                    >
                                        {dev.label}
                                        {dev.isPwa ? ' · App' : ''}
                                    </Typography>
                                    <Typography
                                        sx={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}
                                    >
                                        {isThis ? 'Active now' : 'Signed in'}
                                    </Typography>
                                </Box>
                                {isThis && (
                                    <Typography
                                        sx={{
                                            fontSize: '0.7rem',
                                            fontWeight: 700,
                                            color: 'var(--color-primary)',
                                            px: 1,
                                            py: 0.3,
                                            borderRadius: 'var(--rad-pill)',
                                            background:
                                                'color-mix(in srgb, var(--color-primary) 16%, transparent)',
                                            flexShrink: 0,
                                        }}
                                    >
                                        This Device
                                    </Typography>
                                )}
                            </Box>
                        );
                    })}
                </Stack>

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

                {/* Subtle Billu Cat + Paw Brand Sign-off */}
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 1,
                        pt: 0.5,
                        opacity: 0.65,
                    }}
                >
                    <BilluLogo size={24} />
                    <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                        Billu&apos;s Diary · Private by design
                    </Typography>
                </Box>
            </Stack>
        </SystemModal>
    );
}
