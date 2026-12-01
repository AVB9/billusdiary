// src/blog/blogPosts.js

export const BILLU_BLOG_POSTS = [
    {
        slug: 'welcome-to-billus-diary',
        title: "Welcome to Billu's Diary",
        excerpt:
            'A calm, tactile, local-first personal workspace with a sleeping 3D cat, modular widgets, daily todos, journaling, and planning.',
        publishedAt: '2026-12-01',
        readTime: '3 min read',
        category: 'Overview',
        tags: ['overview', 'guide', 'design'],
        sections: [
            {
                id: 'what-is-billus-diary',
                heading: "What is Billu's Diary?",
                paragraphs: [
                    "Billu's Diary is a personal productivity workspace designed to feel warm, quiet, and tactile instead of sterile. It brings together your daily tasks, free-flowing journal, long-term planner, and customizable home widgets under one frosted-glass roof.",
                    'Whether you use it as a guest (Feral Billu) stored entirely on your device or sign in with Google to sync across devices, everything loads instantaneously from local cache first.',
                ],
            },
            {
                id: 'core-spaces',
                heading: 'Five Focused Spaces',
                bullets: [
                    'Home: An interactive 3D sleeping cat companion above a free-form widget grid (Scratchpad, TODO, Goal, Focus Standby Mode, Habits, Booknook, Meoartist, Wordle, and Trivia).',
                    'Todo: Subject-grouped daily tasks with paw-to-scratch status cycling, mobile drag reordering, desktop Kanban, and instant tomorrow shifting.',
                    'Journal: A borderless daily writing canvas with Day Review mood pills that collapse into a clean floating dock.',
                    'Planner: Calendar-anchored target scheduling linked to your subjects and ultimate goal countdown.',
                    'Settings: Per-device custom themes, Frost Blur wallpapers, custom color pickers, Touch Paws, and full data export/wipe controls.',
                ],
            },
            {
                id: 'design-philosophy',
                heading: 'Design Philosophy',
                paragraphs: [
                    'Every surface follows concentric nested radii, borderless tonal pill buttons, natural spring curves, and zero visual clutter. Your accent color flows consistently across buttons, cat paws, scratch marks, and theme presets without overriding neutral glass legibility.',
                ],
            },
        ],
    },
    {
        slug: 'widget-developer-guide',
        title: "Building Widgets for Billu's Diary",
        excerpt:
            'A practical guide for creating core or play widgets using WidgetBase, WidgetRegistry, widgetdb, and StandaloneShell.',
        publishedAt: '2026-12-01',
        readTime: '5 min read',
        category: 'Developers',
        tags: ['developers', 'widgets', 'architecture'],
        sections: [
            {
                id: 'widget-anatomy',
                heading: '1. Widget Anatomy',
                paragraphs: [
                    "Every widget lives in its own folder under src/widgets/<widget-name>/ and wraps its content in <WidgetBase>. Widgets are code-split with React.lazy so they only load when placed on a user's grid.",
                ],
                code: `// src/widgets/mywidget/MyWidget.jsx
import WidgetBase from '@widgets/WidgetBase';
import { PillButton } from '@ui/Button';

export default function MyWidget() {
  return (
    <WidgetBase>
      {/* Derive all colors from CSS variables (--color-bg, --color-primary, --color-text) */}
      <PillButton variant="tint" size="sm">Action</PillButton>
    </WidgetBase>
  );
}`,
            },
            {
                id: 'registering-a-widget',
                heading: '2. Registering in WidgetRegistry',
                paragraphs: [
                    'Add your widget entry to WIDGET_DICTIONARY in src/widgets/WidgetRegistry.jsx with its desktop/mobile default dimensions (oDW, oDH, oMW, oMH), minimum bounds, and optional allowedMobileSizes.',
                    'Desktop grids support 100% free resizing above minDW/minDH, while mobile enforces a global 4×1 minimum and 12×3 maximum so no single widget overtakes the viewport.',
                ],
            },
            {
                id: 'persisting-state',
                heading: '3. Local-First Sync with widgetdb',
                paragraphs: [
                    'Use subscribeToWidgetDoc and saveWidgetDoc from @services/widgetdb. It hydrates synchronously from localStorage for guests and syncs to Firestore users/{uid}/widgets/{widgetKey} when signed in. Always debounce rapid text inputs (1000ms+) to keep Firestore writes lean.',
                ],
            },
            {
                id: 'ui-standards',
                heading: '4. UI & Standalone Standards',
                bullets: [
                    'Use <PillButton> from @ui/Button for all pill actions (borderless tonal tint/solid/neutral/danger, 30px sm or 36px md).',
                    'Never hardcode hex colors — always use --color-bg, --color-surface, --color-primary, --color-text, --color-text-muted, and --glass-ink.',
                    'Use .billu-scroll on any vertical scroll container for custom scrollbars, crisp edge fades, and dead-space padding.',
                    'For standalone shareable widget routes (like /wordle), wrap your widget in <StandaloneShell> so it automatically inherits the header, sign-in pill, and BilluFooter.',
                ],
            },
        ],
    },
    {
        slug: 'terms-and-conditions',
        title: 'Terms & Conditions',
        excerpt:
            "Simple, plain-language terms governing your use of Billu's Diary and its hosted services.",
        publishedAt: '2026-12-01',
        readTime: '2 min read',
        category: 'Legal',
        tags: ['legal', 'terms'],
        sections: [
            {
                id: 'acceptance',
                heading: '1. Using Billu’s Diary',
                paragraphs: [
                    "Billu's Diary is provided as a personal productivity web application built and maintained by Atharva Bedarkar (avb). By using the app, you agree to use it lawfully and respectfully.",
                ],
            },
            {
                id: 'your-content',
                heading: '2. Your Content & Ownership',
                paragraphs: [
                    'You retain 100% ownership of all journal entries, todos, planner targets, custom themes, and widget data you create. You can export a JSON backup or wipe your local data at any time from Settings → Account & Data.',
                ],
            },
            {
                id: 'availability',
                heading: '3. Service Availability',
                paragraphs: [
                    "Billu's Diary is provided on an \"as is\" basis without warranties of uninterrupted availability. Because the app is local-first, your cached data remains accessible offline even when cloud sync is unavailable.",
                ],
            },
        ],
    },
    {
        slug: 'privacy-policy',
        title: 'Privacy Policy',
        excerpt:
            'How your data is stored locally, synced via Firebase when signed in, and kept under your control.',
        publishedAt: '2026-12-01',
        readTime: '2 min read',
        category: 'Legal',
        tags: ['legal', 'privacy'],
        sections: [
            {
                id: 'what-we-store',
                heading: '1. Data Storage',
                paragraphs: [
                    'In Guest mode (Feral Billu), your tasks, journal entries, themes, wallpapers, and widget states stay strictly inside your browser’s localStorage and IndexedDB.',
                    'When you sign in with Google, your workspace documents sync to your private Firebase Firestore path (users/{uid}/...) protected by strict user-scoped security rules. Wallpapers remain local to each device and are never uploaded to the cloud.',
                ],
            },
            {
                id: 'zero-tracking',
                heading: '2. No Ads or Third-Party Tracking',
                paragraphs: [
                    "Billu's Diary does not sell your data, run ad trackers, or share your journal or tasks with third parties.",
                ],
            },
            {
                id: 'your-controls',
                heading: '3. Export & Deletion Controls',
                paragraphs: [
                    'You can download a complete backup of your local data, clear widget caches, or wipe all local data directly inside Settings → Account & Data.',
                ],
            },
        ],
    },
];

export function getBlogPostBySlug(slug) {
    return BILLU_BLOG_POSTS.find((p) => p.slug === slug) || null;
}
