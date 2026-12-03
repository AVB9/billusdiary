// src/widgets/booknook/BooknookWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import { PillButton } from '@ui/Button';
import GlassInput from '@ui/GlassInput';
import EditableListRow from '@ui/EditableListRow';
import SystemModal from '@modals/SystemModal';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';

const WIDGET_KEY = 'booknook';
const DEFAULT_DATA = { books: [], activeBookId: null };

// Canonical borderless PillButton for +1 page linear advancement (matches exact PillButton radius & sizing)
function PagePill({ currentPage = 0, totalPages = 0, showTotal = true, compact = false, onAdvance }) {
    const isFinished = totalPages > 0 && currentPage >= totalPages;
    return (
        <PillButton
            variant="tint"
            size="sm"
            aria-label={`Page ${currentPage}${totalPages ? ` of ${totalPages}` : ''}. Tap to add 1 page.`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur?.();
                onAdvance();
            }}
            sx={{
                height: compact ? '26px' : '30px',
                px: compact ? '11px' : '13px',
                borderRadius: 'var(--rad-control, 12px)',
                fontSize: compact ? '0.72rem' : '0.76rem',
                fontVariantNumeric: 'tabular-nums',
                gap: '4px',
                flexShrink: 0,
            }}
        >
            <span>
                p. {currentPage}
                {showTotal && totalPages > 0 ? `/${totalPages}` : ''}
            </span>
            {!isFinished && (
                <Box component="span" sx={{ fontSize: '0.65rem', opacity: 0.72, fontWeight: 800 }}>
                    +1
                </Box>
            )}
        </PillButton>
    );
}

// Vertical indicator dots showing multiple Reading books (signals vertical flick affordance)
function VerticalReadingDots({ count, activeIdx }) {
    if (count <= 1) return null;
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.4,
                flexShrink: 0,
            }}
            aria-hidden="true"
        >
            {Array.from({ length: Math.min(count, 5) }).map((_, i) => (
                <Box
                    key={i}
                    sx={{
                        width: 4,
                        height: i === activeIdx ? 12 : 4,
                        borderRadius: 'var(--rad-pill)',
                        background:
                            i === activeIdx
                                ? 'var(--color-primary)'
                                : 'color-mix(in srgb, var(--glass-ink) 24%, transparent)',
                        transition: 'height 0.2s ease, background 0.2s ease',
                    }}
                />
            ))}
        </Box>
    );
}

function BooknookBody({
    activeBook,
    readingBooks,
    wantBooks,
    onAdvanceBookPage,
    onSelectReadingBook,
    onCycleReadingBook,
    onStartReading,
    onOpenModal,
}) {
    const { width, height } = useWidgetSize();
    const flickRef = useRef({ active: false, startX: 0, startY: 0, swiped: false });

    const isSingleRow = height > 0 && height < 155;
    const isNarrow = width > 0 && width < 235;
    const isBoard = width >= 340 && height >= 240;
    const canFlick = readingBooks.length > 1;

    const activeIdx = Math.max(
        0,
        readingBooks.findIndex((b) => b.id === activeBook?.id)
    );
    const otherReadingBooks = useMemo(
        () => readingBooks.filter((b) => b.id !== activeBook?.id),
        [readingBooks, activeBook]
    );

    // Operational vertical flick (up/down) with pointer capture so page scroll never steals it
    const handleFlickDown = (e) => {
        if (!canFlick) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        flickRef.current = { active: true, startX: e.clientX, startY: e.clientY, swiped: false };
    };

    const handleFlickUp = (e) => {
        if (!flickRef.current.active) return;
        flickRef.current.active = false;
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        const dx = e.clientX - flickRef.current.startX;
        const dy = e.clientY - flickRef.current.startY;
        if (Math.abs(dy) > 22 && Math.abs(dy) > Math.abs(dx)) {
            flickRef.current.swiped = true;
            // Flick up -> next book; flick down -> previous book
            onCycleReadingBook(dy < 0 ? 1 : -1);
            window.setTimeout(() => {
                flickRef.current.swiped = false;
            }, 90);
        }
    };

    const handleFlickCancel = () => {
        flickRef.current.active = false;
    };

    const handleCardClick = () => {
        if (flickRef.current.swiped) return;
        onOpenModal();
    };

    if (!activeBook) {
        return (
            <Box
                onClick={onOpenModal}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenModal()}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 0.35,
                    cursor: 'pointer',
                    userSelect: 'none',
                    textAlign: 'center',
                    px: 1,
                }}
            >
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-text)' }}>
                    Booknook
                </Typography>
                <Typography sx={{ fontSize: '0.73rem', color: 'var(--color-text-muted)' }}>
                    {wantBooks.length > 0
                        ? `${wantBooks.length} in Want To · Tap to start`
                        : 'Tap to add a book'}
                </Typography>
            </Box>
        );
    }

    // 1. MINI (narrow 1-row — top-left Booknook eyebrow + book title + author + borderless page pill + vertical flick)
    if (isSingleRow && isNarrow) {
        return (
            <Box
                onClick={handleCardClick}
                onPointerDown={handleFlickDown}
                onPointerUp={handleFlickUp}
                onPointerCancel={handleFlickCancel}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenModal()}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 0.25,
                    px: 0.35,
                    py: 0.15,
                    cursor: 'pointer',
                    userSelect: 'none',
                    touchAction: canFlick ? 'none' : 'auto',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
                    <Typography
                        sx={{
                            fontSize: '0.6rem',
                            fontWeight: 800,
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                            color: 'var(--color-primary)',
                            lineHeight: 1,
                        }}
                    >
                        Booknook
                    </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5, minWidth: 0 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography
                            noWrap
                            sx={{
                                fontSize: '0.8rem',
                                fontWeight: 800,
                                color: 'var(--color-text)',
                                lineHeight: 1.15,
                            }}
                        >
                            {activeBook.title}
                        </Typography>
                        {activeBook.author && (
                            <Typography
                                noWrap
                                sx={{
                                    fontSize: '0.64rem',
                                    fontWeight: 600,
                                    color: 'var(--color-text-muted)',
                                    lineHeight: 1.1,
                                }}
                            >
                                {activeBook.author}
                            </Typography>
                        )}
                    </Box>
                    <VerticalReadingDots count={readingBooks.length} activeIdx={activeIdx} />
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <PagePill
                        currentPage={activeBook.currentPage || 0}
                        totalPages={activeBook.totalPages}
                        showTotal={width === 0 || width >= 165}
                        compact
                        onAdvance={() => onAdvanceBookPage(activeBook.id)}
                    />
                </Box>
            </Box>
        );
    }

    // 2. STRIP (wide 1-row — top-left Booknook + book name + author on left, borderless page pill + vertical flick dots on right)
    if (isSingleRow) {
        return (
            <Box
                onClick={handleCardClick}
                onPointerDown={handleFlickDown}
                onPointerUp={handleFlickUp}
                onPointerCancel={handleFlickCancel}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenModal()}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.25,
                    px: 0.75,
                    cursor: 'pointer',
                    userSelect: 'none',
                    touchAction: canFlick ? 'none' : 'auto',
                }}
            >
                <Box sx={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 0.2 }}>
                    <Typography
                        sx={{
                            fontSize: '0.62rem',
                            fontWeight: 800,
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                            color: 'var(--color-primary)',
                            lineHeight: 1,
                        }}
                    >
                        Booknook
                    </Typography>
                    <Typography
                        noWrap
                        sx={{
                            fontSize: '0.94rem',
                            fontWeight: 800,
                            color: 'var(--color-text)',
                            lineHeight: 1.15,
                        }}
                    >
                        {activeBook.title}
                    </Typography>
                    {activeBook.author && (
                        <Typography
                            noWrap
                            sx={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-text-muted)' }}
                        >
                            {activeBook.author}
                        </Typography>
                    )}
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                    <PagePill
                        currentPage={activeBook.currentPage || 0}
                        totalPages={activeBook.totalPages}
                        onAdvance={() => onAdvanceBookPage(activeBook.id)}
                    />
                    <VerticalReadingDots count={readingBooks.length} activeIdx={activeIdx} />
                </Box>
            </Box>
        );
    }

    // 3. BAR & TALL (narrow multi-row — top-left Booknook + active book + author + borderless page pill + vertical flick)
    if (isNarrow) {
        const isTall = height >= 260;
        const nextShelfBook = otherReadingBooks[0] || wantBooks[0] || null;

        return (
            <Box
                onClick={handleCardClick}
                onPointerDown={handleFlickDown}
                onPointerUp={handleFlickUp}
                onPointerCancel={handleFlickCancel}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenModal()}
                sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 1,
                    p: 0.5,
                    cursor: 'pointer',
                    userSelect: 'none',
                    touchAction: canFlick ? 'none' : 'auto',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 0.5 }}>
                    <Typography
                        sx={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                            color: 'var(--color-primary)',
                        }}
                    >
                        Booknook
                    </Typography>
                    <VerticalReadingDots count={readingBooks.length} activeIdx={activeIdx} />
                </Box>

                <Box sx={{ my: 'auto', minWidth: 0 }}>
                    <Typography
                        sx={{
                            fontSize: isTall ? '1.08rem' : '0.98rem',
                            fontWeight: 800,
                            color: 'var(--color-text)',
                            lineHeight: 1.2,
                            display: '-webkit-box',
                            WebkitLineClamp: isTall ? 3 : 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                        }}
                    >
                        {activeBook.title}
                    </Typography>
                    {activeBook.author && (
                        <Typography
                            noWrap
                            sx={{
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                color: 'var(--color-text-muted)',
                                mt: 0.35,
                            }}
                        >
                            {activeBook.author}
                        </Typography>
                    )}
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                    <PagePill
                        currentPage={activeBook.currentPage || 0}
                        totalPages={activeBook.totalPages}
                        onAdvance={() => onAdvanceBookPage(activeBook.id)}
                    />

                    {isTall && nextShelfBook && (
                        <Box
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (nextShelfBook.status === 'reading') {
                                    onSelectReadingBook(nextShelfBook.id);
                                } else {
                                    onStartReading(nextShelfBook.id);
                                }
                            }}
                            sx={{
                                px: 1,
                                py: 0.6,
                                borderRadius: 'var(--rad-sm, 10px)',
                                background: 'color-mix(in srgb, var(--glass-ink) 5%, transparent)',
                                minWidth: 0,
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: '0.6rem',
                                    fontWeight: 800,
                                    letterSpacing: '0.07em',
                                    textTransform: 'uppercase',
                                    color: 'var(--color-text-muted)',
                                }}
                            >
                                {nextShelfBook.status === 'reading' ? 'Also Reading' : 'Want To'}
                            </Typography>
                            <Typography
                                noWrap
                                sx={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--color-text)' }}
                            >
                                {nextShelfBook.title}
                            </Typography>
                        </Box>
                    )}
                </Box>
            </Box>
        );
    }

    // 4. WIDE & BOARD (2-column: active book + page pill on left, billu-scroll shelf on right)
    const shelfEntries = [
        ...otherReadingBooks.map((b) => ({ ...b, section: 'reading' })),
        ...wantBooks.map((b) => ({ ...b, section: 'want' })),
    ];

    return (
        <Box
            onClick={handleCardClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenModal()}
            sx={{
                width: '100%',
                height: '100%',
                display: 'grid',
                gridTemplateColumns: isBoard
                    ? 'minmax(150px, 0.95fr) minmax(0, 1.15fr)'
                    : 'minmax(135px, 0.95fr) minmax(0, 1.05fr)',
                gap: isBoard ? 2 : 1.5,
                p: isBoard ? 1 : 0.65,
                alignItems: 'stretch',
                cursor: 'pointer',
                userSelect: 'none',
            }}
        >
            {/* Left Active Book Pillar */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    p: isBoard ? 1.5 : 1.15,
                    borderRadius: 'var(--rad-md, 14px)',
                    background: 'color-mix(in srgb, var(--glass-ink) 4%, transparent)',
                    border: '1px solid color-mix(in srgb, var(--glass-ink) 8%, transparent)',
                    minWidth: 0,
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        letterSpacing: '0.09em',
                        textTransform: 'uppercase',
                        color: 'var(--color-primary)',
                    }}
                >
                    Booknook
                </Typography>

                <Box sx={{ my: 'auto', py: 0.75, minWidth: 0 }}>
                    <Typography
                        sx={{
                            fontSize: isBoard ? '1.18rem' : '1.02rem',
                            fontWeight: 800,
                            color: 'var(--color-text)',
                            lineHeight: 1.2,
                            display: '-webkit-box',
                            WebkitLineClamp: isBoard ? 3 : 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                        }}
                    >
                        {activeBook.title}
                    </Typography>
                    {activeBook.author && (
                        <Typography
                            noWrap
                            sx={{
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                color: 'var(--color-text-muted)',
                                mt: 0.35,
                            }}
                        >
                            {activeBook.author}
                        </Typography>
                    )}
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.75 }}>
                    <PagePill
                        currentPage={activeBook.currentPage || 0}
                        totalPages={activeBook.totalPages}
                        onAdvance={() => onAdvanceBookPage(activeBook.id)}
                    />
                </Box>
            </Box>

            {/* Right Scrollable Shelf (.billu-scroll: fade + custom scrollbar + dead space) */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    minWidth: 0,
                    minHeight: 0,
                    py: 0.25,
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        color: 'var(--color-text-muted)',
                        mb: 0.85,
                        flexShrink: 0,
                    }}
                >
                    On Your Shelf
                </Typography>

                {shelfEntries.length > 0 ? (
                    <Box
                        className="billu-scroll"
                        onPointerDown={(e) => e.stopPropagation()}
                        sx={{
                            flex: 1,
                            minHeight: 0,
                            touchAction: 'pan-y',
                            pr: 0.35,
                        }}
                    >
                        <Stack spacing={0.6} sx={{ minWidth: 0 }}>
                            {shelfEntries.map((book) => {
                                const isReading = book.section === 'reading';
                                return (
                                    <Box
                                        key={book.id}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (isReading) onSelectReadingBook(book.id);
                                            else onStartReading(book.id);
                                        }}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 0.75,
                                            px: 1.05,
                                            py: 0.65,
                                            borderRadius: 'var(--rad-sm, 10px)',
                                            background: 'color-mix(in srgb, var(--glass-ink) 5%, transparent)',
                                            border: '1px solid color-mix(in srgb, var(--glass-ink) 8%, transparent)',
                                            minWidth: 0,
                                        }}
                                    >
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography
                                                noWrap
                                                sx={{
                                                    fontSize: '0.78rem',
                                                    fontWeight: 700,
                                                    color: 'var(--color-text)',
                                                }}
                                            >
                                                {book.title}
                                            </Typography>
                                            <Typography
                                                noWrap
                                                sx={{
                                                    fontSize: '0.66rem',
                                                    fontWeight: 600,
                                                    color: isReading
                                                        ? 'var(--color-primary)'
                                                        : 'var(--color-text-muted)',
                                                }}
                                            >
                                                {isReading
                                                    ? `Reading · p. ${book.currentPage || 0}/${book.totalPages}`
                                                    : 'Want To'}
                                            </Typography>
                                        </Box>
                                    </Box>
                                );
                            })}
                        </Stack>
                    </Box>
                ) : (
                    <Box
                        sx={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textAlign: 'center',
                            borderRadius: 'var(--rad-md, 14px)',
                            border: '1px dashed color-mix(in srgb, var(--glass-ink) 12%, transparent)',
                            px: 1.5,
                        }}
                    >
                        <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-text)' }}>
                            Shelf is quiet
                        </Typography>
                        <Typography
                            sx={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', mt: 0.25 }}
                        >
                            Tap to add more books
                        </Typography>
                    </Box>
                )}
            </Box>
        </Box>
    );
}

const inlineFieldSx = {
    background: 'transparent',
    border: 'none',
    borderBottom: '1px solid color-mix(in srgb, var(--color-primary) 70%, transparent)',
    outline: 'none',
    color: 'var(--color-text)',
    fontFamily: 'inherit',
    py: 0.2,
};

export default function BooknookWidget() {
    const { uid } = useContext(UserDataContext);
    const [data, setData] = useState(DEFAULT_DATA);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [shelfTab, setShelfTab] = useState('reading');

    // Add-new book form
    const [draftTitle, setDraftTitle] = useState('');
    const [draftAuthor, setDraftAuthor] = useState('');
    const [draftPages, setDraftPages] = useState('');

    // Inline row edit state (shared EditableListRow pattern)
    const [editingBookId, setEditingBookId] = useState(null);
    const [editTitle, setEditTitle] = useState('');
    const [editAuthor, setEditAuthor] = useState('');
    const [editCurrentPage, setEditCurrentPage] = useState('');
    const [editTotalPages, setEditTotalPages] = useState('');

    const [toast, setToast] = useState('');
    const pendingWriteUntilRef = useRef(0);
    const dataRef = useRef(DEFAULT_DATA);

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            // Ignore stale in-flight Firestore/local echoes right after a local write (prevents switch bounce)
            if (Date.now() < pendingWriteUntilRef.current) return;
            if (next && Array.isArray(next.books)) {
                const hydrated = {
                    books: next.books,
                    activeBookId: next.activeBookId ?? null,
                };
                dataRef.current = hydrated;
                setData(hydrated);
            }
        });
        return () => unsub?.();
    }, [uid]);

    const showToast = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1600);
    }, []);

    const persist = useCallback(
        async (nextDataOrUpdater) => {
            pendingWriteUntilRef.current = Date.now() + 1800;
            const resolved =
                typeof nextDataOrUpdater === 'function'
                    ? nextDataOrUpdater(dataRef.current)
                    : nextDataOrUpdater;
            if (!resolved) return;
            dataRef.current = resolved;
            setData(resolved);
            try {
                await saveWidgetDoc(uid, WIDGET_KEY, resolved);
            } catch {
                showToast('Saved locally');
            }
        },
        [uid, showToast]
    );

    const readingBooks = useMemo(() => data.books.filter((b) => b.status === 'reading'), [data.books]);
    const wantBooks = useMemo(() => data.books.filter((b) => b.status === 'want'), [data.books]);

    const activeBook = useMemo(() => {
        if (!readingBooks.length) return null;
        return readingBooks.find((b) => b.id === data.activeBookId) || readingBooks[0];
    }, [readingBooks, data.activeBookId]);

    const handleAdvanceBookPage = useCallback(
        (bookId) => {
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(8);
            }
            persist((prev) => ({
                ...prev,
                books: prev.books.map((b) => {
                    if (b.id !== bookId) return b;
                    const maxPages = b.totalPages || 9999;
                    const nextPage = Math.min(maxPages, (b.currentPage || 0) + 1);
                    return { ...b, currentPage: nextPage };
                }),
            }));
        },
        [persist]
    );

    const handleCycleReadingBook = useCallback(
        (dir) => {
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(8);
            }
            persist((prev) => {
                const currentReading = prev.books.filter((b) => b.status === 'reading');
                if (currentReading.length <= 1) return prev;
                const idx = currentReading.findIndex((b) => b.id === prev.activeBookId);
                const baseIdx = idx === -1 ? 0 : idx;
                const nextIdx = (baseIdx + dir + currentReading.length) % currentReading.length;
                return { ...prev, activeBookId: currentReading[nextIdx].id };
            });
        },
        [persist]
    );

    const handleCloseModal = () => {
        setEditingBookId(null);
        setIsModalOpen(false);
    };

    const handleAddBook = () => {
        const title = draftTitle.trim();
        if (!title) return;
        const totalPages = Math.max(1, Number(draftPages) || 200);
        const newBook = {
            id: `book-${Date.now()}`,
            title,
            author: draftAuthor.trim(),
            totalPages,
            currentPage: 0,
            status: shelfTab,
        };
        const nextBooks = [newBook, ...data.books];
        const nextActive = shelfTab === 'reading' ? newBook.id : (data.activeBookId ?? null);
        persist({ books: nextBooks, activeBookId: nextActive });
        setDraftTitle('');
        setDraftAuthor('');
        setDraftPages('');
        showToast(shelfTab === 'reading' ? 'Book started' : 'Added to Want To');
    };

    const handleCommitEditBook = (bookId) => {
        const cleaned = editTitle.trim();
        if (!cleaned) {
            setEditingBookId(null);
            return;
        }
        const totalPages = Math.max(1, Number(editTotalPages) || 200);
        const currentPage = Math.max(0, Math.min(totalPages, Number(editCurrentPage) || 0));
        const nextBooks = data.books.map((b) =>
            b.id === bookId
                ? {
                      ...b,
                      title: cleaned,
                      author: editAuthor.trim(),
                      totalPages,
                      currentPage,
                  }
                : b
        );
        persist({ ...data, books: nextBooks });
        setEditingBookId(null);
        showToast('Book updated');
    };

    const handleStartReading = (bookId) => {
        const nextBooks = data.books.map((b) =>
            b.id === bookId ? { ...b, status: 'reading' } : b
        );
        persist({ books: nextBooks, activeBookId: bookId });
        setShelfTab('reading');
    };

    const handleDeleteEditingBook = () => {
        if (!editingBookId) return;
        const nextBooks = data.books.filter((b) => b.id !== editingBookId);
        const nextActive =
            data.activeBookId === editingBookId
                ? (nextBooks.find((b) => b.status === 'reading')?.id ?? null)
                : data.activeBookId;
        persist({ books: nextBooks, activeBookId: nextActive });
        setEditingBookId(null);
        showToast('Book removed');
    };

    return (
        <>
            <WidgetBase toastMessage={toast}>
                <BooknookBody
                    activeBook={activeBook}
                    readingBooks={readingBooks}
                    wantBooks={wantBooks}
                    onAdvanceBookPage={handleAdvanceBookPage}
                    onSelectReadingBook={(id) => persist({ ...data, activeBookId: id })}
                    onCycleReadingBook={handleCycleReadingBook}
                    onStartReading={handleStartReading}
                    onOpenModal={() => setIsModalOpen(true)}
                />
            </WidgetBase>

            <SystemModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title="Booknook"
                subtitle="Tap the page pill to advance +1 page · Flick up or down on compact cards to switch books"
                onConfirm={draftTitle.trim() ? handleAddBook : handleCloseModal}
                confirmText={draftTitle.trim() ? 'Add Book' : 'Done'}
                cancelText="Close"
                customLeftAction={
                    editingBookId ? (
                        <PillButton variant="danger" size="sm" onClick={handleDeleteEditingBook}>
                            Delete
                        </PillButton>
                    ) : null
                }
            >
                <Stack spacing={2}>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <PillButton
                            variant={shelfTab === 'reading' ? 'tint' : 'neutral'}
                            size="md"
                            fullWidth
                            onClick={() => {
                                setEditingBookId(null);
                                setShelfTab('reading');
                            }}
                        >
                            Reading ({readingBooks.length})
                        </PillButton>
                        <PillButton
                            variant={shelfTab === 'want' ? 'tint' : 'neutral'}
                            size="md"
                            fullWidth
                            onClick={() => {
                                setEditingBookId(null);
                                setShelfTab('want');
                            }}
                        >
                            Want To ({wantBooks.length})
                        </PillButton>
                    </Box>

                    <Stack spacing={1}>
                        <GlassInput
                            name="billu-book-title"
                            placeholder="Book title"
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            maxLength={80}
                            style={{ textAlign: 'left' }}
                        />
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <GlassInput
                                    name="billu-book-author"
                                    placeholder="Author (optional)"
                                    value={draftAuthor}
                                    onChange={(e) => setDraftAuthor(e.target.value)}
                                    maxLength={60}
                                    style={{ textAlign: 'left' }}
                                />
                            </Box>
                            <Box sx={{ width: '88px', flexShrink: 0 }}>
                                <GlassInput
                                    name="billu-book-pages"
                                    type="number"
                                    inputMode="numeric"
                                    placeholder="Pages"
                                    value={draftPages}
                                    onChange={(e) => setDraftPages(e.target.value)}
                                />
                            </Box>
                        </Box>
                    </Stack>

                    <Stack spacing={0.85}>
                        {(shelfTab === 'reading' ? readingBooks : wantBooks).map((book) => {
                            const isActive = book.id === activeBook?.id;
                            const isEditing = editingBookId === book.id;
                            return (
                                <EditableListRow
                                    key={book.id}
                                    isActive={isActive}
                                    isEditing={isEditing}
                                    title={book.title}
                                    subtitle={
                                        `${book.author ? `${book.author} · ` : ''}` +
                                        (shelfTab === 'reading'
                                            ? `p. ${book.currentPage || 0}/${book.totalPages}`
                                            : `${book.totalPages} pages · Tap to start`)
                                    }
                                    onSelect={() =>
                                        shelfTab === 'reading'
                                            ? persist({ ...data, activeBookId: book.id })
                                            : handleStartReading(book.id)
                                    }
                                    onStartEdit={() => {
                                        setEditingBookId(book.id);
                                        setEditTitle(book.title);
                                        setEditAuthor(book.author || '');
                                        setEditCurrentPage(String(book.currentPage ?? 0));
                                        setEditTotalPages(String(book.totalPages ?? 200));
                                    }}
                                    onSaveEdit={() => handleCommitEditBook(book.id)}
                                    renderEditContent={() => (
                                        <Stack spacing={0.65}>
                                            <Box
                                                component="input"
                                                type="search"
                                                autoComplete="off"
                                                autoCorrect="off"
                                                spellCheck={false}
                                                enterKeyHint="done"
                                                data-lpignore="true"
                                                data-1p-ignore="true"
                                                data-form-type="other"
                                                value={editTitle}
                                                maxLength={80}
                                                onChange={(e) => setEditTitle(e.target.value)}
                                                onKeyDown={(e) => {
                                                    e.stopPropagation();
                                                    if (e.key === 'Enter') {
                                                        handleCommitEditBook(book.id);
                                                    } else if (e.key === 'Escape') {
                                                        setEditingBookId(null);
                                                    }
                                                }}
                                                sx={{
                                                    ...inlineFieldSx,
                                                    width: '100%',
                                                    fontSize: '0.86rem',
                                                    fontWeight: 700,
                                                }}
                                            />
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                                <Box
                                                    component="input"
                                                    type="search"
                                                    autoComplete="off"
                                                    autoCorrect="off"
                                                    spellCheck={false}
                                                    enterKeyHint="done"
                                                    data-lpignore="true"
                                                    data-1p-ignore="true"
                                                    data-form-type="other"
                                                    placeholder="Author"
                                                    value={editAuthor}
                                                    maxLength={60}
                                                    onChange={(e) => setEditAuthor(e.target.value)}
                                                    sx={{
                                                        ...inlineFieldSx,
                                                        flex: 1,
                                                        minWidth: 0,
                                                        fontSize: '0.74rem',
                                                        fontWeight: 600,
                                                        color: 'var(--color-text-muted)',
                                                    }}
                                                />
                                                {shelfTab === 'reading' && (
                                                    <Box
                                                        component="input"
                                                        type="search"
                                                        inputMode="numeric"
                                                        autoComplete="off"
                                                        data-lpignore="true"
                                                        data-1p-ignore="true"
                                                        placeholder="p."
                                                        value={editCurrentPage}
                                                        onChange={(e) =>
                                                            setEditCurrentPage(
                                                                e.target.value.replace(/[^0-9]/g, '')
                                                            )
                                                        }
                                                        sx={{
                                                            ...inlineFieldSx,
                                                            width: '44px',
                                                            fontSize: '0.74rem',
                                                            fontWeight: 700,
                                                            textAlign: 'center',
                                                            fontVariantNumeric: 'tabular-nums',
                                                        }}
                                                    />
                                                )}
                                                <Box
                                                    component="input"
                                                    type="search"
                                                    inputMode="numeric"
                                                    autoComplete="off"
                                                    data-lpignore="true"
                                                    data-1p-ignore="true"
                                                    placeholder="Total"
                                                    value={editTotalPages}
                                                    onChange={(e) =>
                                                        setEditTotalPages(
                                                            e.target.value.replace(/[^0-9]/g, '')
                                                        )
                                                    }
                                                    sx={{
                                                        ...inlineFieldSx,
                                                        width: '48px',
                                                        fontSize: '0.74rem',
                                                        fontWeight: 700,
                                                        textAlign: 'center',
                                                        fontVariantNumeric: 'tabular-nums',
                                                    }}
                                                />
                                            </Box>
                                        </Stack>
                                    )}
                                />
                            );
                        })}
                    </Stack>
                </Stack>
            </SystemModal>
        </>
    );
}
