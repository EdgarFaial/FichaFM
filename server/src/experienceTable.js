const MIN_LEVEL = 1;
const MAX_LEVEL = 20;
const MAX_XP = 10000000;

// Tabela oficial de experiencia (Feiticeiros e Maldicoes)
const EXPERIENCE_TABLE = [
    { level: 1, requiredXp: 0, trainingBonus: 2, grade: 'Quarto Grau' },
    { level: 2, requiredXp: 1000, trainingBonus: 2, grade: 'Quarto Grau' },
    { level: 3, requiredXp: 3000, trainingBonus: 2, grade: 'Quarto Grau' },
    { level: 4, requiredXp: 6000, trainingBonus: 2, grade: 'Quarto Grau' },
    { level: 5, requiredXp: 10000, trainingBonus: 3, grade: 'Terceiro Grau' },
    { level: 6, requiredXp: 15000, trainingBonus: 3, grade: 'Terceiro Grau' },
    { level: 7, requiredXp: 21000, trainingBonus: 3, grade: 'Terceiro Grau' },
    { level: 8, requiredXp: 28000, trainingBonus: 3, grade: 'Terceiro Grau' },
    { level: 9, requiredXp: 36000, trainingBonus: 4, grade: 'Segundo Grau' },
    { level: 10, requiredXp: 45000, trainingBonus: 4, grade: 'Segundo Grau' },
    { level: 11, requiredXp: 55000, trainingBonus: 4, grade: 'Segundo Grau' },
    { level: 12, requiredXp: 66000, trainingBonus: 4, grade: 'Segundo Grau' },
    { level: 13, requiredXp: 78000, trainingBonus: 5, grade: 'Primeiro Grau' },
    { level: 14, requiredXp: 91000, trainingBonus: 5, grade: 'Primeiro Grau' },
    { level: 15, requiredXp: 105000, trainingBonus: 5, grade: 'Primeiro Grau' },
    { level: 16, requiredXp: 120000, trainingBonus: 5, grade: 'Primeiro Grau' },
    { level: 17, requiredXp: 136000, trainingBonus: 6, grade: 'Grau Especial' },
    { level: 18, requiredXp: 153000, trainingBonus: 6, grade: 'Grau Especial' },
    { level: 19, requiredXp: 171000, trainingBonus: 6, grade: 'Grau Especial' },
    { level: 20, requiredXp: 190000, trainingBonus: 6, grade: 'Grau Especial' }
];

function clampLevel(level) {
    const n = Number(level);
    if (!Number.isFinite(n)) return MIN_LEVEL;
    return Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.floor(n)));
}

function getLevelEntry(level) {
    return EXPERIENCE_TABLE[clampLevel(level) - 1];
}

function getXpForLevel(level) {
    return getLevelEntry(level).requiredXp;
}

function getLevelForXp(experience) {
    const xp = Number.isFinite(Number(experience)) ? Math.max(0, Math.floor(Number(experience))) : 0;
    let matched = MIN_LEVEL;
    for (const row of EXPERIENCE_TABLE) {
        if (xp >= row.requiredXp) {
            matched = row.level;
        } else {
            break;
        }
    }
    return matched;
}

function parseFiniteInteger(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    if (!Number.isInteger(value)) return null;
    return value;
}

function sanitizeXp(value, fallback = 0) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return Math.max(0, Math.min(MAX_XP, Math.floor(fallback)));
    }
    return Math.max(0, Math.min(MAX_XP, Math.floor(value)));
}

function evaluateProgression(level, experience) {
    const currentLevel = clampLevel(level);
    const currentEntry = getLevelEntry(currentLevel);
    const currentXp = sanitizeXp(experience, currentEntry.requiredXp);
    const isMaxLevel = currentLevel >= MAX_LEVEL;
    const nextEntry = isMaxLevel ? null : getLevelEntry(currentLevel + 1);
    const eligibleLevel = getLevelForXp(currentXp);
    const canLevelUp = eligibleLevel > currentLevel;
    const levelsPending = Math.max(0, eligibleLevel - currentLevel);
    const nextLevelXp = nextEntry ? nextEntry.requiredXp : currentEntry.requiredXp;
    const missingXp = nextEntry ? Math.max(0, nextEntry.requiredXp - currentXp) : 0;

    return {
        currentLevel,
        currentXp,
        currentLevelXp: currentEntry.requiredXp,
        nextLevel: nextEntry ? nextEntry.level : null,
        nextLevelXp,
        isMaxLevel,
        eligibleLevel,
        canLevelUp,
        levelsPending,
        missingXp
    };
}

function normalizeProgression(progression, previousProgression = null) {
    const source = progression && typeof progression === 'object' ? progression : {};
    const prev = previousProgression && typeof previousProgression === 'object' ? previousProgression : null;

    const prevLevel = prev ? clampLevel(prev.level) : null;
    const level = clampLevel(source.level !== undefined ? source.level : (prevLevel || MIN_LEVEL));
    const entry = getLevelEntry(level);

    const hasExplicitXp = typeof source.experience === 'number' && Number.isFinite(source.experience);
    let experience;
    if (hasExplicitXp) {
        experience = sanitizeXp(source.experience, entry.requiredXp);
    } else if (prev && typeof prev.experience === 'number' && Number.isFinite(prev.experience)) {
        experience = sanitizeXp(prev.experience, entry.requiredXp);
    } else {
        experience = entry.requiredXp;
    }

    // Ao subir de nivel, garante que o XP atualize ao menos para o valor do nivel correspondente
    if (prevLevel !== null && level > prevLevel && experience < entry.requiredXp) {
        experience = entry.requiredXp;
    }

    return {
        level,
        grade: typeof source.grade === 'string' && source.grade.trim() ? source.grade.trim() : entry.grade,
        experience,
        trainingBonus: entry.trainingBonus
    };
}

module.exports = {
    MIN_LEVEL,
    MAX_LEVEL,
    MAX_XP,
    EXPERIENCE_TABLE,
    clampLevel,
    getLevelEntry,
    getXpForLevel,
    getLevelForXp,
    parseFiniteInteger,
    sanitizeXp,
    evaluateProgression,
    normalizeProgression
};
