// src/widgets/scratchpad/Scratchpad.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import ScratchpadWidget from './ScratchpadWidget';

export default function ScratchpadStandalone({ user }) {
    return (
        <StandaloneShell
            title="Scratchpad"
            user={user}
            maxFrameWidth={580}
            frameHeight="min(480px, 74dvh)"
        >
            <ScratchpadWidget />
        </StandaloneShell>
    );
}
