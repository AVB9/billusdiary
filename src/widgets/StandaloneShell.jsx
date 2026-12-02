// src/widgets/StandaloneShell.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PillButton } from '@ui/Button';
import BilluFooter from '@ui/BilluFooter';
import { loginWithGoogle } from '@services/auth';

/**
 * Shared standalone page shell for direct widget links (e.g. /wordle, /trivia, /meoartist).
 *
 * Keeps the widget inside a crisp bounded max 4x4 showcase frame so widgets never need
 * a second responsive codebase, while letting each <Widget>.jsx customize the surrounding
 * header, sidePanel, belowPanel, or fullBleed mode.
 */
export default function StandaloneShell({
    title,
    user,
    requiresAccount = false,
    maxFrameWidth = 500,
    frameHeight = 'min(500px, 72dvh)',
    fullBleed = false,
    headerExtra = null,
    sidePanel = null,
    belowPanel = null,
    children,
}) {
    const [isInIframe] = useState(() => {
        try {
            return window.self !== window.top;
        } catch {
            return true;
        }
    });
    const [isSigningIn, setIsSigningIn] = useState(false);

    const isGuest = !user || user.isAnonymous || user.isLocalGuest;
    const displayLabel = user?.displayName || (isGuest ? 'Feral Billu' : 'Billu');

    const handleSignIn = async () => {
        if (isSigningIn) return;
        setIsSigningIn(true);
        try {
            await loginWithGoogle();
        } catch {
            // Silently ignore user-cancelled popup
        } finally {
            setIsSigningIn(false);
        }
    };

    if (isInIframe) {
        return (
            <Box
                sx={{
                    width: '100vw',
                    height: '100dvh',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'transparent',
                }}
            >
                <Box
                    sx={{
                        width: '100%',
                        height: '100%',
                        maxWidth: fullBleed ? '100%' : `${maxFrameWidth}px`,
                        maxHeight: fullBleed ? '100%' : '500px',
                    }}
                >
                    {children}
                </Box>
            </Box>
        );
    }

    return (
        <Box
            sx={{
                minHeight: '100dvh',
                display: 'flex',
                flexDirection: 'column',
                background: 'var(--color-bg)',
                color: 'var(--color-text)',
            }}
        >
            {/* MINIMALIST STANDALONE HEADER */}
            <Box
                component="header"
                sx={{
                    width: '100%',
                    maxWidth: '1080px',
                    mx: 'auto',
                    px: { xs: 2, sm: 3 },
                    py: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                    flexWrap: 'wrap',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    <Link
                        to="/"
                        style={{
                            textDecoration: 'none',
                            color: 'var(--color-text-muted)',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            height: '30px',
                            padding: '0 13px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            borderRadius: 'var(--rad-control, 12px)',
                            background: 'color-mix(in srgb, var(--glass-ink) 9%, transparent)',
                            backdropFilter: 'var(--blur-glass)',
                        }}
                    >
                        ← Billu&apos;s Diary
                    </Link>
                    {title && (
                        <Typography
                            variant="subtitle1"
                            noWrap
                            sx={{
                                fontWeight: 800,
                                letterSpacing: '1.6px',
                                textTransform: 'uppercase',
                                color: 'var(--color-primary)',
                                fontSize: '0.92rem',
                            }}
                        >
                            {title}
                        </Typography>
                    )}
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {headerExtra}

                    {isGuest ? (
                        <PillButton
                            variant="tint"
                            size="sm"
                            onClick={handleSignIn}
                            disabled={isSigningIn}
                        >
                            {isSigningIn
                                ? 'Signing in...'
                                : requiresAccount
                                  ? 'Guest · Sign in to sync'
                                  : 'Sign in'}
                        </PillButton>
                    ) : (
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                height: '30px',
                                px: 1.5,
                                borderRadius: 'var(--rad-control, 12px)',
                                background: 'color-mix(in srgb, var(--glass-ink) 9%, transparent)',
                            }}
                        >
                            <Box
                                sx={{
                                    width: 7,
                                    height: 7,
                                    borderRadius: '50%',
                                    background: 'var(--color-primary)',
                                    boxShadow: '0 0 8px var(--color-primary)',
                                }}
                            />
                            <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-text)' }}>
                                {displayLabel}
                            </Typography>
                        </Box>
                    )}
                </Box>
            </Box>

            {/* MAIN CONTENT: BOUNDED 4x4 WIDGET FRAME + OPTIONAL COMPANION SPACE */}
            <Box
                component="main"
                sx={{
                    flex: 1,
                    width: '100%',
                    maxWidth: '1080px',
                    mx: 'auto',
                    px: { xs: 2, sm: 3 },
                    py: { xs: 1.5, sm: 2.5 },
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2.5,
                }}
            >
                <Box
                    sx={{
                        width: '100%',
                        display: 'flex',
                        flexDirection: { xs: 'column', md: sidePanel ? 'row' : 'column' },
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 3,
                    }}
                >
                    <Box
                        sx={{
                            width: '100%',
                            maxWidth: fullBleed ? '100%' : `${maxFrameWidth}px`,
                            height: fullBleed ? 'min(78dvh, 680px)' : frameHeight,
                            flexShrink: 0,
                        }}
                    >
                        {children}
                    </Box>

                    {sidePanel && (
                        <Box
                            sx={{
                                width: '100%',
                                maxWidth: { xs: `${maxFrameWidth}px`, md: '340px' },
                            }}
                        >
                            {sidePanel}
                        </Box>
                    )}
                </Box>

                {belowPanel && (
                    <Box sx={{ width: '100%', maxWidth: `${maxFrameWidth}px` }}>
                        {belowPanel}
                    </Box>
                )}
            </Box>

            <BilluFooter bordered />
        </Box>
    );
}
