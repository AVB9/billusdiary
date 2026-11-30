// src/widgets/StandaloneShell.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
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
    const displayLabel = user?.displayName || (isGuest ? 'Guest' : 'Billu');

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
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            padding: '6px 12px',
                            borderRadius: 'var(--rad-pill)',
                            background: 'var(--color-glass-bg)',
                            border: '1px solid var(--color-glass-border)',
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
                        <Button
                            size="small"
                            onClick={handleSignIn}
                            disabled={isSigningIn}
                            sx={{
                                textTransform: 'none',
                                borderRadius: 'var(--rad-pill)',
                                px: 1.75,
                                py: 0.6,
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: 'var(--color-text)',
                                background: 'color-mix(in srgb, var(--color-primary) 20%, var(--color-glass-bg))',
                                border: '1px solid color-mix(in srgb, var(--color-primary) 45%, transparent)',
                                '&:hover': {
                                    background: 'color-mix(in srgb, var(--color-primary) 30%, var(--color-glass-bg))',
                                },
                            }}
                        >
                            {isSigningIn
                                ? 'Signing in...'
                                : requiresAccount
                                  ? 'Guest · Sign in to sync'
                                  : 'Sign in'}
                        </Button>
                    ) : (
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                px: 1.5,
                                py: 0.6,
                                borderRadius: 'var(--rad-pill)',
                                background: 'var(--color-glass-bg)',
                                border: '1px solid var(--color-glass-border)',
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

            {/* SUBTLE FOOTER */}
            <Box
                component="footer"
                sx={{
                    textAlign: 'center',
                    py: 2,
                    px: 2,
                    fontSize: '0.78rem',
                    color: 'var(--color-text-muted)',
                    borderTop: '1px solid var(--color-glass-border)',
                }}
            >
                Billu&apos;s Diary
            </Box>
        </Box>
    );
}
