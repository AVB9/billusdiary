// src/widgets/todays-masti/TodoStandalone.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import TodaysMastiWidget from './TodaysMastiWidget';

export default function TodoStandalone({ user }) {
    return (
        <StandaloneShell
            title="TODO"
            user={user}
            maxFrameWidth={560}
            frameHeight="min(420px, 70dvh)"
        >
            <TodaysMastiWidget />
        </StandaloneShell>
    );
}
