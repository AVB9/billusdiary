// src/widgets/wordle/WordleWidget.jsx
import { useContext, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { PillButton } from '@ui/Button';
import SquadSheet from '@modals/SquadSheet';
import { UserDataContext } from '@/hooks/userDataContext';
import { getSavedSquadCode, submitSquadScore } from '@services/squaddb';

// States
import WordleLobby from './states/WordleLobby';
import WordleBoard from './states/WordleBoard';
import WordleAdmire from './states/WordleAdmire';
import WordleStats from './states/WordleStats';

// Overlays
import HintOverlay from './overlays/HintOverlay';
import AnswerOverlay from './overlays/AnswerOverlay';

// Engine
import useWordleEngine, { GAME_CONFIG, getLocalYYYYMMDD } from './usewordleengine';

export default function WordleWidget() {
    const { uid, profile } = useContext(UserDataContext);
    const displayName = profile?.displayName || profile?.name || 'Feral Billu';

    const [currentState, setCurrentState] = useState('lobby');
    const [activeOverlay, setActiveOverlay] = useState(null);
    const [gameDate, setGameDate] = useState(getLocalYYYYMMDD());
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [answerReason, setAnswerReason] = useState('won');
    const [syncedUid, setSyncedUid] = useState(uid);
    const [squadCode, setSquadCode] = useState(() => getSavedSquadCode('wordle', uid));
    const postedDateRef = useRef(null);

    if (syncedUid !== uid) {
        setSyncedUid(uid);
        setSquadCode(getSavedSquadCode('wordle', uid));
    }

    const isPlaying = currentState === 'board';
    const engine = useWordleEngine(isPlaying, gameDate, uid);

    useEffect(() => {
        const telemetry = {
            renders: 1,
            view: currentState,
            syncScope: squadCode ? `SQUAD_${squadCode}` : 'ISOLATED_SOLO',
        };
        window.dispatchEvent(
            new CustomEvent('widget_telemetry_uplink', {
                detail: { type: 'wordle', data: telemetry },
            })
        );
    }, [currentState, squadCode]);

    useEffect(() => {
        if (currentState !== 'board') return undefined;

        if (engine.gameStatus === 'won' || engine.gameStatus === 'lost') {
            if (uid && squadCode && postedDateRef.current !== `${gameDate}:${engine.gameStatus}`) {
                postedDateRef.current = `${gameDate}:${engine.gameStatus}`;
                submitSquadScore(uid, displayName, squadCode, {
                    widgetType: 'wordle',
                    dateKey: gameDate,
                    score:
                        engine.gameStatus === 'won'
                            ? Math.max(1, GAME_CONFIG.MAX_GUESSES + 1 - engine.guesses.length)
                            : 0,
                    maxScore: GAME_CONFIG.MAX_GUESSES,
                    status: engine.isRevealed ? 'revealed' : engine.gameStatus,
                    attempts: engine.guesses.length,
                }).catch(() => {});
            }

            const nextReason = engine.gameStatus;
            const timer = setTimeout(() => {
                setAnswerReason(nextReason);
                setActiveOverlay('answer');
            }, 1500);
            return () => clearTimeout(timer);
        }
        return undefined;
    }, [
        engine.gameStatus,
        engine.guesses.length,
        engine.isRevealed,
        currentState,
        uid,
        displayName,
        squadCode,
        gameDate,
    ]);

    const isInSubView = currentState !== 'lobby';

    const renderCornerActions = () => {
        if (currentState === 'lobby') {
            return (
                <>
                    <PillButton
                        variant={squadCode ? 'tint' : 'neutral'}
                        size="sm"
                        onClick={() => setActiveOverlay('squad')}
                    >
                        {squadCode ? `Squad · ${squadCode}` : 'Squad'}
                    </PillButton>
                    <PillButton
                        variant="neutral"
                        size="sm"
                        onClick={() => setCurrentState('stats')}
                    >
                        Stats
                    </PillButton>
                </>
            );
        }

        if (currentState === 'board') {
            if (engine.gameStatus === 'playing') {
                return (
                    <>
                        <PillButton
                            variant={showKeyboard ? 'tint' : 'neutral'}
                            size="sm"
                            onClick={() => setShowKeyboard((prev) => !prev)}
                        >
                            {showKeyboard ? 'Hide Keys' : 'Keys'}
                        </PillButton>
                        <PillButton
                            variant="tint"
                            size="sm"
                            onClick={() => setActiveOverlay('hint')}
                        >
                            Hint
                        </PillButton>
                    </>
                );
            }
            return (
                <>
                    <PillButton
                        variant={squadCode ? 'tint' : 'neutral'}
                        size="sm"
                        onClick={() => setActiveOverlay('squad')}
                    >
                        Squad
                    </PillButton>
                    <PillButton
                        variant="neutral"
                        size="sm"
                        onClick={() => setCurrentState('stats')}
                    >
                        Stats
                    </PillButton>
                </>
            );
        }

        if (currentState === 'stats') {
            return (
                <PillButton
                    variant={squadCode ? 'tint' : 'neutral'}
                    size="sm"
                    onClick={() => setActiveOverlay('squad')}
                >
                    Squad
                </PillButton>
            );
        }

        if (currentState === 'admire') {
            return (
                <PillButton
                    variant="neutral"
                    size="sm"
                    onClick={() => setCurrentState('stats')}
                >
                    Stats
                </PillButton>
            );
        }

        return null;
    };

    const renderActiveView = () => {
        switch (currentState) {
            case 'lobby':
                return (
                    <WordleLobby
                        onStartSolo={(date) => {
                            setGameDate(date);
                            setCurrentState('board');
                        }}
                        onAdmire={(date) => {
                            setGameDate(date);
                            setCurrentState('admire');
                        }}
                        onJoinRoom={() => setActiveOverlay('squad')}
                        onManageRooms={() => setActiveOverlay('squad')}
                    />
                );
            case 'board':
                return (
                    <WordleBoard
                        guesses={engine.guesses}
                        currentGuess={engine.currentGuess}
                        targetWord={engine.targetWord}
                        gameStatus={engine.gameStatus}
                        onKeyPress={engine.onKeyPress}
                        toastMessage={engine.toastMessage}
                        shakeTrigger={engine.shakeTrigger}
                        isValidating={engine.isValidating}
                        showKeyboard={showKeyboard}
                    />
                );
            case 'admire':
                return (
                    <WordleAdmire
                        guesses={engine.guesses}
                        targetWord={engine.targetWord}
                        definition={engine.targetDefinition}
                    />
                );
            case 'stats':
                return <WordleStats />;
            default:
                return null;
        }
    };

    return (
        <WidgetBase
            minRenderWidth={230}
            minRenderHeight={240}
            toastMessage={engine.toastMessage}
            overlays={
                <>
                    <HintOverlay
                        isOpen={activeOverlay === 'hint'}
                        onClose={() => setActiveOverlay(null)}
                        targetWord={engine.targetWord}
                        onRevealAnswer={() => {
                            engine.markRevealed();
                            setAnswerReason('revealed');
                            setActiveOverlay('answer');
                            if (uid && squadCode) {
                                submitSquadScore(uid, displayName, squadCode, {
                                    widgetType: 'wordle',
                                    dateKey: gameDate,
                                    score: 0,
                                    maxScore: GAME_CONFIG.MAX_GUESSES,
                                    status: 'revealed',
                                    attempts: engine.guesses.length,
                                }).catch(() => {});
                            }
                        }}
                    />
                    <AnswerOverlay
                        isOpen={activeOverlay === 'answer'}
                        onClose={() => setActiveOverlay(null)}
                        targetWord={engine.targetWord}
                        definition={engine.targetDefinition}
                        reason={answerReason}
                        guessCount={engine.guesses.length}
                        isRevealed={engine.isRevealed}
                        onGoHome={() => {
                            setActiveOverlay(null);
                            setCurrentState('lobby');
                        }}
                        onGoStats={() => {
                            setActiveOverlay(null);
                            setCurrentState('stats');
                        }}
                    />
                    <SquadSheet
                        isOpen={activeOverlay === 'squad'}
                        onClose={() => setActiveOverlay(null)}
                        widgetType="wordle"
                        dateKey={gameDate}
                        onSquadChange={setSquadCode}
                    />
                </>
            }
        >
            <Box
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: 0,
                    gap: 0.75,
                }}
            >
                {/* SCRATCHPAD-STYLE CORNER BAR: Label -> Back Pill on left, PillButtons on right */}
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        minHeight: '30px',
                        flexShrink: 0,
                        gap: 0.75,
                    }}
                >
                    {isInSubView ? (
                        <PillButton
                            variant="tint"
                            size="sm"
                            onClick={() => setCurrentState('lobby')}
                            aria-label="Back to Wordle lobby"
                        >
                            ← Back
                        </PillButton>
                    ) : (
                        <Typography
                            sx={{
                                fontSize: '0.84rem',
                                fontWeight: 700,
                                color: 'var(--color-text-muted)',
                                letterSpacing: '-0.01em',
                                pl: 0.35,
                                userSelect: 'none',
                            }}
                        >
                            Wordle
                        </Typography>
                    )}

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, flexShrink: 0 }}>
                        {renderCornerActions()}
                    </Box>
                </Box>

                {/* ACTIVE VIEW */}
                <Box sx={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', flexDirection: 'column' }}>
                    {renderActiveView()}
                </Box>
            </Box>
        </WidgetBase>
    );
}
