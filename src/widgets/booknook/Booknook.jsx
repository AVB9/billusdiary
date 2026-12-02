// src/widgets/booknook/Booknook.jsx
import StandaloneShell from '@widgets/StandaloneShell';
import BooknookWidget from './BooknookWidget';

export default function BooknookStandalone({ user }) {
    return (
        <StandaloneShell
            title="Booknook"
            user={user}
            maxFrameWidth={580}
            frameHeight="min(380px, 68dvh)"
        >
            <BooknookWidget />
        </StandaloneShell>
    );
}
