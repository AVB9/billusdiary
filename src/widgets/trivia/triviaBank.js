// src/widgets/trivia/triviaBank.js

export const TRIVIA_CATEGORIES = [
    { id: 'any', label: 'All', opentdbId: null },
    { id: 'science', label: 'Science', opentdbId: 17 },
    { id: 'geography', label: 'Geography', opentdbId: 22 },
    { id: 'history', label: 'History', opentdbId: 23 },
    { id: 'cinema', label: 'Cinema', opentdbId: 11 },
    { id: 'tech', label: 'Tech', opentdbId: 18 },
    { id: 'music', label: 'Music', opentdbId: 12 },
    { id: 'sports', label: 'Sports', opentdbId: 21 },
    { id: 'general', label: 'General', opentdbId: 9 },
];

export const OFFLINE_TRIVIA_BANK = [
    { categoryId: 'science', category: 'Science', question: 'What is the chemical symbol for gold?', answer: 'Au', aliases: ['gold'] },
    { categoryId: 'geography', category: 'Geography', question: 'Which country has the most natural lakes?', answer: 'Canada' },
    { categoryId: 'science', category: 'Science', question: 'Which planet rotates on its side?', answer: 'Uranus' },
    { categoryId: 'history', category: 'History', question: 'In which city was the Titanic built?', answer: 'Belfast' },
    { categoryId: 'cinema', category: 'Cinema', question: 'Which Studio Ghibli film features No-Face?', answer: 'Spirited Away' },
    { categoryId: 'science', category: 'Science', question: 'What is the hardest naturally occurring mineral?', answer: 'Diamond' },
    { categoryId: 'geography', category: 'Geography', question: 'What is the capital city of Japan?', answer: 'Tokyo' },
    { category: 'Nature', question: 'How many hearts does an octopus have?', answer: '3', aliases: ['three'] },
    { category: 'Literature', question: 'Who wrote the novel "1984"?', answer: 'George Orwell', aliases: ['orwell'] },
    { category: 'Science', question: 'What gas makes up about 78% of Earth’s atmosphere?', answer: 'Nitrogen' },
    { category: 'Geography', question: 'Which river flows through Cairo?', answer: 'Nile', aliases: ['nile river', 'the nile'] },
    { category: 'Music', question: 'How many keys are on a standard full-size piano?', answer: '88', aliases: ['eighty eight'] },
    { category: 'Tech', question: 'What does HTTP stand for?', answer: 'Hypertext Transfer Protocol' },
    { category: 'Space', question: 'What is the largest moon of Saturn?', answer: 'Titan' },
    { category: 'Art', question: 'Who painted "The Starry Night"?', answer: 'Vincent van Gogh', aliases: ['van gogh'] },
    { category: 'Science', question: 'What is the powerhouse of the cell?', answer: 'Mitochondria', aliases: ['mitochondrion'] },
    { category: 'Geography', question: 'Which desert is the largest hot desert in the world?', answer: 'Sahara', aliases: ['sahara desert'] },
    { category: 'Cinema', question: 'Who directed the movie "Inception"?', answer: 'Christopher Nolan', aliases: ['nolan'] },
    { category: 'History', question: 'Which ancient wonder was located in Alexandria, Egypt?', answer: 'Lighthouse of Alexandria', aliases: ['lighthouse', 'pharos'] },
    { category: 'Science', question: 'At what temperature are Celsius and Fahrenheit equal?', answer: '-40', aliases: ['minus 40', 'negative 40'] },
    { category: 'Nature', question: 'What is the fastest land animal in the world?', answer: 'Cheetah' },
    { category: 'Geography', question: 'Which mountain range separates Europe from Asia?', answer: 'Ural Mountains', aliases: ['urals', 'ural'] },
    { category: 'Literature', question: 'Who is the author of "The Hobbit"?', answer: 'J.R.R. Tolkien', aliases: ['tolkien', 'jrr tolkien'] },
    { category: 'Space', question: 'Which planet is known as the Morning Star?', answer: 'Venus' },
    { category: 'Science', question: 'What element has the atomic number 1?', answer: 'Hydrogen' },
    { category: 'Geography', question: 'What is the smallest country in the world by area?', answer: 'Vatican City', aliases: ['vatican'] },
    { category: 'Food', question: 'Which spice is the most expensive by weight?', answer: 'Saffron' },
    { category: 'Cinema', question: 'What is the name of the fictional African nation in Black Panther?', answer: 'Wakanda' },
    { category: 'Tech', question: 'Who is widely credited as the first computer programmer?', answer: 'Ada Lovelace', aliases: ['lovelace'] },
    { category: 'Nature', question: 'What is a group of crows called?', answer: 'Murder', aliases: ['a murder'] },
];

export function decodeHtmlEntities(str = '') {
    if (typeof document === 'undefined') return str;
    const textarea = document.createElement('textarea');
    textarea.innerHTML = str;
    return textarea.value;
}

function normalizeAnswer(str = '') {
    return String(str)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/^(the|a|an)\s+/i, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const matrix = Array.from({ length: b.length + 1 }, (_, i) => [i]);
    for (let j = 0; j <= a.length; j += 1) matrix[0][j] = j;
    for (let i = 1; i <= b.length; i += 1) {
        for (let j = 1; j <= a.length; j += 1) {
            const cost = a[j - 1] === b[i - 1] ? 0 : 1;
            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );
        }
    }
    return matrix[b.length][a.length];
}

const MCQ_ONLY_REGEX =
    /\b(which of the following|which of these|following is|following are|following was|following were|all of the following|except|not a|not one|not an|true or false|which one of these|out of these|below is|listed below)\b/i;

export function isCleanShortAnswerQuestion(question = '', answer = '') {
    const q = String(question || '').trim();
    const a = String(answer || '').trim();
    if (!q || !a) return false;
    if (q.includes('\n') || a.includes('\n')) return false;
    if (q.length > 130) return false;
    if (MCQ_ONLY_REGEX.test(q)) return false;
    if (a.length > 24 || /[,;()/&]/.test(a)) return false;
    const stripped = a.replace(/^(the|a|an)\s+/i, '').trim();
    const words = stripped.split(/\s+/).filter(Boolean);
    return words.length >= 1 && words.length <= 2;
}

const SMALL_NUMS = {
    zero: 0, oh: 0, one: 1, first: 1, two: 2, second: 2, three: 3, third: 3,
    four: 4, fourth: 4, five: 5, fifth: 5, six: 6, sixth: 6, seven: 7, seventh: 7,
    eight: 8, eighth: 8, nine: 9, ninth: 9, ten: 10, tenth: 10, eleven: 11,
    eleventh: 11, twelve: 12, twelfth: 12, thirteen: 13, fourteen: 14, fifteen: 15,
    sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS_NUMS = {
    twenty: 20, twentieth: 20, thirty: 30, thirtieth: 30, forty: 40, fortieth: 40,
    fifty: 50, fiftieth: 50, sixty: 60, sixtieth: 60, seventy: 70, seventieth: 70,
    eighty: 80, eightieth: 80, ninety: 90, ninetieth: 90,
};
const SCALE_NUMS = { hundred: 100, thousand: 1000, million: 1_000_000, billion: 1_000_000_000 };

function parseNumericValue(raw = '') {
    let s = String(raw || '')
        .toLowerCase()
        .trim()
        .replace(/[,$%°]/g, '')
        .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1')
        .replace(/[-–—]/g, (m, offset) => (offset === 0 ? '-' : ' '))
        .replace(/\s+/g, ' ')
        .trim();
    if (!s) return null;
    if (/^-?\d+(\.\d+)?$/.test(s)) {
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
    }
    let sign = 1;
    if (/^(minus|negative)\s+/.test(s)) {
        sign = -1;
        s = s.replace(/^(minus|negative)\s+/, '').trim();
        if (/^\d+(\.\d+)?$/.test(s)) return sign * Number(s);
    }
    const tokens = s.split(/\s+/).filter((t) => t !== 'and');
    if (!tokens.length) return null;
    let total = 0;
    let current = 0;
    for (const token of tokens) {
        if (/^\d+(\.\d+)?$/.test(token)) current += Number(token);
        else if (token in SMALL_NUMS) current += SMALL_NUMS[token];
        else if (token in TENS_NUMS) current += TENS_NUMS[token];
        else if (token === 'hundred') current = (current || 1) * 100;
        else if (token in SCALE_NUMS) {
            total += (current || 1) * SCALE_NUMS[token];
            current = 0;
        } else return null;
    }
    return sign * (total + current);
}

/**
 * Robust number-aware answer judge:
 * - Numbers (digits, negatives, ordinals, or English number words) require exact numeric equality.
 * - Non-numeric text allows exact match, aliases, surname match, and conservative typo tolerance on words >= 5 chars.
 */
export function judgeTriviaAnswer(userInput, questionObj) {
    if (!questionObj) return false;
    const rawGuess = String(userInput || '').trim();
    if (!rawGuess) return false;

    const rawCandidates = [questionObj.answer, ...(questionObj.aliases || [])].filter(Boolean);
    const guessNum = parseNumericValue(rawGuess);

    for (const rawTarget of rawCandidates) {
        const targetNum = parseNumericValue(rawTarget);
        if (targetNum !== null || guessNum !== null) {
            if (targetNum !== null && guessNum !== null && Math.abs(targetNum - guessNum) < 1e-9) {
                return true;
            }
            continue;
        }

        const guess = normalizeAnswer(rawGuess);
        const target = normalizeAnswer(rawTarget);
        if (!guess || !target) continue;
        if (guess === target) return true;

        const guessDigits = guess.replace(/\D+/g, ' ').trim();
        const targetDigits = target.replace(/\D+/g, ' ').trim();
        if ((guessDigits || targetDigits) && guessDigits !== targetDigits) continue;

        const parts = target.split(' ');
        if (parts.length > 1 && parts[parts.length - 1].length >= 4 && guess === parts[parts.length - 1]) {
            return true;
        }
        if (!guessDigits && !targetDigits && target.length >= 5) {
            const maxDist = target.length <= 7 ? 1 : 2;
            if (Math.abs(guess.length - target.length) <= maxDist && levenshtein(guess, target) <= maxDist) {
                return true;
            }
        }
    }
    return false;
}

function shufflePool(arr) {
    const pool = [...arr];
    for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
}

export function getOfflineTriviaRound(count = 10, categoryId = 'any') {
    const matching =
        categoryId && categoryId !== 'any'
            ? OFFLINE_TRIVIA_BANK.filter(
                  (q) =>
                      q.categoryId === categoryId ||
                      String(q.category || '').toLowerCase() === categoryId
              )
            : OFFLINE_TRIVIA_BANK;
    const primary = shufflePool(matching.filter((q) => isCleanShortAnswerQuestion(q.question, q.answer)));
    if (primary.length >= count) return primary.slice(0, count);
    const rest = shufflePool(
        OFFLINE_TRIVIA_BANK.filter(
            (q) =>
                q.categoryId !== categoryId &&
                isCleanShortAnswerQuestion(q.question, q.answer)
        )
    );
    return [...primary, ...rest].slice(0, count);
}

export async function fetchTriviaRound(count = 10, categoryId = 'any') {
    const catMeta = TRIVIA_CATEGORIES.find((c) => c.id === categoryId) || TRIVIA_CATEGORIES[0];
    const catParam = catMeta.opentdbId ? `&category=${catMeta.opentdbId}` : '';
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(
            `https://opentdb.com/api.php?amount=35&type=multiple${catParam}`,
            { signal: controller.signal }
        );
        clearTimeout(timeout);
        if (!res.ok) throw new Error('API error');
        const json = await res.json();
        if (json.response_code !== 0 || !Array.isArray(json.results)) {
            throw new Error('Insufficient questions');
        }
        const seen = new Set();
        const cleanOnline = [];
        for (const q of json.results) {
            const question = decodeHtmlEntities(q.question).trim();
            const answer = decodeHtmlEntities(q.correct_answer).trim();
            if (!isCleanShortAnswerQuestion(question, answer)) continue;
            const key = question.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            cleanOnline.push({
                category: decodeHtmlEntities(q.category).replace(/^Entertainment:\s*|^Science:\s*/i, ''),
                question,
                answer,
                aliases: [],
            });
            if (cleanOnline.length >= count) break;
        }
        if (cleanOnline.length >= count) {
            return { source: 'online', questions: cleanOnline.slice(0, count) };
        }
        const fallback = getOfflineTriviaRound(count, categoryId).filter(
            (q) => !seen.has(q.question.toLowerCase())
        );
        return {
            source: cleanOnline.length > 0 ? 'online' : 'offline',
            questions: [...cleanOnline, ...fallback].slice(0, count),
        };
    } catch {
        return {
            source: 'offline',
            questions: getOfflineTriviaRound(count, categoryId),
        };
    }
}
