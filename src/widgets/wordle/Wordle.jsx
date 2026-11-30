// src/widgets/wordle/Wordle.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import WordleWidget from './WordleWidget';

export default function Wordle({ user }) {
    return (
        <StandaloneShell
            title="Wordle"
            user={user}
            maxFrameWidth={500}
            frameHeight="min(500px, 74dvh)"
        >
            <WordleWidget user={user} isStandalone={true} />
        </StandaloneShell>
    );
}
