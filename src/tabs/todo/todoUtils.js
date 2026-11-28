// src/tabs/todo/todoUtils.js
import { parseDateKey } from '@/utils/dates';

export const KANBAN_COLUMNS = [
    { status: 'todo', label: 'Todo', dotColor: 'var(--color-text-muted)' },
    { status: 'in-progress', label: 'In Progress', dotColor: 'var(--color-wordle-present)' },
    { status: 'done', label: 'Done', dotColor: 'var(--color-success)' },
];

export const GENERAL_GROUP_KEY = '__general__';

/**
 * Group tasks by subject, keeping untagged (or deleted-subject) tasks first under General.
 */
export function groupTasksBySubject(tasks, getSubjectById) {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const generalTasks = [];
    const subjectBuckets = new Map();

    for (const task of safeTasks) {
        const subject = task.subjectId ? getSubjectById?.(task.subjectId) : null;
        if (!subject) {
            generalTasks.push(task);
            continue;
        }

        if (!subjectBuckets.has(subject.id)) {
            subjectBuckets.set(subject.id, {
                key: subject.id,
                subjectId: subject.id,
                label: subject.name,
                color: subject.color || 'var(--color-primary)',
                tasks: [],
            });
        }
        subjectBuckets.get(subject.id).tasks.push(task);
    }

    const groups = [];
    if (generalTasks.length > 0) {
        groups.push({
            key: GENERAL_GROUP_KEY,
            subjectId: null,
            label: 'General',
            color: null,
            tasks: generalTasks,
        });
    }

    for (const bucket of subjectBuckets.values()) {
        groups.push(bucket);
    }

    return groups;
}

/**
 * Move draggedId to targetStatus (and optional targetSubjectId when staying in same column)
 * and place it before targetTaskId (or at the end if omitted).
 */
export function moveTaskInList(
    tasks,
    draggedId,
    targetStatus,
    targetTaskId = null,
    targetSubjectId = undefined
) {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const draggedIndex = safeTasks.findIndex((t) => t.id === draggedId);
    if (draggedIndex === -1) return safeTasks;

    if (targetTaskId === draggedId) return safeTasks;

    const existing = safeTasks[draggedIndex];
    const nextSubjectId =
        targetSubjectId !== undefined ? targetSubjectId : existing.subjectId;
    const draggedTask = {
        ...existing,
        status: targetStatus,
        subjectId: nextSubjectId,
    };
    const remaining = safeTasks.filter((t) => t.id !== draggedId);

    if (targetTaskId) {
        const targetIndex = remaining.findIndex((t) => t.id === targetTaskId);
        if (targetIndex !== -1) {
            const next = [...remaining];
            next.splice(targetIndex, 0, draggedTask);
            return next;
        }
    }

    return [...remaining, draggedTask];
}

/**
 * Mobile drag-and-drop helper: move sourceTaskId to targetSubjectId (or before/after targetTaskId).
 */
export function moveTaskToSubjectAndSlot(
    tasks,
    sourceTaskId,
    targetSubjectId,
    targetTaskId = null,
    insertAfter = false
) {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const fromIndex = safeTasks.findIndex((t) => t.id === sourceTaskId);
    if (fromIndex === -1) return safeTasks;
    if (targetTaskId === sourceTaskId) return safeTasks;

    const moved = {
        ...safeTasks[fromIndex],
        subjectId: targetSubjectId ?? null,
    };
    const remaining = safeTasks.filter((t) => t.id !== sourceTaskId);

    if (targetTaskId) {
        const targetIdx = remaining.findIndex((t) => t.id === targetTaskId);
        if (targetIdx !== -1) {
            const next = [...remaining];
            next.splice(insertAfter ? targetIdx + 1 : targetIdx, 0, moved);
            return next;
        }
    }

    return [...remaining, moved];
}

/**
 * Exact GOS-CodeBase clipboard export format:
 * Date : 28 Nov 2026
 * State : TODO / IN-PROGRESS / DONE
 * Subject : ...
 * Task :- 1. ...
 */
export function formatTasksForClipboard(dateKey, tasks, getSubjectById) {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    if (safeTasks.length === 0) return '';

    const dateObj = parseDateKey(dateKey) || new Date();
    const dateStr = dateObj.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });

    let exportText = `Date : ${dateStr}\n\n`;
    const statuses = ['todo', 'in-progress', 'done'];
    const statusLabels = {
        todo: 'TODO',
        'in-progress': 'IN-PROGRESS',
        done: 'DONE',
    };

    for (const status of statuses) {
        const tasksInStatus = safeTasks.filter((t) => t.status === status);
        if (tasksInStatus.length === 0) continue;

        exportText += `State : ${statusLabels[status]}\n\n`;

        const groups = groupTasksBySubject(tasksInStatus, getSubjectById);
        for (const group of groups) {
            if (group.subjectId !== null) {
                exportText += `Subject : ${group.label}\n\n`;
            }

            exportText += `Task :- `;
            group.tasks.forEach((t, index) => {
                if (index === 0) {
                    exportText += `1. ${t.text}\n`;
                } else {
                    exportText += `        ${index + 1}. ${t.text}\n`;
                }
            });
            exportText += `\n`;
        }
    }

    return exportText.trim();
}
