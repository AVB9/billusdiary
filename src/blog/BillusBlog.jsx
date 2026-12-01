// src/blog/BillusBlog.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BilluLogo from '@ui/BilluLogo';
import BilluFooter from '@ui/BilluFooter';
import { PillButton } from '@ui/Button';
import { BILLU_BLOG_POSTS } from '@/blog/blogPosts';
import '@/blog/billusblog.css';

function formatShortDate(publishedAt) {
    const parts = String(publishedAt || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return publishedAt;
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
    });
}

export default function BillusBlog() {
    const [searchQuery, setSearchQuery] = useState('');
    const [railState, setRailState] = useState({ litIndex: 0, fillProgress: 0 });
    const searchInputRef = useRef(null);

    const allTags = useMemo(() => {
        const set = new Set();
        for (const p of BILLU_BLOG_POSTS) {
            for (const t of p.tags || []) set.add(t);
        }
        return Array.from(set);
    }, []);

    const displayedPosts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return BILLU_BLOG_POSTS;
        return BILLU_BLOG_POSTS.filter((p) => {
            const hay = `${p.title} ${p.excerpt} ${p.category} ${(p.tags || []).join(' ')}`.toLowerCase();
            return hay.includes(q);
        });
    }, [searchQuery]);

    // '/' keyboard shortcut focuses search (matching portfolio blog)
    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
                setSearchQuery('');
                searchInputRef.current?.blur();
                return;
            }
            if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
                const tag = (e.target?.tagName || '').toLowerCase();
                if (tag !== 'input' && tag !== 'textarea') {
                    e.preventDefault();
                    searchInputRef.current?.focus();
                }
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    // Progressive scroll-lit timeline rail
    useEffect(() => {
        if (displayedPosts.length === 0) return undefined;
        const updateRail = () => {
            const triggerY = window.innerHeight * 0.56;
            const atBottom =
                window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 20;
            if (atBottom) {
                setRailState({ litIndex: displayedPosts.length - 1, fillProgress: 1 });
                return;
            }
            let litIndex = 0;
            const rects = displayedPosts.map((p) => {
                const el = document.getElementById(`billu-post-${p.slug}`);
                return el ? el.getBoundingClientRect() : null;
            });
            for (let i = 0; i < rects.length; i += 1) {
                if (rects[i] && rects[i].top <= triggerY) litIndex = i;
            }
            const activeRect = rects[litIndex];
            const fillProgress =
                activeRect && activeRect.height > 0
                    ? Math.max(0, Math.min(1, (triggerY - activeRect.top) / activeRect.height))
                    : 0;
            setRailState({ litIndex, fillProgress });
        };
        updateRail();
        window.addEventListener('scroll', updateRail, { passive: true });
        window.addEventListener('resize', updateRail);
        return () => {
            window.removeEventListener('scroll', updateRail);
            window.removeEventListener('resize', updateRail);
        };
    }, [displayedPosts]);

    return (
        <div className="billu-blog-page">
            <section className="billu-blog-section">
                <div className="billu-blog-container">
                    <header className="billu-blog-hero">
                        <div>
                            <span className="billu-blog-eyebrow">/billusblog</span>
                            <h1 className="billu-blog-heading">Billu&apos;s Diary</h1>
                            <p className="billu-blog-subtitle">
                                Guides, widget developer docs, release notes, and privacy
                                commitments for Billu&apos;s Diary.
                            </p>

                            <div className="billu-blog-actions">
                                <Link to="/" style={{ textDecoration: 'none' }}>
                                    <PillButton variant="solid" size="md">
                                        Open Diary
                                    </PillButton>
                                </Link>
                                <Link
                                    to="/billusblog/widget-developer-guide"
                                    style={{ textDecoration: 'none' }}
                                >
                                    <PillButton variant="tint" size="md">
                                        Widget Dev Guide
                                    </PillButton>
                                </Link>
                                <a
                                    href="https://atharvabedarkar.web.app"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ textDecoration: 'none' }}
                                >
                                    <PillButton variant="neutral" size="md">
                                        avb ↗
                                    </PillButton>
                                </a>
                            </div>
                        </div>

                        {/* Replaces portfolio index.log with the iconic Billu reading cat SVG */}
                        <aside className="billu-blog-cat-showcase" aria-label="Billu mascot and topics">
                            <BilluLogo size={118} style={{ position: 'relative', zIndex: 1 }} />
                            <div className="billu-blog-topics" aria-label="Filter by topic">
                                {allTags.map((tag) => {
                                    const active =
                                        searchQuery.trim().toLowerCase() === tag.toLowerCase();
                                    return (
                                        <button
                                            key={tag}
                                            type="button"
                                            className={`billu-blog-topic-pill ${active ? 'is-active' : ''}`}
                                            onClick={() => setSearchQuery(active ? '' : tag)}
                                        >
                                            {tag}
                                        </button>
                                    );
                                })}
                            </div>
                        </aside>
                    </header>

                    <div className="billu-blog-controls">
                        <div className="billu-blog-origin">
                            <span className="billu-blog-origin-dot" aria-hidden="true" />
                            <span className="billu-blog-year-pill">
                                {searchQuery.trim()
                                    ? `${displayedPosts.length} matching`
                                    : '2026'}
                            </span>
                        </div>

                        <div className="billu-blog-search-box">
                            <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="var(--color-text-muted)"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            <input
                                ref={searchInputRef}
                                type="search"
                                className="billu-blog-search-input"
                                placeholder="search docs & posts..."
                                autoComplete="off"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                aria-label="Search Billu's Blog"
                            />
                            {searchQuery ? (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Clear search"
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--color-text-muted)',
                                        cursor: 'pointer',
                                        padding: '0 2px',
                                        fontSize: '0.95rem',
                                    }}
                                >
                                    ×
                                </button>
                            ) : (
                                <kbd className="billu-blog-kbd" aria-hidden="true">
                                    /
                                </kbd>
                            )}
                        </div>
                    </div>

                    {displayedPosts.length === 0 ? (
                        <p style={{ color: 'var(--color-text-muted)', padding: '24px 0' }}>
                            No matching entries for &ldquo;{searchQuery.trim()}&rdquo;.
                        </p>
                    ) : (
                        <div className="billu-blog-rail">
                            {displayedPosts.map((post, idx) => {
                                const isLit = idx <= railState.litIndex;
                                const segFill =
                                    idx < railState.litIndex
                                        ? 1
                                        : idx === railState.litIndex
                                          ? railState.fillProgress
                                          : 0;
                                const isLast = idx === displayedPosts.length - 1;

                                return (
                                    <div
                                        key={post.slug}
                                        id={`billu-post-${post.slug}`}
                                        className={`billu-blog-rail-item ${isLit ? 'is-active' : ''} ${
                                            isLast ? 'is-last' : ''
                                        }`}
                                        style={{ '--seg-fill': segFill }}
                                    >
                                        <div className="billu-blog-rail-col" aria-hidden="true">
                                            <span className="billu-blog-rail-node" />
                                            <span className="billu-blog-rail-line">
                                                <span className="billu-blog-rail-line-fill" />
                                            </span>
                                        </div>

                                        <div className="billu-blog-rail-content">
                                            <span className="billu-blog-date">
                                                {formatShortDate(post.publishedAt)}
                                            </span>
                                            <Link
                                                to={`/billusblog/${post.slug}`}
                                                className="billu-blog-card"
                                            >
                                                <div className="billu-blog-card-meta">
                                                    <span>{post.category}</span>
                                                    <span style={{ opacity: 0.45 }}>·</span>
                                                    <span style={{ color: 'var(--color-text-muted)' }}>
                                                        {post.readTime}
                                                    </span>
                                                </div>
                                                <h2 className="billu-blog-card-title">
                                                    {post.title}
                                                </h2>
                                                <p className="billu-blog-card-excerpt">
                                                    {post.excerpt}
                                                </p>
                                                <ul className="billu-blog-tags">
                                                    {post.tags.map((t) => (
                                                        <li key={t} className="billu-blog-tag">
                                                            {t}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </Link>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

            <BilluFooter bordered />
        </div>
    );
}
