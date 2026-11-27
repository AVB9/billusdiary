// src/utils/sanitize.js

const HTML_TAG_REGEX = /<[^>]*>/g;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Remove non-printable ASCII control characters while keeping tabs/newlines.
 */
function stripControlChars(str) {
    let result = '';
    for (let i = 0; i < str.length; i += 1) {
        const code = str.charCodeAt(i);
        const isAllowedWhitespace = code === 9 || code === 10 || code === 13;
        const isControl = (code >= 0 && code <= 31 && !isAllowedWhitespace) || code === 127;
        if (!isControl) result += str[i];
    }
    return result;
}

/**
 * Strip HTML tags, stray angle brackets, and control characters from user text.
 */
export function sanitizeText(input, maxLength = 500) {
    if (input === null || input === undefined) return '';

    let cleaned = stripControlChars(String(input))
        .replace(HTML_TAG_REGEX, '')
        .replace(/[<>]/g, '')
        .trim();

    if (typeof maxLength === 'number' && maxLength > 0 && cleaned.length > maxLength) {
        cleaned = cleaned.slice(0, maxLength).trim();
    }

    return cleaned;
}

/**
 * Sanitize a single-line display, folder, or subject name.
 */
export function sanitizeName(input, maxLength = 40) {
    const cleaned = sanitizeText(input, maxLength).replace(/\s+/g, ' ').trim();
    if (typeof maxLength === 'number' && maxLength > 0 && cleaned.length > maxLength) {
        return cleaned.slice(0, maxLength).trim();
    }
    return cleaned;
}

/**
 * Validate standard email address format.
 */
export function validateEmail(email) {
    if (typeof email !== 'string') return false;
    return EMAIL_REGEX.test(email.trim());
}
