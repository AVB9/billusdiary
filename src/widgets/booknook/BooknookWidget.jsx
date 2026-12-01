// src/widgets/booknook/BooknookWidget.jsx
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import WidgetBase from '@widgets/WidgetBase';
import { useWidgetSize } from '@widgets/useWidgetSize';
import { PillButton } from '@ui/Button';
import GlassInput from '@ui/GlassInput';
import SystemModal from '@modals/SystemModal';
import { UserDataContext } from '@/hooks/userDataContext';
import { saveWidgetDoc, subscribeToWidgetDoc } from '@services/widgetdb';

const WIDGET_KEY = 'booknook';
const DEFAULT_DATA = { books: [], activeBookId: null };

function BooknookBody({
    activeBook,
    percent,
    displayedPageVal,
    onFocusPage,
    onChangePage,
    onBlurPage,
    onOpenModal,
}) {
    const { isMicro, isStrip, isCompact, height } = useWidgetSize();
    const isSingleRow = isMicro || isStrip || (height > 0 && height < 155);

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
                <Typography sx={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
                    Tap to add a book
                </Typography>
            </Box>
        );
    }

    if (isSingleRow) {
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
                    justifyContent: 'center',
                    gap: 0.75,
                    cursor: 'pointer',
                    userSelect: 'none',
                    px: 0.5,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap sx={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--color-text)' }}>
                            {activeBook.title}
                        </Typography>
                        <Typography noWrap sx={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                            p. {activeBook.currentPage || 0} / {activeBook.totalPages}
                        </Typography>
                    </Box>
                    <Typography
                        sx={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            color: 'var(--color-primary)',
                            px: 1,
                            py: 0.25,
                            borderRadius: 'var(--rad-pill)',
                            background: 'color-mix(in srgb, var(--color-primary) 16%, transparent)',
                            flexShrink: 0,
                        }}
                    >
                        {percent}%
                    </Typography>
                </Box>
                <Box
                    sx={{
                        width: '100%',
                        height: 6,
                        borderRadius: 'var(--rad-pill)',
                        background: 'color-mix(in srgb, var(--glass-ink) 12%, transparent)',
                        overflow: 'hidden',
                    }}
                >
                    <Box
                        sx={{
                            width: `${percent}%`,
                            height: '100%',
                            borderRadius: 'var(--rad-pill)',
                            background: 'var(--color-primary)',
                            transition: 'width 0.35s ease',
                        }}
                    />
                </Box>
            </Box>
        );
    }

    return (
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
            <Box
                onClick={onOpenModal}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenModal()}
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
                    <Typography noWrap sx={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1.2 }}>
                        {activeBook.title}
                    </Typography>
                    {!isCompact && activeBook.author && (
                        <Typography noWrap sx={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', mt: 0.2 }}>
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
                        background: 'color-mix(in srgb, var(--color-primary) 16%, transparent)',
                        fontVariantNumeric: 'tabular-nums',
                        flexShrink: 0,
                    }}
                >
                    {percent}%
                </Typography>
            </Box>

            <Box
                onClick={onOpenModal}
                sx={{
                    width: '100%',
                    height: 7,
                    borderRadius: 'var(--rad-pill)',
                    background: 'color-mix(in srgb, var(--glass-ink) 12%, transparent)',
                    overflow: 'hidden',
                    cursor: 'pointer',
                }}
            >
                <Box
                    sx={{
                        width: `${percent}%`,
                        height: '100%',
                        borderRadius: 'var(--rad-pill)',
                        background: 'linear-gradient(90deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 55%, var(--color-text) 45%))',
                        transition: 'width 0.35s ease',
                    }}
                />
            </Box>

            <Box
                onClick={(e) => e.stopPropagation()}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.75 }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.55 }}>
                    <Typography sx={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                        p.
                    </Typography>
                    <Box
                        component="input"
                        type="search"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        enterKeyHint="done"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-form-type="other"
                        value={displayedPageVal}
                        aria-label="Current page number"
                        onFocus={onFocusPage}
                        onChange={(e) => onChangePage(e.target.value)}
                        onBlur={onBlurPage}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                        }}
                        sx={{
                            width: '54px',
                            px: 0.75,
                            py: 0.3,
                            borderRadius: '10px',
                            border: '1px solid var(--color-glass-border)',
                            background: 'color-mix(in srgb, var(--color-bg) 52%, transparent)',
                            color: 'var(--color-text)',
                            fontFamily: 'inherit',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            textAlign: 'center',
                            fontVariantNumeric: 'tabular-nums',
                            outline: 'none',
                            '&:focus': { borderColor: 'var(--color-primary)' },
                        }}
                    />
                    <Typography sx={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--color-text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                        /{activeBook.totalPages}
                    </Typography>
                </Box>
                {!isCompact && (
                    <PillButton variant="neutral" size="sm" onClick={onOpenModal}>
                        Shelf
                    </PillButton>
                )}
            </Box>
        </Box>
    );
}

export default function BooknookWidget() {
    const { uid } = useContext(UserDataContext);
    const [data, setData] = useState(DEFAULT_DATA);
    const [pageInput, setPageInput] = useState('');
    const [isEditingPage, setIsEditingPage] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [shelfTab, setShelfTab] = useState('reading');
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

    const readingBooks = useMemo(() => data.books.filter((b) => b.status === 'reading'), [data.books]);
    const wantBooks = useMemo(() => data.books.filter((b) => b.status === 'want'), [data.books]);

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
        const nextActive = shelfTab === 'reading' ? newBook.id : (data.activeBookId ?? null);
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

    const displayedPageVal = isEditingPage ? pageInput : String(activeBook?.currentPage ?? 0);

    return (
        <>
            <WidgetBase toastMessage={toast} minRenderWidth={125} minRenderHeight={64}>
                <BooknookBody
                    activeBook={activeBook}
                    percent={percent}
                    displayedPageVal={displayedPageVal}
                    onFocusPage={() => {
                        setIsEditingPage(true);
                        setPageInput(String(activeBook?.currentPage ?? 0));
                    }}
                    onChangePage={setPageInput}
                    onBlurPage={() => {
                        setIsEditingPage(false);
                        commitPageNumber(pageInput);
                    }}
                    onOpenModal={() => setIsModalOpen(true)}
                />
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
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <PillButton
                            variant={shelfTab === 'reading' ? 'tint' : 'neutral'}
                            size="md"
                            fullWidth
                            onClick={() => setShelfTab('reading')}
                        >
                            Reading ({readingBooks.length})
                        </PillButton>
                        <PillButton
                            variant={shelfTab === 'want' ? 'tint' : 'neutral'}
                            size="md"
                            fullWidth
                            onClick={() => setShelfTab('want')}
                        >
                            Want ({wantBooks.length})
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
                            <Box sx={{ width: '92px', flexShrink: 0 }}>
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
                                        borderRadius: 'var(--rad-inner, 14px)',
                                        cursor: 'pointer',
                                        background: isActive
                                            ? 'color-mix(in srgb, var(--color-primary) 16%, transparent)'
                                            : 'color-mix(in srgb, var(--glass-ink) 6%, transparent)',
                                    }}
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography noWrap sx={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-text)' }}>
                                            {book.title}
                                        </Typography>
                                        <Typography noWrap sx={{ fontSize: '0.73rem', color: 'var(--color-text-muted)' }}>
                                            {book.author ? `${book.author} · ` : ''}
                                            {shelfTab === 'reading'
                                                ? `p. ${book.currentPage || 0}/${book.totalPages}`
                                                : `${book.totalPages} pages · Tap to start`}
                                        </Typography>
                                    </Box>
                                    <PillButton
                                        variant="danger"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteBook(book.id);
                                        }}
                                    >
                                        Remove
                                    </PillButton>
                                </Box>
                            );
                        })}
                    </Stack>
                </Stack>
            </SystemModal>
        </>
    );
}
