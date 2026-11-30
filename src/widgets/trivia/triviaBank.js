// src/widgets/trivia/triviaBank.js

export const OFFLINE_TRIVIA_BANK = [
    { category: 'Science', question: 'What is the chemical symbol for gold?', answer: 'Au', aliases: ['gold'] },
    { category: 'Geography', question: 'Which country has the most natural lakes in the world?', answer: 'Canada' },
    { category: 'Space', question: 'Which planet in our solar system rotates on its side?', answer: 'Uranus' },
    { category: 'History', question: 'In which city was the Titanic built?', answer: 'Belfast' },
    { category: 'Cinema', question: 'Which Studio Ghibli film features the spirit No-Face?', answer: 'Spirited Away' },
    { category: 'Science', question: 'What is the hardest naturally occurring mineral on Earth?', answer: 'Diamond' },
    { category: 'Geography', question: 'What is the capital city of Japan?', answer: 'Tokyo' },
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

/**
 * Client-side fuzzy answer judge:
 * accepts exact matches, aliases, surname matches, and small typos (Levenshtein <= 2).
 */
export function judgeTriviaAnswer(userInput, questionObj) {
    const guess = normalizeAnswer(userInput);
    if (!guess) return false;

    const candidates = [questionObj.answer, ...(questionObj.aliases || [])]
        .map(normalizeAnswer)
        .filter(Boolean);

    for (const target of candidates) {
        if (guess === target) return true;
        // Allow typing just the last word (e.g. surname) if >= 4 chars
        const parts = target.split(' ');
        if (parts.length > 1 && parts[parts.length - 1].length >= 4 && guess === parts[parts.length - 1]) {
            return true;
        }
        const maxDist = target.length <= 4 ? 1 : 2;
        if (Math.abs(guess.length - target.length) <= maxDist && levenshtein(guess, target) <= maxDist) {
            return true;
        }
    }
    return false;
}

export function getOfflineTriviaRound(count = 10) {
    const pool = [...OFFLINE_TRIVIA_BANK];
    for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
}

export async function fetchTriviaRound(count = 10) {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(
            `https://opentdb.com/api.php?amount=${count}&type=multiple`,
            { signal: controller.signal }
        );
        clearTimeout(timeout);
        if (!res.ok) throw new Error('API error');
        const json = await res.json();
        if (json.response_code !== 0 || !Array.isArray(json.results) || json.results.length < count) {
            throw new Error('Insufficient questions');
        }
        return {
            source: 'online',
            questions: json.results.map((q) => ({
                category: decodeHtmlEntities(q.category).replace(/^Entertainment:\s*|^Science:\s*/i, ''),
                question: decodeHtmlEntities(q.question),
                answer: decodeHtmlEntities(q.correct_answer),
                aliases: [],
            })),
        };
    } catch {
        return {
            source: 'offline',
            questions: getOfflineTriviaRound(count),
        };
    }
}
