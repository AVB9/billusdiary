// src/components/ui/SubjectTray.jsx
import { useMemo, useState } from 'react';
import Typography from '@mui/material/Typography';
import Pill from '@ui/Pill';
import PillTray from '@ui/PillTray';

/**
 * Reusable hierarchical folder/subject selector built on PillTray + Pill.
 *
 * Root view shows "General" subjects alongside dashed folder pills.
 * Tapping a folder drills into that folder with a "← Back" pill.
 */
export default function SubjectTray({
    groups = [],
    selectedSubjectId = null,
    onSelectSubject,
    onAddSubject = null,
    layout = 'brick',
    allowDeselect = true,
    includeNonePill = false,
    noneLabel = 'None',
    emptyText = 'No subjects in folder',
    preserveFocus = false,
}) {
    const handleGoAddSubject = () => {
        if (onAddSubject) {
            onAddSubject();
            return;
        }
        window.dispatchEvent(
            new CustomEvent('BILLU_NAVIGATE_TAB', {
                detail: { tabId: 'settings', sectionId: 'settings-subjects-section' },
            })
        );
    };
    const [activeFolderId, setActiveFolderId] = useState(null);

    const safeGroups = useMemo(
        () => (Array.isArray(groups) ? groups : []),
        [groups]
    );

    const generalGroup = useMemo(() => {
        return (
            safeGroups.find((g) => g.id === 'group_default' || g.isDeletable === false) ||
            null
        );
    }, [safeGroups]);

    const folderGroups = useMemo(() => {
        if (!generalGroup) return safeGroups;
        return safeGroups.filter((g) => g.id !== generalGroup.id);
    }, [safeGroups, generalGroup]);

    const activeFolder = useMemo(() => {
        if (!activeFolderId) return null;
        return folderGroups.find((g) => g.id === activeFolderId) || null;
    }, [folderGroups, activeFolderId]);

    const handleSubjectClick = (subject) => {
        if (!onSelectSubject) return;
        const isCurrentlySelected = selectedSubjectId === subject.id;
        if (isCurrentlySelected && allowDeselect) {
            onSelectSubject(null, null);
        } else {
            onSelectSubject(subject.id, subject);
        }
    };

    // Drilled-in folder view
    if (activeFolder) {
        const folderSubjects = Array.isArray(activeFolder.subjects)
            ? activeFolder.subjects
            : [];

        return (
            <PillTray layout={layout}>
                <Pill
                    label="← Back"
                    isDashed
                    preserveFocus={preserveFocus}
                    onClick={() => setActiveFolderId(null)}
                />
                {folderSubjects.length === 0 ? (
                    <Typography
                        sx={{
                            fontSize: '0.8rem',
                            color: 'var(--color-text-muted)',
                            px: 1,
                            alignSelf: 'center',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {emptyText}
                    </Typography>
                ) : (
                    folderSubjects.map((subject) => (
                        <Pill
                            key={subject.id}
                            label={subject.name}
                            isActive={selectedSubjectId === subject.id}
                            customColor={subject.color || 'var(--color-primary)'}
                            preserveFocus={preserveFocus}
                            onClick={() => handleSubjectClick(subject)}
                        />
                    ))
                )}
            </PillTray>
        );
    }

    // Root view: General subjects + folder pills
    const generalSubjects = Array.isArray(generalGroup?.subjects)
        ? generalGroup.subjects
        : [];
    const hasAnyContent = includeNonePill || generalSubjects.length > 0 || folderGroups.length > 0;

    return (
        <PillTray layout={layout}>
            {includeNonePill && (
                <Pill
                    label={noneLabel}
                    isActive={selectedSubjectId === null}
                    preserveFocus={preserveFocus}
                    onClick={() => onSelectSubject?.(null, null)}
                />
            )}

            {generalSubjects.map((subject) => (
                <Pill
                    key={subject.id}
                    label={subject.name}
                    isActive={selectedSubjectId === subject.id}
                    customColor={subject.color || 'var(--color-primary)'}
                    preserveFocus={preserveFocus}
                    onClick={() => handleSubjectClick(subject)}
                />
            ))}

            {folderGroups.map((folder) => {
                const folderSubjects = Array.isArray(folder.subjects) ? folder.subjects : [];
                const activeChild = folderSubjects.find((s) => s.id === selectedSubjectId);

                return (
                    <Pill
                        key={folder.id}
                        label={`${folder.name} ›`}
                        isDashed
                        isActive={Boolean(activeChild)}
                        customColor={activeChild?.color || 'var(--color-primary)'}
                        preserveFocus={preserveFocus}
                        onClick={() => setActiveFolderId(folder.id)}
                    />
                );
            })}

            {!hasAnyContent && (
                <Pill
                    label="+ Add Subject"
                    isDashed
                    customColor="var(--color-primary)"
                    onClick={handleGoAddSubject}
                />
            )}
        </PillTray>
    );
}
