// src/widgets/trivia/Trivia.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import TriviaWidget from './TriviaWidget';

export default function TriviaStandalone({ user }) {
    return (
        <StandaloneShell
            title="Trivia"
            user={user}
            maxFrameWidth={520}
            frameHeight="min(460px, 72dvh)"
        >
            <TriviaWidget />
        </StandaloneShell>
    );
}
