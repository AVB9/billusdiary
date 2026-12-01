// src/blog/BillusBlogPost.jsx
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import BilluFooter from '@ui/BilluFooter';
import { PillButton } from '@ui/Button';
import { getBlogPostBySlug } from '@/blog/blogPosts';
import '@/blog/billusblog.css';

function formatReadableDate(publishedAt) {
    const parts = String(publishedAt || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return publishedAt || '';
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
    });
}

export default function BillusBlogPost() {
    const { slug } = useParams();
    const post = getBlogPostBySlug(slug);
    const [readProgress, setReadProgress] = useState(0);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [slug]);

    useEffect(() => {
        const update = () => {
            const docEl = document.documentElement;
            const max = Math.max(1, docEl.scrollHeight - window.innerHeight);
            setReadProgress(Math.min(100, Math.max(0, (window.scrollY / max) * 100)));
        };
        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        return () => {
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, [slug]);

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // ignore clipboard errors
        }
    };

    if (!post) {
        return (
            <div className="billu-blog-page">
                <section className="billu-blog-section">
                    <div className="billu-blog-container" style={{ textAlign: 'center', paddingTop: 60 }}>
                        <span className="billu-blog-eyebrow">/404</span>
                        <h1 className="billu-blog-heading">Page not found</h1>
                        <p className="billu-blog-subtitle" style={{ margin: '0 auto 24px' }}>
                            This Billu&apos;s Blog entry doesn&apos;t exist yet.
                        </p>
                        <Link to="/billusblog" style={{ textDecoration: 'none' }}>
                            <PillButton variant="tint" size="md">
                                ← Back to /billusblog
                            </PillButton>
                        </Link>
                    </div>
                </section>
                <BilluFooter bordered />
            </div>
        );
    }

    return (
        <div className="billu-blog-page">
            <div
                className="billu-reading-track"
                role="progressbar"
                aria-label="Reading progress"
                aria-valuenow={Math.round(readProgress)}
                aria-valuemin={0}
                aria-valuemax={100}
            >
                <div
                    className="billu-reading-fill"
                    style={{ transform: `scaleX(${readProgress / 100})` }}
                />
            </div>

            <div className="billu-article-sticky">
                <div className="billu-blog-container billu-article-nav">
                    <Link to="/billusblog" style={{ textDecoration: 'none' }}>
                        <PillButton variant="neutral" size="sm">
                            ← /billusblog
                        </PillButton>
                    </Link>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <PillButton variant="tint" size="sm" onClick={handleCopyLink}>
                            {copied ? 'Copied' : 'Copy Link'}
                        </PillButton>
                        <Link to="/" style={{ textDecoration: 'none' }}>
                            <PillButton variant="neutral" size="sm">
                                Open App
                            </PillButton>
                        </Link>
                    </div>
                </div>
            </div>

            <section className="billu-blog-section" style={{ paddingTop: 0 }}>
                <div className="billu-blog-container">
                    <div className="billu-article-grid">
                        <article className="billu-article-body">
                            <div className="billu-blog-card-meta" style={{ marginBottom: 10 }}>
                                <span>{formatReadableDate(post.publishedAt)}</span>
                                <span style={{ opacity: 0.45 }}>/</span>
                                <span style={{ color: 'var(--color-text-muted)' }}>
                                    {post.readTime}
                                </span>
                            </div>

                            <h1 className="billu-blog-heading" style={{ marginBottom: 12 }}>
                                {post.title}
                            </h1>
                            <p className="billu-blog-subtitle" style={{ marginBottom: 16 }}>
                                {post.excerpt}
                            </p>

                            <ul className="billu-blog-tags" style={{ marginBottom: 28 }}>
                                {post.tags.map((t) => (
                                    <li key={t} className="billu-blog-tag">
                                        {t}
                                    </li>
                                ))}
                            </ul>

                            {post.sections.map((sec) => (
                                <section key={sec.id}>
                                    <h2 id={sec.id}>{sec.heading}</h2>
                                    {sec.paragraphs?.map((para, i) => (
                                        <p key={i}>{para}</p>
                                    ))}
                                    {sec.bullets && (
                                        <ul>
                                            {sec.bullets.map((b, i) => (
                                                <li key={i}>{b}</li>
                                            ))}
                                        </ul>
                                    )}
                                    {sec.code && (
                                        <pre>
                                            <code>{sec.code}</code>
                                        </pre>
                                    )}
                                </section>
                            ))}
                        </article>

                        {post.sections.length > 0 && (
                            <aside className="billu-article-toc" aria-label="On this page">
                                <p className="billu-article-toc-title">On this page</p>
                                <ul className="billu-article-toc-list">
                                    {post.sections.map((sec) => (
                                        <li key={sec.id}>
                                            <a href={`#${sec.id}`}>{sec.heading}</a>
                                        </li>
                                    ))}
                                </ul>
                            </aside>
                        )}
                    </div>
                </div>
            </section>

            <BilluFooter bordered />
        </div>
    );
}
