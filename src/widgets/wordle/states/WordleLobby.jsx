// src/widgets/wordle/states/WordleLobby.jsx
import { useContext, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import DatePicker from '@ui/DatePicker';
import { PillButton } from '@ui/Button';
import { UserDataContext } from '@/hooks/userDataContext';
import { checkIfPlayed, GAME_CONFIG } from '../usewordleengine';

const formatLocal = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function WordleLobby({ onStartSolo, onAdmire, onJoinRoom }) {
    const { uid } = useContext(UserDataContext);
    const [selectedDate, setSelectedDate] = useState(new Date());

    const dateStr = formatLocal(selectedDate);
    const isCompleted = checkIfPlayed(dateStr, uid);

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                width: '100%',
                alignItems: 'center',
                justifyContent: 'space-between',
                textAlign: 'center',
                px: 'clamp(10px, 4cqw, 18px)',
                pt: 'clamp(12px, 4cqmin, 22px)',
                pb: 'clamp(8px, 3cqmin, 16px)',
                gap: 1.5,
            }}
        >
            <Box>
                <Typography
                    sx={{
                        fontWeight: 900,
                        lineHeight: 1,
                        color: 'var(--color-text)',
                        fontSize: 'clamp(1.65rem, 13cqmin, 2.55rem)',
                        letterSpacing: 'clamp(4px, 3cqmin, 10px)',
                    }}
                >
                    WORDL<span style={{ color: 'var(--color-primary)' }}>E</span>
                </Typography>
                <Typography
                    sx={{
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        color: 'var(--color-text-muted)',
                        mt: 0.75,
                    }}
                >
                    Daily {GAME_CONFIG.WORD_LENGTH}-letter puzzle
                </Typography>
            </Box>

            <Box
                sx={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '100%',
                    minHeight: '36px',
                }}
            >
                <DatePicker value={selectedDate} onChange={setSelectedDate} disableFuture />
            </Box>

            <Stack spacing={1} sx={{ width: '100%', maxWidth: '300px' }}>
                {isCompleted ? (
                    <PillButton
                        variant="solid"
                        size="md"
                        fullWidth
                        onClick={() => onAdmire(dateStr)}
                    >
                        Admire Wordle
                    </PillButton>
                ) : (
                    <PillButton
                        variant="solid"
                        size="md"
                        fullWidth
                        onClick={() => onStartSolo(dateStr)}
                    >
                        Play Wordle
                    </PillButton>
                )}

                <PillButton variant="tint" size="md" fullWidth onClick={onJoinRoom}>
                    Play with Squad
                </PillButton>
            </Stack>
        </Box>
    );
}
