import type {
  AptitudeCategoryKey,
  AptitudeLevels,
  AttributeName,
  InventoryItem,
  SavingThrowsMap,
  SelectedTalent,
  Skill,
  SkillTraining,
  Weapon
} from '../types/character';
import { OFFICIAL_TALENTS } from '../data/talents';
import { GRADE_EQUIPMENT_BUDGET, isPhysicalWeapon } from '../data/equipment';
import { calculateModifier, calculateTrainingBonus } from './characterCalculations';

export type SavingThrowEffectiveRank = 'destreinado' | 'treinado' | 'mestre';

export interface TalentAutomationInput {
  level: number;
  grade?: string;
  specializationId?: string;
  specializationName?: string;
  isRestricted?: boolean;
  baseAttributes: Record<AttributeName, number>;
  baseSkills: Skill[];
  baseSavingThrows?: SavingThrowsMap;
  baseAptitudes?: AptitudeLevels;
  selectedTalents?: SelectedTalent[];
  weapons?: Weapon[];
  inventory?: InventoryItem[];
}

export interface SavingThrowAutoState {
  baseTrained: boolean;
  effectiveRank: SavingThrowEffectiveRank;
  autoBonus: number;
  shieldBonus: number;
  reasons: string[];
}

export interface SkillAutoState {
  baseTraining: SkillTraining;
  effectiveTraining: SkillTraining;
  autoBonus: number;
  upgradedByTalent: boolean;
  reasons: string[];
}

export interface WeaponAutoModifiers {
  attackBonus: number;
  damageBonus: number;
  diceStepDelta: number;
  extraDiceCount: number;
  extraRangeMeters: number;
  effectiveDamageDice: string;
  reasons: string[];
}

export interface TalentResourceTracker {
  talentId: string;
  title: string;
  value: string;
  detail: string;
}

export interface TalentAutomationResult {
  attributeBonuses: Record<AttributeName, number>;
  attributeLimitBonuses: Record<AttributeName, number>;
  attributeLimits: Record<AttributeName, number>;
  effectiveAttributes: Record<AttributeName, number>;
  attributeReasons: Record<AttributeName, string[]>;
  skillStates: Record<string, SkillAutoState>;
  effectiveSkills: Skill[];
  savingThrowStates: Record<AttributeName, SavingThrowAutoState>;
  effectiveSavingThrows: SavingThrowsMap;
  aptitudeBonuses: Record<AptitudeCategoryKey, number>;
  effectiveAptitudes: AptitudeLevels;
  aptitudeReasons: Record<AptitudeCategoryKey, string[]>;
  vitalsBonuses: {
    maxHpBonus: number;
    defenseBonus: number;
    movementBonus: number;
    initiativeBonus: number;
    attentionBonus: number;
    soulRdBonus: number;
    trainedInIntegrity: boolean;
    shieldTrainingGranted: boolean;
    shieldExtraRdBonus: number;
    ignoreShieldDexPenalty: boolean;
  };
  extraSpellsCount: number;
  trAgainstAptitudesBonus: number;
  trPenaltyResistBonus: number;
  extraSignatureSpellsCount: number;
  rewardBudgetBonuses: { qtd: number; custo: number }[];
  passiveChips: string[];
  trackers: TalentResourceTracker[];
  getWeaponModifiers: (weapon: Weapon) => WeaponAutoModifiers;
  getSkillState: (skillName: string, baseTraining?: SkillTraining) => SkillAutoState;
  getTalentEffectSummary: (sel: SelectedTalent) => string | null;
}

const ATTR_KEYS: AttributeName[] = [
  'forca',
  'destreza',
  'constituicao',
  'inteligencia',
  'sabedoria',
  'presenca'
];

const APT_KEYS: AptitudeCategoryKey[] = [
  'aura',
  'controleLeitura',
  'barreira',
  'dominio',
  'energiaReversa'
];

const DICE_STEPS = [
  '1d3',
  '1d4',
  '1d6',
  '1d8',
  '1d10',
  '1d12',
  '2d6',
  '2d8',
  '2d10',
  '2d12',
  '3d8',
  '3d10',
  '3d12',
  '4d8',
  '4d10',
  '4d12'
];

export function normalizeTalentText(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/canalizador/gi, 'canalisador')
    .toLowerCase()
    .trim();
}

export function stepSingleDie(die: string, steps: number): string {
  if (steps <= 0) return die;
  const clean = die.trim().toLowerCase();
  if (clean === '2d4') {
    const idx = DICE_STEPS.indexOf('1d8');
    const nextIdx = Math.min(DICE_STEPS.length - 1, idx + steps);
    if (steps === 1) return '2d6';
    return DICE_STEPS[nextIdx];
  }
  const idx = DICE_STEPS.indexOf(clean);
  if (idx >= 0) {
    return DICE_STEPS[Math.min(DICE_STEPS.length - 1, idx + steps)];
  }
  const m = clean.match(/^(\d+)d(\d+)$/);
  if (m) {
    const count = Number(m[1]);
    const sides = Number(m[2]);
    const sidesOrder = [3, 4, 6, 8, 10, 12];
    const sIdx = sidesOrder.indexOf(sides);
    if (sIdx >= 0) {
      const targetIdx = sIdx + steps;
      if (targetIdx < sidesOrder.length) {
        return `${count}d${sidesOrder[targetIdx]}`;
      }
      const overflow = targetIdx - (sidesOrder.length - 1);
      return `${count + overflow}d12`;
    }
  }
  return die;
}

export function stepDamageDice(diceStr: string, steps: number): string {
  if (!diceStr || steps <= 0 || diceStr.trim() === '0') return diceStr;
  if (diceStr.includes('+')) {
    return diceStr
      .split('+')
      .map(part => stepSingleDie(part.trim(), steps))
      .join(' + ');
  }
  return stepSingleDie(diceStr, steps);
}

export function addDamageDiceCount(diceStr: string, extraCount: number): string {
  if (!diceStr || extraCount <= 0 || diceStr.trim() === '0') return diceStr;
  const m = diceStr.match(/(\d+)d(\d+)/i);
  if (!m) return diceStr;
  const newCount = Number(m[1]) + extraCount;
  return diceStr.replace(/(\d+)d(\d+)/i, `${newCount}d$2`);
}

function parseAttributeFromOption(opt?: string): AttributeName | null {
  if (!opt) return null;
  const norm = normalizeTalentText(opt);
  if (norm.includes('forca') || /\bfor\b/.test(norm)) return 'forca';
  if (norm.includes('destreza') || /\bdes\b/.test(norm)) return 'destreza';
  if (norm.includes('constituicao') || /\bcon\b/.test(norm)) return 'constituicao';
  if (norm.includes('inteligencia') || /\bint\b/.test(norm)) return 'inteligencia';
  if (norm.includes('sabedoria') || /\bsab\b/.test(norm)) return 'sabedoria';
  if (norm.includes('presenca') || /\bpre\b/.test(norm)) return 'presenca';
  return null;
}

function parseAptitudeKeysFromOption(opt?: string): AptitudeCategoryKey[] {
  if (!opt) return [];
  const norm = normalizeTalentText(opt);
  const found: AptitudeCategoryKey[] = [];
  if (norm.includes('aura')) found.push('aura');
  if (norm.includes('controle')) found.push('controleLeitura');
  if (norm.includes('barreira')) found.push('barreira');
  if (norm.includes('dominio')) found.push('dominio');
  if (norm.includes('energia reversa')) found.push('energiaReversa');
  return found;
}

function upgradeTrainingOneStep(current: SkillTraining): SkillTraining {
  if (current === 'destreinado') return 'treinado';
  if (current === 'treinado') return 'especialista';
  return 'especialista';
}

function isThrownWeapon(w: Weapon): boolean {
  const props = normalizeTalentText(w.properties || '');
  const range = normalizeTalentText(w.range || '');
  const cid = normalizeTalentText(w.catalogId || '');
  return (
    props.includes('arremess') ||
    range.includes('arremess') ||
    ['azagaia', 'dardo', 'faca-de-arremesso', 'chakram', 'kunai', 'shuriken'].includes(cid)
  );
}

function isRangedWeapon(w: Weapon): boolean {
  const props = normalizeTalentText(w.properties || '');
  const range = normalizeTalentText(w.range || '');
  const cid = normalizeTalentText(w.catalogId || '');
  const group = normalizeTalentText(w.group || '');
  const cat = normalizeTalentText(w.category || '');
  if (range.includes('corpo a corpo')) return false;
  if (
    cat === 'fogo' ||
    group === 'arco' ||
    group === 'besta' ||
    group === 'tiro' ||
    ['arco-curto', 'arco-longo', 'besta-leve', 'besta-pesada', 'pistola', 'bazuca', 'escopeta', 'metralhadora', 'rifle', 'rifle-de-precisao'].includes(cid)
  ) {
    return true;
  }
  return !range.includes('corpo') && (range.includes('m') && !props.includes('estendida') && !isThrownWeapon(w));
}

function isMeleeWeapon(w: Weapon): boolean {
  const range = normalizeTalentText(w.range || '');
  const cat = normalizeTalentText(w.category || '');
  if (cat === 'desarmado') return true;
  if (range.includes('corpo a corpo')) return true;
  if (isRangedWeapon(w)) return false;
  return !isThrownWeapon(w) || range.includes('corpo');
}

function isWhipWeapon(w: Weapon): boolean {
  const group = normalizeTalentText(w.group || '');
  const props = normalizeTalentText(w.properties || '');
  const name = normalizeTalentText(w.name || '');
  return (
    group === 'chicote' ||
    props.includes('grupo: chicote') ||
    name.includes('chicote') ||
    name.includes('mangual') ||
    name.includes('corrente')
  );
}

function isPugilatoWeapon(w: Weapon): boolean {
  const group = normalizeTalentText(w.group || '');
  const props = normalizeTalentText(w.properties || '');
  const cid = normalizeTalentText(w.catalogId || '');
  const name = normalizeTalentText(w.name || '');
  return (
    group === 'pugilato' ||
    props.includes('grupo: pugilato') ||
    ['faixas', 'manoplas', 'soco-ingles'].includes(cid) ||
    name.includes('manopla') ||
    name.includes('soco ingles') ||
    name === 'faixas'
  );
}

function isHeavyWeapon(w: Weapon): boolean {
  return normalizeTalentText(w.properties || '').includes('pesada');
}

function isTwoHandedWeapon(w: Weapon): boolean {
  return normalizeTalentText(w.properties || '').includes('duas maos');
}

function isDoubleWeapon(w: Weapon): boolean {
  return normalizeTalentText(w.properties || '').includes('dupla');
}

function normalizeSpecId(specId?: string, specName?: string, isRestricted?: boolean): string {
  if (isRestricted) return 'restringido';
  if (specId) return specId;
  const n = normalizeTalentText(specName || '');
  if (n.includes('lutador')) return 'lutador';
  if (n.includes('combate')) return 'especialista_combate';
  if (n.includes('tecnica')) return 'especialista_tecnica';
  if (n.includes('controlador')) return 'controlador';
  if (n.includes('suporte')) return 'suporte';
  if (n.includes('restringido')) return 'restringido';
  return 'lutador';
}

function getGradeKeyForRewardTable(grade?: string): string {
  const n = normalizeTalentText(grade || '');
  if (n.includes('especial')) return 'especial';
  if (n.includes('primeiro')) return 'primeiro';
  if (n.includes('segundo')) return 'segundo';
  if (n.includes('terceiro')) return 'terceiro';
  return 'quarto';
}

export function computeTalentAutomation(input: TalentAutomationInput): TalentAutomationResult {
  const level = Math.max(1, Math.min(20, Math.floor(Number(input.level) || 1)));
  const trainingBonus = calculateTrainingBonus(level);
  const talents = input.selectedTalents || [];
  const weapons = input.weapons || [];
  const inventory = input.inventory || [];
  const specId = normalizeSpecId(input.specializationId, input.specializationName, input.isRestricted);

  const attributeBonuses: Record<AttributeName, number> = {
    forca: 0,
    destreza: 0,
    constituicao: 0,
    inteligencia: 0,
    sabedoria: 0,
    presenca: 0
  };
  const attributeLimitBonuses: Record<AttributeName, number> = {
    forca: 0,
    destreza: 0,
    constituicao: 0,
    inteligencia: 0,
    sabedoria: 0,
    presenca: 0
  };
  const attributeReasons: Record<AttributeName, string[]> = {
    forca: [],
    destreza: [],
    constituicao: [],
    inteligencia: [],
    sabedoria: [],
    presenca: []
  };

  const aptitudeBonuses: Record<AptitudeCategoryKey, number> = {
    aura: 0,
    controleLeitura: 0,
    barreira: 0,
    dominio: 0,
    energiaReversa: 0
  };
  const aptitudeReasons: Record<AptitudeCategoryKey, string[]> = {
    aura: [],
    controleLeitura: [],
    barreira: [],
    dominio: [],
    energiaReversa: []
  };

  const skillStates: Record<string, SkillAutoState> = {};
  for (const sk of input.baseSkills) {
    const normName = normalizeTalentText(sk.name);
    skillStates[normName] = {
      baseTraining: sk.training,
      effectiveTraining: sk.training,
      autoBonus: 0,
      upgradedByTalent: false,
      reasons: []
    };
  }

  const ensureSkillState = (rawName: string): SkillAutoState => {
    const norm = normalizeTalentText(rawName);
    if (!skillStates[norm]) {
      skillStates[norm] = {
        baseTraining: 'destreinado',
        effectiveTraining: 'destreinado',
        autoBonus: 0,
        upgradedByTalent: false,
        reasons: []
      };
    }
    return skillStates[norm];
  };

  const savingThrowStates: Record<AttributeName, SavingThrowAutoState> = {
    forca: { baseTrained: !!input.baseSavingThrows?.forca?.trained, effectiveRank: input.baseSavingThrows?.forca?.trained ? 'treinado' : 'destreinado', autoBonus: 0, shieldBonus: 0, reasons: [] },
    destreza: { baseTrained: !!input.baseSavingThrows?.destreza?.trained, effectiveRank: input.baseSavingThrows?.destreza?.trained ? 'treinado' : 'destreinado', autoBonus: 0, shieldBonus: 0, reasons: [] },
    constituicao: { baseTrained: !!input.baseSavingThrows?.constituicao?.trained, effectiveRank: input.baseSavingThrows?.constituicao?.trained ? 'treinado' : 'destreinado', autoBonus: 0, shieldBonus: 0, reasons: [] },
    inteligencia: { baseTrained: !!input.baseSavingThrows?.inteligencia?.trained, effectiveRank: input.baseSavingThrows?.inteligencia?.trained ? 'treinado' : 'destreinado', autoBonus: 0, shieldBonus: 0, reasons: [] },
    sabedoria: { baseTrained: !!input.baseSavingThrows?.sabedoria?.trained, effectiveRank: input.baseSavingThrows?.sabedoria?.trained ? 'treinado' : 'destreinado', autoBonus: 0, shieldBonus: 0, reasons: [] },
    presenca: { baseTrained: !!input.baseSavingThrows?.presenca?.trained, effectiveRank: input.baseSavingThrows?.presenca?.trained ? 'treinado' : 'destreinado', autoBonus: 0, shieldBonus: 0, reasons: [] }
  };

  let maxHpBonus = 0;
  let defenseBonus = 0;
  let movementBonus = 0;
  let initiativeBonus = 0;
  let attentionBonus = 0;
  let soulRdBonus = 0;
  let trainedInIntegrity = false;
  let shieldTrainingGranted = false;
  let shieldExtraRdBonus = 0;
  let ignoreShieldDexPenalty = false;
  let extraSpellsCount = 0;
  let trAgainstAptitudesBonus = 0;
  let trPenaltyResistBonus = 0;
  let extraSignatureSpellsCount = 0;
  let rewardBudgetBonuses: { qtd: number; custo: number }[] = [];

  const passiveChips: string[] = [];
  const trackers: TalentResourceTracker[] = [];
  const hasTalent = (id: string) => talents.some(t => t.talentId === id);

  // Equipped inventory checks
  const equippedShields = inventory.filter(
    i => i.category === 'escudo' && i.equipped !== false && (i.quantity ?? 1) > 0
  );
  const maxEquippedShieldRd = equippedShields.reduce((max, s) => Math.max(max, Number(s.rdBonus) || 0), 0);

  // Dual-wielding check: 2+ equipped physical one-handed (non-two-handed, non-heavy) weapons or 1 double weapon
  const equippedPhysicalWeapons = weapons.filter(w => isPhysicalWeapon(w) && w.equipped !== false && (w.quantity ?? 1) > 0);
  const eligibleOneHandedCount = equippedPhysicalWeapons.filter(
    w => !isTwoHandedWeapon(w) && !isHeavyWeapon(w)
  ).length;
  const hasDoubleWeaponEquipped = equippedPhysicalWeapons.some(isDoubleWeapon);
  const isDualWielding = eligibleOneHandedCount >= 2 || hasDoubleWeaponEquipped;

  const hasPugilatoEquipped = equippedPhysicalWeapons.some(isPugilatoWeapon);

  // First pass: attributes, skills, saving throws, aptitudes, vitals
  for (const sel of talents) {
    switch (sel.talentId) {
      case 'incremento-de-atributo': {
        const attr = parseAttributeFromOption(sel.selectedOption);
        if (attr) {
          attributeBonuses[attr] += 2;
          attributeLimitBonuses[attr] += 2;
          attributeReasons[attr].push('Incremento de Atributo (+2)');
        }
        break;
      }
      case 'quebra-de-limites': {
        const attr1 = parseAttributeFromOption(sel.selectedOption || 'Força (+2)');
        const attr2 = parseAttributeFromOption(sel.secondaryOption || (attr1 === 'destreza' ? 'Força (+2)' : 'Destreza (+2)'));
        if (attr1) {
          attributeBonuses[attr1] += 2;
          attributeLimitBonuses[attr1] += 2;
          attributeReasons[attr1].push('Quebra de Limites (+2)');
        }
        if (attr2 && attr2 !== attr1) {
          attributeBonuses[attr2] += 2;
          attributeLimitBonuses[attr2] += 2;
          attributeReasons[attr2].push('Quebra de Limites (+2)');
        }
        break;
      }
      case 'mestre-das-armas': {
        const attr = parseAttributeFromOption(sel.selectedOption || 'Força (+2)') || 'forca';
        attributeBonuses[attr] += 2;
        attributeReasons[attr].push('Mestre das Armas (+2)');
        if (sel.selectedOption?.includes('4 armas')) {
          passiveChips.push('Mestre das Armas: Treinado em 4 armas');
        } else if (sel.secondaryOption) {
          passiveChips.push(`Mestre das Armas: Crítico de ${sel.secondaryOption}`);
        }
        break;
      }
      case 'mestre-defensivo': {
        const attr = parseAttributeFromOption(sel.selectedOption || 'Constituição (+2)') || 'constituicao';
        attributeBonuses[attr] += 2;
        attributeReasons[attr].push('Mestre Defensivo (+2)');
        shieldTrainingGranted = true;
        const specAllowsShield = (shield: InventoryItem) => {
          if (specId === 'especialista_combate' || specId === 'restringido') return true;
          if (specId === 'lutador') {
            return normalizeTalentText(shield.name).includes('leve') || shield.catalogId === 'escudo-leve';
          }
          return false;
        };
        if (equippedShields.length > 0) {
          const extra = equippedShields.reduce((sum, s) => {
            if (!specAllowsShield(s)) return sum;
            return sum + Math.floor((Number(s.rdBonus) || 0) / 2);
          }, 0);
          shieldExtraRdBonus += extra;
          if (extra > 0) {
            passiveChips.push(`Mestre Defensivo: +${extra} RD adicional no escudo`);
          } else {
            passiveChips.push('Mestre Defensivo: Treinado em Escudos');
          }
        } else {
          passiveChips.push('Mestre Defensivo: Treinado em Escudos');
        }
        break;
      }
      case 'resiliencia-melhorada': {
        const attr = parseAttributeFromOption(sel.selectedOption || 'Fortitude (+1 CON)') || 'constituicao';
        attributeBonuses[attr] += 1;
        attributeReasons[attr].push('Resiliência Melhorada (+1)');
        const st = savingThrowStates[attr];
        if (st.effectiveRank === 'destreinado') {
          st.effectiveRank = 'treinado';
          st.reasons.push('Resiliência Melhorada: Treinado');
        } else if (st.effectiveRank === 'treinado') {
          st.effectiveRank = 'mestre';
          st.reasons.push(`Resiliência Melhorada: Mestre (+${Math.floor(trainingBonus / 2)})`);
        }
        break;
      }
      case 'tempestade-de-ideias': {
        const attr = parseAttributeFromOption(sel.selectedOption || '+1 Inteligência');
        if (attr) {
          attributeBonuses[attr] += 1;
          attributeReasons[attr].push('Tempestade de Ideias (+1)');
        }
        const chosenSkill = sel.secondaryOption;
        if (chosenSkill) {
          const st = ensureSkillState(chosenSkill);
          if (st.effectiveTraining === 'destreinado') {
            st.effectiveTraining = 'treinado';
            st.upgradedByTalent = true;
            st.reasons.push('Tempestade de Ideias: Treinado');
          }
        }
        break;
      }
      case 'artesao-amaldicoado': {
        const chosen = sel.selectedOption || 'Ofício (Ferreiro)';
        const st = ensureSkillState(chosen);
        const nextRank = upgradeTrainingOneStep(st.effectiveTraining);
        if (nextRank !== st.effectiveTraining) {
          st.effectiveTraining = nextRank;
          st.upgradedByTalent = true;
          st.reasons.push(
            `Artesão Amaldiçoado: ${nextRank === 'especialista' ? 'Mestre' : 'Treinado'}`
          );
        }
        break;
      }
      case 'mestre-da-criacao': {
        const of1 = sel.selectedOption || 'Ofício (Alquimista)';
        const of2 = sel.secondaryOption || (of1 === 'Ofício (Ferreiro)' ? 'Ofício (Canalisador)' : 'Ofício (Ferreiro)');
        const s1 = ensureSkillState(of1);
        s1.autoBonus += 2;
        s1.reasons.push('Mestre da Criação (+2)');
        if (normalizeTalentText(of2) !== normalizeTalentText(of1)) {
          const s2 = ensureSkillState(of2);
          s2.autoBonus += 2;
          s2.reasons.push('Mestre da Criação (+2)');
        }
        break;
      }
      case 'especialista-em-concussao': {
        const attr = parseAttributeFromOption(sel.selectedOption || '+1 Força') || 'forca';
        attributeBonuses[attr] += 1;
        attributeReasons[attr].push('Esp. em Concussão (+1)');
        break;
      }
      case 'especialista-em-cortes': {
        const attr = parseAttributeFromOption(sel.selectedOption || '+1 Destreza') || 'destreza';
        attributeBonuses[attr] += 1;
        attributeReasons[attr].push('Esp. em Cortes (+1)');
        break;
      }
      case 'especialista-em-perfuracao': {
        const attr = parseAttributeFromOption(sel.selectedOption || '+1 Destreza') || 'destreza';
        attributeBonuses[attr] += 1;
        attributeReasons[attr].push('Esp. em Perfuração (+1)');
        break;
      }
      case 'robustez-aprimorada': {
        maxHpBonus += level;
        savingThrowStates.constituicao.autoBonus += 2;
        savingThrowStates.constituicao.reasons.push('Robustez Aprimorada (+2)');
        passiveChips.push(`Robustez Aprimorada: +${level} PV Máx · +2 Fortitude`);
        break;
      }
      case 'alma-inquebravel': {
        trainedInIntegrity = true;
        const rd = Math.floor(level / 4);
        soulRdBonus += rd;
        passiveChips.push(`Alma Inquebrável: Treinado em Integridade · RD Alma ${rd}`);
        break;
      }
      case 'atencao-infalivel': {
        attentionBonus += 5;
        passiveChips.push('Atenção Infalível: +5 Atenção');
        break;
      }
      case 'tecnicas-de-reacao-rapida': {
        initiativeBonus += 5;
        passiveChips.push('Reação Rápida: +5 Iniciativa');
        break;
      }
      case 'tecnicas-de-mobilidade': {
        movementBonus += 3;
        passiveChips.push('Mobilidade: +3m Deslocamento');
        break;
      }
      case 'tecnicas-de-ocultamento': {
        const furt = ensureSkillState('Furtividade');
        furt.autoBonus += trainingBonus;
        furt.reasons.push(`Técnicas de Ocultamento (+${trainingBonus})`);
        break;
      }
      case 'tecnicas-de-empunhadura-dupla': {
        if (isDualWielding) {
          defenseBonus += 1;
          passiveChips.push('Empunhadura Dupla: +1 Defesa (2 armas equipadas)');
        } else {
          passiveChips.push('Empunhadura Dupla: +1 Defesa (equipe 2 armas de 1 mão)');
        }
        break;
      }
      case 'tecnicas-defensivas-de-escudo': {
        if (equippedShields.length > 0) {
          ignoreShieldDexPenalty = true;
          savingThrowStates.destreza.shieldBonus += maxEquippedShieldRd;
          savingThrowStates.destreza.reasons.push(
            `Téc. Defensivas de Escudo (+${maxEquippedShieldRd})`
          );
          passiveChips.push(
            `Téc. Defensivas de Escudo: +${maxEquippedShieldRd} Reflexos · Sem penalidade DES`
          );
        } else {
          passiveChips.push('Téc. Defensivas de Escudo: Soma RD do escudo em Reflexos');
        }
        trackers.push({
          talentId: sel.talentId,
          title: 'Técnicas Defensivas de Escudo',
          value: `${trainingBonus} usos / descanso longo`,
          detail: 'Reduz em 3 o valor necessário para crítico em TR de Reflexos.'
        });
        break;
      }
      case 'guarda-infalivel': {
        trPenaltyResistBonus += 3;
        passiveChips.push('Guarda Infalível: +3 p/ resistir a redução de Defesa ou TR');
        break;
      }
      case 'nocao-e-preparacao': {
        const bonus =
          2 +
          (level >= 8 ? 1 : 0) +
          (level >= 12 ? 1 : 0) +
          (level >= 16 ? 1 : 0);
        trAgainstAptitudesBonus += bonus;
        passiveChips.push(`Noção e Preparação: +${bonus} TR vs Aptidões Amaldiçoadas`);
        break;
      }
      case 'aptidao-desenvolvida': {
        const keys = parseAptitudeKeysFromOption(sel.selectedOption);
        for (const k of keys) {
          aptitudeBonuses[k] += 1;
          aptitudeReasons[k].push('Aptidão Desenvolvida (+1)');
        }
        break;
      }
      case 'estudo-amaldicoado': {
        const keys = parseAptitudeKeysFromOption(sel.selectedOption);
        for (const k of keys) {
          aptitudeBonuses[k] += 1;
          aptitudeReasons[k].push('Estudo Amaldiçoado (+1)');
        }
        break;
      }
      case 'afinidade-com-tecnica': {
        const extra =
          1 +
          (level >= 5 ? 1 : 0) +
          (level >= 10 ? 1 : 0) +
          (level >= 15 ? 1 : 0) +
          (level >= 20 ? 1 : 0);
        extraSpellsCount += extra;
        passiveChips.push(`Afinidade com Técnica: +${extra} Feitiços adicionais`);
        break;
      }
      case 'dedicacao-recompensadora': {
        const def = OFFICIAL_TALENTS.find(t => t.id === 'dedicacao-recompensadora');
        const gKey = getGradeKeyForRewardTable(input.grade);
        const rows = def?.tabela_por_grau?.[gKey] || [];
        rewardBudgetBonuses = rows;
        if (rows.length > 0) {
          const summary = rows.map(r => `+${r.qtd}× Custo ${r.custo}`).join(' · ');
          passiveChips.push(`Dedicação Recompensadora (${GRADE_EQUIPMENT_BUDGET[input.grade || 'Quarto Grau']?.label || 'Grau'}): ${summary}`);
        }
        break;
      }
      case 'fisico-aperfeicoado': {
        const opt = normalizeTalentText(sel.selectedOption || '');
        if (opt.includes('deslocamento')) {
          movementBonus += 4.5;
          passiveChips.push('Físico Aperfeiçoado: +4,5m Deslocamento');
        } else if (opt.includes('atletismo') && !opt.includes('acrobacia')) {
          const st = ensureSkillState('Atletismo');
          st.autoBonus += 2;
          st.reasons.push('Físico Aperfeiçoado (+2)');
        } else if (opt.includes('acrobacia')) {
          const st = ensureSkillState('Acrobacia');
          st.autoBonus += 2;
          st.reasons.push('Físico Aperfeiçoado (+2)');
        } else if (opt.includes('empurrar')) {
          passiveChips.push('Físico Aperfeiçoado: +3m em Empurrar / Arremessar objeto');
        } else if (opt.includes('pulo')) {
          passiveChips.push('Físico Aperfeiçoado: +50% distância de pulo');
        }
        break;
      }
      case 'adepto-de-combate': {
        const style = normalizeTalentText(sel.selectedOption || 'Estilo Defensivo');
        const tier4 = (level >= 4 ? 1 : 0) + (level >= 8 ? 1 : 0) + (level >= 12 ? 1 : 0) + (level >= 16 ? 1 : 0);
        if (style.includes('defensivo')) {
          const bonus = 2 + tier4;
          defenseBonus += bonus;
          passiveChips.push(`Adepto de Combate (Defensivo): +${bonus} Defesa`);
        } else if (style.includes('interceptador')) {
          passiveChips.push(`Adepto de Combate (Interceptador): Reação reduz dano em ${1 + tier4}d10 + FOR/DES/SAB`);
        } else if (style.includes('protetor')) {
          passiveChips.push('Adepto de Combate (Protetor): Impõe desvantagem ou dá vantagem em TR a aliado (1,5m)');
        }
        break;
      }
      case 'investida-aprimorada': {
        passiveChips.push(`Investida Aprimorada: +3m movimento e +${trainingBonus} acerto`);
        break;
      }
      case 'reposicao-sanguinea': {
        passiveChips.push('Reposição Sanguínea: +5 cura no Vigor Maldito (Ação Bônus/Reação)');
        break;
      }
      default:
        break;
    }
  }

  // Compute effective attributes (base + talent bonuses)
  const effectiveAttributes: Record<AttributeName, number> = {
    forca: (Number(input.baseAttributes.forca) || 10) + attributeBonuses.forca,
    destreza: (Number(input.baseAttributes.destreza) || 10) + attributeBonuses.destreza,
    constituicao: (Number(input.baseAttributes.constituicao) || 10) + attributeBonuses.constituicao,
    inteligencia: (Number(input.baseAttributes.inteligencia) || 10) + attributeBonuses.inteligencia,
    sabedoria: (Number(input.baseAttributes.sabedoria) || 10) + attributeBonuses.sabedoria,
    presenca: (Number(input.baseAttributes.presenca) || 10) + attributeBonuses.presenca
  };

  const attributeLimits: Record<AttributeName, number> = {
    forca: 20 + attributeLimitBonuses.forca,
    destreza: 20 + attributeLimitBonuses.destreza,
    constituicao: 20 + attributeLimitBonuses.constituicao,
    inteligencia: 20 + attributeLimitBonuses.inteligencia,
    sabedoria: 20 + attributeLimitBonuses.sabedoria,
    presenca: 20 + attributeLimitBonuses.presenca
  };

  // Second pass: trackers & formulas dependent on effective attributes
  const modFor = calculateModifier(effectiveAttributes.forca);
  const modPre = calculateModifier(effectiveAttributes.presenca);

  for (const sel of talents) {
    switch (sel.talentId) {
      case 'tempestade-de-ideias': {
        const uses = Math.max(1, Math.floor(trainingBonus / 2));
        trackers.push({
          talentId: sel.talentId,
          title: 'Tempestade de Ideias',
          value: `${uses} ${uses === 1 ? 'uso' : 'usos'} / descanso curto`,
          detail: 'Vantagem em teste de perícia já treinada escolhida.'
        });
        break;
      }
      case 'favorecido-pela-sorte': {
        trackers.push({
          talentId: sel.talentId,
          title: 'Favorecido pela Sorte',
          value: '3 Pontos de Sorte / descanso longo',
          detail: 'Gasta 1 ponto para rolar outro d20 e escolher o resultado (+1 se inimigo tirar 20).'
        });
        break;
      }
      case 'provocacao-desafiadora': {
        const uses = Math.max(0, Math.floor(modPre / 2));
        trackers.push({
          talentId: sel.talentId,
          title: 'Provocação Desafiadora',
          value: `${uses} ${uses === 1 ? 'uso' : 'usos'} / Ação Livre`,
          detail: 'Baseado na metade do modificador de Presença efetivo.'
        });
        break;
      }
      case 'discurso-motivador': {
        const tempHp = Math.max(0, 2 * level + modPre * Math.ceil(trainingBonus / 2));
        trackers.push({
          talentId: sel.talentId,
          title: 'Discurso Motivador',
          value: `+${tempHp} PV Temporários`,
          detail: `2×Nível (${2 * level}) + Mod. PRE (${modPre}) × ⌈BT/2⌉ (${Math.ceil(trainingBonus / 2)}).`
        });
        break;
      }
      case 'tecnicas-agressivas-de-escudo': {
        const diceCount = Math.max(1, modFor);
        trackers.push({
          talentId: sel.talentId,
          title: 'Empurrão de Escudo',
          value: `${diceCount}d6 ${modFor >= 0 ? `+ ${modFor}` : `- ${Math.abs(modFor)}`} Impacto`,
          detail: 'Dano automático calculado pelo Mod. de Força efetivo ao empurrar com escudo.'
        });
        break;
      }
      case 'adepto-de-medicina': {
        const supportDice = level >= 15 ? '4d12' : level >= 10 ? '3d10' : level >= 5 ? '2d8' : '1d6';
        trackers.push({
          talentId: sel.talentId,
          title: 'Adepto de Medicina',
          value: `Cura ${supportDice} (Nv ${level})`,
          detail: 'Suporte em Combate (2º efeito) com metade dos usos usuais.'
        });
        break;
      }
      case 'adepto-de-feiticaria': {
        trackers.push({
          talentId: sel.talentId,
          title: 'Adepto de Feitiçaria',
          value: `${trainingBonus} usos / cena (-1 PE)`,
          detail: `Mudança de Fundamento: ${sel.selectedOption || 'Feitiço Amplo'}.`
        });
        break;
      }
      case 'familiaridade-com-tecnica': {
        const extraMarks = Math.max(1, Math.floor(trainingBonus / 2));
        extraSignatureSpellsCount += extraMarks;
        trackers.push({
          talentId: sel.talentId,
          title: 'Familiaridade com Técnica',
          value: `+${extraMarks} Marcas Registradas (-2 PE)`,
          detail: 'Redução de custo da Marca Registrada sobe para 2 PE.'
        });
        break;
      }
      case 'expansao-de-reserva': {
        const tempPe = Math.max(1, Math.floor(trainingBonus / 2));
        trackers.push({
          talentId: sel.talentId,
          title: 'Expansão de Reserva',
          value: `+${tempPe} PE Temp (Ação Livre)`,
          detail: '1× por descanso longo ao ativar Energia Antinatural.'
        });
        break;
      }
      default:
        break;
    }
  }

  // Build effectiveSkills & effectiveSavingThrows
  const effectiveSkills: Skill[] = input.baseSkills.map(sk => {
    const st = skillStates[normalizeTalentText(sk.name)];
    return {
      ...sk,
      training: st ? st.effectiveTraining : sk.training,
      otherBonus: (Number(sk.otherBonus) || 0) + (st ? st.autoBonus : 0)
    };
  });

  const effectiveSavingThrows: SavingThrowsMap = {
    forca: {
      trained: savingThrowStates.forca.effectiveRank !== 'destreinado',
      otherBonus: (Number(input.baseSavingThrows?.forca?.otherBonus) || 0) + savingThrowStates.forca.autoBonus + savingThrowStates.forca.shieldBonus
    },
    destreza: {
      trained: savingThrowStates.destreza.effectiveRank !== 'destreinado',
      otherBonus: (Number(input.baseSavingThrows?.destreza?.otherBonus) || 0) + savingThrowStates.destreza.autoBonus + savingThrowStates.destreza.shieldBonus
    },
    constituicao: {
      trained: savingThrowStates.constituicao.effectiveRank !== 'destreinado',
      otherBonus: (Number(input.baseSavingThrows?.constituicao?.otherBonus) || 0) + savingThrowStates.constituicao.autoBonus + savingThrowStates.constituicao.shieldBonus
    },
    inteligencia: {
      trained: savingThrowStates.inteligencia.effectiveRank !== 'destreinado',
      otherBonus: (Number(input.baseSavingThrows?.inteligencia?.otherBonus) || 0) + savingThrowStates.inteligencia.autoBonus + savingThrowStates.inteligencia.shieldBonus
    },
    sabedoria: {
      trained: savingThrowStates.sabedoria.effectiveRank !== 'destreinado',
      otherBonus: (Number(input.baseSavingThrows?.sabedoria?.otherBonus) || 0) + savingThrowStates.sabedoria.autoBonus + savingThrowStates.sabedoria.shieldBonus
    },
    presenca: {
      trained: savingThrowStates.presenca.effectiveRank !== 'destreinado',
      otherBonus: (Number(input.baseSavingThrows?.presenca?.otherBonus) || 0) + savingThrowStates.presenca.autoBonus + savingThrowStates.presenca.shieldBonus
    }
  };

  // Effective aptitudes (base + talent bonus, capped at 5)
  const effectiveAptitudes: AptitudeLevels = {
    aura: Math.min(5, (Number(input.baseAptitudes?.aura) || 0) + aptitudeBonuses.aura),
    controleLeitura: Math.min(5, (Number(input.baseAptitudes?.controleLeitura) || 0) + aptitudeBonuses.controleLeitura),
    barreira: Math.min(5, (Number(input.baseAptitudes?.barreira) || 0) + aptitudeBonuses.barreira),
    dominio: Math.min(5, (Number(input.baseAptitudes?.dominio) || 0) + aptitudeBonuses.dominio),
    energiaReversa: Math.min(5, (Number(input.baseAptitudes?.energiaReversa) || 0) + aptitudeBonuses.energiaReversa)
  };

  // Weapon modifiers helper
  const hasMestreArremesso = hasTalent('mestre-do-arremesso');
  const hasTecArremesso = hasTalent('tecnicas-de-arremesso');
  const hasMestreChicotes = hasTalent('mestre-dos-chicotes');
  const hasAdeptoBriga = hasTalent('adepto-de-briga');
  const hasConcussao = hasTalent('especialista-em-concussao');
  const hasCortes = hasTalent('especialista-em-cortes');
  const hasPerfuracao = hasTalent('especialista-em-perfuracao');
  const adeptoCombateStyles = talents
    .filter(t => t.talentId === 'adepto-de-combate')
    .map(t => normalizeTalentText(t.selectedOption || ''));

  const getWeaponModifiers = (weapon: Weapon): WeaponAutoModifiers => {
    let attackBonus = 0;
    let damageBonus = 0;
    let diceStepDelta = 0;
    let extraDiceCount = 0;
    let extraRangeMeters = 0;
    const reasons: string[] = [];

    const isUnarmed = weapon.category === 'Desarmado' || weapon.catalogId === 'ataque-desarmado';
    const thrown = isThrownWeapon(weapon);
    const ranged = isRangedWeapon(weapon);
    const melee = isMeleeWeapon(weapon);
    const whip = isWhipWeapon(weapon);
    const dmgType = normalizeTalentText(weapon.damageType || '');

    if (thrown) {
      if (hasMestreArremesso) {
        attackBonus += 4;
        damageBonus += 6;
        extraDiceCount += 1;
        extraRangeMeters += 6;
        reasons.push('Mestre do Arremesso (+4 atk, +6 dano, +1 dado, +6m)');
      } else if (hasTecArremesso) {
        attackBonus += 2;
        damageBonus += 3;
        reasons.push('Técnicas de Arremesso (+2 atk, +3 dano)');
      }
    }

    if (whip && hasMestreChicotes) {
      damageBonus += 4;
      extraRangeMeters += 1.5;
      reasons.push('Mestre dos Chicotes (+4 dano, +1,5m)');
    }

    if (isUnarmed && hasAdeptoBriga && !hasPugilatoEquipped) {
      attackBonus += 3;
      diceStepDelta += 2;
      reasons.push('Adepto de Briga (+3 atk, +2 níveis de dano)');
    }

    if (melee) {
      if (hasConcussao && dmgType.includes('impacto')) {
        diceStepDelta += 1;
        reasons.push('Esp. Concussão (+1 nível de dano)');
      }
      if (hasCortes && dmgType.includes('corte')) {
        diceStepDelta += 1;
        reasons.push('Esp. Cortes (+1 nível de dano)');
      }
      if (hasPerfuracao && dmgType.includes('perfuracao')) {
        diceStepDelta += 1;
        reasons.push('Esp. Perfuração (+1 nível de dano)');
      }
    }

    // Adepto de Combate weapon style bonuses
    const tier4 = (level >= 4 ? 1 : 0) + (level >= 8 ? 1 : 0) + (level >= 12 ? 1 : 0) + (level >= 16 ? 1 : 0);
    const tier8 = (level >= 8 ? 1 : 0) + (level >= 16 ? 1 : 0);
    for (const style of adeptoCombateStyles) {
      if (style.includes('arremessador') && thrown) {
        const d = 2 + tier4;
        damageBonus += d;
        reasons.push(`Estilo do Arremessador (+${d} dano)`);
      } else if (style.includes('distante') && ranged) {
        const a = 1 + tier8;
        const d = 2 + tier4;
        attackBonus += a;
        damageBonus += d;
        reasons.push(`Estilo Distante (+${a} atk, +${d} dano)`);
      } else if (
        style.includes('duelista') &&
        melee &&
        !isUnarmed &&
        !isTwoHandedWeapon(weapon) &&
        eligibleOneHandedCount === 1 &&
        equippedShields.length === 0
      ) {
        const a = 1 + tier8;
        const d = 2 + tier4;
        attackBonus += a;
        damageBonus += d;
        reasons.push(`Estilo do Duelista (+${a} atk, +${d} dano)`);
      } else if (style.includes('massivo') && melee && (isTwoHandedWeapon(weapon) || isHeavyWeapon(weapon))) {
        const d = 1 + tier4;
        damageBonus += d;
        reasons.push(`Estilo Massivo (+${d} dano)`);
      } else if (style.includes('duplo') && isDualWielding && melee && !isUnarmed) {
        const d = 1 + tier4;
        damageBonus += d;
        reasons.push(`Estilo Duplo (+${d} dano)`);
      }
    }

    let effectiveDamageDice = stepDamageDice(weapon.damageDice, diceStepDelta);
    effectiveDamageDice = addDamageDiceCount(effectiveDamageDice, extraDiceCount);

    return {
      attackBonus,
      damageBonus,
      diceStepDelta,
      extraDiceCount,
      extraRangeMeters,
      effectiveDamageDice,
      reasons
    };
  };

  const getSkillState = (skillName: string, fallbackBase: SkillTraining = 'destreinado'): SkillAutoState => {
    const found = skillStates[normalizeTalentText(skillName)];
    if (found) return found;
    return {
      baseTraining: fallbackBase,
      effectiveTraining: fallbackBase,
      autoBonus: 0,
      upgradedByTalent: false,
      reasons: []
    };
  };

  const getTalentEffectSummary = (sel: SelectedTalent): string | null => {
    switch (sel.talentId) {
      case 'artesao-amaldicoado': {
        const chosen = sel.selectedOption || 'Ofício (Ferreiro)';
        const st = getSkillState(chosen);
        const rankLabel =
          st.effectiveTraining === 'especialista'
            ? 'Mestre'
            : st.effectiveTraining === 'treinado'
              ? 'Treinado'
              : 'Destreinado';
        return `${chosen} → ${rankLabel} automaticamente`;
      }
      case 'incremento-de-atributo':
        return `${sel.selectedOption || 'Atributo'} aplicado (valor e limite +2)`;
      case 'quebra-de-limites': {
        const a1 = sel.selectedOption || 'Força (+2)';
        const a2 = sel.secondaryOption || 'Destreza (+2)';
        return `${a1} e ${a2} aplicados (valor e limite +2)`;
      }
      case 'resiliencia-melhorada': {
        const attr = parseAttributeFromOption(sel.selectedOption || 'Fortitude (+1 CON)') || 'constituicao';
        const st = savingThrowStates[attr];
        return `+1 atributo · Salvaguarda em ${st.effectiveRank === 'mestre' ? 'Mestre' : 'Treinado'}`;
      }
      case 'tempestade-de-ideias':
        return `${sel.selectedOption || '+1 Atributo'} · ${sel.secondaryOption || 'Escolha perícia'} Treinada · ${Math.max(1, Math.floor(trainingBonus / 2))} usos/descanso curto`;
      case 'mestre-da-criacao': {
        const o1 = sel.selectedOption || 'Ofício (Alquimista)';
        const o2 = sel.secondaryOption || (o1 === 'Ofício (Ferreiro)' ? 'Ofício (Canalisador)' : 'Ofício (Ferreiro)');
        return `+2 automático em ${o1} e ${o2}`;
      }
      case 'mestre-das-armas':
        return `${sel.selectedOption || 'Força (+2)'}${sel.secondaryOption ? ` · Grupo: ${sel.secondaryOption}` : ''}`;
      case 'mestre-defensivo':
        return `${sel.selectedOption || 'Constituição (+2)'} · Treinado em Escudos${shieldExtraRdBonus > 0 ? ` (+${shieldExtraRdBonus} RD)` : ''}`;
      case 'robustez-aprimorada':
        return `+${level} PV Máx e +2 em Fortitude aplicados`;
      case 'atencao-infalivel':
        return '+5 em Atenção aplicado';
      case 'tecnicas-de-reacao-rapida':
        return '+5 em Iniciativa aplicado';
      case 'tecnicas-de-mobilidade':
        return '+3m em Deslocamento aplicado';
      case 'tecnicas-de-ocultamento':
        return `+${trainingBonus} em Furtividade aplicado`;
      case 'tecnicas-de-empunhadura-dupla':
        return isDualWielding ? '+1 Defesa ativo (2 armas equipadas)' : 'Aguardando 2 armas de 1 mão equipadas (+1 Defesa)';
      case 'tecnicas-defensivas-de-escudo':
        return equippedShields.length > 0
          ? `+${maxEquippedShieldRd} em Reflexos e penalidade de DES zerada (${trainingBonus} usos/descanso longo)`
          : `Ativo ao equipar escudo (${trainingBonus} usos/descanso longo)`;
      case 'alma-inquebravel':
        return `Treinado em Integridade · RD Alma ${Math.floor(level / 4)}`;
      case 'aptidao-desenvolvida':
        return `${sel.selectedOption || 'Aptidão'} aplicada automaticamente no nível de aptidão`;
      case 'estudo-amaldicoado':
        return `${sel.selectedOption || 'Aptidões'} (+1 em cada) aplicadas automaticamente`;
      case 'afinidade-com-tecnica':
        return `+${1 + (level >= 5 ? 1 : 0) + (level >= 10 ? 1 : 0) + (level >= 15 ? 1 : 0) + (level >= 20 ? 1 : 0)} Feitiços adicionais no nível ${level}`;
      case 'dedicacao-recompensadora':
        return rewardBudgetBonuses.length > 0
          ? `Orçamento do Grau: ${rewardBudgetBonuses.map(r => `+${r.qtd}× Custo ${r.custo}`).join(', ')}`
          : null;
      case 'tecnicas-de-arremesso':
        return hasMestreArremesso ? 'Substituído por Mestre do Arremesso' : '+2 Acerto e +3 Dano em armas de arremesso';
      case 'mestre-do-arremesso':
        return '+4 Acerto, +6 Dano, +1 dado e +6m alcance em armas de arremesso';
      case 'mestre-dos-chicotes':
        return '+4 Dano e +1,5m alcance em chicotes';
      case 'adepto-de-briga':
        return hasPugilatoEquipped ? 'Inativo (arma de Pugilato equipada)' : '+3 Acerto e +2 níveis de dano em Ataque Desarmado';
      case 'adepto-de-combate':
        return `${sel.selectedOption || 'Estilo Defensivo'} ativo (escala com Nível ${level})`;
      case 'especialista-em-concussao':
        return `${sel.selectedOption || '+1 Força'} · +1 nível de dano em armas de Impacto`;
      case 'especialista-em-cortes':
        return `${sel.selectedOption || '+1 Destreza'} · +1 nível de dano em armas de Corte`;
      case 'especialista-em-perfuracao':
        return `${sel.selectedOption || '+1 Destreza'} · +1 nível de dano em armas de Perfuração`;
      case 'fisico-aperfeicoado':
        return `Aplicado: ${sel.selectedOption || 'Deslocamento +4,5 m'}`;
      case 'nocao-e-preparacao':
        return `+${trAgainstAptitudesBonus} em TRs contra Aptidões Amaldiçoadas`;
      case 'guarda-infalivel':
        return '+3 para resistir a redução de Defesa ou penalidade em TR';
      case 'discurso-motivador': {
        const tempHp = Math.max(0, 2 * level + modPre * Math.ceil(trainingBonus / 2));
        return `Concede +${tempHp} PV Temporários (calculado com Nv ${level} e PRE)`;
      }
      case 'favorecido-pela-sorte':
        return '3 Pontos de Sorte / descanso longo';
      case 'provocacao-desafiadora':
        return `${Math.max(0, Math.floor(modPre / 2))} usos de Provocar como Ação Livre`;
      case 'tecnicas-agressivas-de-escudo':
        return `Dano de empurrão: ${Math.max(1, modFor)}d6 ${modFor >= 0 ? `+ ${modFor}` : `- ${Math.abs(modFor)}`}`;
      case 'adepto-de-feiticaria':
        return `${sel.selectedOption || 'Feitiço Amplo'} · ${trainingBonus} usos/cena (-1 PE)`;
      case 'adepto-de-medicina':
        return `Suporte em Combate (Nv ${level}, metade dos usos)`;
      case 'familiaridade-com-tecnica':
        return `+${Math.max(1, Math.floor(trainingBonus / 2))} Marcas Registradas (-2 PE)`;
      case 'expansao-de-reserva':
        return `+${Math.max(1, Math.floor(trainingBonus / 2))} PE Temporários (1×/descanso longo)`;
      case 'reposicao-sanguinea':
        return '+5 na cura do Vigor Maldito';
      case 'investida-aprimorada':
        return `+3m movimento e +${trainingBonus} acerto na investida`;
      default:
        return null;
    }
  };

  // Validate unused ATTR_KEYS / APT_KEYS reference clean
  void ATTR_KEYS;
  void APT_KEYS;

  return {
    attributeBonuses,
    attributeLimitBonuses,
    attributeLimits,
    effectiveAttributes,
    attributeReasons,
    skillStates,
    effectiveSkills,
    savingThrowStates,
    effectiveSavingThrows,
    aptitudeBonuses,
    effectiveAptitudes,
    aptitudeReasons,
    vitalsBonuses: {
      maxHpBonus,
      defenseBonus,
      movementBonus,
      initiativeBonus,
      attentionBonus,
      soulRdBonus,
      trainedInIntegrity,
      shieldTrainingGranted,
      shieldExtraRdBonus,
      ignoreShieldDexPenalty
    },
    extraSpellsCount,
    trAgainstAptitudesBonus,
    trPenaltyResistBonus,
    extraSignatureSpellsCount,
    rewardBudgetBonuses,
    passiveChips,
    trackers,
    getWeaponModifiers,
    getSkillState,
    getTalentEffectSummary
  };
}
