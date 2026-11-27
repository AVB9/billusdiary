// src/tabs/settings/SubjectManager.jsx
import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import GlassInput from '@ui/GlassInput';
import Pill from '@ui/Pill';
import PillTray from '@ui/PillTray';
import SubjectTray from '@ui/SubjectTray';
import { PrimaryButton, SecondaryButton } from '@ui/Button';
import { useToast } from '@ui/Toast';
import SystemModal from '@modals/SystemModal';
import { DEFAULT_FOLDER_ID, SUBJECT_COLOR_PALETTE } from '@services/userdb';
import { useSubjects } from '@/hooks/useSubjects';

const cardStyles = {
    panel: {
        p: 'var(--pad-lg)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--pad-md)',
    },
    sectionLabel: {
        color: 'var(--color-text-muted)',
        textTransform: 'uppercase',
        letterSpacing: '1px',
        fontSize: '0.75rem',
        fontWeight: 800,
    },
    folderCard: {
        p: 'var(--pad-md)',
        borderRadius: 'var(--rad-md)',
        backgroundColor: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--pad-sm)',
    },
    subjectRow: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--pad-sm)',
        px: 'var(--pad-md)',
        py: '10px',
        borderRadius: 'var(--rad-sm)',
        backgroundColor: 'var(--color-glass-tint)',
        border: '1px solid var(--color-glass-border)',
    },
    deleteBtn: {
        width: '28px',
        height: '28px',
        borderRadius: 'var(--rad-circle)',
        border: '1px solid var(--color-danger-border)',
        backgroundColor: 'var(--color-danger-bg)',
        color: 'var(--color-danger)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1rem',
        fontWeight: 700,
        lineHeight: 1,
        cursor: 'pointer',
        flexShrink: 0,
        transition: 'var(--trans-fast)',
        '&:active': { transform: 'scale(0.92)' },
    },
    colorSwatchWrap: {
        width: '36px',
        height: '36px',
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

    const [previewSubjectId, setPreviewSubjectId] = useState(null);

    // Folder Modal: { mode: 'create' | 'rename', folderId?, name }
    const [folderModal, setFolderModal] = useState(null);
    // Subject Modal: { mode: 'add' | 'edit', folderId, targetFolderId, subjectId?, name, color }
    const [subjectModal, setSubjectModal] = useState(null);
    // Delete Modal: { kind: 'folder' | 'subject', folderId, subjectId?, title, subtitle }
    const [deleteModal, setDeleteModal] = useState(null);

    const openCreateFolder = () => {
        setFolderModal({ mode: 'create', name: '' });
    };

    const openRenameFolder = (folder) => {
        setFolderModal({ mode: 'rename', folderId: folder.id, name: folder.name });
    };

    const handleConfirmFolder = async () => {
        if (!folderModal) return;
        const result =
            folderModal.mode === 'create'
                ? await createFolder(folderModal.name)
                : await renameFolder(folderModal.folderId, folderModal.name);

        if (!result.ok) {
            showToast(result.error, 'error');
            return;
        }

        showToast(
            folderModal.mode === 'create' ? 'Folder created' : 'Folder renamed',
            'success'
        );
        setFolderModal(null);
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

    const handleConfirmSubject = async () => {
        if (!subjectModal) return;
        const result =
            subjectModal.mode === 'add'
                ? await addSubject(subjectModal.targetFolderId, {
                      name: subjectModal.name,
                      color: subjectModal.color,
                  })
                : await updateSubject(subjectModal.folderId, subjectModal.subjectId, {
                      name: subjectModal.name,
                      color: subjectModal.color,
                      targetFolderId: subjectModal.targetFolderId,
                  });

        if (!result.ok) {
            showToast(result.error, 'error');
            return;
        }

        showToast(
            subjectModal.mode === 'add' ? 'Subject added' : 'Subject updated',
            'success'
        );
        setSubjectModal(null);
    };

    const requestDeleteFolder = (folder) => {
        const count = folder.subjects?.length || 0;
        const subtitle =
            count > 0
                ? `Delete "${folder.name}" and its ${count} ${count === 1 ? 'subject' : 'subjects'}?`
                : `Delete the "${folder.name}" folder?`;

        setDeleteModal({
            kind: 'folder',
            folderId: folder.id,
            title: 'Delete Folder',
            subtitle,
        });
    };

    const requestDeleteSubject = (folderId, subject) => {
        setDeleteModal({
            kind: 'subject',
            folderId,
            subjectId: subject.id,
            title: 'Delete Subject',
            subtitle: `Remove "${subject.name}" from your subjects?`,
        });
    };

    const handleConfirmDelete = async () => {
        if (!deleteModal) return;
        const result =
            deleteModal.kind === 'folder'
                ? await deleteFolder(deleteModal.folderId)
                : await deleteSubject(deleteModal.folderId, deleteModal.subjectId);

        if (!result.ok) {
            showToast(result.error, 'error');
            return;
        }

        if (deleteModal.kind === 'subject' && previewSubjectId === deleteModal.subjectId) {
            setPreviewSubjectId(null);
        }

        showToast(
            deleteModal.kind === 'folder' ? 'Folder deleted' : 'Subject deleted',
            'success'
        );
        setDeleteModal(null);
        setSubjectModal(null);
    };

    return (
        <GlassPanel sx={cardStyles.panel}>
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 'var(--pad-sm)',
                }}
            >
                <Typography sx={cardStyles.sectionLabel}>
                    Subjects &amp; Folders
                </Typography>
                <Stack direction="row" spacing={1}>
                    <SecondaryButton
                        size="small"
                        onClick={openCreateFolder}
                        sx={{ fontSize: '0.75rem', px: 1.5 }}
                    >
                        + Folder
                    </SecondaryButton>
                    <PrimaryButton
                        size="small"
                        onClick={() => openAddSubject(DEFAULT_FOLDER_ID)}
                        sx={{ fontSize: '0.75rem', px: 1.5 }}
                    >
                        + Subject
                    </PrimaryButton>
                </Stack>
            </Box>

            {/* Hierarchical SubjectTray preview */}
            <Box
                sx={{
                    p: 'var(--pad-sm)',
                    borderRadius: 'var(--rad-md)',
                    backgroundColor: 'var(--color-glass-tint)',
                    border: '1px solid var(--color-glass-border)',
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.7rem',
                        color: 'var(--color-text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.8px',
                        textAlign: 'center',
                        mb: 0.5,
                    }}
                >
                    Selector Preview (tap folders to browse)
                </Typography>
                <SubjectTray
                    groups={groups}
                    selectedSubjectId={previewSubjectId}
                    onSelectSubject={(id) => setPreviewSubjectId(id)}
                    layout="brick"
                />
            </Box>

            {loading ? (
                <Typography
                    sx={{
                        fontSize: '0.85rem',
                        color: 'var(--color-text-muted)',
                        textAlign: 'center',
                        py: 2,
                    }}
                >
                    Loading subjects...
                </Typography>
            ) : (
                <Stack spacing={1.5}>
                    {groups.map((folder) => {
                        const subjects = folder.subjects || [];
                        return (
                            <Box key={folder.id} sx={cardStyles.folderCard}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 'var(--pad-sm)',
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Typography
                                            sx={{
                                                fontWeight: 800,
                                                fontSize: '0.95rem',
                                                color: 'var(--color-text)',
                                            }}
                                        >
                                            {folder.name}
                                        </Typography>
                                        {!folder.isDeletable && (
                                            <Box
                                                component="span"
                                                sx={{
                                                    fontSize: '0.65rem',
                                                    fontWeight: 700,
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.6px',
                                                    px: 1,
                                                    py: '2px',
                                                    borderRadius: 'var(--rad-pill)',
                                                    backgroundColor: 'var(--color-glass-bg)',
                                                    border: '1px solid var(--color-glass-border)',
                                                    color: 'var(--color-text-muted)',
                                                }}
                                            >
                                                Default
                                            </Box>
                                        )}
                                    </Box>

                                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                                        <SecondaryButton
                                            size="small"
                                            onClick={() => openAddSubject(folder.id)}
                                            sx={{ fontSize: '0.7rem', px: 1.25, py: 0.4, minWidth: 0 }}
                                        >
                                            + Add
                                        </SecondaryButton>
                                        {folder.isDeletable && (
                                            <>
                                                <SecondaryButton
                                                    size="small"
                                                    onClick={() => openRenameFolder(folder)}
                                                    sx={{ fontSize: '0.7rem', px: 1.25, py: 0.4, minWidth: 0 }}
                                                >
                                                    Rename
                                                </SecondaryButton>
                                                <Box
                                                    component="button"
                                                    type="button"
                                                    aria-label={`Delete ${folder.name} folder`}
                                                    onClick={() => requestDeleteFolder(folder)}
                                                    sx={cardStyles.deleteBtn}
                                                >
                                                    ×
                                                </Box>
                                            </>
                                        )}
                                    </Stack>
                                </Box>

                                {subjects.length === 0 ? (
                                    <Typography
                                        sx={{
                                            fontSize: '0.8rem',
                                            color: 'var(--color-text-muted)',
                                            fontStyle: 'italic',
                                        }}
                                    >
                                        No subjects in this folder yet.
                                    </Typography>
                                ) : (
                                    <Stack spacing={1}>
                                        {subjects.map((subject) => (
                                            <Box key={subject.id} sx={cardStyles.subjectRow}>
                                                <Box
                                                    sx={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: 'var(--pad-sm)',
                                                        minWidth: 0,
                                                        flex: 1,
                                                    }}
                                                >
                                                    <Box
                                                        component="span"
                                                        sx={{
                                                            width: '12px',
                                                            height: '12px',
                                                            borderRadius: 'var(--rad-circle)',
                                                            backgroundColor: subject.color,
                                                            boxShadow: 'var(--shadow-sm)',
                                                            flexShrink: 0,
                                                        }}
                                                    />
                                                    <Typography
                                                        sx={{
                                                            fontSize: '0.9rem',
                                                            fontWeight: 700,
                                                            color: 'var(--color-text)',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap',
                                                        }}
                                                    >
                                                        {subject.name}
                                                    </Typography>
                                                </Box>

                                                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                                                    <SecondaryButton
                                                        size="small"
                                                        onClick={() => openEditSubject(folder.id, subject)}
                                                        sx={{
                                                            fontSize: '0.7rem',
                                                            px: 1.25,
                                                            py: 0.35,
                                                            minWidth: 0,
                                                        }}
                                                    >
                                                        Edit
                                                    </SecondaryButton>
                                                    <Box
                                                        component="button"
                                                        type="button"
                                                        aria-label={`Delete ${subject.name}`}
                                                        onClick={() =>
                                                            requestDeleteSubject(folder.id, subject)
                                                        }
                                                        sx={cardStyles.deleteBtn}
                                                    >
                                                        ×
                                                    </Box>
                                                </Stack>
                                            </Box>
                                        ))}
                                    </Stack>
                                )}
                            </Box>
                        );
                    })}
                </Stack>
            )}

            {/* Folder Create / Rename Modal */}
            <SystemModal
                isOpen={Boolean(folderModal)}
                onClose={() => setFolderModal(null)}
                onConfirm={handleConfirmFolder}
                title={folderModal?.mode === 'create' ? 'New Folder' : 'Rename Folder'}
                subtitle="Group related subjects cleanly inside folders."
                confirmText={folderModal?.mode === 'create' ? 'Create' : 'Save'}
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
                        <Typography sx={{ ...cardStyles.sectionLabel, mb: 1, textAlign: 'center' }}>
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
                                    ...cardStyles.colorSwatchWrap,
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
                                    style={cardStyles.hiddenColorInput}
                                />
                            </Box>
                        </Box>
                    </Box>

                    {groups.length > 1 && (
                        <Box>
                            <Typography sx={{ ...cardStyles.sectionLabel, mb: 0.5, textAlign: 'center' }}>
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
        </GlassPanel>
    );
}
