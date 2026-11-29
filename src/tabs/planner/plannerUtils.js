// src/tabs/planner/plannerUtils.js
import { getDateKey, getTodayKey } from '@/utils/dates';

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MONTH_SHORT_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Generates Monday-first month calendar data matching GOS-CodeBase/JS/planner.js.
 */
export function generateMonthData(viewDate, targets = {}, completed = [], getSubjectById) {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    let startDay = new Date(year, month, 1).getDay();
    if (startDay === 0) startDay = 7; // Monday = 1 ... Sunday = 7

    const todayKey = getTodayKey();
    const now = new Date();
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

    const completedSet = new Set(Array.isArray(completed) ? completed : []);
    const days = [];
    let totalTargets = 0;
    let completedTargets = 0;

    for (let d = 1; d <= daysInMonth; d++) {
        const dateObj = new Date(year, month, d);
        const dateKey = getDateKey(dateObj);
        const dayTask = targets[dateKey] || null;
        const hasTask = Boolean(dayTask && dayTask.topic);
        const isCompleted = hasTask && completedSet.has(dateKey);
        const isToday = dateKey === todayKey;
        const isFuture = dateKey > todayKey;
        const isOverdue = hasTask && !isCompleted && dateKey < todayKey;

        if (hasTask) {
            totalTargets += 1;
            if (isCompleted) completedTargets += 1;
        }

        const subject =
            hasTask && dayTask.subjectId ? getSubjectById?.(dayTask.subjectId) || null : null;

        days.push({
            dayNum: d,
            dateObj,
            dateKey,
            dayShortName: dateObj.toLocaleDateString('en-US', { weekday: 'short' }),
            isToday,
            isCompleted,
            isOverdue,
            isFuture,
            hasTask,
            taskTopic: hasTask ? dayTask.topic : '',
            subject,
        });
    }

    return {
        year,
        month,
        monthLabel: viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        shortMonthLabel: viewDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        startDay,
        daysInMonth,
        todayKey,
        isCurrentMonth,
        totalTargets,
        completedTargets,
        days,
    };
}
