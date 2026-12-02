// src/widgets/focus/Focus.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import FocusWidget from './FocusWidget';

export default function FocusStandalone({ user }) {
    return (
        <StandaloneShell
            title="Focus"
            user={user}
            maxFrameWidth={540}
            frameHeight="min(340px, 64dvh)"
        >
            <FocusWidget />
        </StandaloneShell>
    );
}
