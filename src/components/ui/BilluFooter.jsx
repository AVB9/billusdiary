// src/components/ui/BilluFooter.jsx
import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import BilluLogo from '@ui/BilluLogo';

export default function BilluFooter({ bordered = false, sx = {} }) {
    return (
        <Box
            component="footer"
            sx={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: '6px',
                py: 2,
                px: 2,
                color: 'var(--color-text-muted)',
                borderTop: bordered ? '1px solid var(--color-glass-border)' : 'none',
                opacity: 0.85,
                ...sx,
            }}
        >
            <Link
                to="/billusblog"
                style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: 'inherit',
                    textDecoration: 'none',
                }}
            >
                <BilluLogo size={18} />
                <Typography
                    component="span"
                    sx={{
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        letterSpacing: '0.01em',
                        color: 'var(--color-text-muted)',
                        transition: 'color 0.18s ease',
                        '&:hover': { color: 'var(--color-text)' },
                    }}
                >
                    Billu&apos;s Diary
                </Typography>
            </Link>

            <Typography
                component="span"
                sx={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    letterSpacing: '0.01em',
                    color: 'var(--color-text-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    lineHeight: 1.2,
                }}
            >
                <span aria-hidden="true" style={{ opacity: 0.55 }}>
                    ·
                </span>
                <span>made with</span>
                <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="var(--color-primary)"
                    aria-label="love"
                    style={{ display: 'inline-block', flexShrink: 0 }}
                >
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                <span>by</span>
                <Box
                    component="a"
                    href="https://atharvabedarkar.web.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                        color: 'var(--color-text-muted)',
                        fontWeight: 700,
                        textDecoration: 'none',
                        transition: 'color 0.18s ease',
                        '&:hover': { color: 'var(--color-primary)' },
                    }}
                >
                    avb
                </Box>
            </Typography>
        </Box>
    );
}
