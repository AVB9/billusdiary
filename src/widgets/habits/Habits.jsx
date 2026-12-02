// src/widgets/habits/Habits.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import HabitsWidget from './HabitsWidget';

export default function HabitsStandalone({ user }) {
    return (
        <StandaloneShell
            title="Habits"
            user={user}
            maxFrameWidth={500}
            frameHeight="min(460px, 72dvh)"
        >
            <HabitsWidget />
        </StandaloneShell>
    );
}
