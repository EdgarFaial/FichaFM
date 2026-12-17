import type {
  AptitudeCategoryKey,
  AttributeName,
  InventoryItem,
  SelectedSpecializationAbility,
  Skill,
  SpecializationChoices,
  SpecializationId,
  SpecRuntimeState,
  Technique,
  Weapon
} from '../types/character';
import { calculateModifier } from './characterCalculations';

export interface SpecializationLiveContext {
  level: number;
  trainingBonus: number;
  specializationId: SpecializationId;
  isRestricted: boolean;
  attributes: Record<AttributeName, number>;
  selectedAbilities: SelectedSpecializationAbility[];
  choices?: SpecializationChoices;
  weapons?: Weapon[];
  inventory?: InventoryItem[];
  skills?: Skill[];
}

export interface SpecCombatChip {
  id: string;
  label: string;
}

export interface ResolvedSpecDefense {
  defenseBonus: number;
  useForInDefense: boolean;
  generalRd: number;
  physicalRd: number;
  techniqueRd: number;
  elementalRdType: string | null;
  rdNotes: string[];
}

export interface ResolvedSpecProfile {
  effectiveAttributes: Record<AttributeName, number>;
  attributeBonusNotes: Partial<Record<AttributeName, string>>;
  maxHpDelta: number;
  swapConForHpAttr: 'presenca' | 'sabedoria' | null;
  hpAttrCap: number | null;
  maxPeDelta: number;
  movementDelta: number;
  initiativeDelta: number;
  attentionDelta: number;
  dcBonus: number;
  allSkillBonus: number;
  skillBonuses: Record<string, number>;
  savingThrowBonuses: Record<AttributeName, number>;
  inventoryCapacityBonus: number;
  aptitudeLevelBonuses: Record<AptitudeCategoryKey, number>;
  defense: ResolvedSpecDefense;
  spellAttackBonus: number;
  // Lutador specifics
  empolgacaoDice: string;
  empolgacaoMax: number;
  empolgacaoStart: number;
  // Especialista em Combate specifics
  preparoMax: number;
  // Suporte specifics
  suporteHealFormula: string;
  suporteHealMaxUses: number;
  medicinaInfalivelMaxUses: number;
  // Restringido specifics
  sneakAttackDice: string | null;
  unarmedBaseDice: string;
  unarmedCanUseDes: boolean;
  unarmedExtraFlatDiceCount: number;
  // Active runtime badges
  activeGlobalChips: SpecCombatChip[];
}

export interface ResolvedSpecWeaponAttack {
  effectiveDamageDice: string;
  extraAttackDice: string[];
  extraDice: string[];
  attackBonusDelta: number;
  flatDamageDelta: number;
  removeDamageAttrMod: boolean;
  critMarginReduction: number;
  extraCritDiceCount: number;
  effectiveAttackAttr?: AttributeName;
  effectiveDamageAttr?: AttributeName | 'nenhum';
  countsAsTrained: boolean;
  countsAsMartial: boolean;
  advantageMode: 'normal' | 'vantagem';
  activeChips: SpecCombatChip[];
  consumesInconsequente: boolean;
  consumesAtaqueConcentrado: boolean;
  consumesAtaqueFurtivo: boolean;
  consumesAjuste: boolean;
}

export interface ResolvedSpecTechniqueAttack {
  attackBonusDelta: number;
  extraDice: string[];
  flatDamageDelta: number;
  effectivePeCost: number;
  dcDelta: number;
  activeChips: SpecCombatChip[];
  consumesCiclagem: boolean;
}

export function normalizeSpecStr(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function resolveSpecId(specializationName: string, isRestricted: boolean): SpecializationId {
  if (isRestricted) return 'restringido';
  const n = normalizeSpecStr(specializationName);
  if (n.includes('lutador')) return 'lutador';
  if (n.includes('combate')) return 'especialista_combate';
  if (n.includes('tecnica') || n.includes('técnica')) return 'especialista_tecnica';
  if (n.includes('controlador')) return 'controlador';
  if (n.includes('suporte')) return 'suporte';
  if (n.includes('restringido')) return 'restringido';
  return 'lutador';
}

const DIE_PROGRESSION_LADDER = [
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

export function stepUpDamageDice(diceExpr: string, steps: number): string {
  const clean = (diceExpr || '1d4').trim().toLowerCase().replace(/\s+/g, '');
  if (steps <= 0) return clean;

  const exactIdx = DIE_PROGRESSION_LADDER.indexOf(clean);
  if (exactIdx >= 0) {
    const nextIdx = Math.min(DIE_PROGRESSION_LADDER.length - 1, exactIdx + steps);
    return DIE_PROGRESSION_LADDER[nextIdx];
  }

  const m = clean.match(/^(\d*)d(\d+)$/);
  if (!m) return clean;
  let count = m[1] ? parseInt(m[1], 10) : 1;
  let sides = parseInt(m[2], 10);

  for (let i = 0; i < steps; i++) {
    if (sides < 6) {
      sides = 6;
    } else if (sides < 8) {
      sides = 8;
    } else if (sides < 10) {
      sides = 10;
    } else if (sides < 12) {
      sides = 12;
    } else {
      count += 1;
      sides = count === 2 ? 6 : 8;
    }
  }
  return `${count}d${sides}`;
}

export function scaleDiceCount(diceExpr: string, extraDiceCount: number): string {
  if (extraDiceCount <= 0) return diceExpr;
  const clean = (diceExpr || '1d4').trim().toLowerCase();
  const m = clean.match(/^(\d*)d(\d+)$/);
  if (!m) return clean;
  const count = m[1] ? parseInt(m[1], 10) : 1;
  const sides = parseInt(m[2], 10);
  return `${count + extraDiceCount}d${sides}`;
}

function hasAb(ctx: Pick<SpecializationLiveContext, 'selectedAbilities'>, abilityId: string): boolean {
  return ctx.selectedAbilities.some((a) => a.abilityId === abilityId);
}

function hasStyle(ctx: Pick<SpecializationLiveContext, 'specializationId' | 'choices'>, styleName: string): boolean {
  if (ctx.specializationId !== 'especialista_combate') return false;
  const styles = ctx.choices?.combatStyles || [];
  const norm = normalizeSpecStr(styleName);
  return styles.some((s) => normalizeSpecStr(s).includes(norm));
}

function hasGift(
  ctx: Pick<SpecializationLiveContext, 'specializationId' | 'isRestricted' | 'choices' | 'selectedAbilities'>,
  giftName: string
): boolean {
  if (!ctx.isRestricted && ctx.specializationId !== 'restringido') return false;
  const norm = normalizeSpecStr(giftName);
  const baseGifts = ctx.choices?.heavenlyGifts || [];
  if (baseGifts.some((g) => normalizeSpecStr(g).includes(norm))) return true;
  return ctx.selectedAbilities.some(
    (a) =>
      a.abilityId === 'restringido-respeito-celeste' &&
      normalizeSpecStr(a.selectedOption || '').includes(norm)
  );
}

function getKeyAttribute(ctx: SpecializationLiveContext, attrs: Record<AttributeName, number>): {
  attr: AttributeName;
  score: number;
  mod: number;
} {
  const chosen = ctx.choices?.keyAttribute;
  if (chosen && attrs[chosen] !== undefined) {
    return { attr: chosen, score: attrs[chosen], mod: calculateModifier(attrs[chosen]) };
  }
  const candidates: AttributeName[] =
    ctx.specializationId === 'lutador'
      ? ['forca', 'destreza']
      : ctx.specializationId === 'especialista_combate'
        ? ['forca', 'destreza', 'sabedoria']
        : ctx.specializationId === 'especialista_tecnica'
          ? ['inteligencia', 'sabedoria']
          : ctx.specializationId === 'controlador'
            ? ['presenca', 'sabedoria', 'inteligencia']
            : ctx.specializationId === 'suporte'
              ? ['presenca', 'sabedoria']
              : ['forca', 'destreza', 'constituicao'];

  let bestAttr = candidates[0];
  let bestScore = attrs[bestAttr] ?? 10;
  for (const c of candidates) {
    const val = attrs[c] ?? 10;
    if (val > bestScore) {
      bestScore = val;
      bestAttr = c;
    }
  }
  return { attr: bestAttr, score: bestScore, mod: calculateModifier(bestScore) };
}

export function getEffectiveAttributesForSpec(
  baseAttributes: Record<AttributeName, number>,
  level: number,
  selectedAbilities: SelectedSpecializationAbility[],
  choices?: SpecializationChoices
): {
  attributes: Record<AttributeName, number>;
  notes: Partial<Record<AttributeName, string>>;
} {
  const attrs: Record<AttributeName, number> = { ...baseAttributes };
  const notes: Partial<Record<AttributeName, string>> = {};
  const lvl = Math.max(1, Number(level) || 1);

  if (lvl >= 12 && selectedAbilities.some((a) => a.abilityId === 'restringido-pinaculo-fisico')) {
    const picked = (choices?.pinaculoFisicoAttrs || ['forca', 'destreza']).slice(0, 2);
    const bonus = lvl >= 16 ? 4 : 2;
    for (const attr of picked) {
      if (attr === 'forca' || attr === 'destreza' || attr === 'constituicao') {
        attrs[attr] = (Number(attrs[attr]) || 10) + bonus;
        notes[attr] = `+${bonus} Pináculo Físico`;
      }
    }
  }

  return { attributes: attrs, notes };
}

export function isWeaponDedicated(
  weapon: Pick<Weapon, 'name' | 'catalogId' | 'group'>,
  ctx: Pick<SpecializationLiveContext, 'selectedAbilities' | 'choices'>
): boolean {
  if (!hasAb(ctx, 'lutador-dedicacao-em-arma')) return false;
  const wName = normalizeSpecStr(weapon.name);
  const wGroup = normalizeSpecStr(weapon.group || '');
  const list = [
    ...(ctx.choices?.dedicatedWeapons || []),
    ...ctx.selectedAbilities
      .filter((a) => a.abilityId === 'lutador-dedicacao-em-arma' && a.selectedOption)
      .map((a) => a.selectedOption!)
  ];
  return list.some((opt) => {
    const o = normalizeSpecStr(opt);
    if (!o || o === 'outra arma') return false;
    if (wName.includes(o) || o.includes(wName)) return true;
    if (o.includes('clava') || o.includes('bastao')) {
      return wName.includes('clava') || wName.includes('bastao') || wGroup.includes('bastao');
    }
    return o.split(/[/,]/).some((part) => {
      const p = part.trim();
      return p.length >= 3 && (wName.includes(p) || wGroup.includes(p));
    });
  });
}

export function matchesChosenWeaponGroup(
  weapon: Pick<Weapon, 'name' | 'category' | 'group' | 'range' | 'properties'>,
  chosenGroup?: string
): boolean {
  if (!chosenGroup) return false;
  const g = normalizeSpecStr(chosenGroup);
  const wName = normalizeSpecStr(weapon.name);
  const wCat = normalizeSpecStr(weapon.category);
  const wGroup = normalizeSpecStr(weapon.group || '');

  if (g.includes('espada')) return wGroup.includes('espada') || wName.includes('espada') || wName.includes('katana') || wName.includes('rapier') || wName.includes('cimitarra') || wName.includes('odachi');
  if (g.includes('haste')) return wGroup.includes('haste') || wName.includes('lanca') || wName.includes('alabarda') || wName.includes('tridente') || wName.includes('glaive');
  if (g.includes('machado')) return wGroup.includes('machado') || wName.includes('machad');
  if (g.includes('martelo')) return wGroup.includes('martelo') || wName.includes('martelo') || wName.includes('marreta') || wName.includes('maca');
  if (g.includes('faca') || g.includes('adaga')) return wGroup.includes('faca') || wName.includes('faca') || wName.includes('adaga') || wName.includes('kunai') || wName.includes('punhal');
  if (g.includes('bast')) return wGroup.includes('bast') || wName.includes('bast') || wName.includes('clava') || wName.includes('cajado') || wName.includes('nunchaku') || wName.includes('tonfa');
  if (g.includes('arco') || g.includes('besta')) return wGroup.includes('arco') || wGroup.includes('besta') || wName.includes('arco') || wName.includes('besta');
  if (g.includes('fogo')) return wCat.includes('fogo') || wGroup.includes('tiro') || wName.includes('pistola') || wName.includes('revolver') || wName.includes('rifle') || wName.includes('escopeta');
  if (g.includes('arremesso')) return isThrownWeapon(weapon);
  return wGroup.includes(g) || wName.includes(g);
}

export function isThrownWeapon(weapon: Pick<Weapon, 'name' | 'range' | 'properties' | 'group'>): boolean {
  const r = normalizeSpecStr(weapon.range || '');
  const p = normalizeSpecStr(weapon.properties || '');
  const g = normalizeSpecStr(weapon.group || '');
  return r.includes('arremess') || p.includes('arremess') || g.includes('dardo');
}

export function isFirearmWeapon(weapon: Pick<Weapon, 'category' | 'group' | 'name'>): boolean {
  const c = normalizeSpecStr(weapon.category);
  const g = normalizeSpecStr(weapon.group || '');
  const n = normalizeSpecStr(weapon.name);
  return c.includes('fogo') || g.includes('tiro') || n.includes('pistola') || n.includes('revolver') || n.includes('rifle') || n.includes('escopeta');
}

export function isRangedWeapon(weapon: Pick<Weapon, 'category' | 'group' | 'range' | 'properties' | 'name'>): boolean {
  if (isFirearmWeapon(weapon)) return true;
  const r = normalizeSpecStr(weapon.range || '');
  const g = normalizeSpecStr(weapon.group || '');
  if (g.includes('arco') || g.includes('besta') || g.includes('tiro')) return true;
  if (r.includes('distancia') || r.includes('distância')) return true;
  return !r.includes('corpo a corpo') && !r.includes('desarmado') && /\d+\s*m/.test(r) && !r.includes('1,5m') && !r.includes('3m');
}

export function isMeleeWeapon(weapon: Pick<Weapon, 'category' | 'group' | 'range' | 'properties' | 'name'>): boolean {
  const r = normalizeSpecStr(weapon.range || '');
  const c = normalizeSpecStr(weapon.category);
  if (c.includes('desarmado')) return true;
  if (r.includes('corpo a corpo')) return true;
  return !isRangedWeapon(weapon);
}

function isHeavyOrTwoHandedWeapon(weapon: Pick<Weapon, 'properties' | 'name'>): boolean {
  const p = normalizeSpecStr(weapon.properties || '');
  const n = normalizeSpecStr(weapon.name);
  return p.includes('duas maos') || p.includes('pesada') || n.includes('montante') || n.includes('espada grande');
}

function isLightWeapon(weapon: Pick<Weapon, 'properties'>): boolean {
  return normalizeSpecStr(weapon.properties || '').includes('leve');
}

function isCombatTechWeapon(
  weapon: Pick<Weapon, 'name' | 'catalogId'>,
  ctx: Pick<SpecializationLiveContext, 'selectedAbilities' | 'choices'>
): boolean {
  if (!hasAb(ctx, 'especialista_tecnica-tecnicas-de-combate') && !hasAb(ctx, 'controlador-tecnicas-de-combate')) {
    return false;
  }
  const chosenNames = ctx.choices?.combatTechWeaponNames || [];
  if (chosenNames.length === 0) return false;
  const wName = normalizeSpecStr(weapon.name);
  return chosenNames.some((n) => {
    const nn = normalizeSpecStr(n);
    return nn && (wName === nn || wName.includes(nn) || nn.includes(wName));
  });
}

export function getEmpolgacaoDice(level: number, empLevel: number): string {
  const e = Math.max(1, Math.min(5, Math.floor(empLevel)));
  if (e <= 1) return '0';
  const maxTier = level >= 11;
  switch (e) {
    case 2:
      return maxTier ? '2d4' : '1d4';
    case 3:
      return maxTier ? '2d6' : '1d6';
    case 4:
      return maxTier ? '2d8' : '2d4';
    case 5:
    default:
      return maxTier ? '3d6' : '2d6';
  }
}

export function getUnarmedBaseDice(ctx: SpecializationLiveContext): string {
  if (ctx.specializationId !== 'lutador') return '1d4';
  const lvl = Math.max(1, Number(ctx.level) || 1);
  if (lvl >= 17) return '2d12';
  if (lvl >= 13) return '2d8';
  if (lvl >= 9) return '1d12';
  if (lvl >= 5) return '1d10';
  return '1d8';
}

export function resolveSpecializationProfile(
  ctx: SpecializationLiveContext,
  runtime: SpecRuntimeState = {}
): ResolvedSpecProfile {
  const lvl = Math.max(1, Math.min(20, Number(ctx.level) || 1));
  const bt = Number(ctx.trainingBonus) || 2;
  const specId = ctx.isRestricted ? 'restringido' : ctx.specializationId;

  const { attributes: effAttrs, notes: attrNotes } = getEffectiveAttributesForSpec(
    ctx.attributes,
    lvl,
    ctx.selectedAbilities,
    ctx.choices
  );

  const modCon = calculateModifier(effAttrs.constituicao);
  const modInt = calculateModifier(effAttrs.inteligencia);
  const modSab = calculateModifier(effAttrs.sabedoria);
  const modPre = calculateModifier(effAttrs.presenca);

  const keyInfo = getKeyAttribute(ctx, effAttrs);

  let maxHpDelta = 0;
  let swapConForHpAttr: 'presenca' | 'sabedoria' | null = null;
  let hpAttrCap: number | null = null;
  let maxPeDelta = 0;
  let movementDelta = 0;
  let initiativeDelta = 0;
  let attentionDelta = 0;
  let dcBonus = 0;
  let allSkillBonus = 0;
  const skillBonuses: Record<string, number> = {};
  const savingThrowBonuses: Record<AttributeName, number> = {
    forca: 0,
    destreza: 0,
    constituicao: 0,
    inteligencia: 0,
    sabedoria: 0,
    presenca: 0
  };
  let inventoryCapacityBonus = 0;
  const aptitudeLevelBonuses: Record<AptitudeCategoryKey, number> = {
    aura: 0,
    controleLeitura: 0,
    barreira: 0,
    dominio: 0,
    energiaReversa: 0
  };
  let spellAttackBonus = 0;

  let defenseBonus = 0;
  let useForInDefense = false;
  let generalRd = 0;
  let physicalRd = 0;
  let techniqueRd = 0;
  let elementalRdType: string | null = null;
  const rdNotes: string[] = [];
  const activeGlobalChips: SpecCombatChip[] = [];

  const addSkillBonus = (skillName: string, delta: number) => {
    if (!delta) return;
    skillBonuses[skillName] = (skillBonuses[skillName] || 0) + delta;
  };

  // Aptidão passives from specialization abilities (+1 chosen aptitude)
  for (const ab of ctx.selectedAbilities) {
    if (
      ab.abilityId === 'lutador-aptidoes-de-luta' ||
      ab.abilityId === 'especialista_combate-aptidoes-de-combate' ||
      ab.abilityId === 'especialista_tecnica-elevar-aptidao' ||
      ab.abilityId === 'controlador-aptidoes-de-controle' ||
      ab.abilityId === 'suporte-aptidoes-de-suporte'
    ) {
      const opt = normalizeSpecStr(ab.selectedOption || '');
      if (opt.includes('aura')) aptitudeLevelBonuses.aura += 1;
      else if (opt.includes('controle')) aptitudeLevelBonuses.controleLeitura += 1;
      else if (opt.includes('barreira')) aptitudeLevelBonuses.barreira += 1;
      else if (opt.includes('dominio')) aptitudeLevelBonuses.dominio += 1;
      else if (opt.includes('reversa')) aptitudeLevelBonuses.energiaReversa += 1;
    }
  }

  // ===== LUTADOR =====
  const empolgacaoStart = specId === 'lutador' && lvl >= 20 ? 2 : 1;
  const empolgacaoMax = 5;
  const empolgacaoLvl = Math.max(
    empolgacaoStart,
    Math.min(empolgacaoMax, Number(runtime.empolgacaoLevel ?? empolgacaoStart))
  );
  const empolgacaoDice = getEmpolgacaoDice(lvl, empolgacaoLvl);

  if (specId === 'lutador') {
    if (lvl >= 2) {
      // Reflexo Evasivo
      const refRd = Math.floor(lvl / 2);
      generalRd += refRd;
      rdNotes.push(`Reflexo Evasivo: RD ${refRd} (exceto alma)`);
    }
    if (lvl >= 4) {
      // Implemento Marcial
      dcBonus += 2 + (lvl >= 8 ? 1 : 0) + (lvl >= 16 ? 1 : 0);
    }
    if (lvl >= 5) {
      // Gosto pela Luta: +1 Fortitude
      savingThrowBonuses.constituicao += 1;
    }
    if (runtime.trabalhoDePesActive && (runtime.trabalhoDePesBonus || 0) > 0) {
      defenseBonus += Number(runtime.trabalhoDePesBonus) || 0;
      activeGlobalChips.push({
        id: 'trabalho-de-pes',
        label: `Trabalho de Pés (+${runtime.trabalhoDePesBonus} DEF)`
      });
    }
  }

  if (hasAb(ctx, 'lutador-defesa-marcial')) {
    const wList = ctx.weapons || [];
    const hasUnarmedOrMartial =
      wList.length === 0 ||
      wList.some(
        (w) =>
          normalizeSpecStr(w.category).includes('desarmado') ||
          normalizeSpecStr(w.category).includes('marcial') ||
          normalizeSpecStr(w.properties || '').includes('marcial') ||
          isWeaponDedicated(w, ctx)
      );
    if (hasUnarmedOrMartial) {
      defenseBonus += 1 + Math.floor(bt / 2);
    }
  }

  if (hasAb(ctx, 'lutador-musculos-desenvolvidos') && ctx.choices?.musculosDesenvolvidosActive !== false) {
    useForInDefense = true;
  }

  if (hasAb(ctx, 'lutador-aprimoramento-marcial')) {
    dcBonus += Math.floor(bt / 2);
  }

  if (hasAb(ctx, 'lutador-corpo-calejado')) {
    defenseBonus += Math.floor(modCon / 2);
    maxHpDelta += lvl;
  }

  if (hasAb(ctx, 'lutador-ignorar-dor') && specId === 'lutador') {
    generalRd += empolgacaoLvl;
    physicalRd += empolgacaoLvl; // total 2x contra físico
    rdNotes.push(`Ignorar Dor (Empolgação ${empolgacaoLvl}): RD ${empolgacaoLvl} (${empolgacaoLvl * 2} Físico)`);
  }

  if (hasAb(ctx, 'lutador-seja-agua')) {
    movementDelta += 3;
  }

  if (hasAb(ctx, 'lutador-corpo-supremo')) {
    movementDelta += 3;
    defenseBonus += 4;
    const baseSup = Math.floor(lvl / 4);
    const highSup = Math.floor(lvl / 2);
    generalRd += baseSup;
    physicalRd += highSup - baseSup;
    const extraType = ctx.choices?.corpoSupremoExtraRdType;
    rdNotes.push(
      `Corpo Supremo: RD ${highSup} Físico${extraType ? `/${extraType}` : ''} e ${baseSup} Outros`
    );
  }

  if (hasAb(ctx, 'lutador-armas-absolutas') && runtime.armasAbsolutasMode === 'defesa') {
    defenseBonus += 3;
    activeGlobalChips.push({ id: 'armas-absolutas-def', label: 'Armas Absolutas (+3 DEF)' });
  }

  // ===== ESPECIALISTA EM COMBATE =====
  const preparoMax =
    specId === 'especialista_combate' ? Math.max(1, lvl + Math.max(0, modSab)) : 0;

  if (specId === 'especialista_combate') {
    if (lvl >= 4) {
      dcBonus += 2 + (lvl >= 8 ? 1 : 0) + (lvl >= 16 ? 1 : 0);
    }
    if (hasStyle(ctx, 'Estilo Defensivo')) {
      const defBonus =
        2 + (lvl >= 4 ? 1 : 0) + (lvl >= 8 ? 1 : 0) + (lvl >= 12 ? 1 : 0) + (lvl >= 16 ? 1 : 0);
      defenseBonus += defBonus;
    }

    const postures = runtime.activePostures || [];
    for (const p of postures) {
      const pn = normalizeSpecStr(p);
      if (pn.includes('sol')) {
        defenseBonus -= 4;
        activeGlobalChips.push({ id: 'postura-sol', label: 'Postura do Sol (+2 Atq, +1d Dano, -4 DEF)' });
      } else if (pn.includes('lua')) {
        defenseBonus += 3;
        activeGlobalChips.push({ id: 'postura-lua', label: 'Postura da Lua (+3 DEF, -4 Atq)' });
      } else if (pn.includes('terra')) {
        savingThrowBonuses.constituicao += bt;
        activeGlobalChips.push({ id: 'postura-terra', label: `Postura da Terra (+${bt} Fortitude)` });
      } else if (pn.includes('ceu')) {
        allSkillBonus += 2;
        activeGlobalChips.push({ id: 'postura-ceu', label: 'Postura do Céu (+2 Perícias, 2× Alcance)' });
      } else if (pn.includes('devastacao')) {
        const stacks = Math.max(0, Number(runtime.devastacaoStacks) || 0);
        activeGlobalChips.push({
          id: 'postura-devastacao',
          label: `Postura da Devastação (+1 Atq${stacks > 0 ? `, ignora ${stacks * 2} RD` : ''})`
        });
      }
    }
  }

  if (hasAb(ctx, 'especialista_combate-presenca-suprimida')) {
    addSkillBonus('Furtividade', 2);
  }

  if (hasAb(ctx, 'especialista_combate-especialista-em-escudo')) {
    const equippedShieldRd = (ctx.inventory || [])
      .filter((item) => item.equipped !== false && item.category === 'escudo')
      .reduce((acc, item) => acc + (Number(item.rdBonus) || 0), 0);
    if (equippedShieldRd > 0) {
      savingThrowBonuses.constituicao += equippedShieldRd;
      savingThrowBonuses.destreza += equippedShieldRd;
    }
  }

  if (hasAb(ctx, 'especialista_combate-guarda-estudada')) {
    const sabDef = Math.min(lvl, Math.max(0, Math.floor(modSab / 2)));
    defenseBonus += sabDef;
    const targetSave = ctx.choices?.guardaEstudadaSave || 'sabedoria';
    savingThrowBonuses[targetSave] += 2;
  }

  if (hasAb(ctx, 'especialista_combate-mente-oculta')) {
    addSkillBonus('Furtividade', modSab);
  }

  if (hasAb(ctx, 'especialista_combate-aprimoramento-especializado')) {
    dcBonus += Math.floor(keyInfo.mod / 2);
  }

  // ===== ESPECIALISTA EM TÉCNICA =====
  const techKeyMod = Math.max(modInt, modSab);
  if (specId === 'especialista_tecnica') {
    if (lvl >= 10 && ctx.choices?.cursedFocus === 'Economia') {
      maxPeDelta += bt;
    }
    if (lvl >= 10 && ctx.choices?.cursedFocus === 'Refino') {
      const refino = Math.floor(bt / 2);
      dcBonus += refino;
      spellAttackBonus += refino;
    }
    if (lvl >= 20) {
      // O Honrado
      dcBonus += 5;
      spellAttackBonus += 5;
    }
  }

  if (hasAb(ctx, 'especialista_tecnica-reacao-rapida')) {
    initiativeDelta += techKeyMod;
  }

  if (hasAb(ctx, 'especialista_tecnica-reforco-amaldicoado')) {
    dcBonus += lvl >= 20 ? 4 : lvl >= 10 ? 3 : 2;
  }

  if (hasAb(ctx, 'especialista_tecnica-energia-focalizada')) {
    const targetSave = ctx.choices?.energiaFocalizadaSave || 'sabedoria';
    savingThrowBonuses[targetSave] += Math.floor(techKeyMod / 2);
  }

  if (hasAb(ctx, 'especialista_tecnica-energia-inacabavel')) {
    maxPeDelta += Math.floor(lvl / 2);
  }

  if (hasAb(ctx, 'especialista_tecnica-feiticos-refinados')) {
    dcBonus += Math.floor(bt / 2);
  }

  if (hasAb(ctx, 'especialista_tecnica-movimentos-imprevisiveis')) {
    defenseBonus += Math.min(lvl, Math.max(0, techKeyMod));
  }

  if (hasAb(ctx, 'especialista_tecnica-olhar-preciso')) {
    spellAttackBonus += 2 + Math.floor(lvl / 4);
  }

  if (hasAb(ctx, 'especialista_tecnica-revestimento-constante')) {
    generalRd += bt;
    rdNotes.push(`Revestimento Constante: RD ${bt} (exceto alma)`);
  }

  if (hasAb(ctx, 'especialista_tecnica-sentidos-agucados')) {
    const sMod = Math.floor(techKeyMod / 2);
    addSkillBonus('Percepção', sMod);
    attentionDelta += sMod;
  }

  if (
    hasAb(ctx, 'especialista_tecnica-conjuracao-defensiva') &&
    (runtime.conjuracaoDefensivaSpellLevel || 0) > 0
  ) {
    const sLvl = Number(runtime.conjuracaoDefensivaSpellLevel) || 0;
    defenseBonus += sLvl;
    generalRd += sLvl;
    rdNotes.push(`Conjuração Defensiva: +${sLvl} DEF / +${sLvl} RD`);
    activeGlobalChips.push({
      id: 'conjuracao-defensiva',
      label: `Conjuração Defensiva (+${sLvl} DEF / +${sLvl} RD)`
    });
  }

  // ===== SUPORTE =====
  const supMod = Math.max(modPre, modSab);
  let suporteHealFormula = '2d6';
  let suporteHealMaxUses = Math.max(1, supMod);
  let medicinaInfalivelMaxUses = 0;

  if (specId === 'suporte') {
    const diceBase =
      lvl >= 16 ? '6d10' : lvl >= 12 ? '6d8' : lvl >= 8 ? '3d12' : lvl >= 4 ? '2d12' : '2d6';
    let flatHeal = supMod;
    if (lvl >= 10) {
      // Medicina Infalível
      flatHeal += bt;
      medicinaInfalivelMaxUses = Math.floor(lvl / 2) + bt;
    }
    if (lvl >= 20) {
      // Suporte Absoluto
      flatHeal += supMod;
      suporteHealMaxUses *= 2;
    }
    if (hasAb(ctx, 'suporte-purificacao-da-alma')) {
      suporteHealMaxUses += bt;
    }
    suporteHealFormula = flatHeal !== 0 ? `${diceBase}${flatHeal > 0 ? `+${flatHeal}` : flatHeal}` : diceBase;
  }

  if (hasAb(ctx, 'suporte-expandir-repertorio')) {
    const chosenSkill = ctx.choices?.expandirRepertorioSkill;
    if (chosenSkill) addSkillBonus(chosenSkill, 2);
  }

  if (hasAb(ctx, 'suporte-mobilidade-avancada')) {
    movementDelta += 3;
  }

  if (hasAb(ctx, 'suporte-otimizacao-de-espaco')) {
    inventoryCapacityBonus += bt;
  }

  if (hasAb(ctx, 'suporte-pronto-para-agir')) {
    initiativeDelta += modPre;
  }

  if (hasAb(ctx, 'suporte-fisico-controlado')) {
    swapConForHpAttr = ctx.choices?.fisicoControladoAttr || 'sabedoria';
    hpAttrCap = 4;
  }

  if (hasAb(ctx, 'suporte-taticas-defensivas') && ctx.choices?.taticasDefensivasElement) {
    elementalRdType = ctx.choices.taticasDefensivasElement;
    rdNotes.push(`Táticas Defensivas: Resistência a ${elementalRdType}`);
  }

  // ===== RESTRINGIDO =====
  let sneakAttackDice: string | null = null;
  if (specId === 'restringido' || ctx.isRestricted) {
    if (lvl >= 2) {
      // Ataque Furtivo & Versatilidade
      const sneakCount =
        lvl >= 15 ? 6 : lvl >= 12 ? 5 : lvl >= 9 ? 4 : lvl >= 6 ? 3 : lvl >= 3 ? 2 : 1;
      sneakAttackDice = `${sneakCount}d8`;
      allSkillBonus += lvl >= 10 ? 2 : 1;
    }
    if (lvl >= 3) {
      // Esquiva Sobre-humana
      const esq = 1 + (lvl >= 9 ? 1 : 0) + (lvl >= 16 ? 1 : 0);
      defenseBonus += esq;
      savingThrowBonuses.destreza += esq;
    }
    if (lvl >= 4) {
      // Implemento Celeste
      dcBonus += 2 + (lvl >= 8 ? 1 : 0) + (lvl >= 16 ? 1 : 0);
    }
    if (lvl >= 10) {
      // Restrição Definitiva
      movementDelta += 3;
    }

    // Dádivas do Céu
    if (hasGift(ctx, 'Agilidade Eximia')) {
      for (const s of ['Acrobacia', 'Furtividade', 'Prestidigitação']) addSkillBonus(s, 2);
      savingThrowBonuses.destreza += 2;
      movementDelta += 3;
    }
    if (hasGift(ctx, 'Fisico Robusto')) {
      const robRd = Math.floor(lvl / 2);
      generalRd += robRd;
      savingThrowBonuses.constituicao += 2;
      rdNotes.push(`Físico Robusto: RD ${robRd}`);
    }
    if (hasGift(ctx, 'Forca Devastadora')) {
      addSkillBonus('Atletismo', 2);
    }
    if (hasGift(ctx, 'Indulgente a Feiticaria')) {
      const indRd = Math.floor(lvl / 2);
      techniqueRd += indRd;
      rdNotes.push(`Indulgente a Feitiçaria: RD ${indRd} vs Técnicas`);
      const vBonus = lvl >= 10 ? 2 : 1;
      savingThrowBonuses.sabedoria += vBonus;
      if (lvl >= 15) {
        savingThrowBonuses.constituicao += 2;
        savingThrowBonuses.destreza += 2;
      }
    }
    if (hasGift(ctx, 'Mente Afiada')) {
      for (const s of [
        'Feitiçaria',
        'História',
        'Investigação',
        'Ofício (Alquimista)',
        'Ofício (Artesão)',
        'Ofício (Canalisador)',
        'Ofício (Ferreiro)',
        'Tecnologia',
        'Teologia'
      ]) {
        addSkillBonus(s, 2);
      }
      savingThrowBonuses.inteligencia += 2;
    }
    if (hasGift(ctx, 'Percepcao Agucada')) {
      const attBonus = Math.floor(lvl / 2);
      attentionDelta += attBonus;
      addSkillBonus('Percepção', 3 + 2); // +3 Percepção +2 perícias de SAB
      for (const s of ['Direção', 'Intuição', 'Medicina', 'Ocultismo', 'Sobrevivência']) {
        addSkillBonus(s, 2);
      }
      savingThrowBonuses.sabedoria += 2;
    }
    if (hasGift(ctx, 'Semblante Cativante')) {
      for (const s of ['Enganação', 'Intimidação', 'Performance', 'Persuasão']) {
        addSkillBonus(s, 2);
      }
    }
    if (hasGift(ctx, 'Vigor Infindavel')) {
      maxHpDelta += lvl;
      maxPeDelta += Math.floor(lvl / 2);
    }
  }

  if (hasAb(ctx, 'restringido-existencia-imperceptivel')) {
    addSkillBonus('Furtividade', 2);
  }

  if (hasAb(ctx, 'restringido-aprimoramento-celeste')) {
    dcBonus += Math.floor(keyInfo.mod / 2);
  }

  if (hasAb(ctx, 'restringido-corpo-de-aco')) {
    maxHpDelta += Number(effAttrs.constituicao) || 10;
  }

  if (hasAb(ctx, 'restringido-pinaculo-fisico')) {
    maxPeDelta += 4;
  }

  if (hasAb(ctx, 'restringido-surto-de-adrenalina') && runtime.surtoAdrenalinaActive) {
    const surtoRd = Math.floor(lvl / 2);
    const saveBonus = 1 + Math.floor(bt / 2);
    generalRd += surtoRd;
    savingThrowBonuses.constituicao += saveBonus;
    savingThrowBonuses.destreza += saveBonus;
    addSkillBonus('Percepção', bt);
    rdNotes.push(`Surto de Adrenalina: RD ${surtoRd}`);
    activeGlobalChips.push({
      id: 'surto-adrenalina',
      label: `Surto de Adrenalina (RD +${surtoRd}, Fort/Ref +${saveBonus}, Perc +${bt})`
    });

    if (hasAb(ctx, 'restringido-adrenalina-absoluta') && runtime.adrenalinaAbsolutaActive) {
      movementDelta += 3;
      defenseBonus += 2;
      activeGlobalChips.push({
        id: 'adrenalina-absoluta',
        label: 'Adrenalina Absoluta (+3m Mov, +2 DEF)'
      });
    }

    if (hasAb(ctx, 'restringido-adrenalina-intensificadora') && runtime.adrenalinaIntensificadoraActive) {
      const cap = specId === 'restringido' && lvl >= 10 ? 8 : 4;
      const atl = Math.max(0, Math.min(cap, Number(runtime.adrenalinaAtletismoBonus) || 0));
      const acr = Math.max(0, Math.min(cap - atl, Number(runtime.adrenalinaAcrobaciaBonus) || 0));
      addSkillBonus('Atletismo', atl);
      addSkillBonus('Acrobacia', acr);
    }
  }

  if (
    hasAb(ctx, 'restringido-cacador-de-feiticeiros') &&
    (runtime.cacadorDeFeiticeirosTiers || 0) > 0
  ) {
    const maxTiers = 1 + Math.floor(lvl / 5);
    const tiers = Math.min(maxTiers, Math.max(0, Number(runtime.cacadorDeFeiticeirosTiers) || 0));
    generalRd += tiers * 2;
    for (const k of Object.keys(savingThrowBonuses) as AttributeName[]) {
      savingThrowBonuses[k] += tiers;
    }
    rdNotes.push(`Caçador de Feiticeiros: +${tiers * 2} RD e +${tiers} TR/Atq vs Feiticeiros`);
    activeGlobalChips.push({
      id: 'cacador-feiticeiros',
      label: `Caçador de Feiticeiros (+${tiers} Atq/TR, +${tiers}d6 Dano)`
    });
  }

  if (hasAb(ctx, 'restringido-foco-no-inimigo') && runtime.focoNoInimigoActive) {
    addSkillBonus('Percepção', 5);
    attentionDelta += 5;
    activeGlobalChips.push({
      id: 'foco-no-inimigo',
      label: 'Foco no Inimigo (+2 Atq, +5 Perc/Atenção)'
    });
  }

  if (hasAb(ctx, 'lutador-brutalidade') && runtime.brutalidadeActive) {
    const isImp = hasAb(ctx, 'lutador-brutalidade-aprimorada');
    const maxExtraTiers =
      (lvl >= 8 ? 1 : 0) + (lvl >= 12 ? 1 : 0) + (lvl >= 16 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
    const extraTiers = Math.min(maxExtraTiers, Math.max(0, Number(runtime.brutalidadeExtraTiers) || 0));
    const atkB = 2 + extraTiers;
    const dmgB = (isImp ? 4 : 2) + extraTiers * (isImp ? 2 : 1);
    activeGlobalChips.push({
      id: 'brutalidade',
      label: `Brutalidade (+${atkB} Atq / +${dmgB} Dano)`
    });
  }

  if (hasAb(ctx, 'especialista_combate-espirito-de-luta') && (runtime.espiritoDeLutaActive || runtime.espiritoIncansavelActive)) {
    const inc = hasAb(ctx, 'especialista_combate-espirito-incansavel') && runtime.espiritoIncansavelActive;
    activeGlobalChips.push({
      id: 'espirito-luta',
      label: inc ? 'Espírito Incansável (+5 Atq)' : 'Espírito de Luta (+2 Atq)'
    });
  }

  const unarmedBaseDice = getUnarmedBaseDice(ctx);
  const unarmedCanUseDes = specId === 'lutador';
  const unarmedExtraFlatDiceCount = specId === 'lutador' && lvl >= 20 ? 1 : 0;

  return {
    effectiveAttributes: effAttrs,
    attributeBonusNotes: attrNotes,
    maxHpDelta,
    swapConForHpAttr,
    hpAttrCap,
    maxPeDelta,
    movementDelta,
    initiativeDelta,
    attentionDelta,
    dcBonus,
    allSkillBonus,
    skillBonuses,
    savingThrowBonuses,
    inventoryCapacityBonus,
    aptitudeLevelBonuses,
    defense: {
      defenseBonus,
      useForInDefense,
      generalRd,
      physicalRd,
      techniqueRd,
      elementalRdType,
      rdNotes
    },
    spellAttackBonus,
    empolgacaoDice,
    empolgacaoMax,
    empolgacaoStart,
    preparoMax,
    suporteHealFormula,
    suporteHealMaxUses,
    medicinaInfalivelMaxUses,
    sneakAttackDice,
    unarmedBaseDice,
    unarmedCanUseDes,
    unarmedExtraFlatDiceCount,
    activeGlobalChips
  };
}

export function resolveSpecWeaponProfile(
  weapon: Pick<
    Weapon,
    'name' | 'category' | 'damageDice' | 'damageType' | 'range' | 'properties' | 'group' | 'isTrained' | 'attackAttribute' | 'damageAttribute' | 'catalogId'
  >,
  ctx: SpecializationLiveContext,
  runtime: SpecRuntimeState = {},
  profile?: ResolvedSpecProfile
): ResolvedSpecWeaponAttack {
  const prof = profile || resolveSpecializationProfile(ctx, runtime);
  const lvl = Math.max(1, Math.min(20, Number(ctx.level) || 1));
  const bt = Number(ctx.trainingBonus) || 2;
  const specId = ctx.isRestricted ? 'restringido' : ctx.specializationId;

  const isUnarmed = normalizeSpecStr(weapon.category).includes('desarmado');
  const dedicated = !isUnarmed && isWeaponDedicated(weapon, ctx);
  const countsAsMartial =
    isUnarmed ||
    normalizeSpecStr(weapon.category).includes('marcial') ||
    normalizeSpecStr(weapon.properties || '').includes('marcial') ||
    dedicated;
  const isMelee = isMeleeWeapon(weapon);
  const isRanged = isRangedWeapon(weapon);
  const isThrown = isThrownWeapon(weapon);
  const isFirearm = isFirearmWeapon(weapon);

  let dieSteps = 0;
  let extraFlatDiceCount = 0;
  const extraAttackDice: string[] = [];
  const extraDice: string[] = [];
  let attackBonusDelta = 0;
  let flatDamageDelta = 0;
  let removeDamageAttrMod = false;
  let critMarginReduction = 0;
  let extraCritDiceCount = 0;
  let countsAsTrained = !!weapon.isTrained;
  let effectiveAttackAttr: AttributeName | undefined = undefined;
  let effectiveDamageAttr: AttributeName | 'nenhum' | undefined = undefined;
  let advantageMode: 'normal' | 'vantagem' = 'normal';
  const activeChips: SpecCombatChip[] = [];

  let consumesInconsequente = false;
  let consumesAtaqueConcentrado = false;
  let consumesAtaqueFurtivo = false;
  let consumesAjuste = false;

  const baseDice = isUnarmed ? prof.unarmedBaseDice : (weapon.damageDice || '1d4');

  // ===== LUTADOR =====
  if (specId === 'lutador') {
    if (isUnarmed) {
      if (lvl >= 20) extraFlatDiceCount += 1; // Lutador Superior
      // Corpo Treinado allows FOR or DES on unarmed/martial
      if (ctx.choices?.corpoTreinadoUseDes) {
        effectiveAttackAttr = 'destreza';
        effectiveDamageAttr = 'destreza';
      }
    } else if (countsAsMartial && ctx.choices?.corpoTreinadoUseDes) {
      effectiveAttackAttr = 'destreza';
      effectiveDamageAttr = 'destreza';
    }

    // Gosto pela Luta (Nv 5+)
    if (lvl >= 5 && countsAsMartial) {
      const gostoAtk = 2 + (lvl >= 8 ? 1 : 0) + (lvl >= 12 ? 1 : 0) + (lvl >= 16 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
      const gostoDmg = 1 + (lvl >= 9 ? 1 : 0) + (lvl >= 13 ? 1 : 0) + (lvl >= 17 ? 1 : 0);
      attackBonusDelta += gostoAtk;
      flatDamageDelta += gostoDmg;
      activeChips.push({ id: 'gosto-pela-luta', label: `Gosto pela Luta (+${gostoAtk} Atq / +${gostoDmg} Dano)` });
    }

    // Empolgação: Ajuste sub-option
    if (runtime.ajusteActive && prof.empolgacaoDice !== '0') {
      extraAttackDice.push(prof.empolgacaoDice);
      extraDice.push(prof.empolgacaoDice);
      activeChips.push({ id: 'ajuste', label: `Ajuste (+${prof.empolgacaoDice} Atq/Dano)` });
      consumesAjuste = true;
    }

    // Fluxo
    if (hasAb(ctx, 'lutador-fluxo') && prof.empolgacaoStart <= 5) {
      const climbed = Math.max(0, (runtime.empolgacaoLevel ?? prof.empolgacaoStart) - 1);
      if (climbed > 0) {
        flatDamageDelta += climbed;
        activeChips.push({ id: 'fluxo', label: `Fluxo (+${climbed} Dano)` });
      }
    }
  }

  if (dedicated) {
    dieSteps += 1;
    countsAsTrained = true;
    activeChips.push({ id: 'dedicacao-arma', label: 'Arma Dedicada (+1 nível dano, Marcial)' });
    if (hasAb(ctx, 'lutador-armas-absolutas') && runtime.armasAbsolutasMode === 'ataque') {
      attackBonusDelta += 3;
      activeChips.push({ id: 'armas-absolutas-atk', label: 'Armas Absolutas (+3 Atq)' });
    }
  }

  if (isUnarmed && hasAb(ctx, 'lutador-caminho-da-mao-vazia')) {
    const maoAtk = Math.floor(bt / 2);
    attackBonusDelta += maoAtk;
    flatDamageDelta += bt;
    activeChips.push({ id: 'mao-vazia', label: `Caminho da Mão Vazia (+${maoAtk} Atq / +${bt} Dano)` });
  }

  if (isUnarmed && hasAb(ctx, 'lutador-poder-corporal')) {
    dieSteps += 2;
    activeChips.push({ id: 'poder-corporal', label: 'Poder Corporal (+2 níveis dano)' });
  }

  if (isUnarmed && hasAb(ctx, 'lutador-punhos-letais')) {
    critMarginReduction += 1;
    activeChips.push({ id: 'punhos-letais', label: `Punhos Letais (-1 Crít, ignora ${bt} RD)` });
  }

  if (isUnarmed && hasAb(ctx, 'lutador-impacto-misto') && runtime.impactoMistoActive) {
    const impAtk = 2 + (lvl >= 6 ? 1 : 0) + (lvl >= 12 ? 1 : 0) + (lvl >= 18 ? 1 : 0);
    const impDmg = 2 + (lvl >= 5 ? 1 : 0) + (lvl >= 10 ? 1 : 0) + (lvl >= 15 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
    attackBonusDelta += impAtk;
    flatDamageDelta += impDmg;
    activeChips.push({ id: 'impacto-misto', label: `Impacto Misto (+${impAtk} Atq / +${impDmg} Dano)` });
  }

  if (isMelee && hasAb(ctx, 'lutador-brutalidade') && runtime.brutalidadeActive) {
    const isImp = hasAb(ctx, 'lutador-brutalidade-aprimorada');
    const maxExtraTiers =
      (lvl >= 8 ? 1 : 0) + (lvl >= 12 ? 1 : 0) + (lvl >= 16 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
    const extraTiers = Math.min(maxExtraTiers, Math.max(0, Number(runtime.brutalidadeExtraTiers) || 0));
    const bAtk = 2 + extraTiers;
    const bDmg = (isImp ? 4 : 2) + extraTiers * (isImp ? 2 : 1);
    attackBonusDelta += bAtk;
    flatDamageDelta += bDmg;
    activeChips.push({ id: 'brutalidade-wp', label: `Brutalidade (+${bAtk} Atq / +${bDmg} Dano)` });

    if (hasAb(ctx, 'lutador-brutalidade-sanguinaria') && (runtime.brutalidadeSanguinariaStacks || 0) > 0) {
      const stacks = Math.min(bt, Math.max(0, Number(runtime.brutalidadeSanguinariaStacks) || 0));
      dieSteps += stacks;
      activeChips.push({ id: 'brut-sang', label: `Brutalidade Sanguinária (+${stacks} níveis dano)` });
    }
  }

  // Ataque Inconsequente (Lutador ou Restringido)
  if (
    (hasAb(ctx, 'lutador-ataque-inconsequente') || hasAb(ctx, 'restringido-ataque-inconsequente')) &&
    runtime.ataqueInconsequenteActive
  ) {
    const isRestrImp = hasAb(ctx, 'restringido-ataque-inconsequente-aprimorado');
    const incDmg = isRestrImp ? 10 : 5;
    advantageMode = 'vantagem';
    flatDamageDelta += incDmg;
    consumesInconsequente = !hasAb(ctx, 'lutador-sequencia-inconsequente');
    activeChips.push({ id: 'ataque-inconsequente', label: `Ataque Inconsequente (Vantagem / +${incDmg} Dano)` });
  }

  // ===== ESPECIALISTA EM COMBATE =====
  if (specId === 'especialista_combate') {
    if (lvl >= 20) {
      // Autossuficiente
      extraFlatDiceCount += 1;
      activeChips.push({ id: 'autossuficiente', label: 'Autossuficiente (+1 dado dano)' });
    }

    const tierBonusDmg =
      (lvl >= 4 ? 1 : 0) + (lvl >= 8 ? 1 : 0) + (lvl >= 12 ? 1 : 0) + (lvl >= 16 ? 1 : 0);
    const tierBonusAtk = (lvl >= 8 ? 1 : 0) + (lvl >= 16 ? 1 : 0);

    if (isThrown && hasStyle(ctx, 'Estilo do Arremessador')) {
      const d = 2 + tierBonusDmg;
      flatDamageDelta += d;
      activeChips.push({ id: 'estilo-arremessador', label: `Arremessador (+${d} Dano)` });
    }
    if (isMelee && !isUnarmed && !isHeavyOrTwoHandedWeapon(weapon) && hasStyle(ctx, 'Estilo do Duelista')) {
      const a = 1 + tierBonusAtk;
      const d = 2 + tierBonusDmg;
      attackBonusDelta += a;
      flatDamageDelta += d;
      activeChips.push({ id: 'estilo-duelista', label: `Duelista (+${a} Atq / +${d} Dano)` });
    }
    if (isRanged && hasStyle(ctx, 'Estilo Distante')) {
      const a = 1 + tierBonusAtk;
      const d = 2 + tierBonusDmg;
      attackBonusDelta += a;
      flatDamageDelta += d;
      activeChips.push({ id: 'estilo-distante', label: `Distante (+${a} Atq / +${d} Dano)` });
    }
    if (isMelee && isLightWeapon(weapon) && hasStyle(ctx, 'Estilo Duplo')) {
      const d = 1 + tierBonusDmg;
      flatDamageDelta += d;
      activeChips.push({ id: 'estilo-duplo', label: `Estilo Duplo (+${d} Dano)` });
    }
    if (isHeavyOrTwoHandedWeapon(weapon) && hasStyle(ctx, 'Estilo Massivo')) {
      const d = 1 + tierBonusDmg;
      flatDamageDelta += d;
      activeChips.push({ id: 'estilo-massivo', label: `Estilo Massivo (+${d} Dano)` });
    }

    // Posturas Ativas
    for (const p of runtime.activePostures || []) {
      const pn = normalizeSpecStr(p);
      if (pn.includes('sol')) {
        attackBonusDelta += 2;
        extraFlatDiceCount += 1;
        activeChips.push({ id: 'postura-sol-atk', label: 'Postura do Sol (+2 Atq, +1d Dano)' });
      } else if (pn.includes('lua')) {
        attackBonusDelta -= 4;
        removeDamageAttrMod = true;
        activeChips.push({ id: 'postura-lua-atk', label: 'Postura da Lua (-4 Atq, s/ atrib no dano)' });
      } else if (pn.includes('devastacao')) {
        attackBonusDelta += 1;
        const stacks = Number(runtime.devastacaoStacks) || 0;
        activeChips.push({
          id: 'postura-dev-atk',
          label: `Postura Devastação (+1 Atq${stacks > 0 ? `, ignora ${stacks * 2} RD` : ''})`
        });
      }
    }
  }

  if (isThrown && hasAb(ctx, 'especialista_combate-arremessos-potentes')) {
    dieSteps += 1;
    activeChips.push({ id: 'arremessos-potentes', label: 'Arremessos Potentes (+1 nível dano)' });
    if (runtime.arremessosPotentesActive) {
      activeChips.push({ id: 'arremessos-rd', label: `Ignora ${bt} RD no arremesso` });
    }
  }

  if (isMelee && !isUnarmed && hasAb(ctx, 'especialista_combate-extensao-do-corpo')) {
    const reachM = hasAb(ctx, 'especialista_combate-sincronia-perfeita') ? '3m' : '1,5m';
    attackBonusDelta += 2;
    activeChips.push({ id: 'extensao-corpo', label: `Extensão do Corpo (+2 Atq, +${reachM} alcance)` });
  }

  if (!isUnarmed && countsAsTrained && hasAb(ctx, 'especialista_combate-golpes-potentes')) {
    dieSteps += 1;
    flatDamageDelta += 2;
    activeChips.push({ id: 'golpes-potentes', label: 'Golpes Potentes (+1 nível dano, +2 Dano)' });
  }

  if (hasAb(ctx, 'especialista_combate-armas-escolhidas')) {
    const chosenGroup =
      ctx.choices?.armasEscolhidasGroup ||
      ctx.selectedAbilities.find((a) => a.abilityId === 'especialista_combate-armas-escolhidas')?.selectedOption;
    if (matchesChosenWeaponGroup(weapon, chosenGroup)) {
      dieSteps += 3;
      const perf = hasAb(ctx, 'especialista_combate-armas-perfeitas');
      activeChips.push({
        id: 'armas-escolhidas',
        label: perf ? 'Armas Perfeitas (+3 níveis dano, ignora 10 RD)' : 'Armas Escolhidas (+3 níveis dano)'
      });
    }
  }

  if (
    hasAb(ctx, 'especialista_combate-espirito-de-luta') &&
    (runtime.espiritoDeLutaActive || runtime.espiritoIncansavelActive)
  ) {
    const inc = hasAb(ctx, 'especialista_combate-espirito-incansavel') && runtime.espiritoIncansavelActive;
    const bonus = inc ? 5 : 2;
    attackBonusDelta += bonus;
    activeChips.push({
      id: 'espirito-luta-atk',
      label: inc ? 'Espírito Incansável (+5 Atq)' : 'Espírito de Luta (+2 Atq)'
    });
  }

  if (
    hasAb(ctx, 'especialista_combate-precisao-definitiva') &&
    (runtime.precisaoDefinitivaStacks || 0) > 0
  ) {
    const maxStacks = 1 + Math.floor(lvl / 4);
    const stacks = Math.min(maxStacks, Math.max(0, Number(runtime.precisaoDefinitivaStacks) || 0));
    if (runtime.precisaoDefinitivaMode === 'dano') {
      flatDamageDelta += stacks * 4;
      activeChips.push({ id: 'precisao-def', label: `Precisão Definitiva (+${stacks * 4} Dano)` });
    } else {
      attackBonusDelta += stacks * 2;
      activeChips.push({ id: 'precisao-def', label: `Precisão Definitiva (+${stacks * 2} Atq)` });
    }
  }

  if (hasAb(ctx, 'especialista_combate-critico-aperfeicoado')) {
    critMarginReduction += 2;
  } else if (hasAb(ctx, 'especialista_combate-critico-melhorado')) {
    critMarginReduction += 1;
  }

  if (isFirearm && hasAb(ctx, 'especialista_combate-mestre-pistoleiro')) {
    critMarginReduction += 1;
  }

  if (hasAb(ctx, 'especialista_combate-critico-potente')) {
    extraCritDiceCount += 1;
    activeChips.push({ id: 'critico-potente', label: 'Crítico Potente (+1 dado no crítico)' });
  }

  if (hasAb(ctx, 'especialista_combate-ataque-concentrado') && runtime.ataqueConcentradoActive) {
    const currentStep = stepUpDamageDice(baseDice, dieSteps);
    const m = currentStep.match(/^(\d*)d(\d+)$/);
    const baseCount = m && m[1] ? parseInt(m[1], 10) : 1;
    const addCount = Math.max(1, Math.floor(baseCount / 2));
    extraFlatDiceCount += addCount;
    consumesAtaqueConcentrado = true;
    activeChips.push({ id: 'ataque-concentrado', label: `Ataque Concentrado (+${addCount} dados)` });
  }

  // ===== ESPECIALISTA EM TÉCNICA / CONTROLADOR: Técnicas de Combate + Combate Amaldiçoado =====
  if (!isUnarmed && isCombatTechWeapon(weapon, ctx)) {
    const ctAttr: AttributeName =
      ctx.choices?.combatTechAttr ||
      (ctx.specializationId === 'controlador' ? 'presenca' : 'inteligencia');
    countsAsTrained = true;
    effectiveAttackAttr = ctAttr;
    effectiveDamageAttr = ctAttr;
    activeChips.push({
      id: 'tecnicas-combate',
      label: `Técnicas de Combate (${ctAttr.slice(0, 3).toUpperCase()}, Treinado)`
    });

    if (hasAb(ctx, 'especialista_tecnica-combate-amaldicoado')) {
      flatDamageDelta += bt;
      activeChips.push({ id: 'combate-amaldicoado', label: `Combate Amaldiçoado (+${bt} Dano)` });
      if (runtime.combateAmaldicoadoActive) {
        dieSteps += 1;
        activeChips.push({ id: 'combate-amaldicoado-on', label: 'Combate Amaldiçoado (+1 nível dano)' });
      }
    }
  }

  // ===== RESTRINGIDO =====
  if (specId === 'restringido' || ctx.isRestricted) {
    if (!isUnarmed && lvl >= 10) {
      // Restrição Definitiva
      dieSteps += 1;
      activeChips.push({ id: 'restricao-definitiva', label: 'Restrição Definitiva (+1 nível dano)' });
    }
    if (lvl >= 20) {
      // Libertação do Destino
      const libDmg = Math.floor(lvl / 2);
      attackBonusDelta += 5;
      flatDamageDelta += libDmg;
      activeChips.push({ id: 'libertacao-destino', label: `Libertação do Destino (+5 Atq / +${libDmg} Dano)` });
    }
    if (lvl >= 2 && prof.sneakAttackDice && runtime.ataqueFurtivoActive) {
      extraDice.push(prof.sneakAttackDice);
      consumesAtaqueFurtivo = true;
      activeChips.push({ id: 'ataque-furtivo', label: `Ataque Furtivo (+${prof.sneakAttackDice})` });
    }
  }

  if (!isUnarmed && hasAb(ctx, 'restringido-manejo-superior')) {
    dieSteps += 1;
    flatDamageDelta += bt;
    activeChips.push({ id: 'manejo-superior', label: `Manejo Superior (+1 nível dano / +${bt} Dano)` });
  }

  if (hasAb(ctx, 'restringido-frenesi') && runtime.surtoAdrenalinaActive) {
    const fDmg = lvl >= 16 ? 12 : lvl >= 12 ? 8 : 4;
    flatDamageDelta += fDmg;
    activeChips.push({ id: 'frenesi', label: `Frenesi (+${fDmg} Dano)` });
  }

  if (
    hasAb(ctx, 'restringido-cacador-de-feiticeiros') &&
    (runtime.cacadorDeFeiticeirosTiers || 0) > 0
  ) {
    const maxTiers = 1 + Math.floor(lvl / 5);
    const tiers = Math.min(maxTiers, Math.max(0, Number(runtime.cacadorDeFeiticeirosTiers) || 0));
    attackBonusDelta += tiers;
    extraDice.push(`${tiers}d6`);
    activeChips.push({ id: 'cacador-wp', label: `Caçador (+${tiers} Atq, +${tiers}d6 vs Feiticeiro)` });
  }

  if (hasAb(ctx, 'restringido-foco-no-inimigo') && runtime.focoNoInimigoActive) {
    const focoDie = lvl >= 16 ? '1d12' : lvl >= 12 ? '1d10' : lvl >= 6 ? '1d8' : '1d6';
    attackBonusDelta += 2;
    extraDice.push(focoDie);
    activeChips.push({ id: 'foco-inimigo-wp', label: `Foco no Inimigo (+2 Atq / +${focoDie})` });
  }

  let effectiveDamageDice = stepUpDamageDice(baseDice, dieSteps);
  if (extraFlatDiceCount > 0) {
    effectiveDamageDice = scaleDiceCount(effectiveDamageDice, extraFlatDiceCount);
  }

  return {
    effectiveDamageDice,
    extraAttackDice,
    extraDice,
    attackBonusDelta,
    flatDamageDelta,
    removeDamageAttrMod,
    critMarginReduction,
    extraCritDiceCount,
    effectiveAttackAttr,
    effectiveDamageAttr,
    countsAsTrained,
    countsAsMartial,
    advantageMode,
    activeChips,
    consumesInconsequente,
    consumesAtaqueConcentrado,
    consumesAtaqueFurtivo,
    consumesAjuste
  };
}

export function resolveSpecTechniqueProfile(
  tech: Pick<Technique, 'id' | 'peCost' | 'spellLevel' | 'targetScope' | 'damageDice' | 'damageType'>,
  ctx: SpecializationLiveContext,
  runtime: SpecRuntimeState = {},
  profile?: ResolvedSpecProfile
): ResolvedSpecTechniqueAttack {
  const prof = profile || resolveSpecializationProfile(ctx, runtime);
  const lvl = Math.max(1, Math.min(20, Number(ctx.level) || 1));
  const bt = Number(ctx.trainingBonus) || 2;
  const specId = ctx.isRestricted ? 'restringido' : ctx.specializationId;
  const keyInfo = getKeyAttribute(ctx, prof.effectiveAttributes);

  const attackBonusDelta = prof.spellAttackBonus;
  const extraDice: string[] = [];
  let flatDamageDelta = 0;
  let effectivePeCost = Math.max(0, Number(tech.peCost) || 0);
  let dcDelta = 0;
  const activeChips: SpecCombatChip[] = [];
  let consumesCiclagem = false;

  const spellLevel = Number(tech.spellLevel) || 0;
  const hasDamage = Boolean(tech.damageDice && tech.damageDice.trim());

  if (specId === 'especialista_tecnica') {
    // Conjuração Aprimorada (dano por nível do feitiço)
    if (hasDamage && spellLevel > 0) {
      let conjBonus = 0;
      if (spellLevel <= 2) conjBonus = keyInfo.mod;
      else if (spellLevel === 3) conjBonus = keyInfo.mod * 2;
      else if (spellLevel === 4) conjBonus = keyInfo.mod * 2 + lvl;
      else if (spellLevel === 5) conjBonus = keyInfo.mod * 2 + lvl * 2;
      else if (spellLevel >= 6) conjBonus = keyInfo.mod * 3 + lvl * 3; // Técnica Máxima

      if (conjBonus !== 0) {
        flatDamageDelta += conjBonus;
        activeChips.push({
          id: 'conjuracao-aprimorada',
          label: `Conjuração Aprimorada (${conjBonus >= 0 ? '+' : ''}${conjBonus} Dano)`
        });
      }
    }

    // Foco Amaldiçoado (Nv 10+)
    if (lvl >= 10 && ctx.choices?.cursedFocus === 'Destruição' && hasDamage) {
      const m = (tech.damageDice || '').match(/(\d*)d\d+/);
      const diceCount = m ? (m[1] ? parseInt(m[1], 10) : 1) : 1;
      const focoDmg = diceCount + bt;
      flatDamageDelta += focoDmg;
      activeChips.push({
        id: 'foco-destruicao',
        label: `Foco: Destruição (+${diceCount}/dado + ${bt} BT = +${focoDmg})`
      });
    } else if (lvl >= 10 && ctx.choices?.cursedFocus === 'Economia' && effectivePeCost > 0) {
      effectivePeCost = Math.max(1, effectivePeCost - 2);
      activeChips.push({ id: 'foco-economia', label: 'Foco: Economia (-2 PE)' });
    } else if (lvl >= 10 && ctx.choices?.cursedFocus === 'Refino') {
      activeChips.push({ id: 'foco-refino', label: `Foco: Refino (+${Math.floor(bt / 2)} CD/Atq)` });
    }

    // O Honrado (Nv 20)
    if (lvl >= 20) {
      if (spellLevel >= 1 && spellLevel <= 3 && effectivePeCost > 0) {
        effectivePeCost = Math.max(1, Math.floor(effectivePeCost / 2));
        activeChips.push({ id: 'honrado-custo', label: 'O Honrado (½ Custo Nv 1–3)' });
      }
      activeChips.push({ id: 'honrado-bonus', label: 'O Honrado (+5 CD/Atq)' });
    }
  }

  // Dominância em Feitiço
  if (
    hasAb(ctx, 'especialista_tecnica-dominancia-em-feitico') &&
    tech.id &&
    (ctx.choices?.dominanciaTechIds || []).includes(tech.id) &&
    effectivePeCost > 0
  ) {
    const red = Math.max(1, Math.ceil((spellLevel || 1) / 2));
    effectivePeCost = Math.max(1, effectivePeCost - red);
    activeChips.push({ id: 'dominancia-feitico', label: `Dominância (-${red} PE)` });
  }

  // Manipulação Perfeita
  if (
    hasAb(ctx, 'especialista_tecnica-manipulacao-perfeita') &&
    tech.id &&
    (ctx.choices?.manipulacaoTechIds || []).slice(0, bt).includes(tech.id) &&
    effectivePeCost > 0
  ) {
    const red = Math.floor(bt / 2);
    if (red > 0) {
      effectivePeCost = Math.max(1, effectivePeCost - red);
      activeChips.push({ id: 'manipulacao-perfeita', label: `Manipulação Perfeita (-${red} PE)` });
    }
  }

  // Sobrecarregar
  if (hasAb(ctx, 'especialista_tecnica-sobrecarregar') && (runtime.sobrecarregarPe || 0) > 0) {
    const extra = Math.min(bt, Math.max(0, Number(runtime.sobrecarregarPe) || 0));
    dcDelta += extra;
    effectivePeCost += extra;
    activeChips.push({ id: 'sobrecarregar', label: `Sobrecarregar (+${extra} CD / +${extra} PE)` });
  }

  // Ciclagem Maldita
  if (hasDamage && hasAb(ctx, 'especialista_tecnica-ciclagem-maldita') && runtime.ciclagemMalditaActive) {
    const addDice = Math.floor(bt / 2);
    if (addDice > 0 && tech.damageDice) {
      const m = tech.damageDice.match(/d(\d+)/i);
      const sides = m ? m[1] : '8';
      extraDice.push(`${addDice}d${sides}`);
      consumesCiclagem = true;
      activeChips.push({ id: 'ciclagem-maldita', label: `Ciclagem Maldita (+${addDice}d${sides})` });
    }
  }

  // Destruição Focada
  if (hasDamage && hasAb(ctx, 'especialista_tecnica-destruicao-focada') && tech.targetScope === 'alvo_unico') {
    const addDice = Math.floor(bt / 2);
    if (addDice > 0 && tech.damageDice) {
      const m = tech.damageDice.match(/d(\d+)/i);
      const sides = m ? m[1] : '8';
      extraDice.push(`${addDice}d${sides}`);
      const techMod = Math.max(
        calculateModifier(prof.effectiveAttributes.inteligencia),
        calculateModifier(prof.effectiveAttributes.sabedoria)
      );
      activeChips.push({
        id: 'destruicao-focada',
        label: `Destruição Focada (+${addDice}d${sides}, ignora ${Math.max(0, techMod)} RD)`
      });
    }
  }

  return {
    attackBonusDelta,
    extraDice,
    flatDamageDelta,
    effectivePeCost,
    dcDelta,
    activeChips,
    consumesCiclagem
  };
}

export function adjustCriticalString(critStr: string | undefined, reduction: number): string {
  const base = (critStr || '20/x2').trim();
  if (!reduction || reduction <= 0) return base;
  const match = base.match(/^(\d+)(?:-20)?(.*)$/);
  if (!match) return base;
  const start = Math.max(2, parseInt(match[1], 10) - reduction);
  const rest = match[2] || '/x2';
  return start >= 20 ? `20${rest}` : `${start}-20${rest}`;
}
