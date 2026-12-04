// src/components/modals/SquadSheet.jsx
import { useCallback, useContext, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PillButton } from '@ui/Button';
import GlassInput from '@ui/GlassInput';
import SystemModal from '@modals/SystemModal';
import { UserDataContext } from '@/hooks/userDataContext';
import {
    createSquad,
    getSavedSquadCode,
    joinSquad,
    leaveSquad,
    normalizeSquadCode,
    subscribeToSquad,
    subscribeToSquadScores,
} from '@services/squaddb';

export default function SquadSheet({
    isOpen,
    onClose,
    widgetType,
    dateKey,
    onSquadChange,
}) {
    const { uid, profile } = useContext(UserDataContext);
    const displayName = profile?.displayName || profile?.name || 'Billu';

    const scopeKey = `${uid || 'guest'}::${widgetType}`;
    const [syncedScope, setSyncedScope] = useState(scopeKey);
    const [activeCode, setActiveCode] = useState(() => getSavedSquadCode(widgetType, uid));
    const [squad, setSquad] = useState(null);
    const [scores, setScores] = useState([]);
    const [tab, setTab] = useState('join'); // 'join' | 'create'
    const [codeInput, setCodeInput] = useState('');
    const [nameInput, setNameInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');

    if (syncedScope !== scopeKey) {
        setSyncedScope(scopeKey);
        setActiveCode(getSavedSquadCode(widgetType, uid));
        setSquad(null);
        setScores([]);
    }

    const notifyChange = useCallback(
        (nextCode) => {
            setActiveCode(nextCode);
            onSquadChange?.(nextCode);
        },
        [onSquadChange]
    );

    useEffect(() => {
        if (!isOpen || !activeCode || !uid) return undefined;
        const handleReadError = () => {
            notifyChange(null);
            setSquad(null);
            setScores([]);
        };
        const unsubRoom = subscribeToSquad(
            activeCode,
            (room) => {
                if (!room || !Array.isArray(room.memberUids) || !room.memberUids.includes(uid)) {
                    handleReadError();
                    return;
                }
                setSquad(room);
            },
            handleReadError
        );
        const unsubScores = subscribeToSquadScores(
            activeCode,
            dateKey,
            (list) => {
                setScores(list);
            },
            handleReadError
        );
        return () => {
            unsubRoom?.();
            unsubScores?.();
        };
    }, [isOpen, activeCode, dateKey, uid, notifyChange]);

    const visibleSquad = activeCode ? squad : null;
    const visibleScores = activeCode ? scores : [];

    const handleCreate = async () => {
        if (!uid) {
            setStatusMsg('Cloud sign-in is needed to create a squad.');
            return;
        }
        setBusy(true);
        setStatusMsg('');
        try {
            const res = await createSquad(uid, displayName, {
                name: nameInput.trim() || `${displayName}'s Squad`,
                widgetType,
            });
            setNameInput('');
            notifyChange(res.code);
        } catch (err) {
            setStatusMsg(err?.message || 'Could not create squad.');
        } finally {
            setBusy(false);
        }
    };

    const handleJoin = async () => {
        if (!uid) {
            setStatusMsg('Cloud sign-in is needed to join a squad.');
            return;
        }
        setBusy(true);
        setStatusMsg('');
        try {
            const res = await joinSquad(uid, displayName, codeInput, widgetType);
            setCodeInput('');
            notifyChange(res.code);
        } catch (err) {
            setStatusMsg(err?.message || 'Could not join squad.');
        } finally {
            setBusy(false);
        }
    };

    const handleLeave = async () => {
        if (!activeCode) return;
        setBusy(true);
        await leaveSquad(uid, activeCode, widgetType);
        notifyChange(null);
        setSquad(null);
        setScores([]);
        setBusy(false);
    };

    const handleCopyCode = async () => {
        if (!activeCode) return;
        try {
            await navigator.clipboard.writeText(activeCode);
            setStatusMsg(`Copied code ${activeCode}`);
            setTimeout(() => setStatusMsg(''), 1800);
        } catch {
            setStatusMsg(`Code: ${activeCode}`);
        }
    };

    const label = widgetType === 'wordle' ? 'Wordle Squad' : 'Trivia Squad';

    return (
        <SystemModal
            isOpen={isOpen}
            onClose={onClose}
            title={visibleSquad?.name || label}
            subtitle={
                activeCode
                    ? `Daily leaderboard · ${dateKey}`
                    : 'Share a 6-letter code to compare daily scores with friends'
            }
            onConfirm={
                activeCode
                    ? onClose
                    : tab === 'create'
                      ? handleCreate
                      : handleJoin
            }
            confirmText={
                activeCode
                    ? 'Done'
                    : busy
                      ? 'Working...'
                      : tab === 'create'
                        ? 'Create Squad'
                        : 'Join Squad'
            }
            cancelText="Close"
        >
            <Stack spacing={2}>
                {statusMsg && (
                    <Typography
                        sx={{
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                            textAlign: 'center',
                        }}
                    >
                        {statusMsg}
                    </Typography>
                )}

                {activeCode ? (
                    <>
                        {/* Invite Code Banner */}
                        <Box
                            onClick={handleCopyCode}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) =>
                                (e.key === 'Enter' || e.key === ' ') && handleCopyCode()
                            }
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                px: 1.75,
                                py: 1.25,
                                borderRadius: 'var(--rad-md)',
                                border: '1px solid var(--color-glass-border)',
                                background:
                                    'color-mix(in srgb, var(--color-primary) 14%, transparent)',
                                cursor: 'pointer',
                            }}
                        >
                            <Box>
                                <Typography
                                    sx={{
                                        fontSize: '0.68rem',
                                        fontWeight: 700,
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.06em',
                                        color: 'var(--color-text-muted)',
                                    }}
                                >
                                    Invite Code · {visibleSquad?.memberUids?.length || 1} member
                                    {(visibleSquad?.memberUids?.length || 1) === 1 ? '' : 's'}
                                </Typography>
                                <Typography
                                    sx={{
                                        fontSize: '1.35rem',
                                        fontWeight: 800,
                                        letterSpacing: '0.16em',
                                        color: 'var(--color-text)',
                                        fontVariantNumeric: 'tabular-nums',
                                    }}
                                >
                                    {activeCode}
                                </Typography>
                            </Box>
                            <Typography
                                sx={{
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    color: 'var(--color-primary)',
                                }}
                            >
                                Tap to copy
                            </Typography>
                        </Box>

                        {/* Today's Scores */}
                        <Stack spacing={0.85}>
                            <Typography
                                sx={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    letterSpacing: '0.06em',
                                    textTransform: 'uppercase',
                                    color: 'var(--color-text-muted)',
                                }}
                            >
                                Today&apos;s Board
                            </Typography>
                            {visibleScores.length === 0 ? (
                                <Typography
                                    sx={{
                                        fontSize: '0.84rem',
                                        color: 'var(--color-text-muted)',
                                        py: 1.25,
                                        textAlign: 'center',
                                    }}
                                >
                                    No scores posted yet today. Finish a game to post yours!
                                </Typography>
                            ) : (
                                visibleScores.map((entry, idx) => (
                                    <Box
                                        key={entry.uid}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            px: 1.5,
                                            py: 1,
                                            borderRadius: 'var(--rad-md)',
                                            border:
                                                entry.uid === uid
                                                    ? '1px solid var(--color-primary)'
                                                    : '1px solid var(--color-glass-border)',
                                            background:
                                                'color-mix(in srgb, var(--color-bg) 42%, transparent)',
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <Typography
                                                sx={{
                                                    fontSize: '0.82rem',
                                                    fontWeight: 800,
                                                    color: 'var(--color-primary)',
                                                    width: '20px',
                                                }}
                                            >
                                                #{idx + 1}
                                            </Typography>
                                            <Typography
                                                sx={{
                                                    fontSize: '0.88rem',
                                                    fontWeight: 700,
                                                    color: 'var(--color-text)',
                                                }}
                                            >
                                                {entry.displayName}
                                                {entry.uid === uid ? ' (You)' : ''}
                                            </Typography>
                                        </Box>
                                        <Typography
                                            sx={{
                                                fontSize: '0.82rem',
                                                fontWeight: 800,
                                                color: 'var(--color-text)',
                                                fontVariantNumeric: 'tabular-nums',
                                            }}
                                        >
                                            {widgetType === 'wordle'
                                                ? entry.status === 'won'
                                                    ? `${entry.attempts}/${entry.maxScore || 4}`
                                                    : entry.status === 'revealed'
                                                      ? 'Revealed'
                                                      : `X/${entry.maxScore || 4}`
                                                : `${entry.score}/${entry.maxScore || 10}`}
                                        </Typography>
                                    </Box>
                                ))
                            )}
                        </Stack>

                        <PillButton
                            variant="danger"
                            size="sm"
                            disabled={busy}
                            onClick={handleLeave}
                            sx={{ alignSelf: 'flex-start' }}
                        >
                            Leave Squad
                        </PillButton>
                    </>
                ) : (
                    <>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            {[
                                { id: 'join', label: 'Join by Code' },
                                { id: 'create', label: 'Create Squad' },
                            ].map((item) => (
                                <PillButton
                                    key={item.id}
                                    variant={tab === item.id ? 'tint' : 'neutral'}
                                    size="md"
                                    fullWidth
                                    onClick={() => {
                                        setTab(item.id);
                                        setStatusMsg('');
                                    }}
                                >
                                    {item.label}
                                </PillButton>
                            ))}
                        </Box>

                        {tab === 'join' ? (
                            <GlassInput
                                name="billu-squad-code"
                                enterKeyHint="go"
                                placeholder="Enter 6-character code (e.g. K7M9XP)"
                                value={codeInput}
                                onChange={(e) => setCodeInput(normalizeSquadCode(e.target.value))}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !busy) {
                                        e.preventDefault();
                                        handleJoin();
                                    }
                                }}
                                maxLength={6}
                                style={{ letterSpacing: '0.16em' }}
                            />
                        ) : (
                            <GlassInput
                                name="billu-squad-name"
                                placeholder="Squad name (e.g. Late Night Crew)"
                                value={nameInput}
                                onChange={(e) => setNameInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !busy) {
                                        e.preventDefault();
                                        handleCreate();
                                    }
                                }}
                                maxLength={32}
                                style={{ textAlign: 'left' }}
                            />
                        )}
                    </>
                )}
            </Stack>
        </SystemModal>
    );
}
