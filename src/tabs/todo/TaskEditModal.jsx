// src/tabs/todo/TaskEditModal.jsx
import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import GlassInput from '@ui/GlassInput';
import SubjectTray from '@ui/SubjectTray';
import { SecondaryButton } from '@ui/Button';
import { useToast } from '@ui/Toast';
import SystemModal from '@modals/SystemModal';
import { FUTURE_COMPLETE_WARNING } from '@/hooks/useTodos';
import { sanitizeText } from '@/utils/sanitize';

const styles = {
    sectionCaption: {
        color: 'var(--color-text-muted)',
        textTransform: 'uppercase',
        letterSpacing: '0.8px',
        fontSize: '0.72rem',
        fontWeight: 700,
        textAlign: 'center',
        mb: '6px',
    },
    segmentedGroup: {
        width: '100%',
        p: '3px',
        borderRadius: 'var(--rad-md)',
        backgroundColor: 'var(--color-glass-bg)',
        border: '1px solid var(--color-glass-border)',
        '& .MuiToggleButton-root': {
            flex: 1,
            border: 'none',
            borderRadius: 'calc(var(--rad-md) - 3px) !important',
            py: '6px',
            fontSize: '0.78rem',
            fontWeight: 700,
            textTransform: 'none',
            color: 'var(--color-text-muted)',
            transition: 'var(--trans-fast)',
            '&.Mui-selected': {
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-text)',
                '&:hover': {
                    backgroundColor: 'var(--color-primary)',
                },
            },
        },
    },
};

export default function TaskEditModal({
    task,
    isOpen,
    groups,
    isFutureDate,
    canMoveUp = false,
    canMoveDown = false,
    onClose,
    onSave,
    onDelete,
    onShiftToTomorrow,
    onMoveBy,
}) {
    const { showToast } = useToast();
    const [draft, setDraft] = useState(null);

    const activeDraft =
        draft && task && draft.taskId === task.id
            ? draft
            : {
                  taskId: task?.id || null,
                  text: task?.text || '',
                  status: task?.status || 'todo',
                  subjectId: task?.subjectId ?? null,
              };

    const updateDraft = (patch) => {
        setDraft({
            ...activeDraft,
            ...patch,
        });
    };

    const handleClose = () => {
        setDraft(null);
        onClose?.();
    };

    const handleConfirm = () => {
        if (!task) return;
        const cleaned = sanitizeText(activeDraft.text, 240);
        if (!cleaned) {
            showToast('Task cannot be empty', 'error');
            return;
        }
        if (activeDraft.status === 'done' && isFutureDate) {
            showToast(FUTURE_COMPLETE_WARNING, 'warning');
            return;
        }

        const payload = {
            text: cleaned,
            status: activeDraft.status,
            subjectId: activeDraft.subjectId || null,
        };
        setDraft(null);
        onClose?.();
        onSave?.(task.id, payload);
    };

    const handleStatusChange = (_, nextStatus) => {
        if (!nextStatus) return;
        if (nextStatus === 'done' && isFutureDate) {
            showToast(FUTURE_COMPLETE_WARNING, 'warning');
            return;
        }
        updateDraft({ status: nextStatus });
    };

    const handleDelete = () => {
        if (!task) return;
        const targetId = task.id;
        setDraft(null);
        onClose?.();
        onDelete?.(targetId);
    };

    const handleShift = () => {
        if (!task) return;
        const targetTask = {
            ...task,
            text: sanitizeText(activeDraft.text, 240) || task.text,
            subjectId: activeDraft.subjectId || null,
        };
        setDraft(null);
        onClose?.();
        onShiftToTomorrow?.(targetTask);
    };

    return (
        <SystemModal
            isOpen={isOpen}
            onClose={handleClose}
            onConfirm={handleConfirm}
            title="Edit Task"
            confirmText="Save"
            customLeftAction={
                <SecondaryButton
                    size="small"
                    onClick={handleDelete}
                    sx={{
                        color: 'var(--color-danger)',
                        backgroundColor: 'var(--color-danger-bg)',
                        border: '1px solid var(--color-danger-border)',
                    }}
                >
                    Delete
                </SecondaryButton>
            }
        >
            <Stack spacing={2}>
                <GlassInput
                    autoFocus
                    type="text"
                    maxLength={240}
                    placeholder="Task title..."
                    value={activeDraft.text}
                    onChange={(e) => updateDraft({ text: e.target.value })}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') handleConfirm();
                    }}
                    style={{ textAlign: 'left' }}
                />

                <Box>
                    <Typography sx={styles.sectionCaption}>Status</Typography>
                    <ToggleButtonGroup
                        exclusive
                        value={activeDraft.status}
                        onChange={handleStatusChange}
                        aria-label="Task status"
                        sx={styles.segmentedGroup}
                    >
                        <ToggleButton value="todo">Todo</ToggleButton>
                        <ToggleButton value="in-progress">In Progress</ToggleButton>
                        <ToggleButton value="done">Done</ToggleButton>
                    </ToggleButtonGroup>
                </Box>

                <Box>
                    <Typography sx={styles.sectionCaption}>Subject</Typography>
                    <SubjectTray
                        groups={groups}
                        selectedSubjectId={activeDraft.subjectId}
                        onSelectSubject={(id) => updateDraft({ subjectId: id })}
                        layout="brick"
                        includeNonePill
                        noneLabel="General"
                    />
                </Box>

                {(activeDraft.status !== 'done' || canMoveUp || canMoveDown) && (
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{ justifyContent: 'center', flexWrap: 'wrap', gap: '8px' }}
                    >
                        {activeDraft.status !== 'done' && (
                            <SecondaryButton size="small" onClick={handleShift}>
                                Tomorrow ➔
                            </SecondaryButton>
                        )}
                        {canMoveUp && (
                            <SecondaryButton
                                size="small"
                                aria-label="Move task up"
                                onClick={() => onMoveBy?.(task.id, -1)}
                            >
                                ↑ Up
                            </SecondaryButton>
                        )}
                        {canMoveDown && (
                            <SecondaryButton
                                size="small"
                                aria-label="Move task down"
                                onClick={() => onMoveBy?.(task.id, 1)}
                            >
                                ↓ Down
                            </SecondaryButton>
                        )}
                    </Stack>
                )}
            </Stack>
        </SystemModal>
    );
}
