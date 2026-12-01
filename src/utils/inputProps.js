// src/utils/inputProps.js
/**
 * Canonical mobile-safe input prop presets for Billu's Diary.
 *
 * Why `type="search"` + `autoComplete="off"`?
 * Chrome Android / Gboard shows the Password Manager, Address, and Payment
 * accessory strip above the keyboard on `type="text"` and `type="number"`
 * (and aggressively on `autoComplete="new-password"`). Using `type="search"`
 * suppresses that strip across Chrome Android, Samsung Internet, and iOS Safari,
 * while `enterKeyHint` independently controls the keyboard action key
 * (`done`, `send`, `go`, `enter`, `search`).
 */

export const NO_AUTOFILL_INPUT_PROPS = Object.freeze({
    type: 'search',
    autoComplete: 'off',
    autoCorrect: 'off',
    spellCheck: false,
    'aria-autocomplete': 'none',
    'data-lpignore': 'true',
    'data-1p-ignore': 'true',
    'data-bwignore': 'true',
    'data-form-type': 'other',
});

export const NO_AUTOFILL_NUMERIC_PROPS = Object.freeze({
    ...NO_AUTOFILL_INPUT_PROPS,
    inputMode: 'numeric',
    pattern: '[0-9]*',
});

export const NO_AUTOFILL_TEXTAREA_PROPS = Object.freeze({
    autoComplete: 'off',
    'data-lpignore': 'true',
    'data-1p-ignore': 'true',
    'data-bwignore': 'true',
    'data-form-type': 'other',
});
