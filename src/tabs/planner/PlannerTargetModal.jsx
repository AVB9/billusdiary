// src/tabs/planner/PlannerTargetModal.jsx
import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SystemModal from '@modals/SystemModal';
import { SecondaryButton } from '@ui/Button';
import SubjectTray from '@ui/SubjectTray';

export default function PlannerTargetModal({
    isOpen,
    dateObj,
    initialTopic = '',
    initialSubjectId = null,
    hasExistingTask = false,
    groups = [],
    onClose,
    onSave,
    onClear,
}) {
    const [topic, setTopic] = useState(initialTopic);
    const [subjectId, setSubjectId] = useState(initialSubjectId);
    const [confirmClear, setConfirmClear] = useState(false);

    const formattedDate = dateObj
        ? dateObj.toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
          })
        : 'Schedule Target';

    const handleConfirmSave = () => {
        onSave?.({ topic, subjectId });
    };

    const handleClearClick = () => {
        if (!confirmClear) {
            setConfirmClear(true);
            return;
        }
        onClear?.();
    };

    return (
        <SystemModal
            isOpen={isOpen}
            onClose={onClose}
            onConfirm={handleConfirmSave}
            title={formattedDate}
            subtitle={
                confirmClear
                    ? 'Tap "Confirm Clear" to remove this day’s target.'
                    : 'Set a focused target for this day.'
            }
            confirmText="Save"
            customLeftAction={
                hasExistingTask ? (
                    <SecondaryButton
                        size="small"
                        onClick={handleClearClick}
                        sx={{
                            color: confirmClear ? 'var(--color-text)' : 'var(--color-danger)',
                            backgroundColor: confirmClear
                                ? 'var(--color-danger)'
                                : 'var(--color-danger-bg)',
                            border: '1px solid var(--color-danger-border)',
                            fontWeight: 700,
                        }}
                    >
                        {confirmClear ? 'Confirm Clear' : 'Clear'}
                    </SecondaryButton>
                ) : null
            }
        >
            <Stack spacing={2}>
                <Box>
                    <Typography
                        sx={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.8px',
                            color: 'var(--color-text-muted)',
                            textAlign: 'center',
                            mb: 0.75,
                        }}
                    >
                        Subject
                    </Typography>
                    <SubjectTray
                        groups={groups}
                        selectedSubjectId={subjectId}
                        onSelectSubject={(nextId) => {
                            setSubjectId(nextId);
                            setConfirmClear(false);
                        }}
                        onAddSubject={() => {
                            onClose?.();
                            window.dispatchEvent(
                                new CustomEvent('BILLU_NAVIGATE_TAB', {
                                    detail: {
                                        tabId: 'settings',
                                        sectionId: 'settings-subjects-section',
                                    },
                                })
                            );
                        }}
                        layout="brick"
                    />
                </Box>

                <Box
                    component="textarea"
                    name="billu-planner-target"
                    autoComplete="off"
                    autoCorrect="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-form-type="other"
                    rows={3}
                    maxLength={260}
                    placeholder="What's the target for this day?"
                    value={topic}
                    onChange={(e) => {
                        setTopic(e.target.value);
                        if (confirmClear) setConfirmClear(false);
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                            e.preventDefault();
                            handleConfirmSave();
                        }
                    }}
                    sx={{
                        width: '100%',
                        resize: 'none',
                        borderRadius: 'var(--rad-md)',
                        padding: '12px 14px',
                        backgroundColor: 'var(--color-glass-bg)',
                        border: '1px solid var(--color-glass-border)',
                        color: 'var(--color-text)',
                        caretColor: 'var(--color-primary)',
                        fontFamily: 'inherit',
                        fontSize: '0.98rem',
                        fontWeight: 600,
                        lineHeight: 1.45,
                        outline: 'none',
                        boxSizing: 'border-box',
                        transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                        '&:focus': {
                            borderColor: 'var(--color-primary)',
                            boxShadow: 'var(--shadow-inset)',
                        },
                        '&::placeholder': {
                            color: 'var(--color-text-muted)',
                            opacity: 0.7,
                        },
                    }}
                />
            </Stack>
        </SystemModal>
    );
}
