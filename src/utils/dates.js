// src/utils/dates.js

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Parse a YYYY-MM-DD key string into a local-midnight Date without UTC drift.
 * Returns null if the key is invalid or overflows calendar bounds.
 */
export function parseDateKey(key) {
    if (key instanceof Date) {
        if (Number.isNaN(key.getTime())) return null;
        return new Date(key.getFullYear(), key.getMonth(), key.getDate());
    }

    if (typeof key !== 'string') return null;

    const match = key.trim().match(DATE_KEY_PATTERN);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const parsed = new Date(year, month, day);

    if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month ||
        parsed.getDate() !== day
    ) {
        return null;
    }

    return parsed;
}

/**
 * Format a Date (or valid YYYY-MM-DD key) into a local YYYY-MM-DD string.
 * Falls back to today's date when given an invalid/missing value.
 */
export function getDateKey(date = new Date()) {
    let resolved = null;

    if (typeof date === 'string' && DATE_KEY_PATTERN.test(date.trim())) {
        resolved = parseDateKey(date);
    } else if (date instanceof Date) {
        resolved = Number.isNaN(date.getTime()) ? null : date;
    } else if (date !== null && date !== undefined) {
        const candidate = new Date(date);
        resolved = Number.isNaN(candidate.getTime()) ? null : candidate;
    }

    if (!resolved) {
        resolved = new Date();
    }

    const year = resolved.getFullYear();
    const month = String(resolved.getMonth() + 1).padStart(2, '0');
    const day = String(resolved.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Return today's date key in local YYYY-MM-DD format.
 */
export function getTodayKey() {
    return getDateKey(new Date());
}

/**
 * Return local midnight Date for today.
 */
function getTodayMidnight() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Resolve either a Date or YYYY-MM-DD key into a local-midnight Date, or null.
 */
function toLocalMidnight(dateOrKey) {
    if (typeof dateOrKey === 'string') {
        const parsedKey = parseDateKey(dateOrKey);
        if (parsedKey) return parsedKey;
        const parsedDate = new Date(dateOrKey);
        if (Number.isNaN(parsedDate.getTime())) return null;
        return new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate());
    }

    if (dateOrKey instanceof Date) {
        if (Number.isNaN(dateOrKey.getTime())) return null;
        return new Date(dateOrKey.getFullYear(), dateOrKey.getMonth(), dateOrKey.getDate());
    }

    return null;
}

/**
 * Return true if the given YYYY-MM-DD key (or Date) falls strictly after today.
 */
export function isFutureDateKey(key) {
    const target = toLocalMidnight(key);
    if (!target) return false;
    return target.getTime() > getTodayMidnight().getTime();
}

/**
 * Return integer days from today until the given YYYY-MM-DD key (or Date).
 * Positive = future, 0 = today, negative = past, null = invalid input.
 */
export function getDaysUntil(key) {
    const target = toLocalMidnight(key);
    if (!target) return null;
    return Math.round((target.getTime() - getTodayMidnight().getTime()) / MS_PER_DAY);
}

/**
 * Return a human-readable relative label ("Today", "Yesterday", "Tomorrow", or "MMM D").
 */
export function getRelativeDateLabel(date) {
    const target = toLocalMidnight(date);
    if (!target) return '';

    const diffDays = Math.round((target.getTime() - getTodayMidnight().getTime()) / MS_PER_DAY);
    if (diffDays === 0) return 'Today';
    if (diffDays === -1) return 'Yesterday';
    if (diffDays === 1) return 'Tomorrow';

    return target.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
