// src/tabs/settings/SubjectManager.jsx
import { Fragment, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GlassPanel from '@ui/GlassPanel';
import GlassInput from '@ui/GlassInput';
import Pill from '@ui/Pill';
import PillTray from '@ui/PillTray';
import { SettingsListSkeleton } from '@ui/Skeleton';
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
        py: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
    },
    folderHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        minHeight: '24px',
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
    addChip: {
        height: '32px',
        borderRadius: 'var(--rad-pill)',
        backgroundColor: 'transparent',
        border: '1px dashed color-mix(in srgb, var(--color-primary) 55%, var(--color-glass-border))',
        color: 'var(--color-primary)',
        fontWeight: 700,
        fontSize: '0.8rem',
        '& .MuiChip-label': { px: '12px' },
        '@media (hover: hover) and (pointer: fine)': {
            '&:hover': {
                backgroundColor: 'color-mix(in srgb, var(--color-primary) 12%, transparent)',
            },
        },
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

    // Folder Sheet: { mode: 'create' | 'rename', folderId?, name, subjectCount?, confirmDelete? }
    const [folderModal, setFolderModal] = useState(null);
    // Subject Sheet: { mode: 'add' | 'edit', folderId, targetFolderId, subjectId?, name, color, confirmDelete? }
    const [subjectModal, setSubjectModal] = useState(null);

    const openCreateFolder = () => {
        setFolderModal({ mode: 'create', name: '', confirmDelete: false });
    };

    const openEditFolder = (folder) => {
        setFolderModal({
            mode: 'rename',
            folderId: folder.id,
            name: folder.name,
            subjectCount: folder.subjects?.length || 0,
            confirmDelete: false,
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

    const handleDeleteFolderClick = () => {
        if (!folderModal || folderModal.mode !== 'rename') return;
        // Inline two-step confirmation right inside the sheet (zero nested modal race)
        if (!folderModal.confirmDelete) {
            setFolderModal((prev) => ({ ...prev, confirmDelete: true }));
            return;
        }
        const folderId = folderModal.folderId;
        setFolderModal(null);
        deleteFolder(folderId).then((result) => {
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
            confirmDelete: false,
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
            confirmDelete: false,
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

    const handleDeleteSubjectClick = () => {
        if (!subjectModal || subjectModal.mode !== 'edit') return;
        if (!subjectModal.confirmDelete) {
            setSubjectModal((prev) => ({ ...prev, confirmDelete: true }));
            return;
        }
        const { folderId, subjectId } = subjectModal;
        setSubjectModal(null);
        deleteSubject(folderId, subjectId).then((result) => {
            if (!result.ok) showToast(result.error, 'error');
        });
    };

    return (
        <Box id="settings-subjects-section" sx={{ scrollMarginTop: '24px' }}>
            <Box sx={styles.sectionHeaderRow}>
                <Typography sx={styles.sectionCaption}>Subjects & Folders</Typography>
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
                    <SettingsListSkeleton rows={2} />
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
                                                <Typography
                                                    component="span"
                                                    sx={{
                                                        fontSize: '0.72rem',
                                                        fontWeight: 700,
                                                        color: 'var(--color-text-muted)',
                                                    }}
                                                >
                                                    Edit ›
                                                </Typography>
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

                                        <Typography
                                            sx={{
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                color: 'var(--color-text-muted)',
                                            }}
                                        >
                                            {subjects.length}{' '}
                                            {subjects.length === 1 ? 'subject' : 'subjects'}
                                        </Typography>
                                    </Box>

                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                        {subjects.map((subject) => (
                                            <Chip
                                                key={subject.id}
                                                label={subject.name}
                                                onClick={() => openEditSubject(folder.id, subject)}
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
                                                    '@media (hover: hover) and (pointer: fine)': {
                                                        '&:hover': {
                                                            backgroundColor: `color-mix(in srgb, ${subject.color} 26%, var(--color-glass-bg))`,
                                                        },
                                                    },
                                                }}
                                            />
                                        ))}

                                        <Chip
                                            label="+ Add Subject"
                                            onClick={() => openAddSubject(folder.id)}
                                            sx={styles.addChip}
                                        />
                                    </Box>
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
                Tap any subject to edit or delete it. Use folders to group subjects by term or goal.
            </Typography>

            {/* Folder Create / Edit Sheet */}
            <SystemModal
                isOpen={Boolean(folderModal)}
                onClose={() => setFolderModal(null)}
                onConfirm={handleConfirmFolder}
                title={folderModal?.mode === 'create' ? 'New Folder' : 'Edit Folder'}
                subtitle={
                    folderModal?.confirmDelete
                        ? `Tap "Confirm Delete" to remove "${folderModal.name}"${
                              folderModal.subjectCount > 0
                                  ? ` and its ${folderModal.subjectCount} ${
                                        folderModal.subjectCount === 1 ? 'subject' : 'subjects'
                                    }`
                                  : ''
                          }.`
                        : 'Group related subjects together.'
                }
                confirmText={folderModal?.mode === 'create' ? 'Create' : 'Save'}
                customLeftAction={
                    folderModal?.mode === 'rename' ? (
                        <SecondaryButton
                            size="small"
                            onClick={handleDeleteFolderClick}
                            sx={{
                                color: folderModal.confirmDelete
                                    ? 'var(--color-text)'
                                    : 'var(--color-danger)',
                                backgroundColor: folderModal.confirmDelete
                                    ? 'var(--color-danger)'
                                    : 'var(--color-danger-bg)',
                                border: '1px solid var(--color-danger-border)',
                                fontWeight: 700,
                            }}
                        >
                            {folderModal.confirmDelete ? 'Confirm Delete' : 'Delete'}
                        </SecondaryButton>
                    ) : null
                }
            >
                <GlassInput
                    name="billu-folder-label"
                    maxLength={32}
                    placeholder="e.g. school, drawing..."
                    value={folderModal?.name || ''}
                    onChange={(e) =>
                        setFolderModal((prev) => ({
                            ...prev,
                            name: e.target.value,
                            confirmDelete: false,
                        }))
                    }
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') handleConfirmFolder();
                    }}
                />
            </SystemModal>

            {/* Subject Add / Edit Sheet */}
            <SystemModal
                isOpen={Boolean(subjectModal)}
                onClose={() => setSubjectModal(null)}
                onConfirm={handleConfirmSubject}
                title={subjectModal?.mode === 'add' ? 'Add Subject' : 'Edit Subject'}
                subtitle={
                    subjectModal?.confirmDelete
                        ? `Tap "Confirm Delete" to permanently remove "${subjectModal.name}".`
                        : 'Pick a name, color, and folder.'
                }
                confirmText={subjectModal?.mode === 'add' ? 'Add' : 'Save'}
                customLeftAction={
                    subjectModal?.mode === 'edit' ? (
                        <SecondaryButton
                            size="small"
                            onClick={handleDeleteSubjectClick}
                            sx={{
                                color: subjectModal.confirmDelete
                                    ? 'var(--color-text)'
                                    : 'var(--color-danger)',
                                backgroundColor: subjectModal.confirmDelete
                                    ? 'var(--color-danger)'
                                    : 'var(--color-danger-bg)',
                                border: '1px solid var(--color-danger-border)',
                                fontWeight: 700,
                            }}
                        >
                            {subjectModal.confirmDelete ? 'Confirm Delete' : 'Delete'}
                        </SecondaryButton>
                    ) : null
                }
            >
                <Stack spacing={2}>
                    <GlassInput
                        name="billu-subject-label"
                        maxLength={32}
                        placeholder="e.g. phillo, calligraphy..."
                        value={subjectModal?.name || ''}
                        onChange={(e) =>
                            setSubjectModal((prev) => ({
                                ...prev,
                                name: e.target.value,
                                confirmDelete: false,
                            }))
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
        </Box>
    );
}
