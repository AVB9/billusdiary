// src/widgets/booknook/BooknookWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import SystemModal from '@modals/SystemModal';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';

const WIDGET_KEY = 'booknook';
const DEFAULT_DATA = { books: [], activeBookId: null };

export default function BooknookWidget() {
    const { uid } = useContext(UserDataContext);
    const [data, setData] = useState(DEFAULT_DATA);
    const [pageInput, setPageInput] = useState('');
    const [isEditingPage, setIsEditingPage] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [shelfTab, setShelfTab] = useState('reading'); // 'reading' | 'want'
    const [draftTitle, setDraftTitle] = useState('');
    const [draftAuthor, setDraftAuthor] = useState('');
    const [draftPages, setDraftPages] = useState('');
    const [toast, setToast] = useState('');

    useEffect(() => {
        const unsub = subscribeToWidgetDoc(uid, WIDGET_KEY, DEFAULT_DATA, (next) => {
            if (next && Array.isArray(next.books)) {
                setData({
                    books: next.books,
                    activeBookId: next.activeBookId ?? null,
                });
            }
        });
        return () => unsub?.();
    }, [uid]);

    const showToast = useCallback((msg) => {
        setToast(msg);
        setTimeout(() => setToast(''), 1600);
    }, []);

    const persist = useCallback(
        async (nextData) => {
            setData(nextData);
            try {
                await saveWidgetDoc(uid, WIDGET_KEY, nextData);
            } catch {
                showToast('Saved locally');
            }
        },
        [uid, showToast]
    );

    const readingBooks = useMemo(
        () => data.books.filter((b) => b.status === 'reading'),
        [data.books]
    );
    const wantBooks = useMemo(
        () => data.books.filter((b) => b.status === 'want'),
        [data.books]
    );

    const activeBook = useMemo(() => {
        if (!readingBooks.length) return null;
        return readingBooks.find((b) => b.id === data.activeBookId) || readingBooks[0];
    }, [readingBooks, data.activeBookId]);

    const commitPageNumber = useCallback(
        (rawVal) => {
            if (!activeBook) return;
            const parsed = Math.max(0, Math.min(activeBook.totalPages || 9999, Number(rawVal) || 0));
            const nextBooks = data.books.map((b) =>
                b.id === activeBook.id ? { ...b, currentPage: parsed } : b
            );
            persist({ ...data, books: nextBooks });
        },
        [activeBook, data, persist]
    );

    const handleAddBook = () => {
        const title = draftTitle.trim();
        const totalPages = Math.max(1, Number(draftPages) || 200);
        if (!title) return;
        const newBook = {
            id: `book-${Date.now()}`,
            title,
            author: draftAuthor.trim(),
            totalPages,
            currentPage: 0,
            status: shelfTab,
        };
        const nextBooks = [newBook, ...data.books];
        const nextActive =
            shelfTab === 'reading' ? newBook.id : (data.activeBookId ?? null);
        persist({ books: nextBooks, activeBookId: nextActive });
        setDraftTitle('');
        setDraftAuthor('');
        setDraftPages('');
        showToast(shelfTab === 'reading' ? 'Book started' : 'Added to Want to Read');
    };

    const handleStartReading = (bookId) => {
        const nextBooks = data.books.map((b) =>
            b.id === bookId ? { ...b, status: 'reading' } : b
        );
        persist({ books: nextBooks, activeBookId: bookId });
        setShelfTab('reading');
    };

    const handleDeleteBook = (bookId) => {
        const nextBooks = data.books.filter((b) => b.id !== bookId);
        const nextActive =
            data.activeBookId === bookId
                ? (nextBooks.find((b) => b.status === 'reading')?.id ?? null)
                : data.activeBookId;
        persist({ books: nextBooks, activeBookId: nextActive });
    };

    const percent =
        activeBook && activeBook.totalPages > 0
            ? Math.min(100, Math.round(((activeBook.currentPage || 0) / activeBook.totalPages) * 100))
            : 0;

    const displayedPageVal = isEditingPage
        ? pageInput
        : String(activeBook?.currentPage ?? 0);

    return (
        <>
            <WidgetBase toastMessage={toast}>
                {!activeBook ? (
                    <Box
                        onClick={() => setIsModalOpen(true)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) =>
                            (e.key === 'Enter' || e.key === ' ') && setIsModalOpen(true)
                        }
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
                        <Typography
                            sx={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-text)' }}
                        >
                            Booknook
                        </Typography>
                        <Typography sx={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
                            Tap to add what you're reading
                        </Typography>
                    </Box>
                ) : (
                    <Box
                        sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 1,
                            px: 0.5,
                            py: 0.25,
                        }}
                    >
                        {/* Top: Title + Author + % Pill (tapping opens shelf modal) */}
                        <Box
                            onClick={() => setIsModalOpen(true)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) =>
                                (e.key === 'Enter' || e.key === ' ') && setIsModalOpen(true)
                            }
                            sx={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: 1,
                                cursor: 'pointer',
                                userSelect: 'none',
                            }}
                        >
                            <Box sx={{ minWidth: 0 }}>
                                <Typography
                                    noWrap
                                    sx={{
                                        fontSize: '0.96rem',
                                        fontWeight: 800,
                                        color: 'var(--color-text)',
                                        lineHeight: 1.2,
                                    }}
                                >
                                    {activeBook.title}
                                </Typography>
                                {activeBook.author && (
                                    <Typography
                                        noWrap
                                        sx={{
                                            fontSize: '0.74rem',
                                            color: 'var(--color-text-muted)',
                                            mt: 0.2,
                                        }}
                                    >
                                        {activeBook.author}
                                    </Typography>
                                )}
                            </Box>
                            <Typography
                                sx={{
                                    fontSize: '0.74rem',
                                    fontWeight: 800,
                                    color: 'var(--color-primary)',
                                    px: 1.05,
                                    py: 0.25,
                                    borderRadius: 'var(--rad-pill)',
                                    background:
                                        'color-mix(in srgb, var(--color-primary) 16%, transparent)',
                                    fontVariantNumeric: 'tabular-nums',
                                    flexShrink: 0,
                                }}
                            >
                                {percent}%
                            </Typography>
                        </Box>

                        {/* Middle: Progress bar */}
                        <Box
                            onClick={() => setIsModalOpen(true)}
                            sx={{
                                width: '100%',
                                height: 7,
                                borderRadius: 'var(--rad-pill)',
                                background:
                                    'color-mix(in srgb, var(--color-text) 12%, transparent)',
                                overflow: 'hidden',
                                cursor: 'pointer',
                            }}
                        >
                            <Box
                                sx={{
                                    width: `${percent}%`,
                                    height: '100%',
                                    borderRadius: 'var(--rad-pill)',
                                    background:
                                        'linear-gradient(90deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 55%, var(--color-text) 45%))',
                                    transition: 'width 0.35s ease',
                                }}
                            />
                        </Box>

                        {/* Bottom: Direct inline page-number input */}
                        <Box
                            onClick={(e) => e.stopPropagation()}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 1,
                            }}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                                <Typography
                                    sx={{
                                        fontSize: '0.74rem',
                                        fontWeight: 600,
                                        color: 'var(--color-text-muted)',
                                    }}
                                >
                                    Page
                                </Typography>
                                <Box
                                    component="input"
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    max={activeBook.totalPages}
                                    value={displayedPageVal}
                                    aria-label="Current page number"
                                    onFocus={() => {
                                        setIsEditingPage(true);
                                        setPageInput(String(activeBook.currentPage ?? 0));
                                    }}
                                    onChange={(e) => setPageInput(e.target.value)}
                                    onBlur={() => {
                                        setIsEditingPage(false);
                                        commitPageNumber(pageInput);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.currentTarget.blur();
                                        }
                                    }}
                                    sx={{
                                        width: '58px',
                                        px: 0.85,
                                        py: 0.35,
                                        borderRadius: '10px',
                                        border: '1px solid var(--color-glass-border)',
                                        background:
                                            'color-mix(in srgb, var(--color-bg) 52%, transparent)',
                                        color: 'var(--color-text)',
                                        fontFamily: 'inherit',
                                        fontSize: '0.82rem',
                                        fontWeight: 700,
                                        textAlign: 'center',
                                        fontVariantNumeric: 'tabular-nums',
                                        outline: 'none',
                                        '&:focus': {
                                            borderColor: 'var(--color-primary)',
                                        },
                                    }}
                                />
                                <Typography
                                    sx={{
                                        fontSize: '0.78rem',
                                        fontWeight: 600,
                                        color: 'var(--color-text-muted)',
                                        fontVariantNumeric: 'tabular-nums',
                                    }}
                                >
                                    / {activeBook.totalPages}
                                </Typography>
                            </Box>

                            <Box
                                component="button"
                                type="button"
                                onClick={() => setIsModalOpen(true)}
                                sx={{
                                    border: 'none',
                                    outline: 'none',
                                    cursor: 'pointer',
                                    px: 1.1,
                                    py: 0.35,
                                    borderRadius: '12px',
                                    background:
                                        'color-mix(in srgb, var(--color-text) 8%, transparent)',
                                    color: 'var(--color-text-muted)',
                                    fontFamily: 'inherit',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                }}
                            >
                                Shelf
                            </Box>
                        </Box>
                    </Box>
                )}
            </WidgetBase>

            <SystemModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title="Booknook"
                subtitle="Manage your Reading and Want to Read shelves"
                onConfirm={draftTitle.trim() ? handleAddBook : () => setIsModalOpen(false)}
                confirmText={draftTitle.trim() ? 'Add Book' : 'Done'}
                cancelText="Close"
            >
                <Stack spacing={2}>
                    {/* Shelf Tabs */}
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        {[
                            { id: 'reading', label: `Reading (${readingBooks.length})` },
                            { id: 'want', label: `Want to Read (${wantBooks.length})` },
                        ].map((t) => {
                            const active = shelfTab === t.id;
                            return (
                                <Box
                                    key={t.id}
                                    component="button"
                                    type="button"
                                    onClick={() => setShelfTab(t.id)}
                                    sx={{
                                        flex: 1,
                                        border: 'none',
                                        outline: 'none',
                                        cursor: 'pointer',
                                        py: 0.85,
                                        borderRadius: '14px',
                                        fontFamily: 'inherit',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        background: active
                                            ? 'var(--color-primary)'
                                            : 'color-mix(in srgb, var(--color-text) 8%, transparent)',
                                        color: active ? 'var(--color-bg)' : 'var(--color-text-muted)',
                                    }}
                                >
                                    {t.label}
                                </Box>
                            );
                        })}
                    </Box>

                    {/* Quick Add Form */}
                    <Stack spacing={1}>
                        <input
                            type="text"
                            placeholder="Book title"
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            maxLength={80}
                            style={{
                                width: '100%',
                                padding: '10px 14px',
                                borderRadius: 'var(--rad-md)',
                                border: '1px solid var(--color-glass-border)',
                                background: 'color-mix(in srgb, var(--color-bg) 55%, transparent)',
                                color: 'var(--color-text)',
                                fontSize: '0.9rem',
                                outline: 'none',
                            }}
                        />
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            <input
                                type="text"
                                placeholder="Author (optional)"
                                value={draftAuthor}
                                onChange={(e) => setDraftAuthor(e.target.value)}
                                maxLength={60}
                                style={{
                                    flex: 1,
                                    padding: '10px 14px',
                                    borderRadius: 'var(--rad-md)',
                                    border: '1px solid var(--color-glass-border)',
                                    background: 'color-mix(in srgb, var(--color-bg) 55%, transparent)',
                                    color: 'var(--color-text)',
                                    fontSize: '0.88rem',
                                    outline: 'none',
                                }}
                            />
                            <input
                                type="number"
                                inputMode="numeric"
                                placeholder="Pages"
                                value={draftPages}
                                onChange={(e) => setDraftPages(e.target.value)}
                                min={1}
                                style={{
                                    width: '96px',
                                    padding: '10px 12px',
                                    borderRadius: 'var(--rad-md)',
                                    border: '1px solid var(--color-glass-border)',
                                    background: 'color-mix(in srgb, var(--color-bg) 55%, transparent)',
                                    color: 'var(--color-text)',
                                    fontSize: '0.88rem',
                                    outline: 'none',
                                }}
                            />
                        </Box>
                    </Stack>

                    {/* Shelf List */}
                    <Stack spacing={0.85}>
                        {(shelfTab === 'reading' ? readingBooks : wantBooks).map((book) => {
                            const isActive = book.id === activeBook?.id;
                            return (
                                <Box
                                    key={book.id}
                                    onClick={() =>
                                        shelfTab === 'reading'
                                            ? persist({ ...data, activeBookId: book.id })
                                            : handleStartReading(book.id)
                                    }
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1,
                                        px: 1.4,
                                        py: 1,
                                        borderRadius: 'var(--rad-md)',
                                        cursor: 'pointer',
                                        border: isActive
                                            ? '1px solid var(--color-primary)'
                                            : '1px solid var(--color-glass-border)',
                                        background: isActive
                                            ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                                            : 'color-mix(in srgb, var(--color-bg) 42%, transparent)',
                                    }}
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography
                                            noWrap
                                            sx={{
                                                fontSize: '0.88rem',
                                                fontWeight: 700,
                                                color: 'var(--color-text)',
                                            }}
                                        >
                                            {book.title}
                                        </Typography>
                                        <Typography
                                            noWrap
                                            sx={{ fontSize: '0.73rem', color: 'var(--color-text-muted)' }}
                                        >
                                            {book.author ? `${book.author} · ` : ''}
                                            {shelfTab === 'reading'
                                                ? `p. ${book.currentPage || 0}/${book.totalPages}`
                                                : `${book.totalPages} pages · Tap to start`}
                                        </Typography>
                                    </Box>
                                    <Button
                                        size="small"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteBook(book.id);
                                        }}
                                        sx={{
                                            minWidth: 0,
                                            px: 1.1,
                                            color: 'var(--color-text-muted)',
                                            fontSize: '0.74rem',
                                            fontWeight: 700,
                                            textTransform: 'none',
                                            borderRadius: 'var(--rad-pill)',
                                        }}
                                    >
                                        Remove
                                    </Button>
                                </Box>
                            );
                        })}
                    </Stack>
                </Stack>
            </SystemModal>
        </>
    );
}
