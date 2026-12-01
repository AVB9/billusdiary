// src/widgets/wordle/overlays/HintOverlay.jsx
import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import OverlayBase from '@widgets/OverlayBase';

const VOWELS = ['A', 'E', 'I', 'O', 'U'];

export default function HintOverlay({ isOpen, onClose, targetWord = '', onRevealAnswer }) {
    const [revealedForWord, setRevealedForWord] = useState({ word: '', vowel: false, consonant: false });

    const { vowel, consonant } = useMemo(() => {
        if (!targetWord) return { vowel: '', consonant: '' };
        const letters = targetWord.toUpperCase().split('');
        const availableVowels = letters.filter((char) => VOWELS.includes(char));
        const availableConsonants = letters.filter((char) => !VOWELS.includes(char));
        const seed = letters.reduce((acc, char) => acc + char.charCodeAt(0), 0);

        return {
            vowel: availableVowels.length > 0 ? availableVowels[seed % availableVowels.length] : '',
            consonant:
                availableConsonants.length > 0
                    ? availableConsonants[seed % availableConsonants.length]
                    : '',
        };
    }, [targetWord]);

    const revealedVowel = revealedForWord.word === targetWord && revealedForWord.vowel;
    const revealedConsonant = revealedForWord.word === targetWord && revealedForWord.consonant;

    const handleRevealVowel = () =>
        setRevealedForWord((prev) => ({
            word: targetWord,
            vowel: true,
            consonant: prev.word === targetWord ? prev.consonant : false,
        }));

    const handleRevealConsonant = () =>
        setRevealedForWord((prev) => ({
            word: targetWord,
            vowel: prev.word === targetWord ? prev.vowel : false,
            consonant: true,
        }));

    return (
        <OverlayBase title="HINT" isOpen={isOpen} onClose={onClose}>
            <Box sx={{ display: 'flex', gap: 2, width: '100%', mb: 2 }}>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box
                        onClick={handleRevealVowel}
                        sx={{
                            aspectRatio: '1/1',
                            border: '1px solid var(--color-glass-border)',
                            borderRadius: 'var(--rad-sm)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: revealedVowel ? 'default' : 'pointer',
                            animation: revealedVowel ? 'hintFlip 0.4s ease forwards' : 'none',
                            '@keyframes hintFlip': {
                                '0%': { transform: 'rotateX(0deg)' },
                                '50%': { transform: 'rotateX(90deg)' },
                                '100%': { transform: 'rotateX(0deg)' },
                            },
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '1.5rem',
                                fontWeight: 'bold',
                                color: 'var(--color-text)',
                                opacity: revealedVowel ? 1 : 0,
                                transition: 'opacity 0.2s',
                                transitionDelay: '0.2s',
                            }}
                        >
                            {vowel}
                        </Typography>
                    </Box>
                    <Typography
                        sx={{
                            fontSize: '0.65rem',
                            color: 'var(--color-text-muted)',
                            textAlign: 'center',
                            fontWeight: 'bold',
                        }}
                    >
                        VOWEL
                    </Typography>
                </Box>

                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box
                        onClick={handleRevealConsonant}
                        sx={{
                            aspectRatio: '1/1',
                            border: '1px solid var(--color-glass-border)',
                            borderRadius: 'var(--rad-sm)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: revealedConsonant ? 'default' : 'pointer',
                            animation: revealedConsonant ? 'hintFlip 0.4s ease forwards' : 'none',
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '1.5rem',
                                fontWeight: 'bold',
                                color: 'var(--color-text)',
                                opacity: revealedConsonant ? 1 : 0,
                                transition: 'opacity 0.2s',
                                transitionDelay: '0.2s',
                            }}
                        >
                            {consonant}
                        </Typography>
                    </Box>
                    <Typography
                        sx={{
                            fontSize: '0.65rem',
                            color: 'var(--color-text-muted)',
                            textAlign: 'center',
                            fontWeight: 'bold',
                        }}
                    >
                        CONSONANT
                    </Typography>
                </Box>
            </Box>

            <Button
                variant="outlined"
                onClick={onRevealAnswer}
                sx={{
                    width: '100%',
                    borderColor: 'var(--color-glass-border)',
                    color: 'var(--color-text-muted)',
                    borderRadius: 'var(--rad-sm)',
                    textTransform: 'none',
                }}
            >
                Reveal Answer
            </Button>
        </OverlayBase>
    );
}
