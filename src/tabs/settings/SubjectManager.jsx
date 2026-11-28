// src/tabs/settings/SubjectManager.jsx
import { Fragment, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import GlassInput from '@ui/GlassInput';
import Pill from '@ui/Pill';
import PillTray from '@ui/PillTray';
import { SecondaryButton } from '@ui/Button';
import { useToast } from '@ui/Toast';
import SystemModal from '@modals/SystemModal';
import { DEFAULT_FOLDER_ID, SUBJECT_COLOR_PALETTE } from '@services/userdb';
import { useSubjects } from '@/hooks/useSubjects';
import { sanitizeName } from '@/utils/sanitize';

const styles = {
    sectionHeaderRow: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        px: '14px',
        mb: '6px',
    },
    sectionCaption: {
        color: 'var(--color-text-muted)',
        textTransform: 'uppercase',
        letterSpacing: '0.8px',
        fontSize: '0.72rem',
        fontWeight: 700,
    },
    groupPanel: {
        p: 0,
        overflow: 'hidden',
        borderRadius: 'var(--rad-lg)',
    },
    folderRow: {
        px: '16px',
        py: '13px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
    },
    folderHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        minHeight: '28px',
    },
    folderTitleBtn: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        background: 'none',
        border: 'none',
        padding: 0,
        margin: 0,
        color: 'var(--color-text)',
        fontFamily: 'inherit',
        fontSize: '0.92rem',
        fontWeight: 700,
        cursor: 'pointer',
        textAlign: 'left',
        minWidth: 0,
    },
    colorSwatchWrap: {
        width: '32px',
        height: '32px',
        borderRadius: 'var(--rad-circle)',
        border: '2px solid var(--color-glass-border)',
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: 'var(--shadow-sm)',
    },
    hiddenColorInput: {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        opacity: 0,
        cursor: 'pointer',
        border: 'none',
        padding: 0,
        margin: 0,
    },
};

export default function SubjectManager({ uid }) {
    const {
        groups,
        loading,
        createFolder,
        renameFolder,
        deleteFolder,
        addSubject,
        updateSubject,
        deleteSubject,
    } = useSubjects(uid);
    const { showToast } = useToast();

    // Folder Modal: { mode: 'create' | 'rename', folderId?, name, subjectCount? }
    const [folderModal, setFolderModal] = useState(null);
    // Subject Modal: { mode: 'add' | 'edit', folderId, targetFolderId, subjectId?, name, color }
    const [subjectModal, setSubjectModal] = useState(null);
    // Delete Modal: { kind: 'folder' | 'subject', folderId, subjectId?, title, subtitle }
    const [deleteModal, setDeleteModal] = useState(null);

    const openCreateFolder = () => {
        setFolderModal({ mode: 'create', name: '' });
    };

    const openEditFolder = (folder) => {
        setFolderModal({
            mode: 'rename',
            folderId: folder.id,
            name: folder.name,
            subjectCount: folder.subjects?.length || 0,
        });
    };

    const handleConfirmFolder = () => {
        if (!folderModal) return;
        const cleaned = sanitizeName(folderModal.name);
        if (!cleaned) {
            showToast('Folder name cannot be empty', 'error');
            return;
        }

        const payload = { ...folderModal, name: cleaned };
        setFolderModal(null);

        const op =
            payload.mode === 'create'
                ? createFolder(payload.name)
                : renameFolder(payload.folderId, payload.name);

        op.then((result) => {
            if (!result.ok) showToast(result.error, 'error');
        });
    };

    const openAddSubject = (folderId = DEFAULT_FOLDER_ID) => {
        setSubjectModal({
            mode: 'add',
            folderId,
            targetFolderId: folderId,
            name: '',
            color: SUBJECT_COLOR_PALETTE[0],
        });
    };

    const openEditSubject = (folderId, subject) => {
        setSubjectModal({
            mode: 'edit',
            folderId,
            targetFolderId: folderId,
            subjectId: subject.id,
            name: subject.name,
            color: subject.color || SUBJECT_COLOR_PALETTE[0],
        });
    };

    const handleConfirmSubject = () => {
        if (!subjectModal) return;
        const cleaned = sanitizeName(subjectModal.name);
        if (!cleaned) {
            showToast('Subject name cannot be empty', 'error');
            return;
        }

        const payload = { ...subjectModal, name: cleaned };
        setSubjectModal(null);

        const op =
            payload.mode === 'add'
                ? addSubject(payload.targetFolderId, {
                      name: payload.name,
                      color: payload.color,
                  })
                : updateSubject(payload.folderId, payload.subjectId, {
                      name: payload.name,
                      color: payload.color,
                      targetFolderId: payload.targetFolderId,
                  });

        op.then((result) => {
            if (!result.ok) showToast(result.error, 'error');
        });
    };

    const requestDeleteFolder = (folderId, name, count = 0) => {
        const subtitle =
            count > 0
                ? `Delete "${name}" and its ${count} ${count === 1 ? 'subject' : 'subjects'}?`
                : `Delete the "${name}" folder?`;

        setFolderModal(null);
        setDeleteModal({
            kind: 'folder',
            folderId,
            title: 'Delete Folder',
            subtitle,
        });
    };

    const requestDeleteSubject = (folderId, subject) => {
        setSubjectModal(null);
        setDeleteModal({
            kind: 'subject',
            folderId,
            subjectId: subject.id,
            title: 'Delete Subject',
            subtitle: `Remove "${subject.name}" from your subjects?`,
        });
    };

    const handleConfirmDelete = () => {
        if (!deleteModal) return;
        const payload = { ...deleteModal };
        setDeleteModal(null);

        const op =
            payload.kind === 'folder'
                ? deleteFolder(payload.folderId)
                : deleteSubject(payload.folderId, payload.subjectId);

        op.then((result) => {
            if (!result.ok) showToast(result.error, 'error');
        });
    };

    return (
        <Box>
            <Box sx={styles.sectionHeaderRow}>
                <Typography sx={styles.sectionCaption}>Subjects</Typography>
                <Button
                    size="small"
                    variant="text"
                    onClick={openCreateFolder}
                    sx={{
                        color: 'var(--color-primary)',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        textTransform: 'none',
                        minWidth: 0,
                        px: 1,
                        py: 0.25,
                    }}
                >
                    + New Folder
                </Button>
            </Box>

            <GlassPanel sx={styles.groupPanel}>
                {loading ? (
                    <Typography
                        sx={{
                            fontSize: '0.84rem',
                            color: 'var(--color-text-muted)',
                            textAlign: 'center',
                            py: 2.5,
                        }}
                    >
                        Loading subjects...
                    </Typography>
                ) : (
                    groups.map((folder, idx) => {
                        const subjects = folder.subjects || [];
                        return (
                            <Fragment key={folder.id}>
                                {idx > 0 && (
                                    <Divider
                                        sx={{
                                            ml: '16px',
                                            borderColor: 'var(--color-glass-border)',
                                        }}
                                    />
                                )}
                                <Box sx={styles.folderRow}>
                                    <Box sx={styles.folderHeader}>
                                        {folder.isDeletable ? (
                                            <Box
                                                component="button"
                                                type="button"
                                                onClick={() => openEditFolder(folder)}
                                                sx={styles.folderTitleBtn}
                                                title="Tap to rename or delete folder"
                                            >
                                                <Box
                                                    component="span"
                                                    sx={{
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        whiteSpace: 'nowrap',
                                                    }}
                                                >
                                                    {folder.name}
                                                </Box>
                                                <Box
                                                    component="span"
                                                    sx={{
                                                        fontSize: '0.9rem',
                                                        color: 'var(--color-text-muted)',
                                                        lineHeight: 1,
                                                    }}
                                                >
                                                    ›
                                                </Box>
                                            </Box>
                                        ) : (
                                            <Typography
                                                sx={{
                                                    fontSize: '0.92rem',
                                                    fontWeight: 700,
                                                    color: 'var(--color-text)',
                                                }}
                                            >
                                                {folder.name}
                                            </Typography>
                                        )}

                                        <IconButton
                                            size="small"
                                            aria-label={`Add subject to ${folder.name}`}
                                            onClick={() => openAddSubject(folder.id)}
                                            sx={{
                                                width: '28px',
                                                height: '28px',
                                                color: 'var(--color-primary)',
                                                backgroundColor: 'var(--color-glass-bg)',
                                                fontSize: '1.1rem',
                                                fontWeight: 700,
                                                '&:hover': {
                                                    backgroundColor: 'var(--color-glass-white)',
                                                },
                                            }}
                                        >
                                            +
                                        </IconButton>
                                    </Box>

                                    {subjects.length === 0 ? (
                                        <Typography
                                            sx={{
                                                fontSize: '0.78rem',
                                                color: 'var(--color-text-muted)',
                                            }}
                                        >
                                            Tap + to add a subject
                                        </Typography>
                                    ) : (
                                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                            {subjects.map((subject) => (
                                                <Chip
                                                    key={subject.id}
                                                    label={subject.name}
                                                    onClick={() =>
                                                        openEditSubject(folder.id, subject)
                                                    }
                                                    sx={{
                                                        height: '32px',
                                                        borderRadius: 'var(--rad-pill)',
                                                        backgroundColor: `color-mix(in srgb, ${subject.color} 18%, var(--color-glass-bg))`,
                                                        border: `1px solid color-mix(in srgb, ${subject.color} 42%, var(--color-glass-border))`,
                                                        color: 'var(--color-text)',
                                                        fontWeight: 600,
                                                        fontSize: '0.82rem',
                                                        '& .MuiChip-label': {
                                                            px: '12px',
                                                        },
                                                        '&:hover': {
                                                            backgroundColor: `color-mix(in srgb, ${subject.color} 26%, var(--color-glass-bg))`,
                                                        },
                                                    }}
                                                />
                                            ))}
                                        </Box>
                                    )}
                                </Box>
                            </Fragment>
                        );
                    })
                )}
            </GlassPanel>

            <Typography
                sx={{
                    fontSize: '0.72rem',
                    color: 'var(--color-text-muted)',
                    px: '14px',
                    mt: '6px',
                }}
            >
                Tap a subject chip to edit or delete. Tap custom folder names to rename.
            </Typography>

            {/* Folder Create / Edit Modal */}
            <SystemModal
                isOpen={Boolean(folderModal)}
                onClose={() => setFolderModal(null)}
                onConfirm={handleConfirmFolder}
                title={folderModal?.mode === 'create' ? 'New Folder' : 'Edit Folder'}
                subtitle="Group related subjects together."
                confirmText={folderModal?.mode === 'create' ? 'Create' : 'Save'}
                customLeftAction={
                    folderModal?.mode === 'rename' ? (
                        <SecondaryButton
                            size="small"
                            onClick={() =>
                                requestDeleteFolder(
                                    folderModal.folderId,
                                    folderModal.name,
                                    folderModal.subjectCount
                                )
                            }
                            sx={{
                                color: 'var(--color-danger)',
                                backgroundColor: 'var(--color-danger-bg)',
                                border: '1px solid var(--color-danger-border)',
                            }}
                        >
                            Delete
                        </SecondaryButton>
                    ) : null
                }
            >
                <GlassInput
                    autoFocus
                    type="text"
                    maxLength={32}
                    placeholder="e.g. Semester 4, Work..."
                    value={folderModal?.name || ''}
                    onChange={(e) =>
                        setFolderModal((prev) => ({ ...prev, name: e.target.value }))
                    }
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') handleConfirmFolder();
                    }}
                />
            </SystemModal>

            {/* Subject Add / Edit Modal */}
            <SystemModal
                isOpen={Boolean(subjectModal)}
                onClose={() => setSubjectModal(null)}
                onConfirm={handleConfirmSubject}
                title={subjectModal?.mode === 'add' ? 'Add Subject' : 'Edit Subject'}
                subtitle="Pick a name, color, and folder."
                confirmText={subjectModal?.mode === 'add' ? 'Add' : 'Save'}
                customLeftAction={
                    subjectModal?.mode === 'edit' ? (
                        <SecondaryButton
                            size="small"
                            onClick={() =>
                                requestDeleteSubject(subjectModal.folderId, {
                                    id: subjectModal.subjectId,
                                    name: subjectModal.name,
                                })
                            }
                            sx={{
                                color: 'var(--color-danger)',
                                backgroundColor: 'var(--color-danger-bg)',
                                border: '1px solid var(--color-danger-border)',
                            }}
                        >
                            Delete
                        </SecondaryButton>
                    ) : null
                }
            >
                <Stack spacing={2}>
                    <GlassInput
                        autoFocus
                        type="text"
                        maxLength={32}
                        placeholder="e.g. Calculus, Physics..."
                        value={subjectModal?.name || ''}
                        onChange={(e) =>
                            setSubjectModal((prev) => ({ ...prev, name: e.target.value }))
                        }
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleConfirmSubject();
                        }}
                    />

                    <Box>
                        <Typography sx={{ ...styles.sectionCaption, mb: 1, textAlign: 'center' }}>
                            Color
                        </Typography>
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexWrap: 'wrap',
                                gap: 1,
                            }}
                        >
                            {SUBJECT_COLOR_PALETTE.map((hex) => {
                                const isSelected =
                                    subjectModal?.color?.toLowerCase() === hex.toLowerCase();
                                return (
                                    <Box
                                        key={hex}
                                        component="button"
                                        type="button"
                                        aria-label={`Select color ${hex}`}
                                        onClick={() =>
                                            setSubjectModal((prev) => ({ ...prev, color: hex }))
                                        }
                                        sx={{
                                            width: '28px',
                                            height: '28px',
                                            borderRadius: 'var(--rad-circle)',
                                            backgroundColor: hex,
                                            border: isSelected
                                                ? '2px solid var(--color-text)'
                                                : '1px solid var(--color-glass-border)',
                                            transform: isSelected ? 'scale(1.15)' : 'scale(1)',
                                            transition: 'var(--trans-fast)',
                                            cursor: 'pointer',
                                            p: 0,
                                        }}
                                    />
                                );
                            })}

                            <Box
                                sx={{
                                    ...styles.colorSwatchWrap,
                                    backgroundColor: subjectModal?.color || SUBJECT_COLOR_PALETTE[0],
                                }}
                                title="Custom color"
                            >
                                <input
                                    type="color"
                                    aria-label="Custom subject color"
                                    value={subjectModal?.color || SUBJECT_COLOR_PALETTE[0]}
                                    onChange={(e) =>
                                        setSubjectModal((prev) => ({
                                            ...prev,
                                            color: e.target.value,
                                        }))
                                    }
                                    style={styles.hiddenColorInput}
                                />
                            </Box>
                        </Box>
                    </Box>

                    {groups.length > 1 && (
                        <Box>
                            <Typography sx={{ ...styles.sectionCaption, mb: 0.5, textAlign: 'center' }}>
                                Folder
                            </Typography>
                            <PillTray layout="brick">
                                {groups.map((g) => (
                                    <Pill
                                        key={g.id}
                                        label={g.name}
                                        isActive={subjectModal?.targetFolderId === g.id}
                                        onClick={() =>
                                            setSubjectModal((prev) => ({
                                                ...prev,
                                                targetFolderId: g.id,
                                            }))
                                        }
                                    />
                                ))}
                            </PillTray>
                        </Box>
                    )}
                </Stack>
            </SystemModal>

            {/* Delete Confirmation Modal */}
            <SystemModal
                isOpen={Boolean(deleteModal)}
                onClose={() => setDeleteModal(null)}
                onConfirm={handleConfirmDelete}
                title={deleteModal?.title || 'Confirm Delete'}
                subtitle={deleteModal?.subtitle}
                confirmText="Delete"
            >
                <Typography
                    sx={{
                        fontSize: '0.85rem',
                        color: 'var(--color-text-muted)',
                        textAlign: 'center',
                    }}
                >
                    This action cannot be undone.
                </Typography>
            </SystemModal>
        </Box>
    );
}
