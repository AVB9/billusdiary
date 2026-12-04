// src/widgets/trivia/TriviaWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { PillButton } from '@ui/Button';
import GlassInput from '@ui/GlassInput';
import SystemModal from '@modals/SystemModal';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';
import {
    advanceLiveRound,
    createTriviaRoom,
    getSavedLiveRoomCode,
    joinTriviaRoom,
    leaveTriviaRoom,
    LIVE_ROUND_TIMER_MS,
    normalizeTriviaCode,
    setSavedLiveRoomCode,
    startTriviaMatch,
    submitLiveAnswer,
    subscribeToTriviaRoom,
} from '@services/triviadb';
import { fetchTriviaRound, judgeTriviaAnswer, TRIVIA_CATEGORIES } from './triviaBank';

const WIDGET_KEY = 'trivia';
const DEFAULT_DATA = { bestScore: 0, gamesPlayed: 0 };

// Smooth 60fps SVG circular fill countdown timer shown to remaining players when someone submits/skips
function CircularFillTimer({ deadlineMs, totalMs = LIVE_ROUND_TIMER_MS, size = 30 }) {
    const [remainingMs, setRemainingMs] = useState(() =>
        Math.max(0, (deadlineMs || 0) - Date.now())
    );

    useEffect(() => {
        if (!deadlineMs) return undefined;
        let rafId = 0;
        const tick = () => {
            const left = Math.max(0, deadlineMs - Date.now());
            setRemainingMs(left);
            if (left > 0) rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, [deadlineMs]);

    const progress = Math.max(0, Math.min(1, 1 - remainingMs / totalMs));
    const secs = Math.ceil(remainingMs / 1000);
    const strokeWidth = 3;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - progress);

    return (
        <Box
            aria-label={`${secs} seconds left`}
            sx={{
                position: 'relative',
                width: size,
                height: size,
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="color-mix(in srgb, var(--color-primary) 12%, transparent)"
                    stroke="color-mix(in srgb, var(--glass-ink) 16%, transparent)"
                    strokeWidth={strokeWidth}
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="var(--color-primary)"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
            </svg>
            <Typography
                sx={{
                    position: 'absolute',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: 'var(--color-primary)',
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1,
                }}
            >
                {secs}
            </Typography>
        </Box>
    );
}

export default function TriviaWidget() {
    const { uid, profile } = useContext(UserDataContext);
    const displayName = profile?.displayName || profile?.name || 'Billu';

    const [stats, setStats] = useState(DEFAULT_DATA);
    const [selectedCategory, setSelectedCategory] = useState('any');

    // Solo state
    const [soloPhase, setSoloPhase] = useState('lobby'); // lobby | loading | playing | summary
    const [soloQuestions, setSoloQuestions] = useState([]);
    const [soloSource, setSoloSource] = useState('offline');
    const [soloIndex, setSoloIndex] = useState(0);
    const [soloScore, setSoloScore] = useState(0);
    const [soloFeedback, setSoloFeedback] = useState(null);

    // Live multiplayer room state
    const [roomCode, setRoomCode] = useState(() => getSavedLiveRoomCode(uid));
    const [liveRoom, setLiveRoom] = useState(null);
    const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
    const [roomModalTab, setRoomModalTab] = useState('create'); // create | join
    const [joinCodeInput, setJoinCodeInput] = useState('');
    const [roomBusy, setRoomBusy] = useState(false);
    const [roomError, setRoomError] = useState('');
    const [startingLive, setStartingLive] = useState(false);

    // Shared persistent input state (never unmounted during play so mobile keyboard stays up)
    const [answerInput, setAnswerInput] = useState('');
    const [toast, setToast] = useState('');
    const inputRef = useRef(null);
    const soloTimerRef = useRef(null);
    const liveAdvanceTimerRef = useRef(null);

    const showToast = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1600);
    }, []);

    // Personal stats subscription
    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            if (next && typeof next.bestScore === 'number') {
                setStats({
                    bestScore: next.bestScore,
                    gamesPlayed: next.gamesPlayed || 0,
                });
            }
        });
        return () => unsub?.();
    }, [uid]);

    const lastLiveIndexRef = useRef(-1);
    const soloReqIdRef = useRef(0);
    const [syncedUid, setSyncedUid] = useState(uid);
    const [localDeadlineState, setLocalDeadlineState] = useState({ key: null, deadlineMs: null });

    if (syncedUid !== uid) {
        setSyncedUid(uid);
        setRoomCode(getSavedLiveRoomCode(uid));
        setLiveRoom(null);
        setLocalDeadlineState({ key: null, deadlineMs: null });
    }

    // Live room real-time subscription (gated on authenticated uid + clears stale/unauthorized codes on error)
    useEffect(() => {
        if (!roomCode || !uid) return undefined;
        const unsub = subscribeToTriviaRoom(
            roomCode,
            (roomData) => {
                if (!roomData) {
                    setSavedLiveRoomCode(null, uid);
                    setRoomCode(null);
                    setLiveRoom(null);
                    setLocalDeadlineState({ key: null, deadlineMs: null });
                    lastLiveIndexRef.current = -1;
                    return;
                }
                if (
                    roomData.status === 'playing' &&
                    roomData.currentIndex !== lastLiveIndexRef.current
                ) {
                    lastLiveIndexRef.current = roomData.currentIndex;
                    setAnswerInput('');
                }
                if (roomData.status === 'playing' && roomData.round?.deadlineMs) {
                    const triggerKey = `${roomCode}:${roomData.currentIndex}:${roomData.round.deadlineMs}`;
                    setLocalDeadlineState((prev) =>
                        prev.key === triggerKey
                            ? prev
                            : { key: triggerKey, deadlineMs: Date.now() + LIVE_ROUND_TIMER_MS }
                    );
                } else {
                    setLocalDeadlineState({ key: null, deadlineMs: null });
                }
                setLiveRoom(roomData);
            },
            () => {
                setSavedLiveRoomCode(null, uid);
                setRoomCode(null);
                setLiveRoom(null);
                setLocalDeadlineState({ key: null, deadlineMs: null });
                lastLiveIndexRef.current = -1;
            }
        );
        return () => unsub?.();
    }, [roomCode, uid]);

    useEffect(
        () => () => {
            if (soloTimerRef.current) clearTimeout(soloTimerRef.current);
            if (liveAdvanceTimerRef.current) clearTimeout(liveAdvanceTimerRef.current);
        },
        []
    );

    const isLiveMode = Boolean(roomCode && liveRoom);
    const livePlayers = useMemo(() => {
        if (!liveRoom?.players) return [];
        return Object.entries(liveRoom.players)
            .map(([pUid, info]) => ({ uid: pUid, ...info }))
            .sort((a, b) => (b.score || 0) - (a.score || 0));
    }, [liveRoom]);

    const liveRound = liveRoom?.round || null;
    const myLiveSubmission = uid && liveRound?.submissions ? liveRound.submissions[uid] : null;
    const liveCurrentQ =
        isLiveMode && liveRoom.status === 'playing'
            ? liveRoom.questions?.[liveRoom.currentIndex] || null
            : null;
    const liveMemberCount = Math.max(1, liveRoom?.memberUids?.length || livePlayers.length || 1);
    const liveSubmittedCount = (() => {
        if (!liveRound?.submissions) return 0;
        const activeMembers = new Set(liveRoom?.memberUids || []);
        if (activeMembers.size === 0) return Object.keys(liveRound.submissions).length;
        return Object.keys(liveRound.submissions).filter((id) => activeMembers.has(id)).length;
    })();
    const allLiveSubmitted =
        isLiveMode && liveRoom.status === 'playing' && liveSubmittedCount >= liveMemberCount;

    const deadlineTriggerKey =
        isLiveMode && liveRoom.status === 'playing' && liveRound?.deadlineMs
            ? `${roomCode}:${liveRoom.currentIndex}:${liveRound.deadlineMs}`
            : null;
    const effectiveDeadlineMs =
        localDeadlineState.key === deadlineTriggerKey ? localDeadlineState.deadlineMs : null;

    // Preserve focus whenever live question advances so mobile keyboard stays up
    const currentLiveIndex = liveRoom?.currentIndex ?? -1;
    useEffect(() => {
        if (isLiveMode && liveRoom.status === 'playing') {
            inputRef.current?.focus({ preventScroll: true });
        }
    }, [isLiveMode, liveRoom?.status, currentLiveIndex]);

    // Auto-advance live round when everyone has submitted OR when the local 8-second timer expires
    useEffect(() => {
        if (liveAdvanceTimerRef.current) clearTimeout(liveAdvanceTimerRef.current);
        if (!isLiveMode || liveRoom.status !== 'playing' || !effectiveDeadlineMs) {
            return undefined;
        }
        const expectedIdx = liveRoom.currentIndex;
        const delayMs = allLiveSubmitted
            ? 1100
            : Math.max(0, effectiveDeadlineMs - Date.now()) + 250;

        liveAdvanceTimerRef.current = setTimeout(() => {
            advanceLiveRound(roomCode, expectedIdx).catch(() => {});
        }, delayMs);

        return () => {
            if (liveAdvanceTimerRef.current) clearTimeout(liveAdvanceTimerRef.current);
        };
    }, [isLiveMode, liveRoom?.status, liveRoom?.currentIndex, effectiveDeadlineMs, allLiveSubmitted, roomCode]);

    // =========================================================================
    // SOLO ACTIONS
    // =========================================================================
    const startSoloRound = useCallback(async () => {
        if (soloTimerRef.current) clearTimeout(soloTimerRef.current);
        const reqId = ++soloReqIdRef.current;
        setSoloPhase('loading');
        setSoloFeedback(null);
        setAnswerInput('');
        setSoloIndex(0);
        setSoloScore(0);

        const round = await fetchTriviaRound(10, selectedCategory);
        if (reqId !== soloReqIdRef.current) return;
        setSoloQuestions(round.questions);
        setSoloSource(round.source);
        setSoloPhase('playing');
        requestAnimationFrame(() => {
            inputRef.current?.focus({ preventScroll: true });
        });
    }, [selectedCategory]);

    const finishSoloRound = useCallback(
        (finalScore) => {
            setSoloPhase('summary');
            const nextStats = {
                bestScore: Math.max(stats.bestScore, finalScore),
                gamesPlayed: (stats.gamesPlayed || 0) + 1,
            };
            setStats(nextStats);
            saveWidgetDoc(uid, WIDGET_KEY, nextStats).catch(() => {});
        },
        [stats, uid]
    );

    const handleSoloSubmit = (skip = false) => {
        if (soloFeedback || !soloQuestions[soloIndex]) return;
        const currentQ = soloQuestions[soloIndex];
        const isCorrect = !skip && judgeTriviaAnswer(answerInput, currentQ);
        const nextScore = isCorrect ? soloScore + 1 : soloScore;
        if (isCorrect) setSoloScore(nextScore);

        // Keep input mounted & focused so mobile keyboard NEVER slides down between questions
        setAnswerInput('');
        inputRef.current?.focus({ preventScroll: true });
        setSoloFeedback({ ok: isCorrect, skipped: skip, correct: currentQ.answer });

        soloTimerRef.current = setTimeout(() => {
            setSoloFeedback(null);
            if (soloIndex + 1 >= soloQuestions.length) {
                finishSoloRound(nextScore);
            } else {
                setSoloIndex((i) => i + 1);
                inputRef.current?.focus({ preventScroll: true });
            }
        }, 1100);
    };

    // =========================================================================
    // LIVE MULTIPLAYER ACTIONS
    // =========================================================================
    const handleCreateLiveRoom = async () => {
        setRoomBusy(true);
        setRoomError('');
        try {
            const code = await createTriviaRoom(uid, displayName, selectedCategory);
            setRoomCode(code);
            setIsRoomModalOpen(false);
            showToast(`Room ${code} created`);
        } catch (err) {
            setRoomError(err?.message || 'Could not create room.');
        } finally {
            setRoomBusy(false);
        }
    };

    const handleJoinLiveRoom = async () => {
        setRoomBusy(true);
        setRoomError('');
        try {
            const code = await joinTriviaRoom(uid, displayName, joinCodeInput);
            setJoinCodeInput('');
            setRoomCode(code);
            setIsRoomModalOpen(false);
            showToast(`Joined ${code}`);
        } catch (err) {
            setRoomError(err?.message || 'Could not join room.');
        } finally {
            setRoomBusy(false);
        }
    };

    const handleStartLiveMatch = async () => {
        if (!roomCode || startingLive) return;
        setStartingLive(true);
        try {
            const round = await fetchTriviaRound(10, selectedCategory);
            await startTriviaMatch(roomCode, round.questions, selectedCategory);
        } catch {
            showToast('Could not start match');
        } finally {
            setStartingLive(false);
        }
    };

    const handleLiveSubmit = (skip = false) => {
        if (!liveCurrentQ || myLiveSubmission || !uid || !roomCode) return;
        const guess = answerInput;
        const isCorrect = !skip && judgeTriviaAnswer(guess, liveCurrentQ);

        // Immediately clear & keep focus inside user gesture so keyboard stays open
        setAnswerInput('');
        inputRef.current?.focus({ preventScroll: true });

        submitLiveAnswer(roomCode, uid, {
            expectedIndex: liveRoom.currentIndex,
            answer: guess,
            skipped: skip,
            correct: isCorrect,
        }).catch(() => {});
    };

    const handleLeaveLiveRoom = async () => {
        const activeCode = roomCode;
        setRoomCode(null);
        setLiveRoom(null);
        await leaveTriviaRoom(uid, activeCode);
    };

    const handleCopyRoomCode = async () => {
        if (!roomCode) return;
        try {
            await navigator.clipboard.writeText(roomCode);
            showToast(`Copied ${roomCode}`);
        } catch {
            showToast(`Code: ${roomCode}`);
        }
    };

    const activeCategoryLabel =
        TRIVIA_CATEGORIES.find((c) => c.id === selectedCategory)?.label || 'All';

    // Determine unified active view
    const isPlayingSolo = !isLiveMode && soloPhase === 'playing' && Boolean(soloQuestions[soloIndex]);
    const isPlayingLive = isLiveMode && liveRoom.status === 'playing' && Boolean(liveCurrentQ);
    const isPlaying = isPlayingSolo || isPlayingLive;

    const activeQuestion = isPlayingLive ? liveCurrentQ : soloQuestions[soloIndex];
    const activeQIndex = isPlayingLive ? liveRoom.currentIndex : soloIndex;
    const activeQTotal = isPlayingLive ? liveRoom.questions.length : soloQuestions.length;
    const activeScore = isPlayingLive ? liveRoom.players?.[uid]?.score || 0 : soloScore;

    const inputLocked = isPlayingLive ? Boolean(myLiveSubmission) : Boolean(soloFeedback);

    // Inline feedback / waiting banner rendered ABOVE the persistent input bar
    const statusBanner = useMemo(() => {
        if (isPlayingSolo && soloFeedback) {
            return {
                ok: soloFeedback.ok,
                text: soloFeedback.ok
                    ? `Correct! (${soloFeedback.correct})`
                    : `Answer: ${soloFeedback.correct}`,
            };
        }
        if (isPlayingLive && myLiveSubmission) {
            const resultText = myLiveSubmission.correct
                ? `Correct! (${liveCurrentQ?.answer})`
                : myLiveSubmission.skipped
                  ? `Skipped · ${liveCurrentQ?.answer}`
                  : `Answer: ${liveCurrentQ?.answer}`;
            const waitText = allLiveSubmitted
                ? 'Next question...'
                : `Waiting (${liveSubmittedCount}/${liveMemberCount})`;
            return {
                ok: myLiveSubmission.correct,
                text: `${resultText} · ${waitText}`,
            };
        }
        return null;
    }, [
        isPlayingSolo,
        soloFeedback,
        isPlayingLive,
        myLiveSubmission,
        liveCurrentQ,
        allLiveSubmitted,
        liveSubmittedCount,
        liveMemberCount,
    ]);

    return (
        <>
            <WidgetBase toastMessage={toast}>
                {/* 1. LIVE ROOM LOBBY */}
                {isLiveMode && liveRoom.status === 'lobby' && (
                    <Box
                        sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 1,
                            px: 0.5,
                            py: 0.25,
                        }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                            <PillButton variant="tint" size="sm" onClick={handleCopyRoomCode}>
                                Room {roomCode} · Copy
                            </PillButton>
                            <PillButton variant="neutral" size="sm" onClick={handleLeaveLiveRoom}>
                                Leave
                            </PillButton>
                        </Box>

                        <Box sx={{ textAlign: 'center', my: 'auto' }}>
                            <Typography
                                sx={{
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    letterSpacing: '0.08em',
                                    textTransform: 'uppercase',
                                    color: 'var(--color-primary)',
                                    mb: 0.6,
                                }}
                            >
                                Live Trivia · {livePlayers.length}{' '}
                                {livePlayers.length === 1 ? 'Player' : 'Players'}
                            </Typography>
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    justifyContent: 'center',
                                    gap: 0.6,
                                }}
                            >
                                {livePlayers.map((p) => (
                                    <Box
                                        key={p.uid}
                                        sx={{
                                            px: 1.2,
                                            py: 0.4,
                                            borderRadius: 'var(--rad-control, 12px)',
                                            background:
                                                p.uid === uid
                                                    ? 'color-mix(in srgb, var(--color-primary) 18%, transparent)'
                                                    : 'color-mix(in srgb, var(--glass-ink) 8%, transparent)',
                                            color:
                                                p.uid === uid
                                                    ? 'var(--color-primary)'
                                                    : 'var(--color-text)',
                                            fontSize: '0.76rem',
                                            fontWeight: 700,
                                        }}
                                    >
                                        {p.displayName}
                                        {p.uid === liveRoom.hostUid ? ' · Host' : ''}
                                    </Box>
                                ))}
                            </Box>
                        </Box>

                        {liveRoom.hostUid === uid ? (
                            <Stack spacing={0.85}>
                                <Box
                                    className="billu-scroll-x"
                                    sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}
                                >
                                    {TRIVIA_CATEGORIES.map((cat) => (
                                        <PillButton
                                            key={cat.id}
                                            variant={selectedCategory === cat.id ? 'tint' : 'neutral'}
                                            size="sm"
                                            onClick={() => setSelectedCategory(cat.id)}
                                        >
                                            {cat.label}
                                        </PillButton>
                                    ))}
                                </Box>
                                <PillButton
                                    variant="solid"
                                    size="md"
                                    fullWidth
                                    disabled={startingLive}
                                    onClick={handleStartLiveMatch}
                                >
                                    {startingLive
                                        ? 'Loading questions...'
                                        : `Start Live Match (${activeCategoryLabel})`}
                                </PillButton>
                            </Stack>
                        ) : (
                            <Typography
                                sx={{
                                    textAlign: 'center',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    color: 'var(--color-text-muted)',
                                    pb: 0.5,
                                }}
                            >
                                Waiting for host to start...
                            </Typography>
                        )}
                    </Box>
                )}

                {/* 2. SOLO LOBBY (Category selector + Solo & Live Room buttons) */}
                {!isLiveMode && soloPhase === 'lobby' && (
                    <Box
                        sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 1,
                            py: 0.25,
                        }}
                    >
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                px: 0.5,
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: '0.68rem',
                                    fontWeight: 800,
                                    letterSpacing: '0.09em',
                                    textTransform: 'uppercase',
                                    color: 'var(--color-primary)',
                                }}
                            >
                                Trivia
                            </Typography>
                            <Typography
                                sx={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: 'var(--color-text-muted)',
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                Best {stats.bestScore}/10 · {stats.gamesPlayed} played
                            </Typography>
                        </Box>

                        <Box sx={{ textAlign: 'center', px: 0.75, my: 'auto' }}>
                            <Typography
                                sx={{
                                    fontSize: '1.14rem',
                                    fontWeight: 800,
                                    color: 'var(--color-text)',
                                    lineHeight: 1.15,
                                }}
                            >
                                Fast 1–2 word trivia
                            </Typography>
                            <Typography
                                sx={{
                                    fontSize: '0.74rem',
                                    color: 'var(--color-text-muted)',
                                    mt: 0.35,
                                }}
                            >
                                Pick a category and play solo or live with friends
                            </Typography>
                        </Box>

                        <Stack spacing={1}>
                            <Box
                                className="billu-scroll-x"
                                sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}
                            >
                                {TRIVIA_CATEGORIES.map((cat) => (
                                    <PillButton
                                        key={cat.id}
                                        variant={selectedCategory === cat.id ? 'tint' : 'neutral'}
                                        size="sm"
                                        onClick={() => setSelectedCategory(cat.id)}
                                    >
                                        {cat.label}
                                    </PillButton>
                                ))}
                            </Box>

                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.85 }}>
                                <PillButton variant="solid" size="md" onClick={startSoloRound}>
                                    Play Solo
                                </PillButton>
                                <PillButton
                                    variant="tint"
                                    size="md"
                                    onClick={() => {
                                        setRoomError('');
                                        setIsRoomModalOpen(true);
                                    }}
                                >
                                    Live Room
                                </PillButton>
                            </Box>
                        </Stack>
                    </Box>
                )}

                {/* 3. LOADING */}
                {!isLiveMode && soloPhase === 'loading' && (
                    <Box
                        sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '0.84rem',
                                fontWeight: 700,
                                color: 'var(--color-text-muted)',
                            }}
                        >
                            Loading {activeCategoryLabel} questions...
                        </Typography>
                    </Box>
                )}

                {/* 4. PLAYING (Solo & Live — persistent input keeps keyboard ALWAYS up) */}
                {isPlaying && activeQuestion && (
                    <Box
                        sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 0.85,
                            px: 0.5,
                            py: 0.2,
                        }}
                    >
                        {/* Header meta strip + Live circular fill timer */}
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 1,
                                flexShrink: 0,
                                minHeight: '30px',
                            }}
                        >
                            <Typography
                                noWrap
                                sx={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    color: 'var(--color-primary)',
                                }}
                            >
                                {activeQuestion.category}
                            </Typography>

                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.85, flexShrink: 0 }}>
                                {isPlayingLive && effectiveDeadlineMs && !allLiveSubmitted && (
                                    <CircularFillTimer
                                        deadlineMs={effectiveDeadlineMs}
                                        totalMs={LIVE_ROUND_TIMER_MS}
                                    />
                                )}
                                <Typography
                                    sx={{
                                        fontSize: '0.74rem',
                                        fontWeight: 700,
                                        color: 'var(--color-text-muted)',
                                        fontVariantNumeric: 'tabular-nums',
                                    }}
                                >
                                    Q {activeQIndex + 1}/{activeQTotal} · {activeScore}
                                </Typography>
                                {isPlayingLive && (
                                    <PillButton
                                        variant="neutral"
                                        size="sm"
                                        onClick={handleLeaveLiveRoom}
                                        sx={{ height: '24px', px: '9px', fontSize: '0.68rem' }}
                                    >
                                        Leave
                                    </PillButton>
                                )}
                            </Box>
                        </Box>

                        {/* Question text */}
                        <Typography
                            sx={{
                                fontSize: '0.94rem',
                                fontWeight: 700,
                                color: 'var(--color-text)',
                                lineHeight: 1.38,
                                my: 'auto',
                                overflowY: 'auto',
                            }}
                        >
                            {activeQuestion.question}
                        </Typography>

                        {/* Non-destructive feedback/waiting strip (keeps input mounted below) */}
                        {statusBanner && (
                            <Box
                                sx={{
                                    px: 1.25,
                                    py: 0.55,
                                    borderRadius: 'var(--rad-control, 12px)',
                                    background: statusBanner.ok
                                        ? 'color-mix(in srgb, var(--color-success, #1fcc61) 20%, transparent)'
                                        : 'color-mix(in srgb, var(--color-primary) 16%, transparent)',
                                    color: 'var(--color-text)',
                                    fontSize: '0.76rem',
                                    fontWeight: 700,
                                    textAlign: 'center',
                                    flexShrink: 0,
                                }}
                            >
                                {statusBanner.text}
                            </Box>
                        )}

                        {/* PERSISTENT INPUT BAR (never unmounts during play so mobile keyboard stays up) */}
                        <Box
                            component="form"
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (inputLocked) return;
                                if (isPlayingLive) handleLiveSubmit(false);
                                else handleSoloSubmit(false);
                            }}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 0.65,
                                flexShrink: 0,
                            }}
                        >
                            <Box
                                ref={inputRef}
                                component="input"
                                type="search"
                                autoComplete="off"
                                autoCorrect="off"
                                spellCheck={false}
                                enterKeyHint="send"
                                data-lpignore="true"
                                data-1p-ignore="true"
                                data-form-type="other"
                                readOnly={inputLocked}
                                value={answerInput}
                                onChange={(e) => {
                                    if (!inputLocked) setAnswerInput(e.target.value);
                                }}
                                placeholder={
                                    inputLocked
                                        ? isPlayingLive
                                            ? 'Waiting for next question...'
                                            : 'Next question...'
                                        : 'Type answer...'
                                }
                                aria-label="Trivia answer"
                                sx={{
                                    flex: 1,
                                    minWidth: 0,
                                    height: '36px',
                                    px: 1.35,
                                    borderRadius: 'var(--rad-control, 12px)',
                                    border: '1px solid var(--color-glass-border)',
                                    background:
                                        'color-mix(in srgb, var(--color-bg) 52%, transparent)',
                                    color: 'var(--color-text)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.84rem',
                                    fontWeight: 600,
                                    outline: 'none',
                                    opacity: inputLocked ? 0.6 : 1,
                                    '&:focus': {
                                        borderColor:
                                            'color-mix(in srgb, var(--color-primary) 65%, var(--color-glass-border))',
                                    },
                                }}
                            />
                            <PillButton
                                type="submit"
                                variant="solid"
                                size="sm"
                                disabled={inputLocked || !answerInput.trim()}
                                onMouseDown={(e) => e.preventDefault()}
                                onPointerDown={(e) => e.preventDefault()}
                                sx={{ height: '36px' }}
                            >
                                Go
                            </PillButton>
                            <PillButton
                                variant="neutral"
                                size="sm"
                                disabled={inputLocked}
                                onMouseDown={(e) => e.preventDefault()}
                                onPointerDown={(e) => e.preventDefault()}
                                onClick={() => {
                                    if (isPlayingLive) handleLiveSubmit(true);
                                    else handleSoloSubmit(true);
                                }}
                                sx={{ height: '36px' }}
                            >
                                Skip
                            </PillButton>
                        </Box>
                    </Box>
                )}

                {/* 5. SOLO SUMMARY */}
                {!isLiveMode && soloPhase === 'summary' && (
                    <Box
                        sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 1,
                            textAlign: 'center',
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '2.2rem',
                                fontWeight: 800,
                                lineHeight: 1,
                                color: 'var(--color-primary)',
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {soloScore}/{soloQuestions.length}
                        </Typography>
                        <Typography
                            sx={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-text)' }}
                        >
                            {soloScore >= 8
                                ? 'Sharp mind!'
                                : soloScore >= 5
                                  ? 'Solid run!'
                                  : 'Good warm-up!'}
                        </Typography>
                        <Typography sx={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                            {activeCategoryLabel} · Best {stats.bestScore}/10 ·{' '}
                            {soloSource === 'online' ? 'Live deck' : 'Offline deck'}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.85, mt: 0.4 }}>
                            <PillButton variant="solid" size="md" onClick={startSoloRound}>
                                Play Again
                            </PillButton>
                            <PillButton
                                variant="neutral"
                                size="md"
                                onClick={() => setSoloPhase('lobby')}
                            >
                                Categories
                            </PillButton>
                        </Box>
                    </Box>
                )}

                {/* 6. LIVE ROOM PODIUM / FINISHED */}
                {isLiveMode && liveRoom.status === 'finished' && (
                    <Box
                        sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 1,
                            px: 0.5,
                            py: 0.25,
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                letterSpacing: '0.09em',
                                textTransform: 'uppercase',
                                color: 'var(--color-primary)',
                                textAlign: 'center',
                            }}
                        >
                            Live Results · Room {roomCode}
                        </Typography>

                        <Stack spacing={0.6} className="billu-scroll" sx={{ flex: 1, minHeight: 0 }}>
                            {livePlayers.map((p, idx) => (
                                <Box
                                    key={p.uid}
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        px: 1.25,
                                        py: 0.7,
                                        borderRadius: 'var(--rad-control, 12px)',
                                        background:
                                            p.uid === uid
                                                ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                                                : 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.85, minWidth: 0 }}>
                                        <Typography
                                            sx={{
                                                fontSize: '0.78rem',
                                                fontWeight: 800,
                                                color: 'var(--color-primary)',
                                                width: '20px',
                                            }}
                                        >
                                            #{idx + 1}
                                        </Typography>
                                        <Typography
                                            noWrap
                                            sx={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text)' }}
                                        >
                                            {p.displayName}
                                            {p.uid === uid ? ' (You)' : ''}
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
                                        {p.score || 0}/{liveRoom.questions?.length || 10}
                                    </Typography>
                                </Box>
                            ))}
                        </Stack>

                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.85 }}>
                            {liveRoom.hostUid === uid && (
                                <PillButton
                                    variant="solid"
                                    size="md"
                                    disabled={startingLive}
                                    onClick={handleStartLiveMatch}
                                >
                                    {startingLive ? 'Starting...' : 'Play Again'}
                                </PillButton>
                            )}
                            <PillButton variant="neutral" size="md" onClick={handleLeaveLiveRoom}>
                                Leave Room
                            </PillButton>
                        </Box>
                    </Box>
                )}
            </WidgetBase>

            {/* LIVE ROOM CREATE / JOIN SHEET */}
            <SystemModal
                isOpen={isRoomModalOpen}
                onClose={() => setIsRoomModalOpen(false)}
                title="Live Trivia Room"
                subtitle="Play in real time — first submission starts an 8s countdown for everyone else"
                onConfirm={roomModalTab === 'create' ? handleCreateLiveRoom : handleJoinLiveRoom}
                confirmText={
                    roomBusy
                        ? 'Working...'
                        : roomModalTab === 'create'
                          ? 'Create Room'
                          : 'Join Room'
                }
                cancelText="Close"
            >
                <Stack spacing={2}>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <PillButton
                            variant={roomModalTab === 'create' ? 'tint' : 'neutral'}
                            size="md"
                            fullWidth
                            onClick={() => {
                                setRoomModalTab('create');
                                setRoomError('');
                            }}
                        >
                            Create Room
                        </PillButton>
                        <PillButton
                            variant={roomModalTab === 'join' ? 'tint' : 'neutral'}
                            size="md"
                            fullWidth
                            onClick={() => {
                                setRoomModalTab('join');
                                setRoomError('');
                            }}
                        >
                            Join by Code
                        </PillButton>
                    </Box>

                    {roomError && (
                        <Typography
                            sx={{
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: 'var(--color-danger)',
                                textAlign: 'center',
                            }}
                        >
                            {roomError}
                        </Typography>
                    )}

                    {roomModalTab === 'create' ? (
                        <Typography
                            sx={{
                                fontSize: '0.84rem',
                                color: 'var(--color-text-muted)',
                                textAlign: 'center',
                                px: 1,
                            }}
                        >
                            Creates a live room for <strong>{activeCategoryLabel}</strong> trivia
                            with a shareable 6-letter code.
                        </Typography>
                    ) : (
                        <GlassInput
                            name="billu-live-trivia-code"
                            enterKeyHint="go"
                            placeholder="Enter 6-character code"
                            value={joinCodeInput}
                            onChange={(e) => setJoinCodeInput(normalizeTriviaCode(e.target.value))}
                            maxLength={6}
                            style={{ letterSpacing: '0.16em' }}
                        />
                    )}
                </Stack>
            </SystemModal>
        </>
    );
}
