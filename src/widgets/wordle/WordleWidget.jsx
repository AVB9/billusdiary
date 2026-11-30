// src/widgets/wordle/WordleWidget.jsx
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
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

// Elements & Engine
import * as Icons from './elements/Icons';
import useWordleEngine, { getLocalYYYYMMDD } from './usewordleengine';

export default function WordleWidget() {
    const { uid, profile } = useContext(UserDataContext);
    const displayName = profile?.displayName || profile?.name || 'Billu';

    // State Management
    const [currentState, setCurrentState] = useState('lobby');
    const [activeOverlay, setActiveOverlay] = useState(null);
    const [gameDate, setGameDate] = useState(getLocalYYYYMMDD());
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [answerReason, setAnswerReason] = useState('won');
    const [squadCode, setSquadCode] = useState(() => getSavedSquadCode('wordle'));
    const postedDateRef = useRef(null);

    const isPlaying = currentState === 'board';
    const engine = useWordleEngine(isPlaying, gameDate);

    // Telemetry Sync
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

    // Game Over Overlay Listener + Auto-Post to Active Wordle Squad
    useEffect(() => {
        if (currentState !== 'board') return undefined;

        if (engine.gameStatus === 'won' || engine.gameStatus === 'lost') {
            if (uid && squadCode && postedDateRef.current !== `${gameDate}:${engine.gameStatus}`) {
                postedDateRef.current = `${gameDate}:${engine.gameStatus}`;
                submitSquadScore(uid, displayName, squadCode, {
                    widgetType: 'wordle',
                    dateKey: gameDate,
                    score: engine.gameStatus === 'won' ? Math.max(1, 7 - engine.guesses.length) : 0,
                    maxScore: 6,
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

    // Top Right Section (TRS) Configurator
    const headerActions = useMemo(() => {
        const iconStyle = {
            cursor: 'pointer',
            display: 'flex',
            color: 'var(--color-text-muted)',
            transition: 'color 0.2s ease',
            '&:hover': { color: 'var(--color-text-main, #FFF)' },
        };

        const dateLabel = (
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 900, color: 'var(--color-text-muted)' }}>
                {gameDate}
            </Typography>
        );

        const roomIconStyle = squadCode
            ? { ...iconStyle, color: 'var(--color-primary)' }
            : iconStyle;

        const actionConfigs = {
            lobby: (
                <>
                    <Box sx={roomIconStyle} onClick={() => setActiveOverlay('squad')}>
                        <Icons.Room />
                    </Box>
                    <Box sx={iconStyle} onClick={() => setCurrentState('stats')}>
                        <Icons.Stats />
                    </Box>
                </>
            ),
            board: (
                <>
                    {engine.gameStatus === 'playing' ? (
                        <>
                            <Box sx={iconStyle} onClick={() => setShowKeyboard((prev) => !prev)}>
                                {showKeyboard ? <Icons.KeyboardShow /> : <Icons.KeyboardHide />}
                            </Box>
                            <Box
                                sx={{ ...iconStyle, color: 'var(--color-primary)' }}
                                onClick={() => setActiveOverlay('hint')}
                            >
                                <Icons.Hint />
                            </Box>
                        </>
                    ) : (
                        <>
                            <Box sx={roomIconStyle} onClick={() => setActiveOverlay('squad')}>
                                <Icons.Room />
                            </Box>
                            <Box sx={iconStyle} onClick={() => setCurrentState('stats')}>
                                <Icons.Stats />
                            </Box>
                        </>
                    )}
                    {dateLabel}
                </>
            ),
            stats: (
                <Box sx={roomIconStyle} onClick={() => setActiveOverlay('squad')}>
                    <Icons.Room />
                </Box>
            ),
            admire: (
                <>
                    <Box sx={iconStyle} onClick={() => setCurrentState('stats')}>
                        <Icons.Stats />
                    </Box>
                    {dateLabel}
                </>
            ),
        };

        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {actionConfigs[currentState] || null}
            </Box>
        );
    }, [currentState, showKeyboard, engine.gameStatus, gameDate, squadCode]);

    // Dynamic State Router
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
            title="Wordle"
            onTitleClick={() => setCurrentState('lobby')}
            headerActions={headerActions}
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
                                    maxScore: 6,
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
            {renderActiveView()}
        </WidgetBase>
    );
}
