// src/widgets/meoartist/Meoartist.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import MeoartistWidget from './MeoartistWidget';

export default function MeoartistStandalone({ user }) {
    return (
        <StandaloneShell
            title="Meoartist"
            user={user}
            maxFrameWidth={540}
            frameHeight="min(400px, 68dvh)"
        >
            <MeoartistWidget />
        </StandaloneShell>
    );
}
