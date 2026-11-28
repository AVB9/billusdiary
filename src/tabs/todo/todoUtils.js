// src/tabs/todo/todoUtils.js
import { getRelativeDateLabel } from '@/utils/dates';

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
 * Move draggedId to targetStatus and place it before targetTaskId (or at the end if omitted).
 */
export function moveTaskInList(tasks, draggedId, targetStatus, targetTaskId = null) {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const draggedIndex = safeTasks.findIndex((t) => t.id === draggedId);
    if (draggedIndex === -1) return safeTasks;

    if (targetTaskId === draggedId) return safeTasks;

    const draggedTask = { ...safeTasks[draggedIndex], status: targetStatus };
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
 * Reorder sourceTaskId to the slot occupied by targetTaskId inside the full tasks array.
 */
export function reorderTasksPair(tasks, sourceTaskId, targetTaskId) {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const fromIndex = safeTasks.findIndex((t) => t.id === sourceTaskId);
    const toIndex = safeTasks.findIndex((t) => t.id === targetTaskId);
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return safeTasks;

    const next = [...safeTasks];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
}

/**
 * Move a task up (-1) or down (+1) within its visual subject group while updating the flat tasks array.
 */
export function moveTaskWithinGroup(tasks, groupTasks, taskId, delta) {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const safeGroup = Array.isArray(groupTasks) ? groupTasks : [];
    const groupIndex = safeGroup.findIndex((t) => t.id === taskId);
    const swapGroupIndex = groupIndex + delta;

    if (groupIndex === -1 || swapGroupIndex < 0 || swapGroupIndex >= safeGroup.length) {
        return safeTasks;
    }

    const neighborId = safeGroup[swapGroupIndex].id;
    const idxA = safeTasks.findIndex((t) => t.id === taskId);
    const idxB = safeTasks.findIndex((t) => t.id === neighborId);
    if (idxA === -1 || idxB === -1) return safeTasks;

    const next = [...safeTasks];
    [next[idxA], next[idxB]] = [next[idxB], next[idxA]];
    return next;
}

/**
 * Format a day's tasks into a readable plain-text checklist for clipboard export.
 */
export function formatTasksForClipboard(dateKey, tasks, getSubjectById) {
    const dateLabel = getRelativeDateLabel(dateKey) || dateKey;
    const header = `Todo — ${dateLabel} (${dateKey})`;
    const safeTasks = Array.isArray(tasks) ? tasks : [];

    if (safeTasks.length === 0) {
        return `${header}\nNo tasks`;
    }

    const lines = safeTasks.map((task) => {
        const marker =
            task.status === 'done' ? '[x]' : task.status === 'in-progress' ? '[~]' : '[ ]';
        const subject = task.subjectId ? getSubjectById?.(task.subjectId) : null;
        const tag = subject ? ` [${subject.name}]` : '';
        return `- ${marker} ${task.text}${tag}`;
    });

    return `${header}\n${lines.join('\n')}`;
}
