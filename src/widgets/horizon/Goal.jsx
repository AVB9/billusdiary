// src/widgets/horizon/Goal.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import HorizonWidget from './HorizonWidget';

export default function GoalStandalone({ user }) {
    return (
        <StandaloneShell
            title="Goal"
            user={user}
            maxFrameWidth={500}
            frameHeight="min(320px, 60dvh)"
        >
            <HorizonWidget />
        </StandaloneShell>
    );
}
