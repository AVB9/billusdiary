// src/widgets/wordle/states/WordleStats.jsx
import { useContext, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import WordDatePicker from '../WordDatePicker';
import { UserDataContext } from '@/hooks/userDataContext';
import { getWordForDateStr, getSaveDataForDate, getGlobalWordleStats, getLocalYYYYMMDD, GAME_CONFIG } from '../usewordleengine';

function StatBlock({ value, label }) {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, gap: 0.5 }}>
            <Typography sx={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--color-text)', lineHeight: 1 }}>
                {value}
            </Typography>
            <Typography sx={{ fontSize: '0.6rem', fontWeight: 800, color: 'var(--color-text-muted)', textTransform: 'uppercase', textAlign: 'center', letterSpacing: '0.5px' }}>
                {label}
            </Typography>
        </Box>
    );
}

export default function WordleStats() {
    const { uid } = useContext(UserDataContext);
    const [viewDateStr, setViewDateStr] = useState(getLocalYYYYMMDD());

    const realDataResolver = (dateLookupStr) => {
        const word = getWordForDateStr(dateLookupStr);
        const saveData = getSaveDataForDate(dateLookupStr, uid);

        if (!saveData || saveData.gameStatus === 'playing') return { status: 'unplayed', word, guesses: 0 };
        
        let status = 'unplayed';
        if (saveData.isRevealed) status = 'revealed';
        else if (saveData.gameStatus === 'won') status = 'won';
        else if (saveData.gameStatus === 'lost') status = 'lost';

        return { status, word, guesses: saveData.guesses?.length || 0 };
    };

    const activeDayData = realDataResolver(viewDateStr);
    const globalStats = getGlobalWordleStats(uid); 

    // THE FIX 2: Dynamically inject GAME_CONFIG.MAX_GUESSES into the text
    let dailyStatText = `- / ${GAME_CONFIG.MAX_GUESSES}`;
    let dailyStatColor = 'var(--color-text-muted)';
    
    if (activeDayData.status === 'won') {
        dailyStatText = `${activeDayData.guesses} / ${GAME_CONFIG.MAX_GUESSES}`;
        dailyStatColor = 'var(--color-primary)'; 
    } else if (activeDayData.status === 'lost') {
        dailyStatText = 'LOST';
        dailyStatColor = 'var(--color-text)'; 
    } else if (activeDayData.status === 'revealed') {
        dailyStatText = 'CHEATED';
        dailyStatColor = 'var(--color-text-muted)';
    }



    const maxDistribution = Math.max(...globalStats.distribution, 1);

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', gap: 1, animation: 'fadeIn 0.3s ease' }}>
            
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 0.5, pt: 0.5, gap: 1 }}>
                <Box sx={{ 
                    width: '90px',      
                    height: '42px',      
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    background: 'transparent',
                }}>
                    <Typography sx={{ 
                        fontSize: activeDayData.status === 'unplayed' ? '1.2rem' : '1.1rem', 
                        fontWeight: 900, 
                        color: dailyStatColor, 
                        letterSpacing: '1px', 
                        lineHeight: 1
                    }}>
                        {dailyStatText}
                    </Typography>
                </Box>

                <WordDatePicker 
                    value={viewDateStr} 
                    onChange={setViewDateStr} 
                    disableFuture={true}
                    getWordForDate={realDataResolver}
                />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, flexGrow: 1, overflowY: 'auto', px: 0.5, pb: 0.5 }}>
                
                <Box sx={{ 
                    display: 'flex', justifyContent: 'center', width: '100%', 
                    py: 1, px: 1.5, 
                    background: 'var(--color-glass-white)', 
                    border: '1px solid var(--color-glass-border)', 
                    borderRadius: 'var(--rad-md)',
                    boxShadow: 'var(--shadow-sm)'
                }}>
                    <StatBlock value={globalStats.played} label="Played" />
                    <StatBlock value={globalStats.winPercent} label="% Won" />
                    <StatBlock value={globalStats.maxStreak} label="Max Streak" />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center', width: '100%', px: 1, py: 0.5 }}>
                    <Typography sx={{ fontSize: '0.65rem', fontWeight: 900, color: 'var(--color-text-muted)', textTransform: 'uppercase', mb: 1, letterSpacing: '1px' }}>
                        Guess Distribution
                    </Typography>
                    
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
                        {/* Notice how this map function automatically adapts to GAME_CONFIG.MAX_GUESSES! */}
                        {globalStats.distribution.map((count, index) => {
                            const guessNum = index + 1;
                            const isCurrentDayMatch = activeDayData.status === 'won' && activeDayData.guesses === guessNum;
                            const barWidth = Math.max(8, (count / maxDistribution) * 100); 

                            return (
                                <Box key={guessNum} sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
                                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 900, color: 'var(--color-text)', width: '8px', textAlign: 'center' }}>
                                        {guessNum}
                                    </Typography>
                                    <Box sx={{ flexGrow: 1, display: 'flex' }}>
                                        <Box sx={{ 
                                            width: `${barWidth}%`, 
                                            background: isCurrentDayMatch ? 'var(--color-primary)' : 'var(--color-glass-bg)', 
                                            border: '1px solid',
                                            borderColor: isCurrentDayMatch ? 'var(--color-primary)' : 'var(--color-glass-border)',
                                            display: 'flex', justifyContent: 'flex-end', alignItems: 'center', 
                                            px: 1, py: 0.25, borderRadius: 'var(--rad-sm)',
                                            transition: 'width 0.5s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.3s'
                                        }}>
                                            <Typography sx={{ fontSize: '0.7rem', fontWeight: 900, lineHeight: 1, color: isCurrentDayMatch ? 'var(--color-bg)' : 'var(--color-text)' }}>
                                                {count}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Box>
                            );
                        })}
                    </Box>
                </Box>
            </Box>
        </Box>
    );
}