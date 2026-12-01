// src/developers/DevelopersPage.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import BilluLogo from '@ui/BilluLogo';
import BilluFooter from '@ui/BilluFooter';
import GlassInput from '@ui/GlassInput';
import { PillButton } from '@ui/Button';
import { WIDGET_DICTIONARY } from '@widgets/WidgetRegistry';

const DRAWER_WIDTH = 248;

const NAV_SECTIONS = [
    { id: 'overview', label: 'Overview' },
    { id: 'route-finder', label: 'Route & ID Finder' },
    { id: 'quickstart', label: 'Quickstart' },
    { id: 'registry', label: 'Widget Registry' },
    { id: 'storage', label: 'Sync & External DB' },
    { id: 'tokens', label: 'Design Tokens' },
    { id: 'standalone', label: 'Governance & FAQ' },
];

const RESERVED_PATHS = new Set([
    'home', 'todo', 'journal', 'planner', 'settings',
    'billusblog', 'developers', 'assets', 'audio', 'public', 'app', 'docs',
]);

function RouteAvailabilityFinder() {
    const [rawSlug, setRawSlug] = useState('');
    const [copied, setCopied] = useState(false);
    const slug = rawSlug.trim().toLowerCase().replace(/^\/+/, '').replace(/\s+/g, '-');
    const widgetIds = new Set(Object.keys(WIDGET_DICTIONARY).map((k) => k.toLowerCase()));
    const valid = /^[a-z][a-z0-9-]{1,23}$/.test(slug);
    const taken = widgetIds.has(slug) || RESERVED_PATHS.has(slug);
    const state = !slug ? 'idle' : !valid ? 'invalid' : taken ? 'taken' : 'available';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const previewUrl = `${origin}/${slug || '<widget-slug>'}`;

    const handleCopy = async () => {
        if (state !== 'available') return;
        try {
            await navigator.clipboard.writeText(previewUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        } catch {
            // ignore
        }
    };

    const label =
        state === 'idle'
            ? 'Enter a slug'
            : state === 'invalid'
              ? 'Use 2-24 lowercase letters, numbers, hyphens'
              : state === 'taken'
                ? widgetIds.has(slug)
                    ? 'Taken by existing widget'
                    : 'Reserved route'
                : 'Available';

    return (
        <Stack spacing={1.5}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Box sx={{ flex: 1, minWidth: 200 }}>
                    <GlassInput
                        name="billu-dev-route-finder"
                        placeholder="Check widget slug (e.g. pomodoro, flashcards)"
                        value={rawSlug}
                        maxLength={24}
                        onChange={(e) => setRawSlug(e.target.value)}
                        style={{ textAlign: 'left' }}
                    />
                </Box>
                {state === 'available' && (
                    <PillButton variant="tint" size="md" onClick={handleCopy}>
                        {copied ? 'Copied' : 'Copy URL'}
                    </PillButton>
                )}
            </Box>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1,
                    px: 1.5,
                    py: 1.1,
                    borderRadius: 'var(--rad-control, 12px)',
                    background: 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                }}
            >
                <Typography sx={{ fontFamily: 'monospace', fontSize: '0.84rem', wordBreak: 'break-all' }}>
                    {previewUrl}
                </Typography>
                <Chip
                    size="small"
                    label={label}
                    sx={{
                        fontWeight: 800,
                        color:
                            state === 'available'
                                ? 'var(--color-success)'
                                : state === 'taken' || state === 'invalid'
                                  ? 'var(--color-danger)'
                                  : 'var(--color-text-muted)',
                        background:
                            state === 'available'
                                ? 'var(--color-success-bg)'
                                : state === 'taken' || state === 'invalid'
                                  ? 'var(--color-danger-bg)'
                                  : 'color-mix(in srgb, var(--glass-ink) 8%, transparent)',
                    }}
                />
            </Box>
        </Stack>
    );
}

const REGISTRY_FIELDS = [
    ['id', 'string', 'Unique widget key (e.g. "scratchpad")'],
    ['name', 'string', 'Display label shown in the widget picker'],
    ['category', '"core" | "play"', 'Controls picker tab grouping'],
    ['oDW / oDH', 'number', 'Default desktop columns (12-col grid) and rows'],
    ['minDW / minDH', 'number', 'Desktop minimum bounds (free-resize above floor)'],
    ['oMW / oMH', 'number', 'Default mobile size (clamped within 4x1 to 12x3)'],
    ['allowedMobileSizes', 'Array<[w, h]>', 'Optional discrete mobile size snaps'],
    ['usesLongPress', 'boolean', 'Disables grid long-press-to-edit inside widget'],
];

const DESIGN_TOKENS = [
    ['--color-bg', 'Page background color (user theme)'],
    ['--color-surface', 'Elevated surface derived from background'],
    ['--color-primary', 'User accent color for actions & highlights'],
    ['--color-text', 'Primary foreground text'],
    ['--color-text-muted', 'Secondary labels and captions'],
    ['--glass-ink', 'Neutral luminance ink (#fff dark / #000 light)'],
    ['--rad-outer / --rad-inner', 'Concentric radii (20px outer, 14px inner, 12px control)'],
];

const STARTER_SNIPPET = `import { useContext, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { PillButton } from '@ui/Button';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';

const WIDGET_KEY = 'my_widget';
const FALLBACK = { count: 0 };

export default function MyWidget() {
    const { uid } = useContext(UserDataContext);
    const [data, setData] = useState(FALLBACK);

    useEffect(() => {
        return subscribeToWidgetDoc(uid, WIDGET_KEY, FALLBACK, (next) => {
            if (next) setData(next);
        });
    }, [uid]);

    const increment = () => {
        const next = { count: (data.count || 0) + 1 };
        setData(next);
        saveWidgetDoc(uid, WIDGET_KEY, next).catch(() => {});
    };

    return (
        <WidgetBase>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography sx={{ fontWeight: 700, color: 'var(--color-text)' }}>
                    Count: {data.count}
                </Typography>
                <PillButton variant="tint" size="sm" onClick={increment}>
                    +1
                </PillButton>
            </Box>
        </WidgetBase>
    );
}`;

const REGISTRY_SNIPPET = `// src/widgets/WidgetRegistry.jsx
my_widget: {
    id: 'my_widget',
    name: 'My Widget',
    category: 'core',
    component: lazy(() => import('@widgets/mywidget/MyWidget')),
    oDW: 3, oDH: 2, minDW: 2, minDH: 1,
    oMW: 6, oMH: 2, minMW: 4, minMH: 1,
},`;

function CodeCard({ title, code }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        } catch {
            // ignore clipboard errors
        }
    };

    return (
        <Paper
            variant="outlined"
            sx={{
                borderRadius: 'var(--rad-inner, 14px)',
                background: 'color-mix(in srgb, var(--color-surface) 92%, black)',
                borderColor: 'var(--color-glass-border)',
                overflow: 'hidden',
            }}
        >
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 2,
                    py: 1,
                    borderBottom: '1px solid var(--color-glass-border)',
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: 'var(--color-text-muted)',
                    }}
                >
                    {title}
                </Typography>
                <PillButton variant="tint" size="sm" onClick={handleCopy}>
                    {copied ? 'Copied' : 'Copy'}
                </PillButton>
            </Box>
            <Box
                component="pre"
                sx={{
                    m: 0,
                    p: 2,
                    overflowX: 'auto',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    fontSize: '0.82rem',
                    lineHeight: 1.55,
                    color: 'var(--color-text)',
                }}
            >
                <code>{code}</code>
            </Box>
        </Paper>
    );
}

export default function DevelopersPage() {
    const isDesktop = useMediaQuery('(min-width: 900px)');
    const [mobileOpen, setMobileOpen] = useState(false);
    const [activeSection, setActiveSection] = useState('overview');

    const scrollToSection = (id) => {
        setActiveSection(id);
        setMobileOpen(false);
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const sidebarContent = (
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1, py: 1 }}>
                <BilluLogo size={26} />
                <Box>
                    <Typography sx={{ fontWeight: 800, fontSize: '0.92rem', lineHeight: 1.1 }}>
                        Billu&apos;s Diary
                    </Typography>
                    <Typography
                        sx={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                        }}
                    >
                        Developers
                    </Typography>
                </Box>
            </Box>

            <Divider sx={{ my: 1.5, borderColor: 'var(--color-glass-border)' }} />

            <List dense disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {NAV_SECTIONS.map((sec) => {
                    const selected = activeSection === sec.id;
                    return (
                        <ListItemButton
                            key={sec.id}
                            selected={selected}
                            onClick={() => scrollToSection(sec.id)}
                            sx={{
                                borderRadius: 'var(--rad-control, 12px)',
                                py: 0.9,
                                color: selected ? 'var(--color-primary)' : 'var(--color-text-muted)',
                                backgroundColor: selected
                                    ? 'color-mix(in srgb, var(--color-primary) 16%, transparent) !important'
                                    : 'transparent',
                                '&:hover': {
                                    backgroundColor:
                                        'color-mix(in srgb, var(--glass-ink) 8%, transparent)',
                                    color: 'var(--color-text)',
                                },
                            }}
                        >
                            <ListItemText
                                primary={sec.label}
                                slotProps={{
                                    primary: {
                                        sx: { fontSize: '0.86rem', fontWeight: selected ? 800 : 600 },
                                    },
                                }}
                            />
                        </ListItemButton>
                    );
                })}
            </List>

            <Box sx={{ mt: 'auto', pt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Link to="/billusblog" style={{ textDecoration: 'none' }}>
                    <PillButton variant="neutral" size="sm" fullWidth>
                        ← /billusblog
                    </PillButton>
                </Link>
                <Link to="/" style={{ textDecoration: 'none' }}>
                    <PillButton variant="tint" size="sm" fullWidth>
                        Open App
                    </PillButton>
                </Link>
            </Box>
        </Box>
    );

    const cardSx = {
        p: { xs: 2.25, sm: 3 },
        borderRadius: 'var(--rad-outer, 20px)',
        background: 'color-mix(in srgb, var(--color-surface) 84%, transparent)',
        borderColor: 'var(--color-glass-border)',
        backgroundImage: 'none',
    };

    return (
        <Box
            sx={{
                minHeight: '100dvh',
                display: 'flex',
                background: 'var(--color-bg)',
                color: 'var(--color-text)',
            }}
        >
            {/* MOBILE TOP BAR */}
            {!isDesktop && (
                <AppBar
                    position="fixed"
                    elevation={0}
                    sx={{
                        background: 'color-mix(in srgb, var(--color-bg) 86%, transparent)',
                        backdropFilter: 'blur(16px)',
                        WebkitBackdropFilter: 'blur(16px)',
                        borderBottom: '1px solid var(--color-glass-border)',
                        color: 'var(--color-text)',
                    }}
                >
                    <Toolbar sx={{ justifyContent: 'space-between', gap: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <IconButton
                                aria-label="Open navigation"
                                onClick={() => setMobileOpen(true)}
                                sx={{ color: 'var(--color-text)' }}
                            >
                                <svg
                                    width="20"
                                    height="20"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                >
                                    <line x1="3" y1="6" x2="21" y2="6" />
                                    <line x1="3" y1="12" x2="21" y2="12" />
                                    <line x1="3" y1="18" x2="21" y2="18" />
                                </svg>
                            </IconButton>
                            <BilluLogo size={22} />
                            <Typography sx={{ fontWeight: 800, fontSize: '0.94rem' }}>
                                Developers
                            </Typography>
                        </Box>

                        <Link to="/" style={{ textDecoration: 'none' }}>
                            <PillButton variant="tint" size="sm">
                                Open App
                            </PillButton>
                        </Link>
                    </Toolbar>
                </AppBar>
            )}

            {/* SIDEBAR DRAWER */}
            <Drawer
                variant={isDesktop ? 'permanent' : 'temporary'}
                open={isDesktop ? true : mobileOpen}
                onClose={() => setMobileOpen(false)}
                sx={{
                    width: isDesktop ? DRAWER_WIDTH : 0,
                    flexShrink: 0,
                    '& .MuiDrawer-paper': {
                        width: DRAWER_WIDTH,
                        boxSizing: 'border-box',
                        background: 'color-mix(in srgb, var(--color-surface) 94%, transparent)',
                        borderRight: '1px solid var(--color-glass-border)',
                        color: 'var(--color-text)',
                        backgroundImage: 'none',
                    },
                }}
            >
                {sidebarContent}
            </Drawer>

            {/* MAIN DOCS CONTENT */}
            <Box
                component="main"
                sx={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    pt: isDesktop ? 5 : 10,
                }}
            >
                <Box
                    sx={{
                        width: '100%',
                        maxWidth: 840,
                        mx: 'auto',
                        px: { xs: 2, sm: 4 },
                        pb: 6,
                        flex: 1,
                    }}
                >
                    <Stack spacing={4}>
                        {/* 1. OVERVIEW */}
                        <Box id="overview" sx={{ scrollMarginTop: 84 }}>
                            <Stack direction="row" spacing={1} sx={{ mb: 1.5, flexWrap: 'wrap' }}>
                                <Chip
                                    label="/developers"
                                    size="small"
                                    sx={{
                                        fontWeight: 800,
                                        color: 'var(--color-primary)',
                                        background:
                                            'color-mix(in srgb, var(--color-primary) 16%, transparent)',
                                    }}
                                />
                                <Chip
                                    label="React + Vite + MUI"
                                    size="small"
                                    sx={{
                                        fontWeight: 700,
                                        color: 'var(--color-text-muted)',
                                        background:
                                            'color-mix(in srgb, var(--glass-ink) 8%, transparent)',
                                    }}
                                />
                            </Stack>
                            <Typography
                                variant="h3"
                                sx={{
                                    fontWeight: 800,
                                    letterSpacing: '-0.03em',
                                    fontSize: { xs: '1.9rem', sm: '2.4rem' },
                                    mb: 1,
                                }}
                            >
                                Build Widgets for Billu&apos;s Diary
                            </Typography>
                            <Typography
                                sx={{
                                    color: 'var(--color-text-muted)',
                                    fontSize: '0.98rem',
                                    lineHeight: 1.65,
                                }}
                            >
                                Everything you need to build, theme, sync, and ship Core or Play
                                widgets on the Billu&apos;s Diary Home grid and standalone routes.
                            </Typography>
                        </Box>

                        {/* 1.5. ROUTE & ID FINDER */}
                        <Paper id="route-finder" variant="outlined" sx={{ ...cardSx, scrollMarginTop: 84 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.75 }}>
                                Route &amp; Widget ID Finder
                            </Typography>
                            <Typography sx={{ color: 'var(--color-text-muted)', fontSize: '0.88rem', mb: 2 }}>
                                Check if your standalone URL and <code>WidgetRegistry</code> ID are available before submitting a PR.
                            </Typography>
                            <RouteAvailabilityFinder />
                        </Paper>

                        {/* 2. QUICKSTART */}
                        <Paper id="quickstart" variant="outlined" sx={{ ...cardSx, scrollMarginTop: 84 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
                                1. Quickstart
                            </Typography>
                            <Typography
                                sx={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', mb: 2 }}
                            >
                                Create a folder under <code>src/widgets/yourwidget/</code>, wrap
                                your UI in <code>&lt;WidgetBase&gt;</code>, and register it with
                                React.lazy in <code>WidgetRegistry.jsx</code>.
                            </Typography>
                            <Stack spacing={2}>
                                <CodeCard
                                    title="src/widgets/mywidget/MyWidget.jsx"
                                    code={STARTER_SNIPPET}
                                />
                                <CodeCard
                                    title="src/widgets/WidgetRegistry.jsx"
                                    code={REGISTRY_SNIPPET}
                                />
                            </Stack>
                        </Paper>

                        {/* 3. REGISTRY & BOUNDS */}
                        <Paper id="registry" variant="outlined" sx={{ ...cardSx, scrollMarginTop: 84 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
                                2. Widget Registry &amp; Grid Bounds
                            </Typography>
                            <Typography
                                sx={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', mb: 2 }}
                            >
                                Desktop grids allow free resizing above <code>minDW / minDH</code>.
                                Mobile enforces a global <code>4×1</code> minimum and{' '}
                                <code>12×3</code> maximum.
                            </Typography>
                            <Box sx={{ overflowX: 'auto' }}>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={{ color: 'var(--color-text)', fontWeight: 800 }}>
                                                Field
                                            </TableCell>
                                            <TableCell sx={{ color: 'var(--color-text)', fontWeight: 800 }}>
                                                Type
                                            </TableCell>
                                            <TableCell sx={{ color: 'var(--color-text)', fontWeight: 800 }}>
                                                Purpose
                                            </TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {REGISTRY_FIELDS.map(([field, type, desc]) => (
                                            <TableRow key={field}>
                                                <TableCell
                                                    sx={{
                                                        color: 'var(--color-primary)',
                                                        fontWeight: 700,
                                                        fontFamily: 'monospace',
                                                    }}
                                                >
                                                    {field}
                                                </TableCell>
                                                <TableCell
                                                    sx={{
                                                        color: 'var(--color-text-muted)',
                                                        fontFamily: 'monospace',
                                                        fontSize: '0.8rem',
                                                    }}
                                                >
                                                    {type}
                                                </TableCell>
                                                <TableCell sx={{ color: 'var(--color-text)' }}>
                                                    {desc}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </Box>
                        </Paper>

                        {/* 4. SYNC & STORAGE */}
                        <Paper id="storage" variant="outlined" sx={{ ...cardSx, scrollMarginTop: 84 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
                                3. Local-First Sync &amp; Quota Safety
                            </Typography>
                            <Typography
                                sx={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', mb: 2 }}
                            >
                                Always use <code>subscribeToWidgetDoc</code> and{' '}
                                <code>saveWidgetDoc</code> from <code>@services/widgetdb</code>. It
                                hydrates from <code>localStorage</code> immediately for guests
                                (Feral Billu) and syncs to <code>users/&#123;uid&#125;/widgets/&#123;key&#125;</code>{' '}
                                when signed in.
                            </Typography>
                            <Alert
                                severity="info"
                                sx={{
                                    borderRadius: 'var(--rad-inner, 14px)',
                                    background:
                                        'color-mix(in srgb, var(--color-primary) 12%, transparent)',
                                    color: 'var(--color-text)',
                                    border: '1px solid color-mix(in srgb, var(--color-primary) 28%, transparent)',
                                    '& .MuiAlert-icon': { color: 'var(--color-primary)' },
                                }}
                            >
                                Debounce text writes by at least <strong>1000ms</strong> and never
                                call <code>saveWidgetDoc</code> unconditionally inside an{' '}
                                <code>onSnapshot</code> callback.
                            </Alert>
                        </Paper>

                        {/* 5. DESIGN TOKENS */}
                        <Paper id="tokens" variant="outlined" sx={{ ...cardSx, scrollMarginTop: 84 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
                                4. Design System &amp; Theme Tokens
                            </Typography>
                            <Typography
                                sx={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', mb: 2 }}
                            >
                                Never hardcode theme colors. Use CSS variables, canonical{' '}
                                <code>&lt;PillButton&gt;</code> primitives, and{' '}
                                <code>.billu-scroll</code> for any scrollable container.
                            </Typography>
                            <Box sx={{ overflowX: 'auto' }}>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={{ color: 'var(--color-text)', fontWeight: 800 }}>
                                                CSS Variable
                                            </TableCell>
                                            <TableCell sx={{ color: 'var(--color-text)', fontWeight: 800 }}>
                                                Usage
                                            </TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {DESIGN_TOKENS.map(([token, usage]) => (
                                            <TableRow key={token}>
                                                <TableCell
                                                    sx={{
                                                        color: 'var(--color-primary)',
                                                        fontWeight: 700,
                                                        fontFamily: 'monospace',
                                                    }}
                                                >
                                                    {token}
                                                </TableCell>
                                                <TableCell sx={{ color: 'var(--color-text)' }}>
                                                    {usage}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </Box>
                        </Paper>

                        {/* 6. STANDALONE & FAQ */}
                        <Box id="standalone" sx={{ scrollMarginTop: 84 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>
                                5. Standalone Pages &amp; FAQ
                            </Typography>
                            <Stack spacing={1.25}>
                                <Accordion
                                    disableGutters
                                    elevation={0}
                                    sx={{
                                        borderRadius: 'var(--rad-inner, 14px) !important',
                                        background:
                                            'color-mix(in srgb, var(--color-surface) 84%, transparent)',
                                        border: '1px solid var(--color-glass-border)',
                                        '&::before': { display: 'none' },
                                    }}
                                >
                                    <AccordionSummary>
                                        <Typography sx={{ fontWeight: 700, fontSize: '0.92rem' }}>
                                            How do I publish a standalone widget page (like /wordle)?
                                        </Typography>
                                    </AccordionSummary>
                                    <AccordionDetails>
                                        <Typography
                                            sx={{
                                                fontSize: '0.88rem',
                                                color: 'var(--color-text-muted)',
                                                lineHeight: 1.6,
                                            }}
                                        >
                                            Wrap your widget inside{' '}
                                            <code>&lt;StandaloneShell title=&quot;...&quot; user=&#123;user&#125;&gt;</code>{' '}
                                            and add a lazy route in <code>src/App.jsx</code>. It
                                            automatically provides the bounded showcase frame,
                                            sign-in pill, and <code>&lt;BilluFooter /&gt;</code>.
                                        </Typography>
                                    </AccordionDetails>
                                </Accordion>

                                <Accordion
                                    disableGutters
                                    elevation={0}
                                    sx={{
                                        borderRadius: 'var(--rad-inner, 14px) !important',
                                        background:
                                            'color-mix(in srgb, var(--color-surface) 84%, transparent)',
                                        border: '1px solid var(--color-glass-border)',
                                        '&::before': { display: 'none' },
                                    }}
                                >
                                    <AccordionSummary>
                                        <Typography sx={{ fontWeight: 700, fontSize: '0.92rem' }}>
                                            How do I test my widget locally with DevPanel?
                                        </Typography>
                                    </AccordionSummary>
                                    <AccordionDetails>
                                        <Typography
                                            sx={{
                                                fontSize: '0.88rem',
                                                color: 'var(--color-text-muted)',
                                                lineHeight: 1.6,
                                            }}
                                        >
                                            Enable <strong>Developer Panel</strong> under{' '}
                                            <em>Settings → Preferences</em>. Tap any widget on the
                                            Home grid to inspect its live coordinates, dimensions,
                                            FPS, and localStorage state.
                                        </Typography>
                                    </AccordionDetails>
                                </Accordion>
                            </Stack>
                        </Box>
                    </Stack>
                </Box>

                <BilluFooter bordered />
            </Box>
        </Box>
    );
}
