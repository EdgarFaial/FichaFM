import type { SkillTraining, AttributeName } from '../types/character';

// Modificador oficial de atributo (p. 18): a cada 2 pontos acima de 10 = +1
export function calculateModifier(score: number): number {
  return Math.floor(((Number(score) || 10) - 10) / 2);
}

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 20;
export const MAX_EXPERIENCE = 10_000_000;

export interface ExperienceLevelEntry {
  level: number;
  requiredXp: number;
  trainingBonus: number;
  grade: string;
}

export interface ExperienceProgress {
  currentLevel: number;
  currentXp: number;
  currentLevelXp: number;
  nextLevel: number | null;
  nextLevelXp: number;
  isMaxLevel: boolean;
  eligibleLevel: number;
  canLevelUp: boolean;
  levelsPending: number;
  missingXp: number;
  surplusXp: number;
  progressPercent: number;
  nextTrainingBonus: number;
  nextGrade: string;
  trainingBonusIncreases: boolean;
  gradeChanges: boolean;
}

// Tabela oficial de Experiência (Nível 1 a 20)
export const EXPERIENCE_TABLE: ExperienceLevelEntry[] = [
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

export function clampLevel(level: number): number {
  const n = Number(level);
  if (!Number.isFinite(n)) return MIN_LEVEL;
  return Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.floor(n)));
}

export function getLevelEntry(level: number): ExperienceLevelEntry {
  return EXPERIENCE_TABLE[clampLevel(level) - 1];
}

export function getXpForLevel(level: number): number {
  return getLevelEntry(level).requiredXp;
}

export function getLevelForXp(experience: number): number {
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

export function getExperienceProgress(level: number, experience: number): ExperienceProgress {
  const currentLevel = clampLevel(level);
  const currentEntry = getLevelEntry(currentLevel);
  const currentXp = Number.isFinite(Number(experience))
    ? Math.max(0, Math.min(MAX_EXPERIENCE, Math.floor(Number(experience))))
    : currentEntry.requiredXp;
  const isMaxLevel = currentLevel >= MAX_LEVEL;
  const nextEntry = isMaxLevel ? null : getLevelEntry(currentLevel + 1);
  const eligibleLevel = getLevelForXp(currentXp);
  const eligibleEntry = getLevelEntry(eligibleLevel);
  const canLevelUp = eligibleLevel > currentLevel;
  const levelsPending = Math.max(0, eligibleLevel - currentLevel);
  const nextLevelXp = nextEntry ? nextEntry.requiredXp : currentEntry.requiredXp;
  const missingXp = nextEntry ? Math.max(0, nextEntry.requiredXp - currentXp) : 0;
  const surplusXp = canLevelUp ? Math.max(0, currentXp - eligibleEntry.requiredXp) : 0;

  let progressPercent = 100;
  if (!isMaxLevel && nextEntry) {
    const span = Math.max(1, nextEntry.requiredXp - currentEntry.requiredXp);
    progressPercent = Math.max(0, Math.min(100, ((currentXp - currentEntry.requiredXp) / span) * 100));
  }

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
    missingXp,
    surplusXp,
    progressPercent,
    nextTrainingBonus: canLevelUp ? eligibleEntry.trainingBonus : (nextEntry?.trainingBonus ?? currentEntry.trainingBonus),
    nextGrade: canLevelUp ? eligibleEntry.grade : (nextEntry?.grade ?? currentEntry.grade),
    trainingBonusIncreases: canLevelUp
      ? eligibleEntry.trainingBonus > currentEntry.trainingBonus
      : Boolean(nextEntry && nextEntry.trainingBonus > currentEntry.trainingBonus),
    gradeChanges: canLevelUp
      ? eligibleEntry.grade !== currentEntry.grade
      : Boolean(nextEntry && nextEntry.grade !== currentEntry.grade)
  };
}

export function formatXp(value: number): string {
  const safe = Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
  return safe.toLocaleString('pt-BR');
}

// Bônus de Treinamento oficial por Nível (p. 48)
export function calculateTrainingBonus(level: number): number {
  return getLevelEntry(level).trainingBonus;
}

// Graus oficiais de feiticeiro por nível
export function calculateGrade(level: number): string {
  return getLevelEntry(level).grade;
}

export function calculateVitals(
  level: number,
  specializationId: string,
  forcaScore: number,
  destrezaScore: number,
  constituicaoScore: number,
  inteligenciaScore: number,
  sabedoriaScore: number,
  presencaScore: number,
  isRestricted: boolean
) {
  const lvl = Math.max(1, Math.min(20, Math.floor(level)));
  const modFor = calculateModifier(forcaScore);
  const modDes = calculateModifier(destrezaScore);
  const modCon = calculateModifier(constituicaoScore);
  const modInt = calculateModifier(inteligenciaScore);
  const modSab = calculateModifier(sabedoriaScore);

  const halfLevel = Math.floor(lvl / 2);

  // RESTRIÇÃO CELESTIAL (p. 33, 114)
  if (isRestricted || specializationId === 'restringido') {
    const hpInitial = 16 + modCon;
    const hpSubsequent = (lvl - 1) * (7 + modCon);
    const maxHp = Math.max(1, hpInitial + hpSubsequent);

    // Restringidos usam Pontos de Estamina (4 iniciais + 4 por nível)
    const stamina = 4 * lvl;

    // Defesa: 10 + DES + Metade do Nível + FOR ou CON (limitado pelo nível)
    const restrictedBonus = Math.min(lvl, Math.max(0, Math.max(modFor, modCon)));
    const defense = 10 + modDes + halfLevel + restrictedBonus;
    const movement = 12; // 9m base + 3m Físico Abençoado
    const damageReduction = 2;

    return {
      maxHp,
      maxPe: stamina, // Armazena Estamina no lugar de PE
      isStamina: true,
      defense,
      movement,
      damageReduction,
      soulIntegrity: maxHp,
      initiative: modDes
    };
  }

  // Especializações convencionais (p. 20-21, 48-114)
  let hpInitial = 10;
  let hpPerLvl = 5;
  let pePerLvl = 4;
  let keyAttrBonus = 0;

  switch (specializationId) {
    case 'lutador':
    case 'especialista_combate':
      hpInitial = 12;
      hpPerLvl = 6;
      pePerLvl = 4;
      break;
    case 'especialista_tecnica':
      hpInitial = 10;
      hpPerLvl = 5;
      pePerLvl = 6;
      keyAttrBonus = Math.max(0, modInt);
      break;
    case 'controlador':
      hpInitial = 10;
      hpPerLvl = 5;
      pePerLvl = 5;
      keyAttrBonus = Math.max(0, modInt);
      break;
    case 'suporte':
      hpInitial = 10;
      hpPerLvl = 5;
      pePerLvl = 5;
      keyAttrBonus = Math.max(0, modSab);
      break;
    default:
      hpInitial = 10;
      hpPerLvl = 5;
      pePerLvl = 4;
      break;
  }

  const maxHp = Math.max(1, (hpInitial + modCon) + ((lvl - 1) * (hpPerLvl + modCon)));
  const maxPe = Math.max(0, (pePerLvl * lvl) + keyAttrBonus);
  const defense = 10 + modDes + halfLevel;
  const movement = 9;
  const damageReduction = 0;

  return {
    maxHp,
    maxPe,
    isStamina: false,
    defense,
    movement,
    damageReduction,
    soulIntegrity: maxHp,
    initiative: modDes
  };
}

export function getTrainingLevelBonus(training: SkillTraining, trainingBonus: number): number {
  switch (training) {
    case 'treinado':
      return trainingBonus;
    case 'especialista':
      // Mestre: BT + metade do BT arredondado para baixo (ex: BT +2 -> 2 + 1 = +3)
      return trainingBonus + Math.floor(trainingBonus / 2);
    case 'destreinado':
    default:
      return 0;
  }
}

export function calculateSkillBonus(
  attributeScore: number,
  training: SkillTraining,
  trainingBonus: number,
  otherBonus: number = 0
): number {
  const mod = calculateModifier(attributeScore);
  const trainingVal = getTrainingLevelBonus(training, trainingBonus);
  const other = Number(otherBonus) || 0;
  return mod + trainingVal + other;
}

// Bônus de Teste de Resistência (Salvaguarda): Modificador de Atributo + (se treinado: BT) + Outros
export function calculateSavingThrowBonus(
  attributeScore: number,
  isTrained: boolean,
  trainingBonus: number,
  otherBonus: number = 0
): number {
  const mod = calculateModifier(attributeScore);
  const bt = isTrained ? trainingBonus : 0;
  const other = Number(otherBonus) || 0;
  return mod + bt + other;
}

// CD de Resistência de Técnicas e Habilidades: 8 + BT + Modificador Chave
export function calculateSaveDC(
  keyAttributeScore: number,
  trainingBonus: number,
  otherBonus: number = 0
): number {
  const mod = calculateModifier(keyAttributeScore);
  return 8 + trainingBonus + mod + (Number(otherBonus) || 0);
}

// Jogada de Ataque com Arma: Modificador de Atributo (FOR ou DES) + (se treinado: BT) + Outros
export function calculateWeaponAttackBonus(
  weapon: { attackAttribute: AttributeName; isTrained: boolean; attackOtherBonus?: number },
  attributes: { forca: number; destreza: number; constituicao: number; inteligencia: number; sabedoria: number; presenca: number },
  trainingBonus: number
): number {
  const attrScore = attributes[weapon.attackAttribute] ?? 10;
  const mod = calculateModifier(attrScore);
  const bt = weapon.isTrained ? trainingBonus : 0;
  const other = Number(weapon.attackOtherBonus) || 0;
  return mod + bt + other;
}

// Dano de Arma: Modificador de Atributo (FOR ou DES) + Outros
export function calculateWeaponDamageBonus(
  weapon: { attackAttribute: AttributeName; damageAttribute?: AttributeName | 'nenhum'; damageOtherBonus?: number },
  attributes: { forca: number; destreza: number; constituicao: number; inteligencia: number; sabedoria: number; presenca: number }
): number {
  if (weapon.damageAttribute === 'nenhum') {
    return Number(weapon.damageOtherBonus) || 0;
  }
  const targetAttr: AttributeName = weapon.damageAttribute || weapon.attackAttribute;
  const attrScore = attributes[targetAttr] ?? 10;
  const mod = calculateModifier(attrScore);
  const other = Number(weapon.damageOtherBonus) || 0;
  return mod + other;
}
