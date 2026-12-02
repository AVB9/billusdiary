// src/widgets/trivia/TriviaWidget.jsx
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { PillButton } from '@ui/Button';
import SquadSheet from '@modals/SquadSheet';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';
import { getSavedSquadCode, submitSquadScore } from '@services/squaddb';
import { getTodayKey } from '@/utils/dates';
import { fetchTriviaRound, judgeTriviaAnswer } from './triviaBank';

const WIDGET_KEY = 'trivia';
const DEFAULT_DATA = { bestScore: 0, gamesPlayed: 0 };

export default function TriviaWidget() {
    const { uid, profile } = useContext(UserDataContext);
    const displayName = profile?.displayName || profile?.name || 'Billu';
    const todayKey = getTodayKey();

    const [stats, setStats] = useState(DEFAULT_DATA);
    const [phase, setPhase] = useState('lobby'); // lobby | loading | playing | summary
    const [questions, setQuestions] = useState([]);
    const [source, setSource] = useState('offline');
    const [index, setIndex] = useState(0);
    const [score, setScore] = useState(0);
    const [answerInput, setAnswerInput] = useState('');
    const [feedback, setFeedback] = useState(null);
    const [isSquadOpen, setIsSquadOpen] = useState(false);
    const [squadCode, setSquadCode] = useState(() => getSavedSquadCode('trivia'));
    const advanceTimerRef = useRef(null);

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

    useEffect(
        () => () => {
            if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        },
        []
    );

    const startRound = useCallback(async () => {
        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        setPhase('loading');
        setFeedback(null);
        setAnswerInput('');
        setIndex(0);
        setScore(0);

        const round = await fetchTriviaRound(10);
        setQuestions(round.questions);
        setSource(round.source);
        setPhase('playing');
    }, []);

    const finishRound = useCallback(
        (finalScore, totalCount) => {
            setPhase('summary');
            const nextStats = {
                bestScore: Math.max(stats.bestScore, finalScore),
                gamesPlayed: (stats.gamesPlayed || 0) + 1,
            };
            setStats(nextStats);
            saveWidgetDoc(uid, WIDGET_KEY, nextStats).catch(() => {});

            if (uid && squadCode) {
                submitSquadScore(uid, displayName, squadCode, {
                    widgetType: 'trivia',
                    dateKey: todayKey,
                    score: finalScore,
                    maxScore: totalCount,
                    status: 'completed',
                    attempts: totalCount,
                }).catch(() => {});
            }
        },
        [stats, uid, squadCode, displayName, todayKey]
    );

    const handleSubmit = (skip = false) => {
        if (feedback || !questions[index]) return;
        const currentQ = questions[index];
        const isCorrect = !skip && judgeTriviaAnswer(answerInput, currentQ);
        const nextScore = isCorrect ? score + 1 : score;
        if (isCorrect) setScore(nextScore);

        setFeedback({ ok: isCorrect, correct: currentQ.answer });
        advanceTimerRef.current = setTimeout(() => {
            setFeedback(null);
            setAnswerInput('');
            if (index + 1 >= questions.length) {
                finishRound(nextScore, questions.length);
            } else {
                setIndex((i) => i + 1);
            }
        }, 1250);
    };

    const currentQ = questions[index];

    return (
        <>
            <WidgetBase>
                {/* LOBBY */}
                {phase === 'lobby' && (
                    <Box
                        sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 1.15,
                            textAlign: 'center',
                            px: 1,
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                color: 'var(--color-primary)',
                                px: 1.1,
                                py: 0.25,
                                borderRadius: 'var(--rad-pill)',
                                background:
                                    'color-mix(in srgb, var(--color-primary) 16%, transparent)',
                            }}
                        >
                            10-Question Trivia
                        </Typography>

                        <Typography
                            sx={{
                                fontSize: '1.22rem',
                                fontWeight: 800,
                                color: 'var(--color-text)',
                                lineHeight: 1.15,
                            }}
                        >
                            Type your best guess
                        </Typography>

                        <Typography sx={{ fontSize: '0.76rem', color: 'var(--color-text-muted)' }}>
                            Best: {stats.bestScore}/10 · {stats.gamesPlayed} played
                        </Typography>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.85, mt: 0.4 }}>
                            <PillButton variant="solid" size="md" onClick={startRound}>
                                Play Now
                            </PillButton>
                            <PillButton
                                variant={squadCode ? 'tint' : 'neutral'}
                                size="md"
                                onClick={() => setIsSquadOpen(true)}
                            >
                                {squadCode ? `Squad · ${squadCode}` : 'Squad'}
                            </PillButton>
                        </Box>
                    </Box>
                )}

                {/* LOADING */}
                {phase === 'loading' && (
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
                            Loading questions...
                        </Typography>
                    </Box>
                )}

                {/* PLAYING */}
                {phase === 'playing' && currentQ && (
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
                        {/* Header meta strip */}
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 1,
                                flexShrink: 0,
                            }}
                        >
                            <Typography
                                noWrap
                                sx={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: 'var(--color-primary)',
                                }}
                            >
                                {currentQ.category}
                            </Typography>
                            <Typography
                                sx={{
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    color: 'var(--color-text-muted)',
                                    fontVariantNumeric: 'tabular-nums',
                                    flexShrink: 0,
                                }}
                            >
                                Q {index + 1}/{questions.length} · Score {score}
                            </Typography>
                        </Box>

                        {/* Question text */}
                        <Typography
                            sx={{
                                fontSize: '0.94rem',
                                fontWeight: 700,
                                color: 'var(--color-text)',
                                lineHeight: 1.4,
                                my: 'auto',
                                overflowY: 'auto',
                            }}
                        >
                            {currentQ.question}
                        </Typography>

                        {/* Feedback or Input bar */}
                        {feedback ? (
                            <Box
                                sx={{
                                    px: 1.4,
                                    py: 0.95,
                                    borderRadius: '14px',
                                    background: feedback.ok
                                        ? 'color-mix(in srgb, var(--color-success, #4caf50) 22%, transparent)'
                                        : 'color-mix(in srgb, var(--color-primary) 18%, transparent)',
                                    color: 'var(--color-text)',
                                    fontSize: '0.82rem',
                                    fontWeight: 700,
                                    textAlign: 'center',
                                }}
                            >
                                {feedback.ok
                                    ? `Correct! (${feedback.correct})`
                                    : `Answer: ${feedback.correct}`}
                            </Box>
                        ) : (
                            <Box
                                component="form"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleSubmit(false);
                                }}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 0.65,
                                    flexShrink: 0,
                                }}
                            >
                                <Box
                                    component="input"
                                    type="search"
                                    autoComplete="off"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    enterKeyHint="go"
                                    data-lpignore="true"
                                    data-1p-ignore="true"
                                    data-form-type="other"
                                    value={answerInput}
                                    onChange={(e) => setAnswerInput(e.target.value)}
                                    placeholder="Type answer..."
                                    aria-label="Trivia answer"
                                    sx={{
                                        flex: 1,
                                        minWidth: 0,
                                        px: 1.25,
                                        py: 0.8,
                                        borderRadius: '12px',
                                        border: '1px solid var(--color-glass-border)',
                                        background:
                                            'color-mix(in srgb, var(--color-bg) 52%, transparent)',
                                        color: 'var(--color-text)',
                                        fontFamily: 'inherit',
                                        fontSize: '0.84rem',
                                        outline: 'none',
                                        '&:focus': { borderColor: 'var(--color-primary)' },
                                    }}
                                />
                                <PillButton
                                    type="submit"
                                    variant="solid"
                                    size="sm"
                                    disabled={!answerInput.trim()}
                                >
                                    Go
                                </PillButton>
                                <PillButton
                                    variant="neutral"
                                    size="sm"
                                    onClick={() => handleSubmit(true)}
                                >
                                    Skip
                                </PillButton>
                            </Box>
                        )}
                    </Box>
                )}

                {/* SUMMARY */}
                {phase === 'summary' && (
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
                            {score}/{questions.length}
                        </Typography>
                        <Typography
                            sx={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-text)' }}
                        >
                            {score >= 8 ? 'Sharp mind!' : score >= 5 ? 'Solid run!' : 'Good warm-up!'}
                        </Typography>
                        <Typography sx={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                            Best: {stats.bestScore}/10 ·{' '}
                            {source === 'online' ? 'Live deck' : 'Offline deck'}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.85, mt: 0.4 }}>
                            <PillButton variant="solid" size="md" onClick={startRound}>
                                Play Again
                            </PillButton>
                            <PillButton
                                variant="neutral"
                                size="md"
                                onClick={() => setIsSquadOpen(true)}
                            >
                                Leaderboard
                            </PillButton>
                        </Box>
                    </Box>
                )}
            </WidgetBase>

            <SquadSheet
                isOpen={isSquadOpen}
                onClose={() => setIsSquadOpen(false)}
                widgetType="trivia"
                dateKey={todayKey}
                onSquadChange={setSquadCode}
            />
        </>
    );
}
