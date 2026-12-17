<script setup lang="ts">
import { ref, computed, watch, nextTick, onUnmounted } from 'vue';
import type {
  CharacterSheet,
  Technique,
  Skill,
  Weapon,
  AttributeName,
  AptitudeCategoryKey,
  AptitudeLevels,
  AptitudeRuntimeState,
  SelectedAptitude,
  SpecRuntimeState,
  InventoryItem,
  InventoryItemCategory
} from '../types/character';
import { OFFICIAL_APTITUDES, DEFAULT_APTITUDE_LEVELS } from '../types/character';
import { SPECIALIZATION_BLOCKS, type SpecializationBlockInfo } from '../data/specializationAbilities';
import {
  resolveSpecId,
  resolveSpecializationProfile,
  resolveSpecWeaponProfile,
  resolveSpecTechniqueProfile,
  adjustCriticalString
} from '../utils/specializationAutomation';
import { getTalentAutomationMeta } from '../data/talents';
import {
  computeTalentAutomation,
  stepDamageDice,
  addDamageDiceCount
} from '../utils/talentAutomation';
import {
  APTITUDE_SIGLA_BY_KEY,
  APTITUDE_CATEGORY_LABELS,
  APTITUDE_ACTION_LABELS,
  APTITUDE_CHOICE_OPTIONS,
  ELEMENTAL_DAMAGE_TYPES,
  TECHNIQUE_DAMAGE_TYPES,
  OFFICIAL_APTITUDE_ABILITIES,
  DOMAIN_AND_BARRIER_RULES,
  calculateEarnedAptitudePoints,
  getAptitudeLiveMetrics,
  getAptitudeExecutableAction,
  resolveWeaponCombatProfile,
  resolveTechniqueCombatProfile,
  resolveDefensiveAptitudes
} from '../data/aptitudes';
import {
  ALL_WEAPON_CATALOG,
  UNIFORM_CATALOG,
  SHIELD_CATALOG,
  TOOLKIT_CATALOG,
  SPECIAL_ITEMS_CATALOG,
  GRADE_EQUIPMENT_BUDGET,
  INVENTORY_CATEGORY_LABELS,
  isPhysicalWeapon,
  getWeaponDefaultSpaces,
  getWeaponDefaultCost,
  calculateCarryLimit,
  calculateUsedSpaces,
  getOverloadState,
  calculateEquippedEffects
} from '../data/equipment';
import { 
  calculateModifier, 
  calculateTrainingBonus,
  calculateGrade,
  calculateVitals,
  calculateSkillBonus,
  calculateSavingThrowBonus,
  calculateSaveDC,
  calculateWeaponAttackBonus,
  calculateWeaponDamageBonus,
  clampLevel,
  getXpForLevel,
  getExperienceProgress,
  formatXp,
  MAX_LEVEL,
  MAX_EXPERIENCE
} from '../utils/characterCalculations';
import type { XpUpdatePayload, XpUpdateResponse } from '../composables/useCharacterSheets';
import ExperienceTableModal from './ExperienceTableModal.vue';
import CharacterSheetPrint, { type PrintSheetSummary } from './CharacterSheetPrint.vue';
import { useDiceRoller } from '../composables/useDiceRoller';

const props = defineProps<{
  sheet: CharacterSheet;
  isSaving?: boolean;   // ← NOVO
  saveError?: string | null;
  saveXp?: (payload: XpUpdatePayload) => Promise<XpUpdateResponse | null>;
}>();

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'edit', sheet: CharacterSheet): void;
  (e: 'update-sheet', sheet: CharacterSheet): void;
}>();

// Mutable local vitals, aptitudes & inventory
const currentHp = ref(props.sheet.status.currentHp);
const tempHp = ref(props.sheet.status.tempHp || 0);
const currentPe = ref(props.sheet.status.currentPe);
const localExperience = ref(
  typeof props.sheet.progression.experience === 'number' && Number.isFinite(props.sheet.progression.experience)
    ? props.sheet.progression.experience
    : getXpForLevel(props.sheet.progression.level)
);
const aptitudes = ref<AptitudeLevels>({
  ...DEFAULT_APTITUDE_LEVELS,
  ...(props.sheet.aptitudes || {})
});
const localSelectedAptitudes = ref<SelectedAptitude[]>(
  props.sheet.selectedAptitudes ? JSON.parse(JSON.stringify(props.sheet.selectedAptitudes)) : []
);
const localTechniques = ref<Technique[]>(
  props.sheet.techniques ? JSON.parse(JSON.stringify(props.sheet.techniques)) : []
);
const aptitudeRuntime = ref<AptitudeRuntimeState>(
  props.sheet.aptitudeRuntime ? JSON.parse(JSON.stringify(props.sheet.aptitudeRuntime)) : {}
);
const specRuntime = ref<SpecRuntimeState>(
  props.sheet.specRuntime ? JSON.parse(JSON.stringify(props.sheet.specRuntime)) : {}
);
const localWeapons = ref<Weapon[]>(
  props.sheet.weapons ? JSON.parse(JSON.stringify(props.sheet.weapons)) : []
);
const localInventory = ref<InventoryItem[]>(
  props.sheet.inventory ? JSON.parse(JSON.stringify(props.sheet.inventory)) : []
);

watch(
  () => props.sheet,
  (next) => {
    currentHp.value = next.status.currentHp;
    tempHp.value = next.status.tempHp || 0;
    currentPe.value = next.status.currentPe;
    localExperience.value =
      typeof next.progression.experience === 'number' && Number.isFinite(next.progression.experience)
        ? next.progression.experience
        : getXpForLevel(next.progression.level);
    aptitudes.value = {
      ...DEFAULT_APTITUDE_LEVELS,
      ...(next.aptitudes || {})
    };
    localSelectedAptitudes.value = next.selectedAptitudes
      ? JSON.parse(JSON.stringify(next.selectedAptitudes))
      : [];
    localTechniques.value = next.techniques ? JSON.parse(JSON.stringify(next.techniques)) : [];
    aptitudeRuntime.value = next.aptitudeRuntime
      ? JSON.parse(JSON.stringify(next.aptitudeRuntime))
      : {};
    specRuntime.value = next.specRuntime
      ? JSON.parse(JSON.stringify(next.specRuntime))
      : {};
    localWeapons.value = next.weapons ? JSON.parse(JSON.stringify(next.weapons)) : [];
    localInventory.value = next.inventory ? JSON.parse(JSON.stringify(next.inventory)) : [];
  },
  { deep: true }
);

const activeTab = ref<'geral' | 'ataques' | 'tecnicas' | 'talentos' | 'pericias' | 'inventario' | 'pessoal'>('geral');

// Selected technique for detailed pop-up (Requisito 19)
const selectedTechModal = ref<Technique | null>(null);

// Global dice roller
const {
  rollD20: diceRollerD20,
  rollAttack: diceRollerAttack,
  rollDamage: diceRollerDamage,
  rollFormula: diceRollerFormula,
  toggleCustomRoller
} = useDiceRoller();

// Local rollLog mirrored for in-sheet feed
const rollLog = ref<{ label: string; text: string; total: number; isCrit?: boolean }[]>([]);

const rollD20 = (bonus: number, label: string, category: 'pericia' | 'atributo' | 'salvaguarda' = 'atributo') => {
  const entry = diceRollerD20(bonus, label, category);
  rollLog.value.unshift({
    label: entry.label,
    text: entry.breakdown,
    total: entry.total,
    isCrit: entry.isCrit
  });
  if (rollLog.value.length > 5) rollLog.value.pop();
};

// HP & PE/Estamina modifiers
const alterHp = (amount: number) => {
  currentHp.value = Math.max(0, Math.min(props.sheet.status.maxHp, currentHp.value + amount));
  emitSheetUpdateDebounced();
};

const alterTempHp = (amount: number) => {
  tempHp.value = Math.max(0, tempHp.value + amount);
  emitSheetUpdateDebounced();
};

const resetTempHp = () => {
  tempHp.value = 0;
  emitSheetUpdateDebounced();
};

const alterPe = (amount: number) => {
  currentPe.value = Math.max(0, Math.min(props.sheet.status.maxPe, currentPe.value + amount));
  emitSheetUpdateDebounced();
};

const setAptitudeLevel = (key: AptitudeCategoryKey, lvl: number) => {
  aptitudes.value[key] = Math.max(0, Math.min(5, Math.floor(lvl)));
  emitSheetUpdateDebounced();
};

const actionNotice = ref<string | null>(null);
const showDomainRulesSheet = ref(false);
const showXpTable = ref(false);
const xpInput = ref<number | string>('');
const xpError = ref<string | null>(null);
const xpFeedback = ref<string | null>(null);
const isUpdatingXp = ref(false);
const XP_QUICK_AMOUNTS = [100, 250, 500, 1000];

interface LevelUpAlertState {
  fromLevel: number;
  toLevel: number;
  currentXp: number;
  requiredXp: number;
  addedAmount: number;
  fromBt: number;
  toBt: number;
  fromGrade: string;
  toGrade: string;
}
const levelUpAlert = ref<LevelUpAlertState | null>(null);

const triggerActionNotice = (msg: string) => {
  actionNotice.value = msg;
  setTimeout(() => {
    if (actionNotice.value === msg) actionNotice.value = null;
  }, 4500);
};

const sheetSelectedAptitudes = computed<SelectedAptitude[]>(() => localSelectedAptitudes.value);
const hasAptitude = (id: string) =>
  !props.sheet.build.isRestricted && sheetSelectedAptitudes.value.some(a => a.aptitudeId === id);

const totalAptitudeLevels = computed(() =>
  Object.values(aptitudes.value).reduce((sum, val) => sum + (Number(val) || 0), 0)
);
const earnedAptitudePoints = computed(() =>
  calculateEarnedAptitudePoints(props.sheet.progression.level, props.sheet.talents || [])
);

const effectiveSpecId = computed(() =>
  resolveSpecId(props.sheet.build.specialization || '', props.sheet.build.isRestricted)
);

const talentBaselineAuto = computed(() =>
  computeTalentAutomation({
    level: props.sheet.progression.level,
    grade: props.sheet.progression.grade,
    specializationId: effectiveSpecId.value,
    specializationName: props.sheet.build.specialization || '',
    isRestricted: props.sheet.build.isRestricted,
    baseAttributes: props.sheet.attributes,
    baseSkills: props.sheet.skills || [],
    baseSavingThrows: props.sheet.savingThrows,
    baseAptitudes: props.sheet.aptitudes || DEFAULT_APTITUDE_LEVELS,
    selectedTalents: props.sheet.talents || [],
    weapons: props.sheet.weapons || [],
    inventory: props.sheet.inventory || []
  })
);

const talentRuntimeAuto = computed(() =>
  computeTalentAutomation({
    level: props.sheet.progression.level,
    grade: props.sheet.progression.grade,
    specializationId: effectiveSpecId.value,
    specializationName: props.sheet.build.specialization || '',
    isRestricted: props.sheet.build.isRestricted,
    baseAttributes: props.sheet.attributes,
    baseSkills: props.sheet.skills || [],
    baseSavingThrows: props.sheet.savingThrows,
    baseAptitudes: aptitudes.value,
    selectedTalents: props.sheet.talents || [],
    weapons: localWeapons.value,
    inventory: localInventory.value
  })
);

const specBaselineContext = computed(() => ({
  level: props.sheet.progression.level,
  trainingBonus: props.sheet.progression.trainingBonus,
  specializationId: effectiveSpecId.value,
  isRestricted: props.sheet.build.isRestricted,
  attributes: { ...talentBaselineAuto.value.effectiveAttributes },
  selectedAbilities: props.sheet.specializationAbilities || [],
  choices: props.sheet.specializationChoices,
  weapons: props.sheet.weapons || [],
  inventory: props.sheet.inventory || [],
  skills: talentBaselineAuto.value.effectiveSkills
}));

const specLiveContext = computed(() => ({
  level: props.sheet.progression.level,
  trainingBonus: props.sheet.progression.trainingBonus,
  specializationId: effectiveSpecId.value,
  isRestricted: props.sheet.build.isRestricted,
  attributes: { ...talentRuntimeAuto.value.effectiveAttributes },
  selectedAbilities: props.sheet.specializationAbilities || [],
  choices: props.sheet.specializationChoices,
  weapons: localWeapons.value,
  inventory: localInventory.value,
  skills: talentRuntimeAuto.value.effectiveSkills
}));

const specBaselineProfile = computed(() =>
  resolveSpecializationProfile(specBaselineContext.value, {})
);

const specRuntimeProfile = computed(() =>
  resolveSpecializationProfile(specLiveContext.value, specRuntime.value)
);

const effectiveAttributes = computed(() => specRuntimeProfile.value.effectiveAttributes);

const effectiveAptitudes = computed<AptitudeLevels>(() => {
  const b = specRuntimeProfile.value.aptitudeLevelBonuses;
  const tb = talentRuntimeAuto.value.aptitudeBonuses;
  return {
    aura: Math.min(5, (Number(aptitudes.value.aura) || 0) + (b.aura || 0) + (tb.aura || 0)),
    controleLeitura: Math.min(5, (Number(aptitudes.value.controleLeitura) || 0) + (b.controleLeitura || 0) + (tb.controleLeitura || 0)),
    barreira: Math.min(5, (Number(aptitudes.value.barreira) || 0) + (b.barreira || 0) + (tb.barreira || 0)),
    dominio: Math.min(5, (Number(aptitudes.value.dominio) || 0) + (b.dominio || 0) + (tb.dominio || 0)),
    energiaReversa: Math.min(5, (Number(aptitudes.value.energiaReversa) || 0) + (b.energiaReversa || 0) + (tb.energiaReversa || 0))
  };
});

const hasSpecAb = (id: string) =>
  (props.sheet.specializationAbilities || []).some(a => a.abilityId === id);

const aptitudeLiveContext = computed(() => ({
  level: props.sheet.progression.level,
  trainingBonus: props.sheet.progression.trainingBonus,
  aptitudes: effectiveAptitudes.value,
  attributes: effectiveAttributes.value,
  selectedAptitudes: sheetSelectedAptitudes.value,
  specialization: props.sheet.build.specialization
}));

const defensiveSummary = computed(() =>
  resolveDefensiveAptitudes(aptitudeLiveContext.value, aptitudeRuntime.value, props.sheet.build.isRestricted)
);

const runtimeDefenseDelta = computed(
  () =>
    (specRuntimeProfile.value.defense.defenseBonus - specBaselineProfile.value.defense.defenseBonus) +
    (talentRuntimeAuto.value.vitalsBonuses.defenseBonus - talentBaselineAuto.value.vitalsBonuses.defenseBonus)
);
const runtimeMovementDelta = computed(
  () => specRuntimeProfile.value.movementDelta - specBaselineProfile.value.movementDelta
);
const runtimeRdDelta = computed(
  () =>
    (specRuntimeProfile.value.defense.generalRd - specBaselineProfile.value.defense.generalRd) +
    (talentRuntimeAuto.value.vitalsBonuses.shieldExtraRdBonus - talentBaselineAuto.value.vitalsBonuses.shieldExtraRdBonus)
);
const runtimeAttentionDelta = computed(
  () => specRuntimeProfile.value.attentionDelta - specBaselineProfile.value.attentionDelta
);

const totalDisplayDefense = computed(
  () => Math.max(0, (props.sheet.status.defense || 0) + runtimeDefenseDelta.value)
);
const totalDisplayMovement = computed(
  () => Math.max(0, (props.sheet.status.movement || 0) + runtimeMovementDelta.value)
);
const totalDisplayRd = computed(
  () => Math.max(0, (props.sheet.status.damageReduction || 0) + defensiveSummary.value.generalRdBonus + runtimeRdDelta.value)
);
const totalDisplayAttention = computed(
  () => (props.sheet.status.attention || 10) + runtimeAttentionDelta.value
);
const totalDisplayInitiative = computed(() =>
  props.sheet.status.initiative ??
  (calculateModifier(effectiveAttributes.value.destreza) +
    talentRuntimeAuto.value.vitalsBonuses.initiativeBonus +
    specRuntimeProfile.value.initiativeDelta)
);

const hasCombatAptitudes = computed(() => {
  if (props.sheet.build.isRestricted) return false;
  const combatIds = [
    'afinidade-ampliada',
    'aura-elemental',
    'absorcao-elemental',
    'concentrar-aura',
    'canalizar-em-golpe',
    'canalizar-energia-reversa',
    'golpe-com-aura',
    'raio-negro',
    'abencoado-pelas-faiscas-negras'
  ];
  return combatIds.some(id => hasAptitude(id));
});

// Parameterized input states for aptitude actions
const projecaoPeChoice = ref(1 + (Number(aptitudes.value.controleLeitura) || 0));
const erPerChoice = ref(1);
const canalizarPeChoice = ref(Math.max(1, Number(aptitudes.value.controleLeitura) || 1));
const canalizarErPerChoice = ref(1);
const absorcaoElChoice = ref(ELEMENTAL_DAMAGE_TYPES[0]);
const estimuloSkillPeChoice = ref(1);
const auraAnuladoraCostChoice = ref(2);

const maxCanalizarPe = computed(() => {
  const cl = Number(aptitudes.value.controleLeitura) || 0;
  return Math.max(1, cl + (hasAptitude('canalizacao-maxima') ? 1 : 0));
});

const maxErPer = computed(() => {
  const er = Number(aptitudes.value.energiaReversa) || 0;
  return Math.max(1, hasAptitude('cura-amplificada') ? 1 + er : 1 + Math.floor(er / 2));
});

const maxKokusenStacks = computed(() => {
  const cl = Number(aptitudes.value.controleLeitura) || 0;
  return Math.floor(cl / 2) + (hasAptitude('abencoado-pelas-faiscas-negras') ? 1 : 0);
});

const getSheetAptitudeLiveMetric = (aptitudeId: string) => {
  return getAptitudeLiveMetrics(aptitudeId, aptitudeLiveContext.value);
};

const getSheetAptitudeAction = (aptitudeId: string) => {
  return getAptitudeExecutableAction(aptitudeId, aptitudeLiveContext.value);
};

const getAptitudeActionTag = (aptitudeId: string) => {
  const def = OFFICIAL_APTITUDE_ABILITIES.find(a => a.id === aptitudeId);
  if (!def?.acao) return null;
  return APTITUDE_ACTION_LABELS[def.acao] || def.acao;
};

const spendPeOrNotify = (cost: number, actionName: string): boolean => {
  if (cost <= 0) return true;
  if (currentPe.value < cost) {
    const resourceName = props.sheet.build.isRestricted ? 'Estamina' : 'PE';
    triggerActionNotice(`${resourceName} insuficiente! ${actionName} custa ${cost} (você tem ${currentPe.value}).`);
    return false;
  }
  alterPe(-cost);
  return true;
};

const pushLogEntry = (entry: { label: string; breakdown: string; total: number; isCrit?: boolean }) => {
  rollLog.value.unshift({
    label: entry.label,
    text: entry.breakdown,
    total: entry.total,
    isCrit: entry.isCrit
  });
  if (rollLog.value.length > 5) rollLog.value.pop();
};

const toggleRuntimeFlag = (key: keyof AptitudeRuntimeState, peCost: number = 0, label: string = '') => {
  const currentlyOn = !!aptitudeRuntime.value[key];
  if (!currentlyOn && peCost > 0) {
    if (!spendPeOrNotify(peCost, label)) return;
  }
  (aptitudeRuntime.value as Record<string, unknown>)[key] = !currentlyOn;
  if (label) {
    pushLogEntry({
      label: `Aptidão: ${label}`,
      breakdown: !currentlyOn
        ? `Ativada${peCost > 0 ? ` (-${peCost} PE)` : ''}`
        : 'Desativada',
      total: !currentlyOn ? peCost : 0
    });
  }
  emitSheetUpdateDebounced();
};

const setConcentrarAuraCount = (nextVal: number) => {
  const maxAllowed = 1 + (Number(aptitudes.value.aura) || 0);
  aptitudeRuntime.value.concentrarAuraCount = Math.max(0, Math.min(maxAllowed, Math.floor(nextVal)));
  emitSheetUpdateDebounced();
};

const armCanalizarEmGolpe = (peAmount: number) => {
  const pe = Math.max(1, Math.min(maxCanalizarPe.value, Math.floor(peAmount)));
  if (!spendPeOrNotify(pe, 'Canalizar em Golpe')) return;
  aptitudeRuntime.value.canalizarPeSpent = pe;
  aptitudeRuntime.value.canalizarEnergiaReversaPerSpent = 0;
  const die = hasAptitude('canalizacao-maxima') ? 'd10' : hasAptitude('canalizacao-avancada') ? 'd8' : 'd6';
  const auBonus = hasAptitude('canalizacao-maxima') ? (Number(aptitudes.value.aura) || 0) : 0;
  pushLogEntry({
    label: 'Aptidão: Canalizar em Golpe',
    breakdown: `Armado para o próximo ataque: +${pe}${die}${auBonus > 0 ? `+${auBonus}` : ''} (-${pe} PE)`,
    total: pe
  });
  emitSheetUpdateDebounced();
};

const armCanalizarEr = (perAmount: number) => {
  const bt = props.sheet.progression.trainingBonus || 2;
  const per = Math.max(1, Math.min(bt, Math.floor(perAmount)));
  const peCost = per * 2;
  if (!spendPeOrNotify(peCost, 'Canalizar Energia Reversa')) return;
  aptitudeRuntime.value.canalizarEnergiaReversaPerSpent = per;
  aptitudeRuntime.value.canalizarPeSpent = 0;
  pushLogEntry({
    label: 'Aptidão: Canalizar Energia Reversa',
    breakdown: `Armado vs Maldição: +${per * 2}d6 Energia Reversa (-${peCost} PE)`,
    total: peCost
  });
  emitSheetUpdateDebounced();
};

const armAbsorcaoElemental = (element: string) => {
  aptitudeRuntime.value.absorcaoElementalElement = element;
  const au = Math.max(1, Number(aptitudes.value.aura) || 1);
  const die = au >= 5 ? 'd10' : au >= 3 ? 'd8' : 'd6';
  pushLogEntry({
    label: 'Aptidão: Absorção Elemental',
    breakdown: `Reação armada para próximo ataque: +${au}${die} (${element})`,
    total: 0
  });
  emitSheetUpdateDebounced();
};

const armGolpeComAura = () => {
  if (aptitudeRuntime.value.golpeComAuraArmed) {
    aptitudeRuntime.value.golpeComAuraArmed = false;
    emitSheetUpdateDebounced();
    return;
  }
  if (!spendPeOrNotify(1, 'Golpe com Aura')) return;
  aptitudeRuntime.value.golpeComAuraArmed = true;
  const au = Number(aptitudes.value.aura) || 0;
  pushLogEntry({
    label: 'Aptidão: Golpe com Aura',
    breakdown: `Imbuído no próximo golpe (-1 PE · CD da aura +${au} → CD ${spellSaveDC.value + au})`,
    total: 1
  });
  emitSheetUpdateDebounced();
};

const castProjetarEnergia = (mode: 'attack' | 'damage') => {
  const cl = Number(aptitudes.value.controleLeitura) || 0;
  const pts = Math.max(1, Math.min(1 + cl, Math.floor(projecaoPeChoice.value) || 1));
  const isMax = hasAptitude('projecao-maxima');
  const isAdv = isMax || hasAptitude('projecao-avancada');
  const mods = Object.values(props.sheet.attributes).map(v => calculateModifier(v));
  const maxAttrMod = Math.max(...mods);
  const bt = props.sheet.progression.trainingBonus || 2;

  if (mode === 'attack') {
    const atkBonus = maxAttrMod + bt + (isMax ? 6 : isAdv ? 2 : 0);
    const entry = diceRollerAttack(atkBonus, '20', 'Projetar Energia');
    pushLogEntry(entry);
    return;
  }

  if (!spendPeOrNotify(pts, 'Projetar Energia')) return;
  const dicePerPt = isMax ? 3 : isAdv ? 2 : 1;
  const dieSides = isAdv ? 'd8' : 'd10';
  const flatMod = isAdv ? maxAttrMod * 2 : maxAttrMod;
  const formula = `${pts * dicePerPt}${dieSides}${flatMod >= 0 ? `+${flatMod}` : flatMod}`;
  const entry = diceRollerFormula(formula, `Projetar Energia (-${pts} PE · Energético)`, 'dano');
  pushLogEntry(entry);
};

const castEnergiaReversa = () => {
  const per = Math.max(1, Math.min(maxErPer.value, Math.floor(erPerChoice.value) || 1));
  const peCost = per * 2;
  if (!spendPeOrNotify(peCost, 'Energia Reversa')) return;

  const lvl = props.sheet.progression.level;
  const isAmp = hasAptitude('cura-amplificada');
  const diceBase = 2 + (lvl >= 10 ? 1 : 0) + (lvl >= 15 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
  const die = isAmp ? 'd8' : 'd6';
  const erMod = Math.max(
    calculateModifier(props.sheet.attributes.presenca),
    calculateModifier(props.sheet.attributes.sabedoria)
  );
  const flatMod = isAmp ? erMod * 2 : erMod;
  const formula = `${per * diceBase}${die}${flatMod >= 0 ? `+${flatMod}` : flatMod}`;
  const entry = diceRollerFormula(formula, `Energia Reversa (${per} PER / -${peCost} PE)`, 'personalizado');
  pushLogEntry(entry);
  alterHp(Math.max(1, entry.total));
};

const useAuraAnuladora = (peCost: number) => {
  const used = aptitudeRuntime.value.auraAnuladoraUsed || 0;
  const maxUses = props.sheet.progression.trainingBonus || 2;
  if (used >= maxUses) {
    triggerActionNotice(`Aura Anuladora sem usos (${used}/${maxUses}). Faça um Descanso Longo para recuperar.`);
    return;
  }
  if (!spendPeOrNotify(peCost, 'Aura Anuladora')) return;
  aptitudeRuntime.value.auraAnuladoraUsed = used + 1;
  pushLogEntry({
    label: 'Aptidão: Aura Anuladora',
    breakdown: `Condição ignorada (-${peCost} PE · Uso ${used + 1}/${maxUses})`,
    total: peCost
  });
  emitSheetUpdateDebounced();
};

const useAuraDeContencao = (spendPeForAdv: boolean) => {
  const au = Number(aptitudes.value.aura) || 0;
  const maxUses = Math.max(1, Math.floor(au / 2));
  const used = aptitudeRuntime.value.auraDeContencaoUsed || 0;
  if (spendPeForAdv) {
    if (used >= maxUses) {
      triggerActionNotice(`Aura de Contenção sem usos nesta cena (${used}/${maxUses}).`);
      return;
    }
    if (!spendPeOrNotify(1, 'Aura de Contenção')) return;
    aptitudeRuntime.value.auraDeContencaoUsed = used + 1;
  }
  const atletismo = props.sheet.skills.find(s => s.name.toLowerCase() === 'atletismo');
  const baseBonus = atletismo ? getSkillBonus(atletismo) : calculateModifier(props.sheet.attributes.forca);
  const grappleBonus = baseBonus + Math.floor(au / 2);
  const entry = diceRollerD20(grappleBonus, 'Atletismo (Agarrar · Aura de Contenção)', 'pericia', {
    advantageMode: spendPeForAdv ? 'vantagem' : 'normal'
  });
  pushLogEntry(entry);
  if (spendPeForAdv) emitSheetUpdateDebounced();
};

const activateDurabilityAptitude = (
  activeKey: 'dominioSimplesActive' | 'cestaOcaActive',
  durKey: 'dominioSimplesDurability' | 'cestaOcaDurability',
  peCost: number,
  label: string
) => {
  const bar = Number(aptitudes.value.barreira) || 0;
  const maxDur = bar + 1;
  if (!aptitudeRuntime.value[activeKey]) {
    if (!spendPeOrNotify(peCost, label)) return;
    aptitudeRuntime.value[activeKey] = true;
    aptitudeRuntime.value[durKey] = maxDur;
    pushLogEntry({
      label: `Aptidão: ${label}`,
      breakdown: `Ativada (-${peCost} PE · Durabilidade ${maxDur}/${maxDur})`,
      total: peCost
    });
  } else {
    aptitudeRuntime.value[activeKey] = false;
  }
  emitSheetUpdateDebounced();
};

const alterDurability = (
  activeKey: 'dominioSimplesActive' | 'cestaOcaActive',
  durKey: 'dominioSimplesDurability' | 'cestaOcaDurability',
  delta: number
) => {
  const maxDur = (Number(aptitudes.value.barreira) || 0) + 1;
  const curr = aptitudeRuntime.value[durKey] ?? maxDur;
  const next = Math.max(0, Math.min(maxDur, curr + delta));
  aptitudeRuntime.value[durKey] = next;
  if (next === 0) aptitudeRuntime.value[activeKey] = false;
  emitSheetUpdateDebounced();
};

const wallMaxHp = computed(() => {
  const bar = Number(aptitudes.value.barreira) || 0;
  const lvl = Math.max(1, props.sheet.progression.level || 1);
  return hasAptitude('paredes-resistentes')
    ? 10 + bar * lvl
    : 5 + bar * Math.floor(lvl / 2);
});

const erectBarrierWall = () => {
  const walls = aptitudeRuntime.value.barreiraWalls || [];
  if (walls.length >= 6) {
    triggerActionNotice('Máximo de 6 paredes de barreira erguidas ao mesmo tempo.');
    return;
  }
  if (!spendPeOrNotify(1, 'Técnicas de Barreira')) return;
  const hp = wallMaxHp.value;
  aptitudeRuntime.value.barreiraWalls = [
    ...walls,
    { id: `wall-${Date.now()}-${Math.floor(Math.random() * 1000)}`, hp, maxHp: hp }
  ];
  pushLogEntry({
    label: 'Aptidão: Parede de Barreira',
    breakdown: `Parede erguida (-1 PE · ${hp} PV · 1,5m)`,
    total: 1
  });
  emitSheetUpdateDebounced();
};

const alterWallHp = (wallId: string, delta: number) => {
  const walls = aptitudeRuntime.value.barreiraWalls || [];
  aptitudeRuntime.value.barreiraWalls = walls
    .map(w => (w.id === wallId ? { ...w, hp: Math.max(0, Math.min(w.maxHp, w.hp + delta)) } : w))
    .filter(w => w.hp > 0);
  emitSheetUpdateDebounced();
};

const useEstimuloMuscular = (kind: 'movimento' | 'pericia' | 'empurrar' | 'pular') => {
  const adv = hasAptitude('estimulo-muscular-avancado');
  const cl = Math.max(1, Number(aptitudes.value.controleLeitura) || 1);
  if (kind === 'movimento') {
    const cost = adv ? 2 : 1;
    if (!spendPeOrNotify(cost, 'Estímulo Muscular (Movimento)')) return;
    const bonusM = adv ? props.sheet.status.movement : props.sheet.status.movement / 2;
    pushLogEntry({
      label: 'Estímulo Muscular: Movimento',
      breakdown: `+${bonusM}m de deslocamento (-${cost} PE)`,
      total: cost
    });
  } else if (kind === 'pular') {
    if (!spendPeOrNotify(1, 'Estímulo Muscular (Pular)')) return;
    pushLogEntry({
      label: 'Estímulo Muscular: Pular',
      breakdown: 'Distância de salto dobrada (-1 PE)',
      total: 1
    });
  } else if (kind === 'empurrar') {
    if (!spendPeOrNotify(2, 'Estímulo Muscular (Empurrar)')) return;
    const dist = cl * (adv ? 3 : 1.5);
    pushLogEntry({
      label: 'Estímulo Muscular: Empurrar/Arremessar',
      breakdown: `+${dist}m de distância (-2 PE)`,
      total: 2
    });
  } else if (kind === 'pericia') {
    const pe = Math.max(1, Math.min(cl, Math.floor(estimuloSkillPeChoice.value) || 1));
    if (!spendPeOrNotify(pe, 'Estímulo Muscular (Perícia)')) return;
    const mult = adv ? 2 : 1;
    aptitudeRuntime.value.estimuloMuscularSkillPe = pe;
    pushLogEntry({
      label: 'Estímulo Muscular: Perícia',
      breakdown: `Armado p/ próximo teste de perícia: +${pe * mult} (-${pe} PE)`,
      total: pe
    });
    emitSheetUpdateDebounced();
  }
};

const rollAptitudeSkillCheck = (skillName: string, label: string, extraFlatBonus: number = 0) => {
  const sk = props.sheet.skills.find(s => s.name.toLowerCase() === skillName.toLowerCase());
  const baseBonus = sk ? getSkillBonus(sk) : 0;
  const entry = diceRollerD20(baseBonus + extraFlatBonus, label, 'pericia');
  pushLogEntry(entry);
};

const armAuraControladaFull = () => {
  if (aptitudeRuntime.value.auraControladaFullNext) {
    aptitudeRuntime.value.auraControladaFullNext = false;
    emitSheetUpdateDebounced();
    return;
  }
  if (!spendPeOrNotify(1, 'Aura Controlada')) return;
  aptitudeRuntime.value.auraControladaFullNext = true;
  const au = Number(aptitudes.value.aura) || 0;
  pushLogEntry({
    label: 'Aptidão: Aura Controlada',
    breakdown: `Próximo teste de Furtividade usará AU completo (+${au} em vez de +${Math.floor(au / 2)}) (-1 PE)`,
    total: 1
  });
  emitSheetUpdateDebounced();
};

const resetSceneAptitudes = () => {
  aptitudeRuntime.value = {
    ...aptitudeRuntime.value,
    auraEmbacadaActive: false,
    auraExcessivaActive: false,
    auraImpenetravelActive: false,
    casuloDeEnergiaActive: false,
    auraLaceranteActive: false,
    revestimentoDeDominioActive: false,
    dominioSimplesActive: false,
    cestaOcaActive: false,
    concentrarAuraCount: 0,
    canalizarPeSpent: 0,
    canalizarEnergiaReversaPerSpent: 0,
    absorcaoElementalElement: undefined,
    golpeComAuraArmed: false,
    auraControladaFullNext: false,
    estimuloMuscularSkillPe: 0,
    conscienciaAbsolutaStacks: 0,
    posKokusenCenaActive: false,
    auraDeContencaoUsed: 0,
    barreiraWalls: []
  };
  specRuntime.value = {
    ...specRuntime.value,
    empolgacaoLevel: specRuntimeProfile.value.empolgacaoStart,
    ajusteActive: false,
    trabalhoDePesActive: false,
    trabalhoDePesBonus: 0,
    impactoMistoActive: false,
    ataqueInconsequenteActive: false,
    brutalidadeActive: false,
    brutalidadeExtraTiers: 0,
    brutalidadeSanguinariaStacks: 0,
    armasAbsolutasMode: 'off',
    activePostures: [],
    devastacaoStacks: 0,
    espiritoDeLutaActive: false,
    espiritoIncansavelActive: false,
    precisaoDefinitivaStacks: 0,
    arremessosPotentesActive: false,
    ataqueConcentradoActive: false,
    conjuracaoDefensivaSpellLevel: 0,
    sobrecarregarPe: 0,
    ciclagemMalditaActive: false,
    combateAmaldicoadoActive: false,
    versatilidadeSuporteActive: false,
    necessidadeDeContinuarUsed: 0,
    surtoAdrenalinaActive: false,
    adrenalinaAbsolutaActive: false,
    adrenalinaIntensificadoraActive: false,
    cacadorDeFeiticeirosTiers: 0,
    focoNoInimigoActive: false,
    ataqueFurtivoActive: false
  };
  tempHp.value = 0;
  triggerActionNotice('Buffs de cena e PV Temporários limpos.');
  emitSheetUpdateDebounced();
};

const performLongRest = () => {
  resetSceneAptitudes();
  aptitudeRuntime.value.auraAnuladoraUsed = 0;
  specRuntime.value = {
    ...specRuntime.value,
    puxarUmArUsed: 0,
    revigorarUsed: 0,
    preparoPoints: specRuntimeProfile.value.preparoMax,
    ateUltimaGotaUsed: 0,
    versatilidadeSuporteUsed: 0,
    suporteEmCombateUsed: 0,
    medicinaInfalivelUsed: 0,
    medicinaInfalivelMaximizeNext: false,
    aindaDePeUsed: 0
  };
  currentHp.value = props.sheet.status.maxHp;
  currentPe.value = props.sheet.status.maxPe;
  triggerActionNotice('Descanso Longo concluído: PV, PE/Estamina e usos restaurados!');
  emitSheetUpdateDebounced();
};

const activateAptitude = (apt: SelectedAptitude) => {
  const action = getSheetAptitudeAction(apt.aptitudeId);
  if (!action) return;

  if (!spendPeOrNotify(action.peCost, apt.name)) return;

  if (action.rollFormula) {
    const entry = diceRollerFormula(
      action.rollFormula,
      `Aptidão: ${apt.name}`,
      action.rollCategory || 'personalizado'
    );
    pushLogEntry(entry);

    if (action.healsSelf) {
      alterHp(Math.max(1, entry.total));
    } else if (apt.aptitudeId === 'aura-drenadora') {
      alterTempHp(Math.max(0, entry.total));
    }
  } else {
    pushLogEntry({
      label: `Aptidão: ${apt.name}`,
      breakdown: `${action.effectText}${action.peCost > 0 ? ` (-${action.peCost} PE)` : ''}`,
      total: action.peCost
    });
    if (apt.aptitudeId === 'cobrir-se' || apt.aptitudeId === 'cobertura-avancada') {
      const cl = Number(aptitudes.value.controleLeitura) || 0;
      const cost = 2 + 2 * cl;
      const perPt = hasAptitude('cobertura-avancada') ? 8 : 4;
      alterTempHp(cost * perPt);
    }
  }
};

const getTechniqueProfile = (tech: Technique) => {
  const aptTech = resolveTechniqueCombatProfile(
    tech,
    aptitudeLiveContext.value,
    aptitudeRuntime.value,
    props.sheet.build.isRestricted
  );
  const specTech = resolveSpecTechniqueProfile(
    tech,
    specLiveContext.value,
    specRuntime.value,
    specRuntimeProfile.value
  );
  return {
    effectiveDamageType: aptTech.effectiveDamageType,
    effectivePeCost: specTech.effectivePeCost,
    extraDice: specTech.extraDice,
    flatDamageDelta: aptTech.flatDamageDelta + specTech.flatDamageDelta,
    dcDelta: specTech.dcDelta,
    consumesCiclagem: specTech.consumesCiclagem,
    activeChips: [
      ...specTech.activeChips.map(c => ({ key: c.id, label: c.label })),
      ...aptTech.activeChips.map(c => ({ key: c.aptitudeId, label: c.label }))
    ]
  };
};

const useTechnique = (tech: Technique) => {
  const profile = getTechniqueProfile(tech);
  const cost = profile.effectivePeCost;
  if (!spendPeOrNotify(cost, tech.name)) return;
  if (tech.damageDice) {
    const diceExpr = profile.extraDice.length > 0
      ? `${tech.damageDice}+${profile.extraDice.join('+')}`
      : tech.damageDice;
    const formula = profile.flatDamageDelta !== 0
      ? `${diceExpr}${profile.flatDamageDelta > 0 ? '+' : ''}${profile.flatDamageDelta}`
      : diceExpr;
    const entry = diceRollerFormula(
      formula,
      `Técnica: ${tech.name} (${profile.effectiveDamageType} · -${cost} PE)`,
      'dano'
    );
    pushLogEntry(entry);
  } else {
    pushLogEntry({
      label: `Técnica Ativada`,
      breakdown: `${tech.name} (-${cost} ${props.sheet.build.isRestricted ? 'Estamina' : 'PE'})`,
      total: cost
    });
  }
  let dirty = false;
  if (profile.consumesCiclagem) {
    specRuntime.value.ciclagemMalditaActive = false;
    dirty = true;
  }
  if ((specRuntime.value.sobrecarregarPe || 0) > 0) {
    specRuntime.value.sobrecarregarPe = 0;
    dirty = true;
  }
  if (dirty) emitSheetUpdateDebounced();
};

const getSkillEffectiveState = (sk: Skill) => {
  return talentRuntimeAuto.value.getSkillState(sk.name, sk.training);
};

const getSkillBonus = (sk: Skill) => {
  const attrScore = effectiveAttributes.value[sk.attribute] ?? 10;
  const tSkill = getSkillEffectiveState(sk);
  let extra = (sk.otherBonus || 0) + tSkill.autoBonus + specRuntimeProfile.value.allSkillBonus;
  if (specRuntimeProfile.value.skillBonuses[sk.name]) {
    extra += specRuntimeProfile.value.skillBonuses[sk.name];
  }
  const au = Number(effectiveAptitudes.value.aura) || 0;
  if (
    sk.name === 'Furtividade' &&
    hasAptitude('aura-controlada')
  ) {
    extra += aptitudeRuntime.value.auraControladaFullNext ? au : Math.floor(au / 2);
  }
  if (aptitudeRuntime.value.estimuloMuscularSkillPe) {
    const mult = hasAptitude('estimulo-muscular-avancado') ? 2 : 1;
    extra += aptitudeRuntime.value.estimuloMuscularSkillPe * mult;
  }
  const effectiveTraining =
    tSkill.effectiveTraining === 'destreinado' && specRuntime.value.versatilidadeSuporteActive
      ? 'treinado'
      : tSkill.effectiveTraining;
  return calculateSkillBonus(attrScore, effectiveTraining, props.sheet.progression.trainingBonus, extra);
};

const rollSkill = (sk: Skill) => {
  const bonus = getSkillBonus(sk);
  const entry = diceRollerD20(bonus, `Perícia: ${sk.name}`, 'pericia');
  pushLogEntry(entry);
  let consumed = false;
  if (sk.name === 'Furtividade' && aptitudeRuntime.value.auraControladaFullNext) {
    aptitudeRuntime.value.auraControladaFullNext = false;
    consumed = true;
  }
  if (aptitudeRuntime.value.estimuloMuscularSkillPe) {
    aptitudeRuntime.value.estimuloMuscularSkillPe = 0;
    consumed = true;
  }
  if (
    getSkillEffectiveState(sk).effectiveTraining === 'destreinado' &&
    specRuntime.value.versatilidadeSuporteActive
  ) {
    specRuntime.value.versatilidadeSuporteActive = false;
    consumed = true;
  }
  if (consumed) emitSheetUpdateDebounced();
};

// Testes de Resistência (Salvaguardas)
const getSavingThrowState = (attr: AttributeName) => {
  return talentRuntimeAuto.value.savingThrowStates[attr];
};

const getSavingThrowBonus = (attr: AttributeName) => {
  const score = effectiveAttributes.value[attr] ?? 10;
  const cfg = props.sheet.savingThrows?.[attr] || { trained: false, otherBonus: 0 };
  const stState = getSavingThrowState(attr);
  const rankTrained = stState.effectiveRank !== 'destreinado';
  const masterBonus = stState.effectiveRank === 'mestre'
    ? Math.floor((props.sheet.progression.trainingBonus || 2) / 2)
    : 0;
  const extra =
    (Number(cfg.otherBonus) || 0) +
    (specRuntimeProfile.value.savingThrowBonuses[attr] || 0) +
    stState.autoBonus +
    stState.shieldBonus +
    masterBonus;
  return calculateSavingThrowBonus(score, rankTrained, props.sheet.progression.trainingBonus, extra);
};

const isSavingThrowTrained = (attr: AttributeName) => {
  return getSavingThrowState(attr).effectiveRank !== 'destreinado';
};

const isSavingThrowMaster = (attr: AttributeName) => {
  return getSavingThrowState(attr).effectiveRank === 'mestre';
};

const rollSavingThrow = (attr: AttributeName, label: string, bonusExtra: number = 0) => {
  const bonus = getSavingThrowBonus(attr) + bonusExtra;
  const entry = diceRollerD20(bonus, `Salvaguarda de ${label}`, 'salvaguarda');
  rollLog.value.unshift({
    label: entry.label,
    text: entry.breakdown,
    total: entry.total,
    isCrit: entry.isCrit
  });
  if (rollLog.value.length > 5) rollLog.value.pop();
};

const spellSaveDC = computed(() => {
  const attrs = effectiveAttributes.value;
  let keyAttrScore = attrs.inteligencia;
  const chosenKey = props.sheet.specializationChoices?.keyAttribute;
  const spec = props.sheet.build.specialization?.toLowerCase() || '';
  if (chosenKey && attrs[chosenKey] !== undefined) {
    keyAttrScore = attrs[chosenKey];
  } else if (spec.includes('suporte')) {
    keyAttrScore = Math.max(attrs.sabedoria, attrs.presenca);
  } else if (spec.includes('controlador')) {
    keyAttrScore = Math.max(attrs.inteligencia, attrs.presenca);
  } else if (spec.includes('combate')) {
    keyAttrScore = Math.max(attrs.forca, attrs.destreza, attrs.sabedoria);
  } else if (props.sheet.build.isRestricted || spec.includes('lutador')) {
    keyAttrScore = Math.max(attrs.forca, attrs.destreza);
  }
  return calculateSaveDC(
    keyAttrScore,
    props.sheet.progression.trainingBonus,
    equippedEffects.value.cdBonus + specRuntimeProfile.value.dcBonus
  );
});

// Habilidades de Especialização
const showBaseSpecFeatures = ref(false);

const activeSpecBlock = computed<SpecializationBlockInfo | undefined>(() => {
  if (props.sheet.build.isRestricted) {
    return SPECIALIZATION_BLOCKS.find(b => b.id === 'restringido');
  }
  const specName = props.sheet.build.specialization?.toLowerCase() || '';
  return (
    SPECIALIZATION_BLOCKS.find(b => b.name.toLowerCase() === specName) ||
    SPECIALIZATION_BLOCKS.find(b => specName.includes(b.name.toLowerCase()))
  );
});

const selectedSpecAbilities = computed(() => props.sheet.specializationAbilities || []);

const unlockedBaseSpecFeatures = computed(() => {
  if (!activeSpecBlock.value) return [];
  return activeSpecBlock.value.baseFeatures.filter(
    bf => props.sheet.progression.level >= bf.minLevel
  );
});

const specChoiceSummaryChips = computed(() => {
  const ch = props.sheet.specializationChoices;
  if (!ch) return [];
  const chips: string[] = [];
  if (ch.keyAttribute) chips.push(`Atributo-Chave: ${ch.keyAttribute.toUpperCase()}`);
  if (ch.apogeu) chips.push(`Apogeu: ${ch.apogeu}`);
  if (ch.cursedFocus) chips.push(`Foco: ${ch.cursedFocus}`);
  if (ch.maneuvers?.length) chips.push(`Manobras: ${ch.maneuvers.join(', ')}`);
  if (ch.combatStyles?.length) chips.push(`Estilos: ${ch.combatStyles.join(', ')}`);
  if (ch.postures?.length) chips.push(`Posturas: ${ch.postures.join(', ')}`);
  if (ch.controllerImprovements?.length) chips.push(`Melhorias: ${ch.controllerImprovements.join(', ')}`);
  if (ch.advancedSupports?.length) chips.push(`Apoios: ${ch.advancedSupports.join(', ')}`);
  if (ch.heavenlyGifts?.length) chips.push(`Dádivas do Céu: ${ch.heavenlyGifts.join(', ')}`);
  if (ch.dedicatedWeapons?.length) chips.push(`Armas Dedicadas: ${ch.dedicatedWeapons.join(', ')}`);
  if (ch.armasEscolhidasGroup) chips.push(`Armas Escolhidas: ${ch.armasEscolhidasGroup}`);
  if (ch.combatTechWeaponNames?.length) chips.push(`Técnicas de Combate: ${ch.combatTechWeaponNames.join(', ')}`);
  if (ch.expandirRepertorioSkill) chips.push(`Expandir Repertório: +2 ${ch.expandirRepertorioSkill}`);
  if (ch.taticasDefensivasElement) chips.push(`Táticas Defensivas: ${ch.taticasDefensivasElement}`);
  if (ch.pinaculoFisicoAttrs?.length && hasSpecAb('restringido-pinaculo-fisico')) {
    chips.push(`Pináculo Físico: ${ch.pinaculoFisicoAttrs.map(a => a.slice(0, 3).toUpperCase()).join(', ')}`);
  }
  return chips;
});

// Controles e Ações Automatizadas de Especialização em Combate
const resistirPeChoice = ref(2);
const compensarErroPeChoice = ref(1);
const specAdrenalinaSplitCap = computed(() =>
  (effectiveSpecId.value === 'restringido' || props.sheet.build.isRestricted) &&
  props.sheet.progression.level >= 10
    ? 8
    : 4
);

const showSpecCombatPanel = computed(() => {
  return (
    effectiveSpecId.value === 'lutador' ||
    effectiveSpecId.value === 'especialista_combate' ||
    effectiveSpecId.value === 'especialista_tecnica' ||
    effectiveSpecId.value === 'suporte' ||
    effectiveSpecId.value === 'restringido' ||
    props.sheet.build.isRestricted ||
    hasSpecAb('lutador-ataque-inconsequente') ||
    hasSpecAb('restringido-ataque-inconsequente')
  );
});

const setEmpolgacao = (nextVal: number) => {
  const min = specRuntimeProfile.value.empolgacaoStart;
  const max = specRuntimeProfile.value.empolgacaoMax;
  specRuntime.value.empolgacaoLevel = Math.max(min, Math.min(max, Math.floor(nextVal)));
  emitSheetUpdateDebounced();
};

const rollTrabalhoDePes = () => {
  if (specRuntime.value.trabalhoDePesActive) {
    specRuntime.value.trabalhoDePesActive = false;
    specRuntime.value.trabalhoDePesBonus = 0;
    emitSheetUpdateDebounced();
    return;
  }
  const dice = specRuntimeProfile.value.empolgacaoDice;
  if (dice === '0') {
    triggerActionNotice('Suba a Empolgação para o nível 2+ antes de ativar Trabalho de Pés.');
    return;
  }
  if (!spendPeOrNotify(1, 'Trabalho de Pés')) return;
  const entry = diceRollerFormula(dice, 'Trabalho de Pés (Bônus de Defesa)', 'personalizado');
  pushLogEntry(entry);
  specRuntime.value.trabalhoDePesActive = true;
  specRuntime.value.trabalhoDePesBonus = entry.total;
  emitSheetUpdateDebounced();
};

const toggleAtaqueInconsequente = () => {
  const next = !specRuntime.value.ataqueInconsequenteActive;
  specRuntime.value.ataqueInconsequenteActive = next;
  if (next && hasSpecAb('restringido-ataque-inconsequente-aprimorado')) {
    const entry = diceRollerFormula('2d6+4', 'Ataque Inconsequente Aprimorado (PV Temp)', 'personalizado');
    pushLogEntry(entry);
    alterTempHp(entry.total);
  }
  emitSheetUpdateDebounced();
};

const toggleBrutalidade = () => {
  if (specRuntime.value.brutalidadeActive) {
    specRuntime.value.brutalidadeActive = false;
    specRuntime.value.brutalidadeSanguinariaStacks = 0;
    emitSheetUpdateDebounced();
    return;
  }
  const extraTiers = Math.max(0, Number(specRuntime.value.brutalidadeExtraTiers) || 0);
  const cost = 2 + extraTiers * 2;
  if (!spendPeOrNotify(cost, 'Brutalidade')) return;
  specRuntime.value.brutalidadeActive = true;
  pushLogEntry({
    label: 'Lutador: Brutalidade',
    breakdown: `Ativada (-${cost} PE · +${2 + extraTiers} Atq / +${(hasSpecAb('lutador-brutalidade-aprimorada') ? 4 : 2) + extraTiers * (hasSpecAb('lutador-brutalidade-aprimorada') ? 2 : 1)} Dano)`,
    total: cost
  });
  emitSheetUpdateDebounced();
};

const usePuxarUmAr = () => {
  const maxUses = props.sheet.progression.trainingBonus || 2;
  const used = specRuntime.value.puxarUmArUsed || 0;
  if (used >= maxUses) {
    triggerActionNotice(`Puxar um Ar sem usos (${used}/${maxUses}). Faça um descanso para restaurar.`);
    return;
  }
  const diceExpr = unarmedProfile.value.effectiveDamageDice;
  const dmgB = unarmedDamageBonus.value;
  const formula = dmgB !== 0 ? `${diceExpr}${dmgB > 0 ? `+${dmgB}` : dmgB}` : diceExpr;
  const entry = diceRollerFormula(formula, `Puxar um Ar (Cura ${used + 1}/${maxUses})`, 'personalizado');
  pushLogEntry(entry);
  specRuntime.value.puxarUmArUsed = used + 1;
  alterHp(Math.max(1, entry.total));
};

const useSobrevivente = () => {
  const lvl = props.sheet.progression.level;
  const diceCount = 1 + (lvl >= 8 ? 1 : 0) + (lvl >= 12 ? 1 : 0) + (lvl >= 16 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
  const modCon = calculateModifier(effectiveAttributes.value.constituicao);
  const formula = modCon !== 0 ? `${diceCount}d6${modCon > 0 ? `+${modCon}` : modCon}` : `${diceCount}d6`;
  const entry = diceRollerFormula(formula, 'Sobrevivente (Regeneração)', 'personalizado');
  pushLogEntry(entry);
  alterHp(Math.max(1, entry.total));
};

const useEliminarEContinuar = () => {
  const lvl = props.sheet.progression.level;
  const dice = lvl >= 20 ? '4d12' : lvl >= 16 ? '4d8' : lvl >= 12 ? '4d6' : lvl >= 8 ? '3d6' : '2d6';
  const keyMod = Math.max(
    calculateModifier(effectiveAttributes.value.forca),
    calculateModifier(effectiveAttributes.value.destreza)
  );
  const flat = lvl + keyMod;
  const entry = diceRollerFormula(`${dice}+${flat}`, 'Eliminar e Continuar (PV Temp)', 'personalizado');
  pushLogEntry(entry);
  alterTempHp(Math.max(1, entry.total));
};

const useApararProjeteis = () => {
  if (!spendPeOrNotify(1, 'Aparar Projéteis')) return;
  const lvl = props.sheet.progression.level;
  const bt = props.sheet.progression.trainingBonus || 2;
  const keyMod = Math.max(
    calculateModifier(effectiveAttributes.value.forca),
    calculateModifier(effectiveAttributes.value.destreza)
  );
  const formula = hasSpecAb('lutador-devolver-projeteis')
    ? `3d10+${lvl}`
    : `2d6+${keyMod + bt}`;
  const entry = diceRollerFormula(formula, 'Aparar Projéteis (Redução)', 'personalizado');
  pushLogEntry(entry);
};

const useResistir = (attr: 'constituicao' | 'destreza', label: string) => {
  const pe = Math.max(1, Math.min(2, Math.floor(resistirPeChoice.value) || 1));
  if (!spendPeOrNotify(pe, `Resistir (${label})`)) return;
  rollSavingThrow(attr, `${label} (+${pe * 2} Resistir)`, pe * 2);
};

const togglePosture = (postureName: string) => {
  const maxPostures = hasSpecAb('especialista_combate-mestre-da-postura') ? 2 : 1;
  const current = [...(specRuntime.value.activePostures || [])];
  const idx = current.indexOf(postureName);
  if (idx >= 0) {
    current.splice(idx, 1);
  } else {
    if (current.length >= maxPostures) current.shift();
    current.push(postureName);
  }
  specRuntime.value.activePostures = current;
  emitSheetUpdateDebounced();
};

const useRevigorar = () => {
  const maxUses = props.sheet.progression.trainingBonus || 2;
  const used = specRuntime.value.revigorarUsed || 0;
  if (used >= maxUses) {
    triggerActionNotice(`Revigorar sem usos (${used}/${maxUses}). Faça um descanso para restaurar.`);
    return;
  }
  const lvl = props.sheet.progression.level;
  const diceCount = 1 + Math.floor(Math.max(0, lvl - 2) / 4);
  const modCon = calculateModifier(effectiveAttributes.value.constituicao);
  const bt = props.sheet.progression.trainingBonus || 2;
  const flat = modCon * 2 + bt;
  const formula = flat !== 0 ? `${diceCount}d10${flat > 0 ? `+${flat}` : flat}` : `${diceCount}d10`;
  const entry = diceRollerFormula(formula, `Revigorar (Cura ${used + 1}/${maxUses})`, 'personalizado');
  pushLogEntry(entry);
  specRuntime.value.revigorarUsed = used + 1;
  alterHp(Math.max(1, entry.total));
};

const useCompensarErro = () => {
  const bt = props.sheet.progression.trainingBonus || 2;
  const pe = Math.max(1, Math.min(bt, Math.floor(compensarErroPeChoice.value) || 1));
  if (!spendPeOrNotify(pe, 'Compensar Erro')) return;
  const attrs = effectiveAttributes.value;
  const mod = Math.max(
    calculateModifier(attrs.forca),
    calculateModifier(attrs.destreza),
    calculateModifier(attrs.sabedoria)
  );
  const formula = mod !== 0 ? `${pe}d10${mod > 0 ? `+${mod}` : mod}` : `${pe}d10`;
  const entry = diceRollerFormula(formula, `Compensar Erro (-${pe} PE · Energético)`, 'dano');
  pushLogEntry(entry);
};

const rollEconomiaRest = (restKind: 'curto' | 'longo') => {
  const lvl = props.sheet.progression.level;
  const adv = hasSpecAb('especialista_tecnica-economia-de-energia-avancada');
  const count = 1 + Math.floor(lvl / 5);
  const sides = restKind === 'curto' ? (adv ? 6 : 4) : (adv ? 8 : 6);
  const entry = diceRollerFormula(`${count}d${sides}`, `Economia de Energia (Descanso ${restKind === 'curto' ? 'Curto' : 'Longo'})`, 'personalizado');
  pushLogEntry(entry);
  specRuntime.value.economiaDeEnergiaReserve = entry.total;
  emitSheetUpdateDebounced();
};

const claimEconomiaReserve = () => {
  const res = specRuntime.value.economiaDeEnergiaReserve || 0;
  if (res <= 0) return;
  specRuntime.value.economiaDeEnergiaReserve = 0;
  alterPe(res);
  pushLogEntry({
    label: 'Economia de Energia Resgatada',
    breakdown: `+${res} PE adicionados ao estoque atual`,
    total: res
  });
};

const useAteUltimaGota = () => {
  if ((specRuntime.value.ateUltimaGotaUsed || 0) >= 1) {
    triggerActionNotice('Até a Última Gota já foi usada desde o último Descanso Longo.');
    return;
  }
  if (currentPe.value >= props.sheet.status.maxPe / 2) {
    triggerActionNotice('Disponível apenas com menos da metade do PE máximo.');
    return;
  }
  const lvl = props.sheet.progression.level;
  const count = 1 + Math.floor(lvl / 5);
  const mod = Math.max(
    calculateModifier(effectiveAttributes.value.inteligencia),
    calculateModifier(effectiveAttributes.value.sabedoria)
  );
  const formula = mod !== 0 ? `${count}d4${mod > 0 ? `+${mod}` : mod}` : `${count}d4`;
  const entry = diceRollerFormula(formula, 'Até a Última Gota (+PE · +1 Exaustão)', 'personalizado');
  pushLogEntry(entry);
  specRuntime.value.ateUltimaGotaUsed = 1;
  alterPe(Math.max(1, entry.total));
};

const useSacrificioPelaEnergia = () => {
  if (currentHp.value <= 6) {
    triggerActionNotice('PV insuficientes para sacrificar 6 de vida com segurança.');
    return;
  }
  alterHp(-6);
  alterPe(2);
  pushLogEntry({
    label: 'Sacrifício pela Energia',
    breakdown: '-6 PV → +2 PE',
    total: 2
  });
};

const useSuporteEmCombate = () => {
  const maxUses = specRuntimeProfile.value.suporteHealMaxUses;
  const used = specRuntime.value.suporteEmCombateUsed || 0;
  if (used >= maxUses) {
    triggerActionNotice(`Suporte em Combate sem usos (${used}/${maxUses}).`);
    return;
  }
  const formula = specRuntimeProfile.value.suporteHealFormula;
  const useMax = Boolean(specRuntime.value.medicinaInfalivelMaximizeNext);
  if (useMax) {
    const m = formula.match(/^(\d+)d(\d+)([+-]\d+)?$/);
    const total = m ? parseInt(m[1], 10) * parseInt(m[2], 10) + (m[3] ? parseInt(m[3], 10) : 0) : 10;
    specRuntime.value.medicinaInfalivelMaximizeNext = false;
    specRuntime.value.medicinaInfalivelUsed = (specRuntime.value.medicinaInfalivelUsed || 0) + 1;
    pushLogEntry({
      label: `Suporte em Combate (Medicina Infalível · ${used + 1}/${maxUses})`,
      breakdown: `Maximizado (${formula}) = ${total} de cura`,
      total
    });
  } else {
    const entry = diceRollerFormula(formula, `Suporte em Combate (${used + 1}/${maxUses})`, 'personalizado');
    pushLogEntry(entry);
  }
  specRuntime.value.suporteEmCombateUsed = used + 1;
  emitSheetUpdateDebounced();
};

const useNecessidadeDeContinuar = () => {
  const used = specRuntime.value.necessidadeDeContinuarUsed || 0;
  if (used >= 4) {
    triggerActionNotice('Necessidade de Continuar já atingiu 4/4 usos na cena.');
    return;
  }
  const med = props.sheet.skills.find(s => s.name === 'Medicina');
  const medBonus = med ? getSkillBonus(med) : calculateModifier(effectiveAttributes.value.sabedoria);
  const supMod = Math.max(
    calculateModifier(effectiveAttributes.value.presenca),
    calculateModifier(effectiveAttributes.value.sabedoria)
  );
  const gain = Math.max(1, medBonus + supMod);
  specRuntime.value.necessidadeDeContinuarUsed = used + 1;
  alterTempHp(gain);
  pushLogEntry({
    label: `Necessidade de Continuar (${used + 1}/4)`,
    breakdown: `+${gain} PV Temporários (Medicina ${medBonus} + Mod ${supMod})`,
    total: gain
  });
};

const toggleVersatilidadeSuporte = () => {
  if (specRuntime.value.versatilidadeSuporteActive) {
    specRuntime.value.versatilidadeSuporteActive = false;
    emitSheetUpdateDebounced();
    return;
  }
  if (!spendPeOrNotify(1, 'Versatilidade')) return;
  specRuntime.value.versatilidadeSuporteActive = true;
  specRuntime.value.versatilidadeSuporteUsed = (specRuntime.value.versatilidadeSuporteUsed || 0) + 1;
  emitSheetUpdateDebounced();
};

const toggleSurtoAdrenalina = () => {
  if (specRuntime.value.surtoAdrenalinaActive) {
    specRuntime.value.surtoAdrenalinaActive = false;
    emitSheetUpdateDebounced();
    return;
  }
  let cost = 3;
  if (hasSpecAb('restringido-adrenalina-absoluta') && specRuntime.value.adrenalinaAbsolutaActive) cost += 1;
  if (hasSpecAb('restringido-adrenalina-intensificadora') && specRuntime.value.adrenalinaIntensificadoraActive) cost += 2;
  if (!spendPeOrNotify(cost, 'Surto de Adrenalina')) return;
  specRuntime.value.surtoAdrenalinaActive = true;
  pushLogEntry({
    label: 'Restringido: Surto de Adrenalina',
    breakdown: `Ativado (-${cost} Estamina)`,
    total: cost
  });
  emitSheetUpdateDebounced();
};

const useCorpoDeAcoRegen = () => {
  const lvl = props.sheet.progression.level;
  const cost = lvl >= 15 ? 4 : lvl >= 10 ? 3 : 2;
  if (!spendPeOrNotify(cost, 'Corpo de Aço (Regeneração)')) return;
  const diceCount = lvl >= 15 ? 4 : lvl >= 10 ? 3 : 2;
  const modCon = calculateModifier(effectiveAttributes.value.constituicao);
  const formula = modCon !== 0 ? `${diceCount}d8${modCon > 0 ? `+${modCon}` : modCon}` : `${diceCount}d8`;
  const entry = diceRollerFormula(formula, `Corpo de Aço (-${cost} Estamina)`, 'personalizado');
  pushLogEntry(entry);
  alterHp(Math.max(1, entry.total));
};

const useAindaDePe = () => {
  if ((specRuntime.value.aindaDePeUsed || 0) >= 1) {
    triggerActionNotice('Ainda de Pé já foi usado desde o último descanso.');
    return;
  }
  const lvl = props.sheet.progression.level;
  const diceCount = 3 + (lvl >= 12 ? 1 : 0) + (lvl >= 16 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
  const entry = diceRollerFormula(`${diceCount}d10+${lvl}`, 'Ainda de Pé (Resistência Mortal)', 'personalizado');
  pushLogEntry(entry);
  specRuntime.value.aindaDePeUsed = 1;
  alterHp(Math.max(1, entry.total));
};

// Jogadas de Ataque & Teste de Armas
const unarmedWeaponStub = computed<Weapon>(() => {
  const useDes =
    specRuntimeProfile.value.unarmedCanUseDes &&
    !!props.sheet.specializationChoices?.corpoTreinadoUseDes;
  const attr: AttributeName = useDes ? 'destreza' : 'forca';
  return {
    id: 'unarmed-base',
    name: 'Golpe Desarmado',
    category: 'Desarmado',
    attackAttribute: attr,
    isTrained: true,
    damageDice: specRuntimeProfile.value.unarmedBaseDice,
    damageType: 'Impacto',
    damageAttribute: attr,
    critical: '20/x2',
    range: 'Corpo a corpo (1,5m)'
  };
});

const mysticAttackProfile = computed(() =>
  resolveTechniqueCombatProfile(
    { damageDice: '1d1', damageType: 'Energético' },
    aptitudeLiveContext.value,
    aptitudeRuntime.value,
    props.sheet.build.isRestricted
  )
);

const mysticAttackBonus = computed(() =>
  calculateModifier(effectiveAttributes.value.inteligencia) +
  props.sheet.progression.trainingBonus +
  mysticAttackProfile.value.attackBonusDelta +
  specRuntimeProfile.value.spellAttackBonus
);

const getWeaponProfile = (weapon: Weapon) => {
  const aptProf = resolveWeaponCombatProfile(
    weapon,
    aptitudeLiveContext.value,
    aptitudeRuntime.value,
    props.sheet.build.isRestricted
  );
  const specWep = resolveSpecWeaponProfile(
    weapon,
    specLiveContext.value,
    specRuntime.value,
    specRuntimeProfile.value
  );
  const talProf = talentRuntimeAuto.value.getWeaponModifiers(weapon);

  let effectiveDamageDice = specWep.effectiveDamageDice;
  if (talProf.diceStepDelta > 0) {
    effectiveDamageDice = stepDamageDice(effectiveDamageDice, talProf.diceStepDelta);
  }
  if (talProf.extraDiceCount > 0) {
    effectiveDamageDice = addDamageDiceCount(effectiveDamageDice, talProf.extraDiceCount);
  }

  return {
    ...aptProf,
    specWep,
    talProf,
    effectiveDamageDice,
    extraAttackDice: specWep.extraAttackDice,
    extraDice: [...specWep.extraDice, ...aptProf.extraDice],
    attackBonusDelta: aptProf.attackBonusDelta + specWep.attackBonusDelta + talProf.attackBonus,
    flatDamageDelta: aptProf.flatDamageDelta + specWep.flatDamageDelta + talProf.damageBonus,
    effectiveCritical: adjustCriticalString(weapon.critical, specWep.critMarginReduction),
    extraCritDiceCount: specWep.extraCritDiceCount,
    advantageMode: specWep.advantageMode,
    activeChips: [
      ...specWep.activeChips.map(c => ({ key: c.id, label: c.label })),
      ...talProf.reasons.map((n, i) => ({ key: `tal-${i}-${n}`, label: n })),
      ...aptProf.activeChips.map(c => ({ key: c.aptitudeId, label: c.label }))
    ]
  };
};

const getWeaponRange = (weapon: Weapon) => {
  const baseRange = weapon.range || 'Corpo a corpo';
  const prof = getWeaponProfile(weapon);
  if (prof.talProf.extraRangeMeters > 0) {
    return `${baseRange} (+${prof.talProf.extraRangeMeters}m)`;
  }
  return baseRange;
};

const unarmedProfile = computed(() => getWeaponProfile(unarmedWeaponStub.value));

const getWeaponAttackBonus = (weapon: Weapon) => {
  const prof = getWeaponProfile(weapon);
  const effectiveWp: Weapon = {
    ...weapon,
    attackAttribute: prof.specWep.effectiveAttackAttr || weapon.attackAttribute,
    isTrained: prof.specWep.countsAsTrained || weapon.isTrained
  };
  return (
    calculateWeaponAttackBonus(
      effectiveWp,
      effectiveAttributes.value,
      props.sheet.progression.trainingBonus
    ) + prof.attackBonusDelta
  );
};

const getWeaponDamageBonus = (weapon: Weapon) => {
  const prof = getWeaponProfile(weapon);
  const effectiveWp: Weapon = {
    ...weapon,
    damageAttribute: prof.specWep.removeDamageAttrMod
      ? 'nenhum'
      : (prof.specWep.effectiveDamageAttr || weapon.damageAttribute)
  };
  return (
    calculateWeaponDamageBonus(effectiveWp, effectiveAttributes.value) +
    prof.flatDamageDelta
  );
};

const getWeaponDamageDiceFormula = (weapon: Weapon) => {
  const prof = getWeaponProfile(weapon);
  return prof.extraDice.length > 0
    ? `${prof.effectiveDamageDice}+${prof.extraDice.join('+')}`
    : prof.effectiveDamageDice;
};

const unarmedAttackBonus = computed(() => getWeaponAttackBonus(unarmedWeaponStub.value));
const unarmedDamageBonus = computed(() => getWeaponDamageBonus(unarmedWeaponStub.value));

const handleAttackRollOutcome = (
  entry: ReturnType<typeof diceRollerAttack>,
  profile: {
    kokusenMargin: number | null;
    consumesGolpeComAura: boolean;
    imbuedCdBonus: number;
    specWep?: { consumesAjuste: boolean };
  }
) => {
  pushLogEntry(entry);
  let dirty = false;

  const naturalD20 = entry.rolls.find(r => !r.ignored)?.value ?? 0;
  if (profile.kokusenMargin !== null && naturalD20 >= profile.kokusenMargin) {
    const nextStacks = Math.min(
      maxKokusenStacks.value,
      (aptitudeRuntime.value.conscienciaAbsolutaStacks || 0) + 1
    );
    aptitudeRuntime.value.conscienciaAbsolutaStacks = nextStacks;
    if (hasAptitude('abencoado-pelas-faiscas-negras')) {
      aptitudeRuntime.value.posKokusenCenaActive = true;
    }
    dirty = true;
    triggerActionNotice(`⚡ KOKUSEN (RAIO NEGRO) no d20 (${naturalD20})! Role o dano com o botão ⚡ Kokusen (1,5×)!`);
  }

  if (profile.consumesGolpeComAura) {
    triggerActionNotice(`Golpe com Aura pronto: se acertar, alvo faz TR contra CD ${spellSaveDC.value + profile.imbuedCdBonus}!`);
  }

  if (dirty) emitSheetUpdateDebounced();
};

const consumePostDamageBuffs = (profile: {
  consumesCanalizar: boolean;
  consumesCanalizarEr: boolean;
  consumesAbsorcao: boolean;
  consumesGolpeComAura: boolean;
  specWep?: {
    consumesInconsequente: boolean;
    consumesAtaqueConcentrado: boolean;
    consumesAtaqueFurtivo: boolean;
    consumesAjuste: boolean;
  };
}) => {
  let dirty = false;
  if (profile.consumesCanalizar) {
    aptitudeRuntime.value.canalizarPeSpent = 0;
    dirty = true;
  }
  if (profile.consumesCanalizarEr) {
    aptitudeRuntime.value.canalizarEnergiaReversaPerSpent = 0;
    dirty = true;
  }
  if (profile.consumesAbsorcao) {
    aptitudeRuntime.value.absorcaoElementalElement = undefined;
    dirty = true;
  }
  if (profile.consumesGolpeComAura) {
    aptitudeRuntime.value.golpeComAuraArmed = false;
    dirty = true;
  }
  if (profile.specWep?.consumesInconsequente) {
    specRuntime.value.ataqueInconsequenteActive = false;
    dirty = true;
  }
  if (profile.specWep?.consumesAtaqueConcentrado) {
    specRuntime.value.ataqueConcentradoActive = false;
    dirty = true;
  }
  if (profile.specWep?.consumesAtaqueFurtivo) {
    specRuntime.value.ataqueFurtivoActive = false;
    dirty = true;
  }
  if (profile.specWep?.consumesAjuste) {
    specRuntime.value.ajusteActive = false;
    dirty = true;
  }
  if (dirty) emitSheetUpdateDebounced();
};

const rollAttack = (bonus: number, critStr: string = '20', label: string) => {
  const entry = diceRollerAttack(bonus, critStr, label);
  handleAttackRollOutcome(entry, {
    kokusenMargin: null,
    consumesGolpeComAura: false,
    imbuedCdBonus: 0
  });
};

const rollUnarmedAttack = () => {
  const profile = unarmedProfile.value;
  const entry = diceRollerAttack(unarmedAttackBonus.value, profile.effectiveCritical, 'Golpe Desarmado', {
    advantageMode: profile.advantageMode,
    extraAttackDice: profile.extraAttackDice
  });
  handleAttackRollOutcome(entry, profile);
};

const rollUnarmedDamage = (isCritRoll: boolean = false, isKokusenRoll: boolean = false) => {
  const profile = unarmedProfile.value;
  const diceExpr = getWeaponDamageDiceFormula(unarmedWeaponStub.value);
  const entry = diceRollerDamage(
    diceExpr,
    unarmedDamageBonus.value,
    profile.damageTypeNote,
    'Golpe Desarmado',
    isCritRoll,
    { isKokusen: isKokusenRoll, extraCritDiceCount: profile.extraCritDiceCount }
  );
  pushLogEntry(entry);
  consumePostDamageBuffs(profile);
};

const rollWeaponAttack = (weapon: Weapon) => {
  const profile = getWeaponProfile(weapon);
  const bonus = getWeaponAttackBonus(weapon);
  const entry = diceRollerAttack(bonus, profile.effectiveCritical, weapon.name, {
    advantageMode: profile.advantageMode,
    extraAttackDice: profile.extraAttackDice
  });
  handleAttackRollOutcome(entry, profile);
};

const rollWeaponDamage = (weapon: Weapon, isCritRoll: boolean = false, isKokusenRoll: boolean = false) => {
  const profile = getWeaponProfile(weapon);
  const bonus = getWeaponDamageBonus(weapon);
  const diceExpr = getWeaponDamageDiceFormula(weapon);
  const entry = diceRollerDamage(
    diceExpr,
    bonus,
    profile.damageTypeNote,
    weapon.name,
    isCritRoll,
    { isKokusen: isKokusenRoll, extraCritDiceCount: profile.extraCritDiceCount }
  );
  pushLogEntry(entry);
  consumePostDamageBuffs(profile);
};

// Inventário computado e ações interativas na Ficha
const physicalWeapons = computed(() => localWeapons.value.filter(isPhysicalWeapon));
const usedSpaces = computed(() => calculateUsedSpaces(localWeapons.value, localInventory.value));
const carryLimit = computed(() =>
  calculateCarryLimit(
    effectiveAttributes.value.forca,
    (props.sheet.inventoryCapacityBonus || 0) + specRuntimeProfile.value.inventoryCapacityBonus
  )
);
const overloadState = computed(() => getOverloadState(usedSpaces.value, carryLimit.value));
const equippedEffects = computed(() =>
  calculateEquippedEffects(localInventory.value, {
    ignoreShieldDexPenalty: talentRuntimeAuto.value.vitalsBonuses.ignoreShieldDexPenalty
  })
);
const gradeBudget = computed(
  () => GRADE_EQUIPMENT_BUDGET[props.sheet.progression.grade] || GRADE_EQUIPMENT_BUDGET['Quarto Grau']
);
const totalInventoryCount = computed(() => physicalWeapons.value.length + localInventory.value.length);

const showQuickInvAdd = ref(false);
const quickInvSearch = ref('');
const quickInvFilter = ref<'todos' | 'uniforme' | 'escudo' | 'kit' | 'acessorio' | 'farmaco' | 'mistura' | 'talisma' | 'espiritual' | 'arma'>('todos');
const quickCustomItem = ref<{
  name: string;
  category: InventoryItemCategory;
  quantity: number;
  spaces: number;
  cost: number;
  summary: string;
}>({
  name: '',
  category: 'outro',
  quantity: 1,
  spaces: 1,
  cost: 0,
  summary: ''
});

const quickCatalogEntries = computed(() => {
  const q = quickInvSearch.value.trim().toLowerCase();
  const entries: {
    key: string;
    name: string;
    category: InventoryItemCategory | 'arma';
    spaces: number;
    cost: number;
    summary: string;
    onAdd: () => void;
  }[] = [];

  const cat = quickInvFilter.value;
  if (cat === 'todos' || cat === 'uniforme') {
    for (const u of UNIFORM_CATALOG) {
      entries.push({
        key: `sv-u-${u.id}`,
        name: u.nome,
        category: 'uniforme',
        spaces: u.espacos,
        cost: u.custo,
        summary: u.resumo,
        onAdd: () => {
          localInventory.value.push({
            id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            catalogId: u.id,
            name: u.nome,
            category: 'uniforme',
            quantity: 1,
            spaces: u.espacos,
            cost: u.custo,
            equipped: true,
            summary: u.resumo,
            defenseBonus: u.bonusDefesa,
            dexPenalty: u.penalidade
          });
          emitSheetUpdateDebounced();
        }
      });
    }
  }
  if (cat === 'todos' || cat === 'escudo') {
    for (const s of SHIELD_CATALOG) {
      entries.push({
        key: `sv-s-${s.id}`,
        name: s.nome,
        category: 'escudo',
        spaces: s.espacos,
        cost: s.custo,
        summary: `${s.resumo} (Dano ${s.dano})`,
        onAdd: () => {
          localInventory.value.push({
            id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            catalogId: s.id,
            name: s.nome,
            category: 'escudo',
            quantity: 1,
            spaces: s.espacos,
            cost: s.custo,
            equipped: true,
            summary: `${s.resumo} (Dano ${s.dano})`,
            rdBonus: s.rd,
            dexPenalty: s.penalidade
          });
          emitSheetUpdateDebounced();
        }
      });
    }
  }
  if (cat === 'todos' || cat === 'kit') {
    for (const k of TOOLKIT_CATALOG) {
      entries.push({
        key: `sv-k-${k.id}`,
        name: k.nome,
        category: 'kit',
        spaces: k.espacos,
        cost: k.custo,
        summary: `Cria: ${k.cria.join(', ')}. ${k.limites}`,
        onAdd: () => {
          localInventory.value.push({
            id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            catalogId: k.id,
            name: k.nome,
            category: 'kit',
            quantity: 1,
            spaces: k.espacos,
            cost: k.custo,
            equipped: false,
            summary: `Cria: ${k.cria.join(', ')}. ${k.limites}`
          });
          emitSheetUpdateDebounced();
        }
      });
    }
  }
  for (const sp of SPECIAL_ITEMS_CATALOG) {
    if (cat === 'todos' || cat === sp.categoria) {
      entries.push({
        key: `sv-sp-${sp.id}`,
        name: sp.nome,
        category: sp.categoria,
        spaces: sp.espacos,
        cost: sp.custo,
        summary: sp.efeito,
        onAdd: () => {
          const existing = localInventory.value.find(
            (e) => e.catalogId === sp.id && sp.categoria !== 'acessorio'
          );
          if (existing) {
            existing.quantity = (Number(existing.quantity) || 1) + 1;
          } else {
            localInventory.value.push({
              id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              catalogId: sp.id,
              name: sp.nome,
              category: sp.categoria,
              quantity: 1,
              spaces: sp.espacos,
              cost: sp.custo,
              equipped: sp.categoria === 'acessorio',
              summary: sp.efeito,
              maxHpBonus: sp.maxHpBonus,
              cdBonus: sp.cdBonus
            });
          }
          emitSheetUpdateDebounced();
        }
      });
    }
  }
  if (cat === 'arma') {
    for (const wp of ALL_WEAPON_CATALOG.filter(w => w.tier !== 'desarmado')) {
      entries.push({
        key: `sv-w-${wp.catalogId}`,
        name: wp.name,
        category: 'arma',
        spaces: wp.spaces,
        cost: wp.cost,
        summary: `${wp.damageDice} (${wp.damageType}) · Crítico ${wp.critical} · ${wp.range}`,
        onAdd: () => {
          const weaponFields = { ...wp } as Partial<typeof wp>;
          delete weaponFields.weaponKind;
          delete weaponFields.tier;
          localWeapons.value.push({
            id: `wp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            ...JSON.parse(JSON.stringify(weaponFields)),
            quantity: 1,
            equipped: true
          });
          emitSheetUpdateDebounced();
        }
      });
    }
  }

  if (!q) return entries;
  return entries.filter(
    (e) =>
      e.name.toLowerCase().includes(q) ||
      e.summary.toLowerCase().includes(q) ||
      INVENTORY_CATEGORY_LABELS[e.category].toLowerCase().includes(q)
  );
});

const alterWeaponQuantity = (wp: Weapon, delta: number) => {
  wp.quantity = Math.max(1, (Number(wp.quantity ?? 1) || 1) + delta);
  emitSheetUpdateDebounced();
};

const toggleWeaponEquipped = (wp: Weapon) => {
  wp.equipped = wp.equipped === false;
  emitSheetUpdateDebounced();
};

const removeSheetWeapon = (id: string) => {
  localWeapons.value = localWeapons.value.filter(w => w.id !== id);
  emitSheetUpdateDebounced();
};

const alterItemQuantity = (item: InventoryItem, delta: number) => {
  const next = (Number(item.quantity) || 1) + delta;
  if (next <= 0) {
    localInventory.value = localInventory.value.filter(i => i.id !== item.id);
  } else {
    item.quantity = next;
  }
  emitSheetUpdateDebounced();
};

const toggleItemEquipped = (item: InventoryItem) => {
  item.equipped = item.equipped === false;
  emitSheetUpdateDebounced();
};

const removeSheetInventoryItem = (id: string) => {
  localInventory.value = localInventory.value.filter(i => i.id !== id);
  emitSheetUpdateDebounced();
};

const addQuickCustomItem = () => {
  if (!quickCustomItem.value.name.trim()) return;
  localInventory.value.push({
    id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: quickCustomItem.value.name.trim(),
    category: quickCustomItem.value.category,
    quantity: Math.max(1, Number(quickCustomItem.value.quantity) || 1),
    spaces: Math.max(0, Number(quickCustomItem.value.spaces) || 0),
    cost: Math.max(0, Number(quickCustomItem.value.cost) || 0),
    equipped: quickCustomItem.value.category === 'acessorio' || quickCustomItem.value.category === 'uniforme' || quickCustomItem.value.category === 'escudo',
    summary: quickCustomItem.value.summary.trim()
  });
  quickCustomItem.value = { name: '', category: 'outro', quantity: 1, spaces: 1, cost: 0, summary: '' };
  emitSheetUpdateDebounced();
};

type DebouncedFn<T extends (...args: any[]) => void> = T & { cancel: () => boolean };

function debounce<T extends (...args: any[]) => void>(fn: T, ms: number): DebouncedFn<T> {
  let t: ReturnType<typeof setTimeout> | null = null;
  const wrapped = ((...args: Parameters<T>) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => {
      t = null;
      fn(...args);
    }, ms);
  }) as DebouncedFn<T>;
  wrapped.cancel = () => {
    if (t) {
      clearTimeout(t);
      t = null;
      return true;
    }
    return false;
  };
  return wrapped;
}

const emitSheetUpdateDebounced = debounce(() => {
  const prevEquip = calculateEquippedEffects(props.sheet.inventory || [], {
    ignoreShieldDexPenalty: talentBaselineAuto.value.vitalsBonuses.ignoreShieldDexPenalty
  });
  const prevUsed = calculateUsedSpaces(props.sheet.weapons || [], props.sheet.inventory || []);
  const prevOverload = getOverloadState(
    prevUsed,
    calculateCarryLimit(props.sheet.attributes.forca, props.sheet.inventoryCapacityBonus || 0)
  );

  const nextEquip = equippedEffects.value;
  const nextOverload = overloadState.value;

  const prevHasAuraMacica =
    !props.sheet.build.isRestricted &&
    (props.sheet.selectedAptitudes || []).some(a => a.aptitudeId === 'aura-macica');
  const prevAuraMacica = prevHasAuraMacica ? (Number(props.sheet.aptitudes?.aura) || 0) : 0;
  const nextAuraMacica = prevHasAuraMacica ? (Number(aptitudes.value.aura) || 0) : 0;

  const talentDefDelta =
    talentRuntimeAuto.value.vitalsBonuses.defenseBonus -
    talentBaselineAuto.value.vitalsBonuses.defenseBonus;
  const talentRdDelta =
    talentRuntimeAuto.value.vitalsBonuses.shieldExtraRdBonus -
    talentBaselineAuto.value.vitalsBonuses.shieldExtraRdBonus;

  const updatedMaxHp = Math.max(
    1,
    props.sheet.status.maxHp + (nextEquip.maxHpBonus - prevEquip.maxHpBonus)
  );
  const updatedDefense = Math.max(
    0,
    props.sheet.status.defense +
      (nextEquip.defenseBonus - prevEquip.defenseBonus) +
      (nextOverload.defensePenalty - prevOverload.defensePenalty) +
      (nextAuraMacica - prevAuraMacica) +
      talentDefDelta
  );
  const updatedMovement = Math.max(
    0,
    props.sheet.status.movement + (nextOverload.movementPenalty - prevOverload.movementPenalty)
  );
  const updatedRd = Math.max(
    0,
    props.sheet.status.damageReduction + (nextEquip.rdBonus - prevEquip.rdBonus) + talentRdDelta
  );

  emit('update-sheet', {
    ...props.sheet,
    progression: {
      ...props.sheet.progression,
      experience: localExperience.value
    },
    aptitudes: { ...aptitudes.value },
    selectedAptitudes: localSelectedAptitudes.value,
    techniques: localTechniques.value,
    aptitudeRuntime: { ...aptitudeRuntime.value },
    specRuntime: { ...specRuntime.value },
    weapons: localWeapons.value,
    inventory: localInventory.value,
    status: {
      ...props.sheet.status,
      currentHp: Math.min(currentHp.value, updatedMaxHp),
      maxHp: updatedMaxHp,
      tempHp: tempHp.value,
      soulIntegrity: updatedMaxHp,
      currentPe: currentPe.value,
      defense: updatedDefense,
      movement: updatedMovement,
      damageReduction: updatedRd
    }
  });
}, 400);

// Experiência (XP) & Evolução de Nível
const xpProgress = computed(() =>
  getExperienceProgress(props.sheet.progression.level, localExperience.value)
);

const setXpFeedback = (msg: string) => {
  xpFeedback.value = msg;
  setTimeout(() => {
    if (xpFeedback.value === msg) xpFeedback.value = null;
  }, 5500);
};

const applyXpAmount = async (rawAmount: number) => {
  xpError.value = null;
  xpFeedback.value = null;

  const parsed = Number(rawAmount);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed === 0) {
    xpError.value = 'Informe um número inteiro de XP maior que zero.';
    return;
  }
  if (Math.abs(parsed) > MAX_EXPERIENCE) {
    xpError.value = `A quantidade máxima por operação é ${formatXp(MAX_EXPERIENCE)} XP.`;
    return;
  }
  if (parsed < 0 && localExperience.value <= 0) {
    xpError.value = 'O personagem já está com 0 XP.';
    return;
  }

  const prevLevel = props.sheet.progression.level;
  const prevBt = props.sheet.progression.trainingBonus;
  const prevGrade = props.sheet.progression.grade;
  const pendingHp = currentHp.value;
  const pendingTempHp = tempHp.value;
  const pendingPe = currentPe.value;
  const hadPendingDebounce = emitSheetUpdateDebounced.cancel();

  isUpdatingXp.value = true;
  try {
    let nextXp = Math.max(0, Math.min(MAX_EXPERIENCE, localExperience.value + parsed));
    let canLevelUp = false;
    let eligibleLevel = prevLevel;

    if (props.saveXp) {
      const result = await props.saveXp({ amount: parsed });
      if (!result) {
        xpError.value = props.saveError || 'Não foi possível salvar o XP no servidor.';
        if (hadPendingDebounce) emitSheetUpdateDebounced();
        return;
      }
      nextXp = result.currentXp;
      canLevelUp = result.canLevelUp;
      eligibleLevel = result.eligibleLevel;
    } else {
      localExperience.value = nextXp;
      const summary = getExperienceProgress(prevLevel, nextXp);
      canLevelUp = summary.canLevelUp;
      eligibleLevel = summary.eligibleLevel;
      emit('update-sheet', {
        ...props.sheet,
        progression: {
          ...props.sheet.progression,
          experience: nextXp
        }
      });
    }

    localExperience.value = nextXp;
    xpInput.value = '';

    if (hadPendingDebounce) {
      currentHp.value = pendingHp;
      tempHp.value = pendingTempHp;
      currentPe.value = pendingPe;
      emitSheetUpdateDebounced();
    }

    if (parsed > 0) {
      setXpFeedback(`+${formatXp(parsed)} XP salvos! Total atual: ${formatXp(nextXp)} XP.`);
      if (canLevelUp && eligibleLevel > prevLevel) {
        levelUpAlert.value = {
          fromLevel: prevLevel,
          toLevel: eligibleLevel,
          currentXp: nextXp,
          requiredXp: getXpForLevel(eligibleLevel),
          addedAmount: parsed,
          fromBt: prevBt,
          toBt: calculateTrainingBonus(eligibleLevel),
          fromGrade: prevGrade,
          toGrade: calculateGrade(eligibleLevel)
        };
      }
    } else {
      setXpFeedback(`${formatXp(Math.abs(parsed))} XP removidos. Total atual: ${formatXp(nextXp)} XP.`);
      if (levelUpAlert.value && eligibleLevel <= prevLevel) {
        levelUpAlert.value = null;
      }
    }
  } finally {
    isUpdatingXp.value = false;
  }
};

const handleAddXpSubmit = () => {
  const amount = Math.floor(Number(xpInput.value));
  if (!Number.isFinite(amount) || amount <= 0) {
    xpError.value = 'Digite quantos pontos de XP deseja adicionar (ex: 500).';
    return;
  }
  applyXpAmount(amount);
};

const handleRemoveXpSubmit = () => {
  const amount = Math.floor(Number(xpInput.value));
  if (!Number.isFinite(amount) || amount <= 0) {
    xpError.value = 'Digite quantos pontos de XP deseja remover.';
    return;
  }
  applyXpAmount(-amount);
};

const handleLevelUp = (targetLevel: number) => {
  xpError.value = null;
  const currentLevel = props.sheet.progression.level;
  const nextLevel = clampLevel(targetLevel);
  if (nextLevel <= currentLevel || nextLevel > MAX_LEVEL) return;

  emitSheetUpdateDebounced.cancel();

  const nextTrainingBonus = calculateTrainingBonus(nextLevel);
  const nextGrade = calculateGrade(nextLevel);
  const minXpForLevel = getXpForLevel(nextLevel);
  const previousXp = localExperience.value;
  // Ao subir de nível, o XP é atualizado automaticamente para o mínimo do nível correspondente
  const nextExperience = Math.max(previousXp, minXpForLevel);
  const xpWasSynced = nextExperience > previousXp;

  const nextTalentAuto = computeTalentAutomation({
    level: nextLevel,
    grade: nextGrade,
    specializationId: effectiveSpecId.value,
    specializationName: props.sheet.build.specialization || '',
    isRestricted: props.sheet.build.isRestricted,
    baseAttributes: props.sheet.attributes,
    baseSkills: props.sheet.skills || [],
    baseSavingThrows: props.sheet.savingThrows,
    baseAptitudes: aptitudes.value,
    selectedTalents: props.sheet.talents || [],
    weapons: localWeapons.value,
    inventory: localInventory.value
  });

  const nextSpecProfile = resolveSpecializationProfile(
    {
      level: nextLevel,
      trainingBonus: nextTrainingBonus,
      specializationId: effectiveSpecId.value,
      isRestricted: props.sheet.build.isRestricted,
      attributes: { ...nextTalentAuto.effectiveAttributes },
      selectedAbilities: props.sheet.specializationAbilities || [],
      choices: props.sheet.specializationChoices,
      weapons: localWeapons.value,
      inventory: localInventory.value,
      skills: nextTalentAuto.effectiveSkills
    },
    {}
  );

  const eff = nextSpecProfile.effectiveAttributes;
  const effModFor = calculateModifier(eff.forca);
  const effModDes = calculateModifier(eff.destreza);
  const effModCon = calculateModifier(eff.constituicao);

  const base = calculateVitals(
    nextLevel,
    effectiveSpecId.value,
    eff.forca,
    eff.destreza,
    eff.constituicao,
    eff.inteligencia,
    eff.sabedoria,
    eff.presenca,
    props.sheet.build.isRestricted
  );

  let hpSwapDelta = 0;
  if (nextSpecProfile.swapConForHpAttr) {
    const altMod = calculateModifier(eff[nextSpecProfile.swapConForHpAttr]);
    const cappedAlt =
      nextSpecProfile.hpAttrCap !== null ? Math.min(nextSpecProfile.hpAttrCap, altMod) : altMod;
    hpSwapDelta = nextLevel * (cappedAlt - effModCon);
  }

  const hasAuraMacica =
    !props.sheet.build.isRestricted &&
    localSelectedAptitudes.value.some(a => a.aptitudeId === 'aura-macica');
  const hasRaioNegro =
    !props.sheet.build.isRestricted &&
    localSelectedAptitudes.value.some(a => a.aptitudeId === 'raio-negro');
  const nextAuraLevel = Math.min(
    5,
    (Number(aptitudes.value.aura) || 0) +
      (nextSpecProfile.aptitudeLevelBonuses.aura || 0) +
      (nextTalentAuto.aptitudeBonuses.aura || 0)
  );
  const auraMacicaBonus = hasAuraMacica ? nextAuraLevel : 0;
  const raioNegroPeBonus = hasRaioNegro ? nextLevel : 0;
  const equipBonus = calculateEquippedEffects(localInventory.value, {
    ignoreShieldDexPenalty: nextTalentAuto.vitalsBonuses.ignoreShieldDexPenalty
  });
  const overload = overloadState.value;
  const defSwapDelta = nextSpecProfile.defense.useForInDefense ? effModFor - effModDes : 0;

  const nextMaxHp = Math.max(
    1,
    base.maxHp +
      nextTalentAuto.vitalsBonuses.maxHpBonus +
      equipBonus.maxHpBonus +
      nextSpecProfile.maxHpDelta +
      hpSwapDelta
  );
  const nextMaxPe = Math.max(0, base.maxPe + raioNegroPeBonus + nextSpecProfile.maxPeDelta);
  const nextDefense = Math.max(
    0,
    base.defense +
      equipBonus.defenseBonus +
      overload.defensePenalty +
      auraMacicaBonus +
      defSwapDelta +
      nextSpecProfile.defense.defenseBonus +
      nextTalentAuto.vitalsBonuses.defenseBonus
  );
  const nextMovement = Math.max(
    0,
    base.movement +
      nextTalentAuto.vitalsBonuses.movementBonus +
      overload.movementPenalty +
      nextSpecProfile.movementDelta
  );
  const nextRd = Math.max(
    0,
    base.damageReduction +
      equipBonus.rdBonus +
      nextTalentAuto.vitalsBonuses.shieldExtraRdBonus +
      nextSpecProfile.defense.generalRd
  );
  const nextInitiative =
    base.initiative +
    nextTalentAuto.vitalsBonuses.initiativeBonus +
    nextSpecProfile.initiativeDelta;

  const percepcaoSkill = (props.sheet.skills || []).find(s => s.name === 'Percepção');
  const percepcaoState = percepcaoSkill
    ? nextTalentAuto.getSkillState(percepcaoSkill.name, percepcaoSkill.training)
    : null;
  const percepcaoBonus = percepcaoSkill && percepcaoState
    ? calculateSkillBonus(
        eff.sabedoria,
        percepcaoState.effectiveTraining,
        nextTrainingBonus,
        (percepcaoSkill.otherBonus || 0) +
          percepcaoState.autoBonus +
          (nextSpecProfile.skillBonuses['Percepção'] || 0) +
          nextSpecProfile.allSkillBonus
      )
    : calculateModifier(eff.sabedoria);
  const nextAttention =
    10 +
    percepcaoBonus +
    nextTalentAuto.vitalsBonuses.attentionBonus +
    nextSpecProfile.attentionDelta;

  const hpGain = nextMaxHp - props.sheet.status.maxHp;
  const peGain = nextMaxPe - props.sheet.status.maxPe;
  const nextCurrentHp = Math.max(0, Math.min(nextMaxHp, currentHp.value + hpGain));
  const nextCurrentPe = Math.max(0, Math.min(nextMaxPe, currentPe.value + peGain));

  localExperience.value = nextExperience;
  currentHp.value = nextCurrentHp;
  currentPe.value = nextCurrentPe;
  levelUpAlert.value = null;

  emit('update-sheet', {
    ...props.sheet,
    progression: {
      level: nextLevel,
      grade: nextGrade,
      experience: nextExperience,
      trainingBonus: nextTrainingBonus
    },
    aptitudes: { ...aptitudes.value },
    selectedAptitudes: localSelectedAptitudes.value,
    techniques: localTechniques.value,
    aptitudeRuntime: { ...aptitudeRuntime.value },
    specRuntime: { ...specRuntime.value },
    weapons: localWeapons.value,
    inventory: localInventory.value,
    status: {
      ...props.sheet.status,
      currentHp: nextCurrentHp,
      maxHp: nextMaxHp,
      tempHp: tempHp.value,
      currentPe: nextCurrentPe,
      maxPe: nextMaxPe,
      defense: nextDefense,
      movement: nextMovement,
      damageReduction: nextRd,
      soulIntegrity: nextMaxHp,
      initiative: nextInitiative,
      attention: nextAttention
    }
  });

  if (xpWasSynced) {
    setXpFeedback(
      `Personagem avançou para o Nível ${nextLevel}! XP atualizado automaticamente para ${formatXp(nextExperience)} XP.`
    );
  } else {
    setXpFeedback(
      `Personagem avançou para o Nível ${nextLevel}! (${formatXp(nextExperience)} XP acumulados).`
    );
  }
};

// Impressão da Ficha (ativa CSS dedicado via body.sheet-print-mode e chama window.print)
const isPrintMode = ref(false);
const printBlockedHint = ref(false);
let savedDocumentTitle = '';
let savedScrollY = 0;
let printHintTimer: ReturnType<typeof setTimeout> | null = null;
let activeAfterPrint: (() => void) | null = null;

const clearPendingPrintHooks = () => {
  if (printHintTimer !== null) {
    clearTimeout(printHintTimer);
    printHintTimer = null;
  }
  if (activeAfterPrint) {
    window.removeEventListener('afterprint', activeAfterPrint);
    activeAfterPrint = null;
  }
};

const PRINT_ATTR_META: { attr: AttributeName; abbr: string; label: string }[] = [
  { attr: 'forca', abbr: 'FOR', label: 'Força' },
  { attr: 'destreza', abbr: 'DES', label: 'Destreza' },
  { attr: 'constituicao', abbr: 'CON', label: 'Constituição' },
  { attr: 'inteligencia', abbr: 'INT', label: 'Inteligência' },
  { attr: 'sabedoria', abbr: 'SAB', label: 'Sabedoria' },
  { attr: 'presenca', abbr: 'PRE', label: 'Presença' }
];

const PRINT_ATTR_ABBR: Record<AttributeName, string> = {
  forca: 'FOR',
  destreza: 'DES',
  constituicao: 'CON',
  inteligencia: 'INT',
  sabedoria: 'SAB',
  presenca: 'PRE'
};

const formatDamageExpr = (dice: string, bonus: number) => {
  if (!bonus) return dice;
  return bonus > 0 ? `${dice} + ${bonus}` : `${dice} - ${Math.abs(bonus)}`;
};

const printSummary = computed<PrintSheetSummary | null>(() => {
  if (!isPrintMode.value) return null;

  const attacks = [
    {
      id: 'unarmed-print',
      name: 'Ataque Desarmado',
      category: 'Desarmado',
      attackBonus: unarmedAttackBonus.value,
      damageFormula: formatDamageExpr(
        unarmedProfile.value.extraDice.length > 0
          ? `${unarmedProfile.value.effectiveDamageDice} + ${unarmedProfile.value.extraDice.join(' + ')}`
          : unarmedProfile.value.effectiveDamageDice,
        unarmedDamageBonus.value
      ),
      damageType: unarmedWeaponStub.value.damageType || 'Impacto',
      critical: unarmedProfile.value.effectiveCritical || '20/x2',
      range: unarmedWeaponStub.value.range || '1,5m',
      properties: unarmedWeaponStub.value.properties
    },
    ...localWeapons.value.map(w => {
      const prof = getWeaponProfile(w);
      return {
        id: w.id,
        name: w.name,
        category: w.category,
        attackBonus: getWeaponAttackBonus(w),
        damageFormula: formatDamageExpr(
          getWeaponDamageDiceFormula(w).replace(/\+/g, ' + '),
          getWeaponDamageBonus(w)
        ),
        damageType: w.damageType,
        critical: prof.effectiveCritical || w.critical,
        range: getWeaponRange(w),
        properties: w.properties,
        equipped: w.equipped
      };
    })
  ];

  const techniques = localTechniques.value.map(tech => {
    const prof = getTechniqueProfile(tech);
    let damageText = '';
    if (tech.damageDice) {
      const dicePart = prof.extraDice.length > 0
        ? `${tech.damageDice} + ${prof.extraDice.join(' + ')}`
        : tech.damageDice;
      damageText = formatDamageExpr(dicePart, prof.flatDamageDelta);
      if (prof.effectiveDamageType || tech.damageType) {
        damageText += ` (${prof.effectiveDamageType || tech.damageType})`;
      }
    }
    return {
      id: tech.id,
      name: tech.name,
      actionType: tech.actionType,
      peCost: prof.effectivePeCost,
      range: tech.range,
      spellLevel: tech.spellLevel,
      damageText,
      dcDelta: prof.dcDelta,
      description: tech.description
    };
  });

  const overloadLabel =
    overloadState.value.status === 'excedido'
      ? 'Limite excedido'
      : overloadState.value.status === 'sobrecarga'
        ? 'Sobrecarga'
        : 'Normal';

  return {
    currentHp: currentHp.value,
    tempHp: tempHp.value,
    currentPe: currentPe.value,
    xpProgress: xpProgress.value,
    effectiveAttributes: effectiveAttributes.value,
    defense: totalDisplayDefense.value,
    movement: totalDisplayMovement.value,
    attention: totalDisplayAttention.value,
    initiative: totalDisplayInitiative.value,
    damageReduction: totalDisplayRd.value,
    spellSaveDC: spellSaveDC.value,
    rdNotes: [
      ...defensiveSummary.value.notes,
      ...specRuntimeProfile.value.defense.rdNotes,
      ...(talentRuntimeAuto.value.vitalsBonuses.soulRdBonus > 0
        ? [`Alma: RD ${talentRuntimeAuto.value.vitalsBonuses.soulRdBonus}`]
        : [])
    ],
    savingThrows: PRINT_ATTR_META.map(m => ({
      attr: m.attr,
      abbr: m.abbr,
      label: m.label,
      trained: isSavingThrowTrained(m.attr),
      bonus: getSavingThrowBonus(m.attr)
    })),
    skills: (props.sheet.skills || []).map(sk => ({
      id: sk.id,
      name: sk.name,
      attrAbbr: PRINT_ATTR_ABBR[sk.attribute] || 'FOR',
      training: getSkillEffectiveState(sk).effectiveTraining,
      bonus: getSkillBonus(sk)
    })),
    attacks,
    aptitudes: effectiveAptitudes.value,
    selectedAptitudes: localSelectedAptitudes.value,
    specializationAbilities: props.sheet.specializationAbilities || [],
    talents: props.sheet.talents || [],
    techniques,
    bindingVows: props.sheet.bindingVows || [],
    inventory: localInventory.value,
    usedSpaces: usedSpaces.value,
    carryLimit: carryLimit.value,
    overloadLabel
  };
});

const closePrintMode = () => {
  clearPendingPrintHooks();
  if (!isPrintMode.value) return;
  isPrintMode.value = false;
  printBlockedHint.value = false;
  document.documentElement.classList.remove('sheet-print-mode');
  document.body.classList.remove('sheet-print-mode');
  if (savedDocumentTitle) {
    document.title = savedDocumentTitle;
    savedDocumentTitle = '';
  }
  window.scrollTo({ top: savedScrollY });
};

const triggerBrowserPrint = () => {
  clearPendingPrintHooks();
  printBlockedHint.value = false;
  const startedAt = Date.now();
  const onAfterPrint = () => {
    clearPendingPrintHooks();
    // Se a janela de impressão ficou aberta, restaura automaticamente ao fechar
    if (Date.now() - startedAt > 200) {
      closePrintMode();
    } else {
      printBlockedHint.value = true;
    }
  };
  activeAfterPrint = onAfterPrint;
  window.addEventListener('afterprint', onAfterPrint, { once: true });

  try {
    window.print();
  } catch {
    clearPendingPrintHooks();
    printBlockedHint.value = true;
    return;
  }

  // Fallback se o navegador/iframe suprimir window.print sem disparar afterprint
  printHintTimer = setTimeout(() => {
    printHintTimer = null;
    if (isPrintMode.value && Date.now() - startedAt >= 400) {
      printBlockedHint.value = true;
    }
  }, 600);
};

const handlePrintSheet = async () => {
  if (isPrintMode.value) {
    triggerBrowserPrint();
    return;
  }
  savedScrollY = window.scrollY;
  savedDocumentTitle = document.title;
  const safeName = (props.sheet.personal.name || 'Personagem').trim();
  document.title = `${safeName} - Ficha FM`;

  // Aplica a classe de impressão e monta a folha formatada antes de abrir o diálogo
  document.documentElement.classList.add('sheet-print-mode');
  document.body.classList.add('sheet-print-mode');
  isPrintMode.value = true;
  printBlockedHint.value = false;

  await nextTick();
  window.scrollTo({ top: 0 });
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (isPrintMode.value) {
        triggerBrowserPrint();
      }
    });
  });
};

onUnmounted(() => {
  clearPendingPrintHooks();
  document.documentElement.classList.remove('sheet-print-mode');
  document.body.classList.remove('sheet-print-mode');
  if (savedDocumentTitle) {
    document.title = savedDocumentTitle;
    savedDocumentTitle = '';
  }
});


</script>

<template>
  <div class="sheet-container">
    <!-- Top Action Bar -->
    <div class="sheet-top-bar">
      <button type="button" class="btn-sheet-nav" @click="emit('back')">← Minhas Fichas</button>
      <div class="sheet-top-right">
        <span v-if="isSaving" class="saving-indicator">Salvando…</span>
        <button type="button" class="btn-sheet-dice" @click="toggleCustomRoller(true)">
          <svg class="d20-mini-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
            <polyline points="3 8.5 12 13 21 8.5" />
            <polyline points="3 15.5 12 13 21 15.5" />
          </svg>
          Rolador &amp; Histórico
        </button>
        <button
          type="button"
          class="btn-sheet-print"
          :disabled="isSaving"
          title="Imprimir ficha"
          aria-label="Imprimir ficha"
          @click="handlePrintSheet"
        >
          <svg class="printer-mini-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="6 9 6 2 18 2 18 9" />
            <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
            <rect x="6" y="14" width="12" height="8" />
          </svg>
          Imprimir
        </button>
        <button type="button" class="btn-sheet-edit" :disabled="isSaving" @click="emit('edit', sheet)">✎ Editar Ficha</button>
      </div>
    </div>

    <!-- Character Header Hero -->
    <header class="sheet-hero-card">
      <div class="hero-left">
        <div class="avatar-box">
          <img 
            v-if="sheet.personal.avatarUrl" 
            :src="sheet.personal.avatarUrl" 
            :alt="sheet.personal.name"
            class="avatar-img"
            referrerpolicy="no-referrer"
          />
          <div v-else class="avatar-placeholder">
            <span>{{ sheet.personal.name.slice(0, 2).toUpperCase() }}</span>
          </div>
        </div>

        <div class="hero-info">
          <h1 class="char-title">{{ sheet.personal.name }}</h1>
          <div class="char-tags">
            <span class="tag-grade">{{ sheet.progression.grade }}</span>
            <span class="tag-meta">Nível {{ sheet.progression.level }}</span>
            <span class="tag-meta">·</span>
            <span class="tag-meta">{{ sheet.build.origin }}</span>
            <span class="tag-meta">·</span>
            <span class="tag-meta">{{ sheet.build.specialization }}</span>
          </div>
          <p v-if="sheet.personal.occupation" class="char-occupation">{{ sheet.personal.occupation }}</p>
        </div>
      </div>

      <div class="hero-right-kpis">
        <div class="kpi-box">
          <span class="kpi-label">Treinamento</span>
          <span class="kpi-val">+{{ sheet.progression.trainingBonus }}</span>
        </div>
        <div class="kpi-box">
          <span class="kpi-label">Defesa</span>
          <span class="kpi-val">{{ totalDisplayDefense }}</span>
        </div>
        <div class="kpi-box">
          <span class="kpi-label">Deslocamento</span>
          <span class="kpi-val">{{ totalDisplayMovement }}m</span>
        </div>
        <div class="kpi-box">
          <span class="kpi-label">Atenção</span>
          <span class="kpi-val">{{ totalDisplayAttention }}</span>
        </div>
        <div class="kpi-box">
          <span class="kpi-label">Iniciativa</span>
          <span class="kpi-val">{{ totalDisplayInitiative >= 0 ? `+${totalDisplayInitiative}` : totalDisplayInitiative }}</span>
        </div>
      </div>
    </header>

    <!-- Interactive Dice Roll Output -->
    <div v-if="rollLog.length > 0" class="dice-feed">
      <div 
        v-for="(r, idx) in rollLog" 
        :key="idx" 
        class="dice-feed-item"
        :class="{ crit: r.isCrit }"
      >
        <span class="dice-feed-label">{{ r.label }}:</span>
        <span class="dice-feed-text">{{ r.text }}</span>
        <span v-if="r.isCrit" class="crit-badge">CRÍTICO!</span>
      </div>
    </div>

    <!-- Vitals Controls (PV / PE ou Estamina) -->
    <div class="vitals-dashboard-card">
      <!-- HP Block -->
      <div class="vital-control-block">
        <div class="vital-meta-row">
          <div>
            <span class="vital-title text-red">PONTOS DE VIDA (PV)</span>
            <span class="vital-numbers">
              {{ currentHp }} / {{ sheet.status.maxHp }}
              <span v-if="tempHp > 0" class="temp-hp-pill">+{{ tempHp }} Temp</span>
            </span>
          </div>
          <div class="vital-buttons">
            <button type="button" class="btn-vital-action" @click="alterHp(-5)">-5</button>
            <button type="button" class="btn-vital-action" @click="alterHp(-1)">-1</button>
            <button type="button" class="btn-vital-action" @click="alterHp(1)">+1</button>
            <button type="button" class="btn-vital-action" @click="alterHp(5)">+5</button>
          </div>
        </div>
        <div class="track-bar">
          <div 
            class="fill-bar fill-red" 
            :style="{ width: `${Math.min(100, (currentHp / sheet.status.maxHp) * 100)}%` }"
          ></div>
        </div>
        <div class="temp-hp-row">
          <span class="temp-hp-lbl">PV Temporários: <strong>{{ tempHp }}</strong></span>
          <div class="vital-buttons">
            <button type="button" class="btn-vital-action btn-vital-mini" @click="alterTempHp(-1)">-1</button>
            <button type="button" class="btn-vital-action btn-vital-mini" @click="alterTempHp(1)">+1</button>
            <button type="button" class="btn-vital-action btn-vital-mini" @click="alterTempHp(5)">+5</button>
            <button v-if="tempHp > 0" type="button" class="btn-vital-action btn-vital-mini" @click="resetTempHp">Zerar</button>
          </div>
        </div>
      </div>

      <!-- PE or Estamina Block -->
      <div class="vital-control-block">
        <div class="vital-meta-row">
          <div>
            <span class="vital-title text-blue">
              {{ sheet.build.isRestricted ? 'PONTOS DE ESTAMINA' : 'ENERGIA AMALDIÇOADA (PE)' }}
            </span>
            <span class="vital-numbers">
              {{ currentPe }} / {{ sheet.status.maxPe }}
            </span>
          </div>
          <div class="vital-buttons">
            <button type="button" class="btn-vital-action" @click="alterPe(-1)">-1</button>
            <button type="button" class="btn-vital-action" @click="alterPe(-4)">-4</button>
            <button type="button" class="btn-vital-action" @click="alterPe(1)">+1</button>
            <button type="button" class="btn-vital-action" @click="alterPe(sheet.status.maxPe)">Max</button>
          </div>
        </div>
        <div class="track-bar">
          <div 
            class="fill-bar fill-blue" 
            :style="{ width: `${sheet.status.maxPe > 0 ? Math.min(100, (currentPe / sheet.status.maxPe) * 100) : 0}%` }"
          ></div>
        </div>
        <div v-if="defensiveSummary.notes.length > 0 || specRuntimeProfile.defense.rdNotes.length > 0 || talentRuntimeAuto.vitalsBonuses.soulRdBonus > 0 || totalDisplayRd > 0" class="rd-summary-row">
          <span v-if="totalDisplayRd > 0" class="rd-chip">RD Geral: {{ totalDisplayRd }}</span>
          <span v-if="talentRuntimeAuto.vitalsBonuses.soulRdBonus > 0" class="rd-chip rd-chip-talent">
            ✨ Alma: RD {{ talentRuntimeAuto.vitalsBonuses.soulRdBonus }}
          </span>
          <span v-for="(note, idx) in defensiveSummary.notes" :key="`apt-rd-${idx}`" class="rd-chip rd-chip-apt">
            🛡️ {{ note }}
          </span>
          <span v-for="(note, idx) in specRuntimeProfile.defense.rdNotes" :key="`spec-rd-${idx}`" class="rd-chip rd-chip-spec">
            ⚔️ {{ note }}
          </span>
        </div>
      </div>
    </div>

    <!-- Experience (XP) & Level Progression Card -->
    <section class="xp-dashboard-card" aria-label="Experiência e progressão de nível">
      <div class="xp-card-top">
        <div class="xp-card-heading">
          <span class="vital-title text-xp">EXPERIÊNCIA (XP) · NÍVEL {{ sheet.progression.level }}</span>
          <span class="xp-numbers">
            {{ formatXp(xpProgress.currentXp) }}
            <span v-if="!xpProgress.isMaxLevel" class="xp-numbers-sub">
              / {{ formatXp(xpProgress.nextLevelXp) }} XP
            </span>
            <span v-else class="xp-numbers-sub">XP · Nível Máximo</span>
          </span>
        </div>

        <div class="xp-card-header-actions">
          <button
            v-if="!xpProgress.isMaxLevel"
            type="button"
            class="btn-xp-secondary"
            :disabled="isSaving || isUpdatingXp"
            title="Avança 1 nível e ajusta o XP automaticamente para o mínimo correspondente"
            @click="handleLevelUp(sheet.progression.level + 1)"
          >
            ↑ Subir Nível (+1)
          </button>
          <button type="button" class="btn-xp-secondary" @click="showXpTable = true">
            Tabela de XP
          </button>
        </div>
      </div>

      <div class="track-bar xp-track-bar">
        <div
          class="fill-bar"
          :class="xpProgress.canLevelUp ? 'fill-xp-ready' : 'fill-xp'"
          :style="{ width: `${xpProgress.progressPercent}%` }"
        ></div>
      </div>

      <div class="xp-meta-caption">
        <span v-if="xpProgress.isMaxLevel">
          Nível máximo (20) alcançado · Bônus de Treinamento +{{ sheet.progression.trainingBonus }}.
        </span>
        <span v-else-if="xpProgress.canLevelUp" class="xp-caption-ready">
          XP suficiente para subir até o <strong>Nível {{ xpProgress.eligibleLevel }}</strong>
          <template v-if="xpProgress.surplusXp > 0">
            ({{ formatXp(xpProgress.surplusXp) }} XP excedentes mantidos)
          </template>
          .
        </span>
        <span v-else>
          Faltam <strong>{{ formatXp(xpProgress.missingXp) }} XP</strong> para o Nível {{ xpProgress.nextLevel }}
          <template v-if="xpProgress.trainingBonusIncreases">
            (BT sobe para +{{ xpProgress.nextTrainingBonus }})
          </template>
          <template v-if="xpProgress.gradeChanges">
            · {{ xpProgress.nextGrade }}
          </template>
        </span>
        <span class="xp-caption-range">
          Base do Nível {{ sheet.progression.level }}: {{ formatXp(xpProgress.currentLevelXp) }} XP
        </span>
      </div>

      <!-- Persistent Level-Up Alert Banner -->
      <div v-if="xpProgress.canLevelUp" class="xp-levelup-banner" role="alert">
        <div class="xp-levelup-text">
          <strong>Subida de nível disponível!</strong>
          <span>
            {{ sheet.personal.name }} já atingiu XP suficiente para passar do
            <strong>Nível {{ sheet.progression.level }}</strong> para o
            <strong>Nível {{ xpProgress.eligibleLevel }}</strong>
            ({{ formatXp(xpProgress.currentXp) }} / {{ formatXp(getXpForLevel(xpProgress.eligibleLevel)) }} XP).
            <template v-if="xpProgress.trainingBonusIncreases">
              Bônus de Treinamento: +{{ sheet.progression.trainingBonus }} → +{{ xpProgress.nextTrainingBonus }}.
            </template>
          </span>
        </div>
        <button
          type="button"
          class="btn-xp-levelup"
          :disabled="isSaving || isUpdatingXp"
          @click="handleLevelUp(xpProgress.eligibleLevel)"
        >
          Subir para o Nível {{ xpProgress.eligibleLevel }}
        </button>
      </div>

      <!-- Add XP Controls -->
      <div class="xp-controls-row">
        <form class="xp-add-form" @submit.prevent="handleAddXpSubmit">
          <input
            v-model="xpInput"
            type="number"
            min="1"
            :max="MAX_EXPERIENCE"
            step="1"
            placeholder="Adicionar XP (ex: 500)"
            class="xp-input"
            aria-label="Quantidade de XP para adicionar"
            :disabled="isSaving || isUpdatingXp"
          />
          <button
            type="submit"
            class="btn-xp-add"
            :disabled="isSaving || isUpdatingXp"
          >
            {{ isUpdatingXp ? 'Salvando…' : '+ Adicionar XP' }}
          </button>
          <button
            type="button"
            class="btn-xp-remove"
            title="Remover a quantidade informada de XP"
            :disabled="isSaving || isUpdatingXp || localExperience <= 0"
            @click="handleRemoveXpSubmit"
          >
            −
          </button>
        </form>

        <div class="xp-quick-group" aria-label="Atalhos para adicionar XP">
          <button
            v-for="preset in XP_QUICK_AMOUNTS"
            :key="preset"
            type="button"
            class="btn-vital-action btn-xp-quick"
            :disabled="isSaving || isUpdatingXp"
            @click="applyXpAmount(preset)"
          >
            +{{ formatXp(preset) }}
          </button>
        </div>
      </div>

      <p v-if="xpError" class="xp-status-msg is-error" role="alert">{{ xpError }}</p>
      <p v-else-if="xpFeedback" class="xp-status-msg is-success" role="status">{{ xpFeedback }}</p>
    </section>

    <!-- 6 Attributes Row (#10 & p. 17-18) -->
    <div class="attributes-grid-interactive">
      <div
        v-for="item in PRINT_ATTR_META"
        :key="item.attr"
        class="attr-card-roll"
        :title="`Clique para rolar teste de ${item.label.toUpperCase()} (1d20 + modificador)`"
        @click="rollD20(calculateModifier(effectiveAttributes[item.attr]), `Teste de ${item.label.toUpperCase()}`, 'atributo')"
      >
        <div class="attr-header-row">
          <span class="attr-abbr">{{ item.abbr }}</span>
          <svg class="attr-dice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
          </svg>
        </div>
        <span class="attr-score">{{ calculateModifier(effectiveAttributes[item.attr]) >= 0 ? `+${calculateModifier(effectiveAttributes[item.attr])}` : calculateModifier(effectiveAttributes[item.attr]) }}</span>
        <span class="attr-raw">Valor: {{ effectiveAttributes[item.attr] }}</span>
        <span v-if="talentRuntimeAuto.attributeReasons[item.attr].length > 0" class="attr-talent-note">{{ talentRuntimeAuto.attributeReasons[item.attr].join(' · ') }}</span>
        <span v-if="specRuntimeProfile.attributeBonusNotes[item.attr]" class="attr-spec-note">{{ specRuntimeProfile.attributeBonusNotes[item.attr] }}</span>
      </div>
    </div>

    <!-- Testes de Resistência (Salvaguardas) -->
    <div class="sheet-saving-throws-section">
      <div class="st-section-top">
        <div class="st-section-title">
          <span class="st-section-badge">Salvaguardas</span>
          <span class="st-section-text">Testes de Resistência (Clique no dado para Rolar):</span>
        </div>
        <div class="st-dc-chip" title="Dificuldade para inimigos resistirem às suas técnicas e manobras">
          CD de Resistência: <strong>CD {{ spellSaveDC }}</strong>
        </div>
      </div>

      <div class="st-interactive-row">
        <button
          v-for="item in PRINT_ATTR_META"
          :key="`st-${item.attr}`"
          type="button"
          class="st-roll-pill"
          :class="{ trained: isSavingThrowTrained(item.attr), master: isSavingThrowMaster(item.attr) }"
          :title="`Clique para rolar Salvaguarda de ${item.abbr}`"
          @click="rollSavingThrow(item.attr, item.label.toUpperCase())"
        >
          <span class="st-dot">{{ isSavingThrowMaster(item.attr) ? '★' : isSavingThrowTrained(item.attr) ? '●' : '○' }}</span>
          <span class="st-pill-attr">{{ item.abbr }}</span>
          <span class="st-pill-bonus">{{ getSavingThrowBonus(item.attr) >= 0 ? `+${getSavingThrowBonus(item.attr)}` : getSavingThrowBonus(item.attr) }}</span>
          <svg class="st-dice-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
          </svg>
        </button>
      </div>

      <div
        v-if="
          talentRuntimeAuto.vitalsBonuses.trainedInIntegrity ||
          talentRuntimeAuto.trAgainstAptitudesBonus > 0 ||
          talentRuntimeAuto.trPenaltyResistBonus > 0
        "
        class="st-talent-hints"
      >
        <span v-if="talentRuntimeAuto.vitalsBonuses.trainedInIntegrity" class="st-talent-chip">
          🛡️ Alma Inquebrável: Treinado em Integridade · RD Alma {{ talentRuntimeAuto.vitalsBonuses.soulRdBonus }}
        </span>
        <span v-if="talentRuntimeAuto.trAgainstAptitudesBonus > 0" class="st-talent-chip">
          ⚡ Noção e Preparação: +{{ talentRuntimeAuto.trAgainstAptitudesBonus }} TR vs Aptidões Amaldiçoadas
        </span>
        <span v-if="talentRuntimeAuto.trPenaltyResistBonus > 0" class="st-talent-chip">
          👁️ Guarda Infalível: +{{ talentRuntimeAuto.trPenaltyResistBonus }} p/ resistir a redução de Defesa ou TR
        </span>
      </div>
    </div>

    <!-- Sheet Sub-Tabs Navigation -->
    <div class="sheet-tabs-nav">
      <button 
        type="button" 
        class="s-tab-btn" 
        :class="{ active: activeTab === 'geral' }" 
        @click="activeTab = 'geral'"
      >
        Visão Geral & Habilidades
      </button>
      <button 
        type="button" 
        class="s-tab-btn" 
        :class="{ active: activeTab === 'ataques' }" 
        @click="activeTab = 'ataques'"
      >
        Ataques & Armas ({{ sheet.weapons?.length || 0 }})
      </button>
      <button 
        type="button" 
        class="s-tab-btn" 
        :class="{ active: activeTab === 'tecnicas' }" 
        @click="activeTab = 'tecnicas'"
      >
        Aptidões, Técnicas & Votos ({{ (sheet.selectedAptitudes?.length || 0) + (sheet.techniques?.length || 0) + (sheet.bindingVows?.length || 0) }})
      </button>
      <button 
        type="button" 
        class="s-tab-btn" 
        :class="{ active: activeTab === 'talentos' }" 
        @click="activeTab = 'talentos'"
      >
        Talentos ({{ sheet.talents?.length || 0 }})
      </button>
      <button 
        type="button" 
        class="s-tab-btn" 
        :class="{ active: activeTab === 'pericias' }" 
        @click="activeTab = 'pericias'"
      >
        Perícias ({{ sheet.skills?.length || 0 }})
      </button>
      <button 
        type="button" 
        class="s-tab-btn" 
        :class="{ active: activeTab === 'inventario' }" 
        @click="activeTab = 'inventario'"
      >
        Inventário ({{ totalInventoryCount }})
      </button>
      <button 
        type="button" 
        class="s-tab-btn" 
        :class="{ active: activeTab === 'pessoal' }" 
        @click="activeTab = 'pessoal'"
      >
        Biografia & Traços
      </button>
    </div>

    <!-- TAB: VISÃO GERAL -->
    <div v-if="activeTab === 'geral'" class="sheet-tab-content">
      <div class="traits-container">
        <div class="trait-display-card">
          <h3 class="trait-header-title">Origem · {{ sheet.build.origin }}</h3>
          <p class="trait-text">{{ sheet.build.originTrait }}</p>
        </div>

        <div v-if="sheet.build.specializationTrait" class="trait-display-card">
          <h3 class="trait-header-title">Especialização · {{ sheet.build.specialization }}</h3>
          <p class="trait-text">{{ sheet.build.specializationTrait }}</p>
        </div>
      </div>

      <!-- Habilidades de Especialização -->
      <div class="sheet-spec-section">
        <div class="sheet-aptitudes-header">
          <div>
            <h3 class="subsection-header">
              Habilidades de Especialização ({{ selectedSpecAbilities.length }})
            </h3>
          </div>
          <button
            v-if="activeSpecBlock"
            type="button"
            class="btn-details"
            @click="showBaseSpecFeatures = !showBaseSpecFeatures"
          >
            {{ showBaseSpecFeatures ? 'Ocultar Habilidades Base' : `Ver Habilidades Base Desbloqueadas (${unlockedBaseSpecFeatures.length})` }}
          </button>
        </div>

        <div v-if="specChoiceSummaryChips.length > 0" class="sv-spec-choices-row">
          <span v-for="chip in specChoiceSummaryChips" :key="chip" class="sv-spec-choice-chip">
            {{ chip }}
          </span>
        </div>

        <div v-if="showBaseSpecFeatures && activeSpecBlock" class="sv-base-spec-box">
          <div class="sv-base-spec-grid">
            <div v-for="bf in unlockedBaseSpecFeatures" :key="bf.name" class="sv-base-spec-card">
              <div class="sv-base-spec-top">
                <strong>{{ bf.name }}</strong>
                <span class="sv-lvl-pill">Nv {{ bf.minLevel }} · p. {{ bf.page }}</span>
              </div>
              <p class="sv-base-spec-desc">{{ bf.description }}</p>
            </div>
          </div>
        </div>

        <div v-if="selectedSpecAbilities.length > 0" class="sv-spec-abilities-grid">
          <div v-for="ab in selectedSpecAbilities" :key="ab.instanceId" class="sv-spec-ability-card">
            <div class="sv-spec-ab-top">
              <span class="sv-spec-ab-name">{{ ab.name }}</span>
              <div class="sv-spec-ab-tags">
                <span class="sv-spec-origin-badge" :class="ab.specializationId">
                  {{ SPECIALIZATION_BLOCKS.find(b => b.id === ab.specializationId)?.name || ab.specializationId }}
                </span>
                <span class="sv-lvl-pill">Nv {{ ab.minLevel }}+</span>
                <span v-if="ab.page" class="sv-lvl-pill">p. {{ ab.page }}</span>
              </div>
            </div>
            <div v-if="ab.selectedOption" class="sv-apt-choice" style="align-self: flex-start; margin-bottom: 0.45rem;">
              Escolha: {{ ab.selectedOption }}
            </div>
            <p class="sv-base-spec-desc">{{ ab.description }}</p>
          </div>
        </div>
        <p v-else class="sv-spec-empty">
          Nenhuma habilidade de especialização selecionada ainda. Edite a ficha na aba <strong>3. Habilidades de Especialização</strong> para escolher.
        </p>
      </div>

      <!-- Níveis de Aptidão Amaldiçoada -->
      <div v-if="!sheet.build.isRestricted" class="sheet-aptitudes-section">
        <div class="sheet-aptitudes-header">
          <h3 class="subsection-header">Níveis de Aptidão Amaldiçoada</h3>
          <span class="aptitude-hint">
            {{ totalAptitudeLevels }} distribuídos · {{ earnedAptitudePoints.total }} ganhos (clique 0–5 para ajustar)
          </span>
        </div>
        <div class="sheet-aptitudes-grid">
          <div v-for="apt in OFFICIAL_APTITUDES" :key="apt.key" class="sheet-aptitude-card">
            <div class="sa-top">
              <div class="sa-name-wrap">
                <span class="sa-sigla-chip">{{ APTITUDE_SIGLA_BY_KEY[apt.key] }}</span>
                <span class="sa-name">{{ apt.name }}</span>
              </div>
              <span class="sa-badge">
                Nível {{ aptitudes[apt.key] }} / 5
                <span v-if="specRuntimeProfile.aptitudeLevelBonuses[apt.key] > 0" class="sa-spec-bonus">
                  +{{ specRuntimeProfile.aptitudeLevelBonuses[apt.key] }} Espec.
                </span>
                <span v-if="talentRuntimeAuto.aptitudeBonuses[apt.key] > 0" class="sa-talent-bonus">
                  +{{ talentRuntimeAuto.aptitudeBonuses[apt.key] }} Tal.
                </span>
              </span>
            </div>
            <p class="sa-desc">{{ apt.description }}</p>
            <div class="sa-pips">
              <button
                v-for="lvl in [0, 1, 2, 3, 4, 5]"
                :key="lvl"
                type="button"
                class="sa-pip-btn"
                :class="{
                  active: aptitudes[apt.key] === lvl,
                  filled: lvl > 0 && aptitudes[apt.key] >= lvl
                }"
                @click="setAptitudeLevel(apt.key, lvl)"
              >
                {{ lvl }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Techniques Preview -->
      <div v-if="sheet.techniques && sheet.techniques.length > 0" class="preview-section">
        <h3 class="subsection-header">Técnicas Rápidas</h3>
        <div class="quick-tech-grid">
          <div v-for="tech in sheet.techniques" :key="tech.id" class="quick-tech-card">
            <div class="qt-header">
              <span class="qt-name">{{ tech.name }}</span>
              <span class="qt-cost">
                {{ getTechniqueProfile(tech).effectivePeCost }} PE
                <template v-if="getTechniqueProfile(tech).dcDelta > 0"> · +{{ getTechniqueProfile(tech).dcDelta }} CD</template>
              </span>
            </div>
            <p class="qt-desc">{{ tech.description }}</p>
            <div class="qt-actions">
              <button type="button" class="btn-use-tech" @click="useTechnique(tech)">
                Executar (-{{ getTechniqueProfile(tech).effectivePeCost }} PE)
              </button>
              <button type="button" class="btn-details" @click="selectedTechModal = tech">
                Ver Detalhes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB: ATAQUES & ARMAS -->
    <div v-if="activeTab === 'ataques'" class="sheet-tab-content">
      <div v-if="actionNotice" class="sv-action-notice">
        {{ actionNotice }}
      </div>

      <!-- Controles Automatizados de Especialização em Combate -->
      <div v-if="showSpecCombatPanel" class="combat-apt-panel combat-spec-panel">
        <div class="combat-apt-head">
          <div>
            <span class="combat-apt-title combat-spec-title">⚔️ Especialização Automatizada em Combate</span>
            <span class="combat-apt-sub">Ative posturas, estados de cena e ações rápidas; bônus, dados e CD são aplicados automaticamente.</span>
          </div>
          <div class="combat-spec-actions">
            <button type="button" class="ca-btn-ghost" @click="resetSceneAptitudes" title="Desativa buffs de cena e zera PV temporários">
              🌅 Nova Cena
            </button>
            <button type="button" class="ca-btn-ghost" @click="performLongRest" title="Restaura PV, PE/Estamina e usos">
              ⛺ Descanso Longo
            </button>
          </div>
        </div>

        <div class="combat-apt-grid">
          <!-- LUTADOR -->
          <template v-if="effectiveSpecId === 'lutador'">
            <div class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Empolgação</span>
                <span class="ca-armed-badge">
                  Nv {{ specRuntime.empolgacaoLevel ?? specRuntimeProfile.empolgacaoStart }}/{{ specRuntimeProfile.empolgacaoMax }}
                  (+{{ specRuntimeProfile.empolgacaoDice }})
                </span>
              </div>
              <div class="ca-controls">
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="setEmpolgacao((specRuntime.empolgacaoLevel ?? specRuntimeProfile.empolgacaoStart) - 1)"
                >
                  -
                </button>
                <span class="ca-count">{{ specRuntime.empolgacaoLevel ?? specRuntimeProfile.empolgacaoStart }}</span>
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="setEmpolgacao((specRuntime.empolgacaoLevel ?? specRuntimeProfile.empolgacaoStart) + 1)"
                >
                  +
                </button>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.ajusteActive }"
                  @click="specRuntime.ajusteActive = !specRuntime.ajusteActive; emitSheetUpdateDebounced()"
                >
                  Ajuste {{ specRuntime.ajusteActive ? 'ON' : 'OFF' }}
                </button>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.trabalhoDePesActive }"
                  @click="rollTrabalhoDePes()"
                >
                  {{ specRuntime.trabalhoDePesActive ? `Pés (+${specRuntime.trabalhoDePesBonus || 0} DEF)` : 'Trab. Pés (-1 PE)' }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('lutador-impacto-misto')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Impacto Misto</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.impactoMistoActive }"
                  @click="specRuntime.impactoMistoActive = !specRuntime.impactoMistoActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.impactoMistoActive ? 'Ativo (Desarmado)' : 'Ativar' }}
                </button>
              </div>
              <span class="ca-detail">Escala nos níveis 5, 10, 15 e 20 em golpes desarmados.</span>
            </div>

            <div v-if="hasSpecAb('lutador-brutalidade')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Brutalidade</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.brutalidadeActive }"
                  @click="toggleBrutalidade()"
                >
                  {{ specRuntime.brutalidadeActive ? 'Ativa' : `Ativar (-${2 + (specRuntime.brutalidadeExtraTiers || 0) * 2} PE)` }}
                </button>
              </div>
              <div v-if="sheet.progression.level >= 8 || hasSpecAb('lutador-brutalidade-sanguinaria')" class="ca-controls">
                <template v-if="sheet.progression.level >= 8">
                  <span class="ca-detail">+PE:</span>
                  <input
                    v-model.number="specRuntime.brutalidadeExtraTiers"
                    type="number"
                    min="0"
                    :max="Math.floor((sheet.progression.level - 4) / 4)"
                    class="ca-num-input"
                    @change="emitSheetUpdateDebounced()"
                  />
                </template>
                <template v-if="hasSpecAb('lutador-brutalidade-sanguinaria')">
                  <span class="ca-detail">Sangue:</span>
                  <button
                    type="button"
                    class="ca-btn-ghost"
                    @click="specRuntime.brutalidadeSanguinariaStacks = Math.max(0, (specRuntime.brutalidadeSanguinariaStacks || 0) - 1); emitSheetUpdateDebounced()"
                  >
                    -
                  </button>
                  <span class="ca-count">{{ specRuntime.brutalidadeSanguinariaStacks || 0 }}/{{ sheet.progression.trainingBonus }}</span>
                  <button
                    type="button"
                    class="ca-btn-ghost"
                    @click="specRuntime.brutalidadeSanguinariaStacks = Math.min(sheet.progression.trainingBonus, (specRuntime.brutalidadeSanguinariaStacks || 0) + 1); emitSheetUpdateDebounced()"
                  >
                    +
                  </button>
                </template>
              </div>
            </div>

            <div v-if="hasSpecAb('lutador-armas-absolutas')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Armas Absolutas</span>
              </div>
              <div class="ca-controls">
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: !specRuntime.armasAbsolutasMode || specRuntime.armasAbsolutasMode === 'off' }"
                  @click="specRuntime.armasAbsolutasMode = 'off'; emitSheetUpdateDebounced()"
                >
                  Off
                </button>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.armasAbsolutasMode === 'defesa' }"
                  @click="specRuntime.armasAbsolutasMode = 'defesa'; emitSheetUpdateDebounced()"
                >
                  +3 DEF
                </button>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.armasAbsolutasMode === 'ataque' }"
                  @click="specRuntime.armasAbsolutasMode = 'ataque'; emitSheetUpdateDebounced()"
                >
                  +3 Atq
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('lutador-puxar-um-ar')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Puxar um Ar</span>
                <span class="ca-armed-badge">{{ specRuntime.puxarUmArUsed || 0 }}/{{ sheet.progression.trainingBonus }}</span>
              </div>
              <div class="ca-controls">
                <button type="button" class="ca-btn" @click="usePuxarUmAr()">Curar Dano Desarmado</button>
              </div>
            </div>

            <div v-if="hasSpecAb('lutador-sobrevivente')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Sobrevivente</span>
                <button type="button" class="ca-btn" @click="useSobrevivente()">Regenerar PV</button>
              </div>
            </div>

            <div v-if="hasSpecAb('lutador-eliminar-e-continuar')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Eliminar e Continuar</span>
                <button type="button" class="ca-btn" @click="useEliminarEContinuar()">Ganhar PV Temp</button>
              </div>
            </div>

            <div v-if="hasSpecAb('lutador-aparar-projeteis')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Aparar Projéteis</span>
                <button type="button" class="ca-btn" @click="useApararProjeteis()">Aparar (-1 PE)</button>
              </div>
            </div>

            <div v-if="hasSpecAb('lutador-resistir')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Resistir</span>
                <select v-model.number="resistirPeChoice" class="ca-select">
                  <option :value="1">1 PE (+2)</option>
                  <option :value="2">2 PE (+4)</option>
                </select>
              </div>
              <div class="ca-controls">
                <button type="button" class="ca-btn" @click="useResistir('constituicao', 'Fortitude')">Fortitude</button>
                <button type="button" class="ca-btn" @click="useResistir('destreza', 'Reflexos')">Reflexos</button>
              </div>
            </div>
          </template>

          <!-- ATAQUE INCONSEQUENTE (LUTADOR OU RESTRINGIDO) -->
          <div
            v-if="hasSpecAb('lutador-ataque-inconsequente') || hasSpecAb('restringido-ataque-inconsequente')"
            class="combat-apt-chip-box"
          >
            <div class="ca-row">
              <span class="ca-name">Ataque Inconsequente</span>
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: specRuntime.ataqueInconsequenteActive }"
                @click="toggleAtaqueInconsequente()"
              >
                {{ specRuntime.ataqueInconsequenteActive ? 'Armado (Vantagem)' : 'Armar Próx. Ataque' }}
              </button>
            </div>
            <span class="ca-detail">-{{ sheet.progression.trainingBonus }} DEF até o próximo turno.</span>
          </div>

          <!-- ESPECIALISTA EM COMBATE -->
          <template v-if="effectiveSpecId === 'especialista_combate'">
            <div class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Pontos de Preparo</span>
                <span class="ca-armed-badge">{{ specRuntime.preparoPoints ?? specRuntimeProfile.preparoMax }}/{{ specRuntimeProfile.preparoMax }}</span>
              </div>
              <div class="ca-controls">
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="specRuntime.preparoPoints = Math.max(0, (specRuntime.preparoPoints ?? specRuntimeProfile.preparoMax) - 1); emitSheetUpdateDebounced()"
                >
                  -
                </button>
                <span class="ca-count">{{ specRuntime.preparoPoints ?? specRuntimeProfile.preparoMax }}</span>
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="specRuntime.preparoPoints = Math.min(specRuntimeProfile.preparoMax, (specRuntime.preparoPoints ?? specRuntimeProfile.preparoMax) + 1); emitSheetUpdateDebounced()"
                >
                  +
                </button>
              </div>
            </div>

            <div class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Postura Ativa</span>
                <span v-if="hasSpecAb('especialista_combate-mestre-da-postura')" class="ca-armed-badge">Máx 2</span>
              </div>
              <div class="ca-controls">
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: (specRuntime.activePostures || []).includes('Postura do Sol') }"
                  @click="togglePosture('Postura do Sol')"
                >
                  Sol
                </button>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: (specRuntime.activePostures || []).includes('Postura da Lua') }"
                  @click="togglePosture('Postura da Lua')"
                >
                  Lua
                </button>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: (specRuntime.activePostures || []).includes('Postura da Terra') }"
                  @click="togglePosture('Postura da Terra')"
                >
                  Terra
                </button>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: (specRuntime.activePostures || []).includes('Postura do Céu') }"
                  @click="togglePosture('Postura do Céu')"
                >
                  Céu
                </button>
                <button
                  v-if="sheet.progression.level >= 6"
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: (specRuntime.activePostures || []).includes('Postura da Devastação') }"
                  @click="togglePosture('Postura da Devastação')"
                >
                  Devastação
                </button>
              </div>
              <div
                v-if="(specRuntime.activePostures || []).includes('Postura da Terra') || (specRuntime.activePostures || []).includes('Postura da Devastação')"
                class="ca-controls"
              >
                <button
                  v-if="(specRuntime.activePostures || []).includes('Postura da Terra')"
                  type="button"
                  class="ca-btn-ghost"
                  @click="alterTempHp(sheet.progression.level)"
                >
                  +{{ sheet.progression.level }} PV Temp (Terra)
                </button>
                <template v-if="(specRuntime.activePostures || []).includes('Postura da Devastação')">
                  <span class="ca-detail">Acúmulos:</span>
                  <button
                    type="button"
                    class="ca-btn-ghost"
                    @click="specRuntime.devastacaoStacks = Math.max(0, (specRuntime.devastacaoStacks || 0) - 1); emitSheetUpdateDebounced()"
                  >
                    -
                  </button>
                  <span class="ca-count">{{ specRuntime.devastacaoStacks || 0 }}</span>
                  <button
                    type="button"
                    class="ca-btn-ghost"
                    @click="specRuntime.devastacaoStacks = (specRuntime.devastacaoStacks || 0) + 1; emitSheetUpdateDebounced()"
                  >
                    +
                  </button>
                </template>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_combate-espirito-de-luta')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Espírito de Luta</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.espiritoDeLutaActive }"
                  @click="specRuntime.espiritoDeLutaActive = !specRuntime.espiritoDeLutaActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.espiritoDeLutaActive ? 'Ativo' : 'Ativar' }}
                </button>
              </div>
              <div v-if="hasSpecAb('especialista_combate-espirito-incansavel')" class="ca-controls">
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.espiritoIncansavelActive }"
                  @click="specRuntime.espiritoIncansavelActive = !specRuntime.espiritoIncansavelActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.espiritoIncansavelActive ? 'Incansável ON' : 'Espírito Incansável' }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_combate-precisao-definitiva')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Precisão Definitiva</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.precisaoDefinitivaMode === 'dano' }"
                  @click="specRuntime.precisaoDefinitivaMode = specRuntime.precisaoDefinitivaMode === 'dano' ? 'acerto' : 'dano'; emitSheetUpdateDebounced()"
                >
                  Modo: {{ specRuntime.precisaoDefinitivaMode === 'dano' ? 'Dano' : 'Acerto' }}
                </button>
              </div>
              <div class="ca-controls">
                <span class="ca-detail">PE:</span>
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="specRuntime.precisaoDefinitivaStacks = Math.max(0, (specRuntime.precisaoDefinitivaStacks || 0) - 1); emitSheetUpdateDebounced()"
                >
                  -
                </button>
                <span class="ca-count">{{ specRuntime.precisaoDefinitivaStacks || 0 }}/{{ 1 + Math.floor(sheet.progression.level / 4) }}</span>
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="specRuntime.precisaoDefinitivaStacks = Math.min(1 + Math.floor(sheet.progression.level / 4), (specRuntime.precisaoDefinitivaStacks || 0) + 1); emitSheetUpdateDebounced()"
                >
                  +
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_combate-arremessos-potentes')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Arremessos Potentes</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.arremessosPotentesActive }"
                  @click="specRuntime.arremessosPotentesActive = !specRuntime.arremessosPotentesActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.arremessosPotentesActive ? 'Ignora RD (-1 PE)' : 'Ativar (-1 PE RD)' }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_combate-ataque-concentrado')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Ataque Concentrado</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.ataqueConcentradoActive }"
                  @click="specRuntime.ataqueConcentradoActive = !specRuntime.ataqueConcentradoActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.ataqueConcentradoActive ? 'Armado (Vantagem)' : 'Armar Próx. Ataque' }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_combate-revigorar')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Revigorar</span>
                <span class="ca-armed-badge">{{ specRuntime.revigorarUsed || 0 }}/{{ sheet.progression.trainingBonus }}</span>
              </div>
              <div class="ca-controls">
                <button type="button" class="ca-btn" @click="useRevigorar()">Curar PV</button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_combate-compensar-erro')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Compensar Erro</span>
              </div>
              <div class="ca-controls">
                <input v-model.number="compensarErroPeChoice" type="number" min="1" :max="sheet.progression.trainingBonus" class="ca-num-input" />
                <button type="button" class="ca-btn" @click="useCompensarErro()">
                  Rolar {{ Math.min(sheet.progression.trainingBonus, Math.max(1, compensarErroPeChoice)) }}d10
                </button>
              </div>
            </div>
          </template>

          <!-- ESPECIALISTA EM TÉCNICA -->
          <template v-if="effectiveSpecId === 'especialista_tecnica'">
            <div v-if="hasSpecAb('especialista_tecnica-conjuracao-defensiva')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Conjuração Defensiva</span>
                <select v-model.number="specRuntime.conjuracaoDefensivaSpellLevel" class="ca-select" @change="emitSheetUpdateDebounced()">
                  <option :value="0">Off</option>
                  <option v-for="nv in [1, 2, 3, 4, 5, 6]" :key="nv" :value="nv">Feitiço Nv {{ nv }} (+{{ nv }} DEF)</option>
                </select>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_tecnica-economia-de-energia')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Economia de Energia</span>
                <span class="ca-armed-badge">Reserva: {{ specRuntime.economiaDeEnergiaReserve || 0 }} PE</span>
              </div>
              <div class="ca-controls">
                <button type="button" class="ca-btn-ghost" @click="rollEconomiaRest('curto')">Desc. Curto</button>
                <button type="button" class="ca-btn-ghost" @click="rollEconomiaRest('longo')">Desc. Longo</button>
                <button
                  v-if="(specRuntime.economiaDeEnergiaReserve || 0) > 0"
                  type="button"
                  class="ca-btn"
                  @click="claimEconomiaReserve()"
                >
                  Resgatar +{{ specRuntime.economiaDeEnergiaReserve }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_tecnica-sobrecarregar')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Sobrecarregar Técnica</span>
                <span class="ca-armed-badge">+{{ specRuntime.sobrecarregarPe || 0 }} CD/PE</span>
              </div>
              <div class="ca-controls">
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="specRuntime.sobrecarregarPe = Math.max(0, (specRuntime.sobrecarregarPe || 0) - 1); emitSheetUpdateDebounced()"
                >
                  -
                </button>
                <span class="ca-count">{{ specRuntime.sobrecarregarPe || 0 }}/{{ sheet.progression.trainingBonus }}</span>
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="specRuntime.sobrecarregarPe = Math.min(sheet.progression.trainingBonus, (specRuntime.sobrecarregarPe || 0) + 1); emitSheetUpdateDebounced()"
                >
                  +
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_tecnica-ciclagem-maldita')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Ciclagem Maldita</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.ciclagemMalditaActive }"
                  @click="specRuntime.ciclagemMalditaActive = !specRuntime.ciclagemMalditaActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.ciclagemMalditaActive ? 'Armada (+Dados)' : 'Armar Próx. Técnica' }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_tecnica-combate-amaldicoado')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Combate Amaldiçoado</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.combateAmaldicoadoActive }"
                  @click="specRuntime.combateAmaldicoadoActive = !specRuntime.combateAmaldicoadoActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.combateAmaldicoadoActive ? 'Ativo (-2 PE)' : 'Modo -2 PE' }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_tecnica-ate-a-ultima-gota')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Até a Última Gota</span>
                <span class="ca-armed-badge">{{ specRuntime.ateUltimaGotaUsed || 0 }}/1</span>
              </div>
              <div class="ca-controls">
                <button type="button" class="ca-btn" @click="useAteUltimaGota()">Recuperar PE</button>
              </div>
            </div>

            <div v-if="hasSpecAb('especialista_tecnica-sacrificio-pela-energia')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Sacrifício pela Energia</span>
                <button type="button" class="ca-btn" @click="useSacrificioPelaEnergia()">-6 PV → +2 PE</button>
              </div>
            </div>
          </template>

          <!-- SUPORTE -->
          <template v-if="effectiveSpecId === 'suporte'">
            <div class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Suporte em Combate</span>
                <span class="ca-armed-badge">{{ specRuntime.suporteEmCombateUsed || 0 }}/{{ specRuntimeProfile.suporteHealMaxUses }}</span>
              </div>
              <div class="ca-controls">
                <button type="button" class="ca-btn" @click="useSuporteEmCombate()">Curar ({{ specRuntimeProfile.suporteHealFormula }})</button>
                <button
                  v-if="specRuntimeProfile.medicinaInfalivelMaxUses > 0"
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.medicinaInfalivelMaximizeNext }"
                  @click="specRuntime.medicinaInfalivelMaximizeNext = !specRuntime.medicinaInfalivelMaximizeNext; emitSheetUpdateDebounced()"
                >
                  Maximizar ({{ specRuntime.medicinaInfalivelUsed || 0 }}/{{ specRuntimeProfile.medicinaInfalivelMaxUses }})
                </button>
              </div>
            </div>

            <div class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Versatilidade</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.versatilidadeSuporteActive }"
                  @click="toggleVersatilidadeSuporte()"
                >
                  {{ specRuntime.versatilidadeSuporteActive ? 'Ativa (Próx. Perícia)' : 'Ativar (-1 PE)' }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('suporte-necessidade-de-continuar')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Necessidade de Continuar</span>
                <span class="ca-armed-badge">{{ specRuntime.necessidadeDeContinuarUsed || 0 }}/4</span>
              </div>
              <div class="ca-controls">
                <button type="button" class="ca-btn" @click="useNecessidadeDeContinuar()">Conceder PV Temp</button>
              </div>
            </div>
          </template>

          <!-- RESTRINGIDO -->
          <template v-if="effectiveSpecId === 'restringido' || sheet.build.isRestricted">
            <div v-if="sheet.progression.level >= 2 && specRuntimeProfile.sneakAttackDice" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Ataque Furtivo</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.ataqueFurtivoActive }"
                  @click="specRuntime.ataqueFurtivoActive = !specRuntime.ataqueFurtivoActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.ataqueFurtivoActive ? `Armado (+${specRuntimeProfile.sneakAttackDice})` : `Armar (+${specRuntimeProfile.sneakAttackDice})` }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('restringido-surto-de-adrenalina')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Surto de Adrenalina</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.surtoAdrenalinaActive }"
                  @click="toggleSurtoAdrenalina()"
                >
                  {{ specRuntime.surtoAdrenalinaActive ? 'Ativo' : 'Ativar (-3+ Est.)' }}
                </button>
              </div>
              <div
                v-if="hasSpecAb('restringido-adrenalina-absoluta') || hasSpecAb('restringido-adrenalina-intensificadora')"
                class="ca-controls"
              >
                <button
                  v-if="hasSpecAb('restringido-adrenalina-absoluta')"
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.adrenalinaAbsolutaActive }"
                  @click="specRuntime.adrenalinaAbsolutaActive = !specRuntime.adrenalinaAbsolutaActive; emitSheetUpdateDebounced()"
                >
                  Absoluta (+1 Est.)
                </button>
                <button
                  v-if="hasSpecAb('restringido-adrenalina-intensificadora')"
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.adrenalinaIntensificadoraActive }"
                  @click="specRuntime.adrenalinaIntensificadoraActive = !specRuntime.adrenalinaIntensificadoraActive; emitSheetUpdateDebounced()"
                >
                  Intensificadora (+2 Est.)
                </button>
              </div>
              <div
                v-if="hasSpecAb('restringido-adrenalina-intensificadora') && specRuntime.adrenalinaIntensificadoraActive"
                class="ca-controls"
              >
                <span class="ca-detail">Atlet.:</span>
                <input
                  v-model.number="specRuntime.adrenalinaAtletismoBonus"
                  type="number"
                  min="0"
                  :max="specAdrenalinaSplitCap"
                  class="ca-num-input"
                  @change="emitSheetUpdateDebounced()"
                />
                <span class="ca-detail">Acrob.:</span>
                <input
                  v-model.number="specRuntime.adrenalinaAcrobaciaBonus"
                  type="number"
                  min="0"
                  :max="Math.max(0, specAdrenalinaSplitCap - (specRuntime.adrenalinaAtletismoBonus || 0))"
                  class="ca-num-input"
                  @change="emitSheetUpdateDebounced()"
                />
              </div>
            </div>

            <div v-if="hasSpecAb('restringido-foco-no-inimigo')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Foco no Inimigo</span>
                <button
                  type="button"
                  class="ca-toggle-btn"
                  :class="{ on: specRuntime.focoNoInimigoActive }"
                  @click="specRuntime.focoNoInimigoActive = !specRuntime.focoNoInimigoActive; emitSheetUpdateDebounced()"
                >
                  {{ specRuntime.focoNoInimigoActive ? 'Ativo' : 'Ativar' }}
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('restringido-cacador-de-feiticeiros')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Caçador de Feiticeiros</span>
                <span class="ca-armed-badge">{{ specRuntime.cacadorDeFeiticeirosTiers || 0 }}/{{ 1 + Math.floor(sheet.progression.level / 5) }}</span>
              </div>
              <div class="ca-controls">
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="specRuntime.cacadorDeFeiticeirosTiers = Math.max(0, (specRuntime.cacadorDeFeiticeirosTiers || 0) - 1); emitSheetUpdateDebounced()"
                >
                  -
                </button>
                <span class="ca-count">{{ specRuntime.cacadorDeFeiticeirosTiers || 0 }}</span>
                <button
                  type="button"
                  class="ca-btn-ghost"
                  @click="specRuntime.cacadorDeFeiticeirosTiers = Math.min(1 + Math.floor(sheet.progression.level / 5), (specRuntime.cacadorDeFeiticeirosTiers || 0) + 1); emitSheetUpdateDebounced()"
                >
                  +
                </button>
              </div>
            </div>

            <div v-if="hasSpecAb('restringido-corpo-de-aco')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Corpo de Aço</span>
                <button type="button" class="ca-btn" @click="useCorpoDeAcoRegen()">Regenerar PV</button>
              </div>
            </div>

            <div v-if="hasSpecAb('restringido-ainda-de-pe')" class="combat-apt-chip-box">
              <div class="ca-row">
                <span class="ca-name">Ainda de Pé</span>
                <span class="ca-armed-badge">{{ specRuntime.aindaDePeUsed || 0 }}/1</span>
              </div>
              <div class="ca-controls">
                <button type="button" class="ca-btn" @click="useAindaDePe()">Curar (Reação)</button>
              </div>
            </div>
          </template>
        </div>
      </div>

      <!-- Modificadores & Buffs de Aptidões em Combate -->
      <div v-if="hasCombatAptitudes" class="combat-apt-panel">
        <div class="combat-apt-head">
          <span class="combat-apt-title">⚡ Aptidões Automatizadas em Combate</span>
          <span class="combat-apt-sub">Ative ou arme modificadores; ataques e rolagens de dano aplicam tudo automaticamente.</span>
        </div>

        <div class="combat-apt-grid">
          <!-- Afinidade Ampliada -->
          <div v-if="hasAptitude('afinidade-ampliada')" class="combat-apt-chip-box active-passive">
            <span class="ca-name">Afinidade Ampliada</span>
            <span class="ca-detail">
              +{{ 1 + (Number(aptitudes.aura) || 0) }} dano em
              <strong>{{ sheetSelectedAptitudes.find(a => a.aptitudeId === 'afinidade-ampliada')?.selectedOption || 'Elemento' }}</strong>
            </span>
          </div>

          <!-- Aura Elemental -->
          <div v-if="hasAptitude('aura-elemental')" class="combat-apt-chip-box">
            <div class="ca-row">
              <span class="ca-name">Aura Elemental</span>
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.auraElementalActive !== false }"
                @click="aptitudeRuntime.auraElementalActive = aptitudeRuntime.auraElementalActive === false; emitSheetUpdateDebounced()"
              >
                {{ aptitudeRuntime.auraElementalActive !== false ? 'Ativa' : 'Desativada' }}
              </button>
            </div>
            <span class="ca-detail">
              {{ sheetSelectedAptitudes.find(a => a.aptitudeId === 'aura-elemental')?.selectedOption || 'Elemento' }}
              (+{{ (Number(aptitudes.aura) || 0) >= 5 ? '1d10' : (Number(aptitudes.aura) || 0) >= 3 ? '1d8' : (Number(aptitudes.aura) || 0) >= 2 ? '1d6' : '1d4' }})
            </span>
          </div>

          <!-- Canalizar em Golpe -->
          <div v-if="hasAptitude('canalizar-em-golpe')" class="combat-apt-chip-box">
            <div class="ca-row">
              <span class="ca-name">Canalizar em Golpe</span>
              <span v-if="aptitudeRuntime.canalizarPeSpent" class="ca-armed-badge">Armado: {{ aptitudeRuntime.canalizarPeSpent }} PE</span>
            </div>
            <div class="ca-controls">
              <input v-model.number="canalizarPeChoice" type="number" min="1" :max="maxCanalizarPe" class="ca-num-input" />
              <button type="button" class="ca-btn" @click="armCanalizarEmGolpe(canalizarPeChoice)">
                Armar (-{{ Math.min(maxCanalizarPe, Math.max(1, canalizarPeChoice)) }} PE)
              </button>
              <button
                v-if="aptitudeRuntime.canalizarPeSpent"
                type="button"
                class="ca-btn-ghost"
                @click="aptitudeRuntime.canalizarPeSpent = 0; emitSheetUpdateDebounced()"
              >
                Limpar
              </button>
            </div>
          </div>

          <!-- Canalizar Energia Reversa -->
          <div v-if="hasAptitude('canalizar-energia-reversa')" class="combat-apt-chip-box">
            <div class="ca-row">
              <span class="ca-name">Canalizar ER (vs Maldição)</span>
              <span v-if="aptitudeRuntime.canalizarEnergiaReversaPerSpent" class="ca-armed-badge">
                +{{ aptitudeRuntime.canalizarEnergiaReversaPerSpent * 2 }}d6
              </span>
            </div>
            <div class="ca-controls">
              <input v-model.number="canalizarErPerChoice" type="number" min="1" :max="sheet.progression.trainingBonus" class="ca-num-input" />
              <button type="button" class="ca-btn" @click="armCanalizarEr(canalizarErPerChoice)">
                Armar (-{{ Math.min(sheet.progression.trainingBonus, Math.max(1, canalizarErPerChoice)) * 2 }} PE)
              </button>
              <button
                v-if="aptitudeRuntime.canalizarEnergiaReversaPerSpent"
                type="button"
                class="ca-btn-ghost"
                @click="aptitudeRuntime.canalizarEnergiaReversaPerSpent = 0; emitSheetUpdateDebounced()"
              >
                Limpar
              </button>
            </div>
          </div>

          <!-- Concentrar Aura -->
          <div v-if="hasAptitude('concentrar-aura')" class="combat-apt-chip-box">
            <div class="ca-row">
              <span class="ca-name">Concentrar Aura</span>
              <span class="ca-detail">+{{ aptitudeRuntime.concentrarAuraCount || 0 }}d8 Energético</span>
            </div>
            <div class="ca-controls">
              <button type="button" class="ca-btn-ghost" @click="setConcentrarAuraCount((aptitudeRuntime.concentrarAuraCount || 0) - 1)">-</button>
              <span class="ca-count">{{ aptitudeRuntime.concentrarAuraCount || 0 }} / {{ 1 + (Number(aptitudes.aura) || 0) }}</span>
              <button type="button" class="ca-btn-ghost" @click="setConcentrarAuraCount((aptitudeRuntime.concentrarAuraCount || 0) + 1)">+</button>
            </div>
          </div>

          <!-- Absorção Elemental -->
          <div v-if="hasAptitude('absorcao-elemental')" class="combat-apt-chip-box">
            <div class="ca-row">
              <span class="ca-name">Absorção Elemental</span>
              <span v-if="aptitudeRuntime.absorcaoElementalElement" class="ca-armed-badge">{{ aptitudeRuntime.absorcaoElementalElement }}</span>
            </div>
            <div class="ca-controls">
              <select v-model="absorcaoElChoice" class="ca-select">
                <option v-for="el in ELEMENTAL_DAMAGE_TYPES" :key="el" :value="el">{{ el }}</option>
              </select>
              <button type="button" class="ca-btn" @click="armAbsorcaoElemental(absorcaoElChoice)">Armar</button>
              <button
                v-if="aptitudeRuntime.absorcaoElementalElement"
                type="button"
                class="ca-btn-ghost"
                @click="aptitudeRuntime.absorcaoElementalElement = undefined; emitSheetUpdateDebounced()"
              >
                Limpar
              </button>
            </div>
          </div>

          <!-- Golpe com Aura -->
          <div v-if="hasAptitude('golpe-com-aura')" class="combat-apt-chip-box">
            <div class="ca-row">
              <span class="ca-name">Golpe com Aura</span>
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.golpeComAuraArmed }"
                @click="armGolpeComAura()"
              >
                {{ aptitudeRuntime.golpeComAuraArmed ? `Armado (+${Number(aptitudes.aura) || 0} CD)` : 'Armar (-1 PE)' }}
              </button>
            </div>
            <span class="ca-detail">CD da aura imbuída: {{ spellSaveDC + (Number(aptitudes.aura) || 0) }}</span>
          </div>

          <!-- Raio Negro / Faíscas Negras -->
          <div v-if="hasAptitude('raio-negro') || hasAptitude('abencoado-pelas-faiscas-negras')" class="combat-apt-chip-box">
            <div class="ca-row">
              <span class="ca-name">Raio Negro (Kokusen)</span>
              <span class="ca-armed-badge">Margem: {{ unarmedProfile.kokusenMargin ?? 20 }}</span>
            </div>
            <div class="ca-controls">
              <span class="ca-detail">Consciência:</span>
              <button
                type="button"
                class="ca-btn-ghost"
                @click="aptitudeRuntime.conscienciaAbsolutaStacks = Math.max(0, (aptitudeRuntime.conscienciaAbsolutaStacks || 0) - 1); emitSheetUpdateDebounced()"
              >
                -
              </button>
              <span class="ca-count">{{ aptitudeRuntime.conscienciaAbsolutaStacks || 0 }}/{{ maxKokusenStacks }}</span>
              <button
                type="button"
                class="ca-btn-ghost"
                @click="aptitudeRuntime.conscienciaAbsolutaStacks = Math.min(maxKokusenStacks, (aptitudeRuntime.conscienciaAbsolutaStacks || 0) + 1); emitSheetUpdateDebounced()"
              >
                +
              </button>
              <button
                v-if="hasAptitude('abencoado-pelas-faiscas-negras')"
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.posKokusenCenaActive }"
                @click="toggleRuntimeFlag('posKokusenCenaActive', 0, 'Pós-Kokusen')"
              >
                {{ aptitudeRuntime.posKokusenCenaActive ? 'Pós-Kokusen ON' : 'Pós-Kokusen' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Base Attacks Row -->
      <div class="quick-attacks-row">
        <!-- Ataque Desarmado -->
        <div class="quick-attack-card">
          <div class="qa-header">
            <span class="qa-badge">Desarmado</span>
            <h4 class="qa-title">Golpe Desarmado</h4>
          </div>
          <p class="qa-formula">
            Acerto: 1d20 {{ unarmedAttackBonus >= 0 ? `+ ${unarmedAttackBonus}` : `- ${Math.abs(unarmedAttackBonus)}` }}
            · Dano: {{ unarmedProfile.effectiveDamageDice }}<template v-if="unarmedProfile.extraDice.length > 0"> + {{ unarmedProfile.extraDice.join(' + ') }}</template>
            <template v-if="unarmedDamageBonus !== 0"> {{ unarmedDamageBonus >= 0 ? '+' : '-' }} {{ Math.abs(unarmedDamageBonus) }}</template>
            ({{ unarmedProfile.damageTypeNote }}) · Crítico: {{ unarmedProfile.effectiveCritical }}
          </p>
          <div v-if="unarmedProfile.activeChips.length > 0" class="sv-combat-chips">
            <span v-for="chip in unarmedProfile.activeChips" :key="chip.key" class="sv-combat-chip">
              ⚡ {{ chip.label }}
            </span>
          </div>
          <div class="qa-actions">
            <button 
              type="button" 
              class="btn-roll-atk"
              @click="rollUnarmedAttack()"
            >
              🎲 Rolar Ataque
            </button>
            <button 
              type="button" 
              class="btn-roll-dmg"
              @click="rollUnarmedDamage(false, false)"
            >
              💥 Rolar Dano
            </button>
            <button
              v-if="unarmedProfile.kokusenMargin !== null"
              type="button"
              class="btn-wp-kokusen"
              @click="rollUnarmedDamage(false, true)"
              title="Dano 1,5× do Raio Negro (ignora RD e resistências)"
            >
              ⚡ Kokusen
            </button>
          </div>
        </div>

        <!-- Ataque com Técnica / Feitiço -->
        <div v-if="!sheet.build.isRestricted" class="quick-attack-card">
          <div class="qa-header">
            <span class="qa-badge curse">Feitiçaria</span>
            <h4 class="qa-title">Ataque de Técnica / Feitiço</h4>
          </div>
          <p class="qa-formula">
            Acerto: 1d20 {{ mysticAttackBonus >= 0 ? `+ ${mysticAttackBonus}` : `- ${Math.abs(mysticAttackBonus)}` }}
            · CD de Resistência: {{ spellSaveDC }}
          </p>
          <div class="qa-actions">
            <button 
              type="button" 
              class="btn-roll-atk"
              @click="rollAttack(mysticAttackBonus, '20/x2', 'Ataque de Técnica/Feitiço')"
            >
              🔮 Rolar Ataque Místico
            </button>
          </div>
        </div>
      </div>

      <!-- Weapons Section -->
      <div class="weapons-section-title-row">
        <h3 class="section-block-title">Armas & Ferramentas Amaldiçoadas</h3>
        <span class="weapons-count">{{ sheet.weapons?.length || 0 }} armas registradas</span>
      </div>

      <div v-if="!sheet.weapons || sheet.weapons.length === 0" class="empty-sheet-msg">
        Nenhuma arma equipada na ficha. Clique em "Editar Ficha" acima para adicionar armas.
      </div>

      <div v-else class="sheet-weapons-grid">
        <div v-for="wp in sheet.weapons" :key="wp.id" class="sheet-weapon-card">
          <div class="sw-header">
            <div>
              <span class="sw-cat">{{ wp.category }}</span>
              <h4 class="sw-name">{{ wp.name }}</h4>
            </div>
            <div class="sw-crit-range">
              <span>Crítico: <strong>{{ getWeaponProfile(wp).effectiveCritical }}</strong></span>
              <span v-if="getWeaponProfile(wp).kokusenMargin !== null">
                Kokusen: <strong>{{ getWeaponProfile(wp).kokusenMargin }}–20</strong>
              </span>
              <span>Alcance: <strong>{{ getWeaponRange(wp) }}</strong></span>
            </div>
          </div>

          <div class="sw-details-box">
            <div class="sw-detail-col">
              <span class="sw-lbl">Teste de Ataque:</span>
              <span class="sw-val atk-highlight">
                1d20 {{ getWeaponAttackBonus(wp) >= 0 ? `+ ${getWeaponAttackBonus(wp)}` : `- ${Math.abs(getWeaponAttackBonus(wp))}` }}
              </span>
            </div>
            <div class="sw-detail-col">
              <span class="sw-lbl">Dano:</span>
              <span class="sw-val dmg-highlight">
                {{ getWeaponProfile(wp).effectiveDamageDice }}
                <template v-if="getWeaponProfile(wp).extraDice.length > 0">
                  + {{ getWeaponProfile(wp).extraDice.join(' + ') }}
                </template>
                <template v-if="getWeaponDamageBonus(wp) !== 0">
                  {{ getWeaponDamageBonus(wp) > 0 ? '+' : '-' }} {{ Math.abs(getWeaponDamageBonus(wp)) }}
                </template>
                <span class="sw-dtype">({{ getWeaponProfile(wp).damageTypeNote }})</span>
              </span>
            </div>
          </div>

          <div v-if="getWeaponProfile(wp).activeChips.length > 0" class="sv-combat-chips">
            <span v-for="chip in getWeaponProfile(wp).activeChips" :key="chip.key" class="sv-combat-chip">
              ⚡ {{ chip.label }}
            </span>
          </div>

          <div v-if="wp.properties" class="sw-props">
            <strong>Propriedades:</strong> {{ wp.properties }}
          </div>

          <p v-if="wp.description" class="sw-desc">{{ wp.description }}</p>

          <div class="sw-roll-actions">
            <button 
              type="button" 
              class="btn-wp-atk"
              @click="rollWeaponAttack(wp)"
            >
              🎲 Rolar Ataque
            </button>
            <button 
              type="button" 
              class="btn-wp-dmg"
              @click="rollWeaponDamage(wp, false, false)"
            >
              💥 Rolar Dano
            </button>
            <button 
              type="button" 
              class="btn-wp-crit"
              @click="rollWeaponDamage(wp, true, false)"
              title="Rola o dobro dos dados de dano no acerto crítico"
            >
              ★ Crítico
            </button>
            <button
              v-if="getWeaponProfile(wp).kokusenMargin !== null"
              type="button"
              class="btn-wp-kokusen"
              @click="rollWeaponDamage(wp, false, true)"
              title="Rola dano 1,5× de Raio Negro (Kokusen), ignorando RD e resistências"
            >
              ⚡ Kokusen
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB: APTIDÕES, TÉCNICAS E VOTOS (#16 & #20) -->
    <div v-if="activeTab === 'tecnicas'" class="sheet-tab-content">
      <div v-if="actionNotice" class="sv-action-notice">
        {{ actionNotice }}
      </div>

      <!-- Aptidões Amaldiçoadas Adquiridas -->
      <div v-if="!sheet.build.isRestricted" class="sv-aptitudes-block">
        <div class="section-top-row">
          <div>
            <h2 class="sub-tab-title">Aptidões Amaldiçoadas ({{ sheetSelectedAptitudes.length }})</h2>
            <p class="sub-tab-desc">Fórmulas, elementos, usos e ações automatizadas em tempo real conforme seus níveis de aptidão (AU, CL, BAR, DOM, ER).</p>
          </div>
          <div class="sv-apt-header-btns">
            <button type="button" class="btn-details" @click="resetSceneAptitudes" title="Desativa buffs de cena e zera PV temporários">
              🌅 Nova Cena
            </button>
            <button type="button" class="btn-details" @click="performLongRest" title="Restaura PV, PE e todos os usos de aptidões">
              ⛺ Descanso Longo
            </button>
            <button
              type="button"
              class="btn-details"
              @click="showDomainRulesSheet = !showDomainRulesSheet"
            >
              {{ showDomainRulesSheet ? 'Ocultar Regras de Domínio' : 'Regras de Domínios & Barreiras' }}
            </button>
          </div>
        </div>

        <div v-if="showDomainRulesSheet" class="sv-domain-rules-box">
          <div class="sv-domain-rules-grid">
            <div class="sv-domain-rule-card">
              <h4>Confronto de Domínios</h4>
              <ul>
                <li v-for="(item, idx) in DOMAIN_AND_BARRIER_RULES.confronto" :key="idx">{{ item }}</li>
              </ul>
            </div>
            <div class="sv-domain-rule-card">
              <h4>Contestação de Domínio</h4>
              <ul>
                <li v-for="(item, idx) in DOMAIN_AND_BARRIER_RULES.contestacao" :key="idx">{{ item }}</li>
              </ul>
            </div>
            <div class="sv-domain-rule-card">
              <h4>Barreiras & Cortinas</h4>
              <ul>
                <li v-for="(item, idx) in DOMAIN_AND_BARRIER_RULES.barreirasECortinas" :key="idx">{{ item }}</li>
              </ul>
            </div>
            <div class="sv-domain-rule-card">
              <h4>Exaustão de Técnica</h4>
              <div v-for="(ex, idx) in DOMAIN_AND_BARRIER_RULES.exaustao" :key="idx" class="sv-exaustao-row">
                <span>{{ ex.tipo }}</span>
                <strong>{{ ex.rodadas }}</strong>
              </div>
            </div>
          </div>
        </div>

        <div v-if="sheetSelectedAptitudes.length > 0" class="full-tech-grid" style="margin-bottom: 1.75rem;">
          <div v-for="apt in sheetSelectedAptitudes" :key="apt.instanceId" class="full-tech-card sv-apt-card">
            <div class="ft-header">
              <div>
                <span class="ft-name">{{ apt.name }}</span>
                <span class="sv-apt-cat" :class="apt.category">
                  {{ APTITUDE_CATEGORY_LABELS[apt.category] }}
                </span>
                <span v-if="getAptitudeActionTag(apt.aptitudeId)" class="ft-action-badge">
                  {{ getAptitudeActionTag(apt.aptitudeId) }}
                </span>
              </div>
              <span v-if="apt.selectedOption && !APTITUDE_CHOICE_OPTIONS[apt.aptitudeId]" class="sv-apt-choice">{{ apt.selectedOption }}</span>
            </div>

            <!-- Seletor de Elemento direto na ficha -->
            <div v-if="APTITUDE_CHOICE_OPTIONS[apt.aptitudeId]?.length" class="sv-apt-inline-row">
              <span class="sv-inline-lbl">Elemento:</span>
              <select
                v-model="apt.selectedOption"
                class="ca-select"
                @change="emitSheetUpdateDebounced()"
              >
                <option v-for="opt in APTITUDE_CHOICE_OPTIONS[apt.aptitudeId]" :key="opt" :value="opt">
                  {{ opt }}
                </option>
              </select>
              <button
                v-if="apt.aptitudeId === 'aura-elemental'"
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.auraElementalActive !== false }"
                @click="aptitudeRuntime.auraElementalActive = aptitudeRuntime.auraElementalActive === false; emitSheetUpdateDebounced()"
              >
                {{ aptitudeRuntime.auraElementalActive !== false ? 'Ativa nos Ataques' : 'Desativada' }}
              </button>
            </div>

            <div v-if="getSheetAptitudeLiveMetric(apt.aptitudeId)" class="sv-apt-metric">
              {{ getSheetAptitudeLiveMetric(apt.aptitudeId) }}
            </div>

            <p class="ft-desc">{{ apt.summary }}</p>

            <!-- Controles Automatizados Específicos -->
            <div v-if="apt.aptitudeId === 'afinidade-ampliada'" class="sv-apt-auto-note">
              ⚡ Automatizada: +{{ 1 + (Number(aptitudes.aura) || 0) }} dano em armas, Aura Elemental, Absorção e Técnicas do elemento escolhido.
            </div>

            <div v-else-if="apt.aptitudeId === 'aura-anuladora'" class="sv-apt-controls">
              <span class="sv-ctrl-meta">Usos: <strong>{{ auraAnuladoraCostChoice ? `${aptitudeRuntime.auraAnuladoraUsed || 0}/${sheet.progression.trainingBonus}` : '' }}</strong></span>
              <select v-model.number="auraAnuladoraCostChoice" class="ca-select">
                <option :value="2">Cond. Fraca (2 PE)</option>
                <option :value="4">Cond. Média (4 PE)</option>
                <option :value="6">Cond. Forte (6 PE)</option>
                <option :value="10">Cond. Extrema (10 PE)</option>
              </select>
              <button type="button" class="btn-use-tech" @click="useAuraAnuladora(auraAnuladoraCostChoice)">
                Anular (-{{ auraAnuladoraCostChoice }} PE)
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'aura-controlada'" class="sv-apt-controls">
              <button type="button" class="btn-use-tech" @click="armAuraControladaFull">
                {{ aptitudeRuntime.auraControladaFullNext ? `Armado: +${Number(aptitudes.aura) || 0} Furtividade` : `1 PE → +${Number(aptitudes.aura) || 0} na Próx. Furtividade` }}
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'aura-de-contencao'" class="sv-apt-controls">
              <span class="sv-ctrl-meta">Usos cena: <strong>{{ aptitudeRuntime.auraDeContencaoUsed || 0 }}/{{ Math.max(1, Math.floor((Number(aptitudes.aura) || 0) / 2)) }}</strong></span>
              <button type="button" class="btn-details" @click="useAuraDeContencao(false)">Rolar Agarrar</button>
              <button type="button" class="btn-use-tech" @click="useAuraDeContencao(true)">Agarrar c/ Vantagem (-1 PE)</button>
            </div>

            <div v-else-if="apt.aptitudeId === 'absorcao-elemental'" class="sv-apt-controls">
              <select v-model="absorcaoElChoice" class="ca-select">
                <option v-for="el in ELEMENTAL_DAMAGE_TYPES" :key="el" :value="el">{{ el }}</option>
              </select>
              <button type="button" class="btn-use-tech" @click="armAbsorcaoElemental(absorcaoElChoice)">
                Absorver (Reação)
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'aura-excessiva'" class="sv-apt-controls">
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.auraExcessivaActive }"
                @click="toggleRuntimeFlag('auraExcessivaActive', 2, apt.name)"
              >
                {{ aptitudeRuntime.auraExcessivaActive ? `Ativa (+${2 * (Number(aptitudes.aura) || 0)} RD)` : 'Ativar (-2 PE)' }}
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'aura-impenetravel'" class="sv-apt-controls">
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.auraImpenetravelActive }"
                @click="toggleRuntimeFlag('auraImpenetravelActive', 3, apt.name)"
              >
                {{ aptitudeRuntime.auraImpenetravelActive ? 'Resistência Física Ativa' : 'Ativar (-3 PE)' }}
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'casulo-de-energia'" class="sv-apt-controls">
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.casuloDeEnergiaActive }"
                @click="toggleRuntimeFlag('casuloDeEnergiaActive', 6, apt.name)"
              >
                {{ aptitudeRuntime.casuloDeEnergiaActive ? 'Casulo Ativo' : 'Formar Casulo (-6 PE)' }}
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'concentrar-aura'" class="sv-apt-controls">
              <span class="sv-ctrl-meta">Desabilitadas: <strong>{{ aptitudeRuntime.concentrarAuraCount || 0 }}/{{ 1 + (Number(aptitudes.aura) || 0) }}</strong></span>
              <button type="button" class="ca-btn-ghost" @click="setConcentrarAuraCount((aptitudeRuntime.concentrarAuraCount || 0) - 1)">-</button>
              <button type="button" class="ca-btn-ghost" @click="setConcentrarAuraCount((aptitudeRuntime.concentrarAuraCount || 0) + 1)">+</button>
              <button type="button" class="btn-use-tech" @click="activateAptitude(apt)">Rolar 1d8</button>
            </div>

            <div v-else-if="apt.aptitudeId === 'golpe-com-aura'" class="sv-apt-controls">
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.golpeComAuraArmed }"
                @click="armGolpeComAura()"
              >
                {{ aptitudeRuntime.golpeComAuraArmed ? `Armado (CD ${spellSaveDC + (Number(aptitudes.aura) || 0)})` : 'Armar Golpe (-1 PE)' }}
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'aura-lacerante'" class="sv-apt-controls">
              <span class="sv-ctrl-meta">CD {{ spellSaveDC }}</span>
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.auraLaceranteActive }"
                @click="toggleRuntimeFlag('auraLaceranteActive', 0, apt.name)"
              >
                {{ aptitudeRuntime.auraLaceranteActive ? 'Ativa (1 rod.)' : 'Ativar' }}
              </button>
              <button type="button" class="btn-use-tech" @click="activateAptitude(apt)">Rolar Dano</button>
            </div>

            <div v-else-if="apt.aptitudeId === 'aura-inofensiva'" class="sv-apt-controls">
              <button type="button" class="btn-use-tech" @click="rollAptitudeSkillCheck('Feitiçaria', 'Aura Inofensiva (Feitiçaria vs Atenção)')">
                Rolar Feitiçaria
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'aura-redirecionadora'" class="sv-apt-controls">
              <button
                type="button"
                class="btn-use-tech"
                @click="spendPeOrNotify(2, 'Aura Redirecionadora') && pushLogEntry(diceRollerAttack(1 + Math.floor((Number(aptitudes.aura) || 0) / 2), '20', 'Aura Redirecionadora'))"
              >
                Redirecionar (-2 PE · +{{ 1 + Math.floor((Number(aptitudes.aura) || 0) / 2) }})
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'canalizar-em-golpe' || apt.aptitudeId === 'canalizacao-avancada' || apt.aptitudeId === 'canalizacao-maxima'" class="sv-apt-controls">
              <input v-model.number="canalizarPeChoice" type="number" min="1" :max="maxCanalizarPe" class="ca-num-input" />
              <button type="button" class="btn-use-tech" @click="armCanalizarEmGolpe(canalizarPeChoice)">
                Armar p/ Ataque (-{{ Math.min(maxCanalizarPe, Math.max(1, canalizarPeChoice)) }} PE)
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'canalizar-energia-reversa'" class="sv-apt-controls">
              <input v-model.number="canalizarErPerChoice" type="number" min="1" :max="sheet.progression.trainingBonus" class="ca-num-input" />
              <button type="button" class="btn-use-tech" @click="armCanalizarEr(canalizarErPerChoice)">
                Armar p/ Ataque (-{{ Math.min(sheet.progression.trainingBonus, Math.max(1, canalizarErPerChoice)) * 2 }} PE)
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'estimulo-muscular' || apt.aptitudeId === 'estimulo-muscular-avancado'" class="sv-apt-controls">
              <input v-model.number="estimuloSkillPeChoice" type="number" min="1" :max="Math.max(1, Number(aptitudes.controleLeitura) || 1)" class="ca-num-input" />
              <button type="button" class="btn-use-tech" @click="useEstimuloMuscular('pericia')">
                +Perícia (-{{ Math.min(Math.max(1, Number(aptitudes.controleLeitura) || 1), Math.max(1, estimuloSkillPeChoice)) }} PE)
              </button>
              <button type="button" class="btn-details" @click="useEstimuloMuscular('movimento')">
                Mov. (-{{ hasAptitude('estimulo-muscular-avancado') ? 2 : 1 }} PE)
              </button>
              <button type="button" class="btn-details" @click="useEstimuloMuscular('pular')">Pular (-1 PE)</button>
              <button type="button" class="btn-details" @click="useEstimuloMuscular('empurrar')">Empurrar (-2 PE)</button>
            </div>

            <div v-else-if="apt.aptitudeId === 'leitura-de-aura'" class="sv-apt-controls">
              <button type="button" class="btn-use-tech" @click="rollAptitudeSkillCheck('Feitiçaria', 'Leitura de Aura (Feitiçaria)')">
                Rolar Feitiçaria
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'leitura-rapida-de-energia'" class="sv-apt-controls">
              <button type="button" class="btn-use-tech" @click="rollAptitudeSkillCheck('Percepção', 'Leitura Rápida de Energia', Number(aptitudes.controleLeitura) || 0)">
                Rolar Percepção (+{{ Number(aptitudes.controleLeitura) || 0 }})
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'rastreio-avancado'" class="sv-apt-controls">
              <button type="button" class="btn-use-tech" @click="rollAptitudeSkillCheck('Investigação', 'Rastreio Avançado (Investigação)')">
                Investigação
              </button>
              <button type="button" class="btn-details" @click="rollAptitudeSkillCheck('Percepção', 'Rastreio Avançado (Percepção)')">
                Percepção
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'projetar-energia' || apt.aptitudeId === 'projecao-avancada' || apt.aptitudeId === 'projecao-maxima'" class="sv-apt-controls">
              <input v-model.number="projecaoPeChoice" type="number" min="1" :max="1 + (Number(aptitudes.controleLeitura) || 0)" class="ca-num-input" />
              <button type="button" class="btn-details" @click="castProjetarEnergia('attack')">🎯 Ataque</button>
              <button type="button" class="btn-use-tech" @click="castProjetarEnergia('damage')">
                💥 Dano (-{{ Math.min(1 + (Number(aptitudes.controleLeitura) || 0), Math.max(1, projecaoPeChoice)) }} PE)
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'energia-reversa' || apt.aptitudeId === 'cura-amplificada'" class="sv-apt-controls">
              <input v-model.number="erPerChoice" type="number" min="1" :max="maxErPer" class="ca-num-input" />
              <button type="button" class="btn-use-tech" @click="castEnergiaReversa">
                💚 Curar {{ Math.min(maxErPer, Math.max(1, erPerChoice)) }} PER (-{{ Math.min(maxErPer, Math.max(1, erPerChoice)) * 2 }} PE)
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'revestimento-de-dominio'" class="sv-apt-controls">
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.revestimentoDeDominioActive }"
                @click="toggleRuntimeFlag('revestimentoDeDominioActive', 5, apt.name)"
              >
                {{ aptitudeRuntime.revestimentoDeDominioActive ? 'Revestimento Ativo' : 'Ativar (-5 PE)' }}
              </button>
              <button v-if="aptitudeRuntime.revestimentoDeDominioActive" type="button" class="btn-use-tech" @click="activateAptitude(apt)">
                Sustentar (-5 PE)
              </button>
            </div>

            <div v-else-if="apt.aptitudeId === 'dominio-simples'" class="sv-apt-controls">
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.dominioSimplesActive }"
                @click="activateDurabilityAptitude('dominioSimplesActive', 'dominioSimplesDurability', 5, 'Domínio Simples')"
              >
                {{ aptitudeRuntime.dominioSimplesActive ? 'Ativo' : 'Erguer (-5 PE)' }}
              </button>
              <span class="sv-ctrl-meta">
                Durab: <strong>{{ aptitudeRuntime.dominioSimplesDurability ?? (Number(aptitudes.barreira) || 0) + 1 }}/{{ (Number(aptitudes.barreira) || 0) + 1 }}</strong>
              </span>
              <button type="button" class="ca-btn-ghost" @click="alterDurability('dominioSimplesActive', 'dominioSimplesDurability', -1)">-</button>
              <button type="button" class="ca-btn-ghost" @click="alterDurability('dominioSimplesActive', 'dominioSimplesDurability', 1)">+</button>
            </div>

            <div v-else-if="apt.aptitudeId === 'cesta-oca-de-vime'" class="sv-apt-controls">
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.cestaOcaActive }"
                @click="activateDurabilityAptitude('cestaOcaActive', 'cestaOcaDurability', 3, 'Cesta Oca de Vime')"
              >
                {{ aptitudeRuntime.cestaOcaActive ? 'Ativa' : 'Ativar (-3 PE)' }}
              </button>
              <span class="sv-ctrl-meta">
                Durab: <strong>{{ aptitudeRuntime.cestaOcaDurability ?? (Number(aptitudes.barreira) || 0) + 1 }}/{{ (Number(aptitudes.barreira) || 0) + 1 }}</strong>
              </span>
              <button type="button" class="ca-btn-ghost" @click="alterDurability('cestaOcaActive', 'cestaOcaDurability', -1)">-</button>
              <button type="button" class="ca-btn-ghost" @click="alterDurability('cestaOcaActive', 'cestaOcaDurability', 1)">+</button>
            </div>

            <div v-else-if="apt.aptitudeId === 'tecnicas-de-barreira' || apt.aptitudeId === 'paredes-resistentes'" class="sv-barrier-box">
              <div class="sv-apt-controls">
                <button type="button" class="btn-use-tech" @click="erectBarrierWall">
                  + Parede (-1 PE · {{ wallMaxHp }} PV)
                </button>
                <span class="sv-ctrl-meta">{{ (aptitudeRuntime.barreiraWalls || []).length }}/6 paredes</span>
              </div>
              <div v-if="(aptitudeRuntime.barreiraWalls || []).length > 0" class="sv-walls-list">
                <div v-for="(wall, wIdx) in aptitudeRuntime.barreiraWalls" :key="wall.id" class="sv-wall-row">
                  <span>Parede {{ wIdx + 1 }}: <strong>{{ wall.hp }}/{{ wall.maxHp }} PV</strong></span>
                  <div class="vital-buttons">
                    <button type="button" class="ca-btn-ghost" @click="alterWallHp(wall.id, -5)">-5</button>
                    <button type="button" class="ca-btn-ghost" @click="alterWallHp(wall.id, -1)">-1</button>
                    <button type="button" class="ca-btn-ghost" @click="alterWallHp(wall.id, 5)">+5</button>
                  </div>
                </div>
              </div>
            </div>

            <div v-else-if="apt.aptitudeId === 'raio-negro' || apt.aptitudeId === 'abencoado-pelas-faiscas-negras'" class="sv-apt-controls">
              <span class="sv-ctrl-meta">Consciência: <strong>{{ aptitudeRuntime.conscienciaAbsolutaStacks || 0 }}/{{ maxKokusenStacks }}</strong></span>
              <button
                type="button"
                class="ca-btn-ghost"
                @click="aptitudeRuntime.conscienciaAbsolutaStacks = Math.max(0, (aptitudeRuntime.conscienciaAbsolutaStacks || 0) - 1); emitSheetUpdateDebounced()"
              >
                -
              </button>
              <button
                type="button"
                class="ca-btn-ghost"
                @click="aptitudeRuntime.conscienciaAbsolutaStacks = Math.min(maxKokusenStacks, (aptitudeRuntime.conscienciaAbsolutaStacks || 0) + 1); emitSheetUpdateDebounced()"
              >
                +
              </button>
              <button
                v-if="apt.aptitudeId === 'abencoado-pelas-faiscas-negras'"
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.posKokusenCenaActive }"
                @click="toggleRuntimeFlag('posKokusenCenaActive', 0, 'Pós-Kokusen')"
              >
                {{ aptitudeRuntime.posKokusenCenaActive ? 'Pós-Kokusen ON' : 'Ativar Pós-Kokusen' }}
              </button>
            </div>

            <div v-else-if="getSheetAptitudeAction(apt.aptitudeId)" class="ft-actions">
              <button type="button" class="btn-use-tech" @click="activateAptitude(apt)">
                {{ getSheetAptitudeAction(apt.aptitudeId)?.buttonLabel }}
              </button>
            </div>
          </div>
        </div>

        <div v-else class="empty-note" style="margin-bottom: 1.75rem;">
          Nenhuma aptidão amaldiçoada selecionada. Clique em "Editar Ficha" para escolher aptidões na aba 7.
        </div>
      </div>

      <div class="section-top-row">
        <div>
          <h2 class="sub-tab-title">Técnicas Amaldiçoadas & Feitiços</h2>
          <div
            v-if="
              talentRuntimeAuto.extraSpellsCount > 0 ||
              talentRuntimeAuto.extraSignatureSpellsCount > 0
            "
            class="sv-talent-tech-badges"
          >
            <span v-if="talentRuntimeAuto.extraSpellsCount > 0" class="sv-combat-chip">
              ✨ +{{ talentRuntimeAuto.extraSpellsCount }} Feitiços Conhecidos (Talento)
            </span>
            <span v-if="talentRuntimeAuto.extraSignatureSpellsCount > 0" class="sv-combat-chip">
              ⭐ +{{ talentRuntimeAuto.extraSignatureSpellsCount }} Marcas Registradas
            </span>
          </div>
        </div>
      </div>

      <div v-if="sheet.build.isRestricted" class="restricted-info-box">
        Personagens com <strong>Restrição Celestial</strong> utilizam artes marciais e ferramentas amaldiçoadas alimentadas por <strong>Estamina</strong>.
      </div>

      <div v-else-if="localTechniques.length > 0" class="full-tech-grid">
        <div v-for="tech in localTechniques" :key="tech.id" class="full-tech-card">
          <div class="ft-header">
            <div>
              <span class="ft-name">{{ tech.name }}</span>
              <span class="ft-action-badge">{{ tech.actionType }}</span>
            </div>
            <span class="ft-cost">
              {{ getTechniqueProfile(tech).effectivePeCost }} PE
              <template v-if="getTechniqueProfile(tech).dcDelta > 0"> · +{{ getTechniqueProfile(tech).dcDelta }} CD</template>
            </span>
          </div>
          <div class="ft-meta">
            <span>Alcance: {{ tech.range }}</span>
            <span v-if="tech.damageDice">
              · Dano: <strong>{{ tech.damageDice }}<template v-if="getTechniqueProfile(tech).extraDice.length > 0"> + {{ getTechniqueProfile(tech).extraDice.join(' + ') }}</template><template v-if="getTechniqueProfile(tech).flatDamageDelta !== 0"> {{ getTechniqueProfile(tech).flatDamageDelta > 0 ? '+' : '-' }} {{ Math.abs(getTechniqueProfile(tech).flatDamageDelta) }}</template></strong>
              ({{ getTechniqueProfile(tech).effectiveDamageType }})
            </span>
          </div>
          <div v-if="tech.damageDice" class="sv-apt-inline-row">
            <span class="sv-inline-lbl">Elemento/Tipo:</span>
            <select v-model="tech.damageType" class="ca-select" @change="emitSheetUpdateDebounced()">
              <option :value="undefined">Padrão (Energético)</option>
              <option v-for="dt in TECHNIQUE_DAMAGE_TYPES" :key="dt" :value="dt">{{ dt }}</option>
            </select>
          </div>
          <div v-if="getTechniqueProfile(tech).activeChips.length > 0" class="sv-combat-chips">
            <span v-for="chip in getTechniqueProfile(tech).activeChips" :key="chip.key" class="sv-combat-chip">
              ⚡ {{ chip.label }}
            </span>
          </div>
          <p class="ft-desc">{{ tech.description }}</p>
          <div class="ft-actions">
            <button type="button" class="btn-use-tech" @click="useTechnique(tech)">
              Lançar Feitiço (-{{ getTechniqueProfile(tech).effectivePeCost }} PE)
            </button>
            <button type="button" class="btn-details" @click="selectedTechModal = tech">
              Pop-up Detalhado
            </button>
          </div>
        </div>
      </div>

      <div v-else class="empty-note">
        Nenhuma técnica cadastrada para este feiticeiro. Edite a ficha para adicionar.
      </div>

      <!-- Binding Vows (#20) -->
      <div class="vows-section-card">
        <h2 class="sub-tab-title">Votos Vinculativos (Pactos Fechados)</h2>
        <div v-if="sheet.bindingVows && sheet.bindingVows.length > 0" class="vows-display-grid">
          <div v-for="vow in sheet.bindingVows" :key="vow.id" class="vow-display-card">
            <h4 class="vow-name-title">{{ vow.name }}</h4>
            <p class="vow-row text-warning"><strong>Restrição:</strong> {{ vow.restriction }}</p>
            <p class="vow-row text-success"><strong>Benefício:</strong> {{ vow.benefit }}</p>
          </div>
        </div>
        <div v-else class="empty-note">
          Nenhum voto vinculativo ativo.
        </div>
      </div>
    </div>

    <!-- TAB: TALENTOS -->
    <div v-if="activeTab === 'talentos'" class="sheet-tab-content">
      <div class="section-top-row">
        <div>
          <h2 class="sub-tab-title">Talentos do Personagem</h2>
          <p class="sub-tab-desc">Talentos gerais e de origem adquiridos (Livro Básico v1.1b) com status de automação.</p>
        </div>
      </div>

      <div
        v-if="
          (sheet.talents && sheet.talents.length > 0) &&
          (talentRuntimeAuto.passiveChips.length > 0 || talentRuntimeAuto.trackers.length > 0)
        "
        class="sv-talent-auto-overview"
      >
        <div v-if="talentRuntimeAuto.passiveChips.length > 0" class="sv-tao-chips">
          <span v-for="chip in talentRuntimeAuto.passiveChips" :key="chip" class="sv-tao-chip">
            ⚡ {{ chip }}
          </span>
        </div>
        <div v-if="talentRuntimeAuto.trackers.length > 0" class="sv-tao-trackers">
          <div v-for="trk in talentRuntimeAuto.trackers" :key="trk.talentId" class="sv-tao-tracker">
            <strong>{{ trk.title }} · {{ trk.value }}</strong>
            <span>{{ trk.detail }}</span>
          </div>
        </div>
      </div>

      <div v-if="sheet.talents && sheet.talents.length > 0" class="sheet-talents-grid">
        <div v-for="tal in sheet.talents" :key="tal.instanceId" class="sheet-talent-card">
          <div class="st-view-header">
            <h4 class="st-view-name">{{ tal.name }}</h4>
            <div class="st-view-badges">
              <span class="st-view-cat" :class="tal.category">
                {{ tal.category === 'origem' ? 'Origem' : 'Geral' }}
              </span>
              <span class="st-auto-badge" :class="getTalentAutomationMeta(tal.talentId).status">
                {{ getTalentAutomationMeta(tal.talentId).label }}
              </span>
            </div>
          </div>
          <div v-if="tal.selectedOption || tal.secondaryOption" class="st-view-choices-row">
            <div v-if="tal.selectedOption" class="st-view-choice">
              Escolha: <strong>{{ tal.selectedOption }}</strong>
            </div>
            <div v-if="tal.secondaryOption" class="st-view-choice">
              Foco: <strong>{{ tal.secondaryOption }}</strong>
            </div>
          </div>
          <div v-if="talentRuntimeAuto.getTalentEffectSummary(tal)" class="st-view-active-effect">
            ⚡ {{ talentRuntimeAuto.getTalentEffectSummary(tal) }}
          </div>
          <p class="st-view-summary">{{ tal.summary }}</p>
          <p class="st-auto-reason">{{ getTalentAutomationMeta(tal.talentId).detail }}</p>
        </div>
      </div>

      <div v-else class="empty-note">
        Nenhum talento selecionado. Clique em "Editar Ficha" para adicionar talentos na aba 7.
      </div>
    </div>

    <!-- TAB: PERÍCIAS (20 Perícias Oficiais) -->
    <div v-if="activeTab === 'pericias'" class="sheet-tab-content">
      <div class="section-top-row">
        <div>
          <h2 class="sub-tab-title">Perícias & Testes de Atributo (p. 284)</h2>
          <p class="sub-tab-desc">Clique sobre qualquer perícia para realizar a rolagem de 1d20 + bônus calculado.</p>
        </div>
        <div v-if="aptitudeRuntime.estimuloMuscularSkillPe || specRuntime.versatilidadeSuporteActive" class="sv-combat-chips">
          <div v-if="aptitudeRuntime.estimuloMuscularSkillPe" class="sv-combat-chip">
            ⚡ Estímulo Muscular armado: +{{ aptitudeRuntime.estimuloMuscularSkillPe * (hasAptitude('estimulo-muscular-avancado') ? 2 : 1) }} na próxima perícia
          </div>
          <div v-if="specRuntime.versatilidadeSuporteActive" class="sv-combat-chip">
            ⚡ Versatilidade ativa: próxima perícia destreinada conta como Treinada
          </div>
        </div>
      </div>

      <div class="skills-interactive-grid">
        <div 
          v-for="sk in sheet.skills" 
          :key="sk.id" 
          class="skill-interactive-card"
          title="Clique para rolar teste de perícia no canto inferior direito"
          @click="rollSkill(sk)"
        >
          <div class="sk-left">
            <span class="sk-name">
              {{ sk.name }}
              <span v-if="getSkillEffectiveState(sk).reasons.length > 0" class="sk-auto-pill">AUTO</span>
            </span>
            <span class="sk-training-tag">
              {{ getSkillEffectiveState(sk).effectiveTraining }} · {{ sk.attribute.toUpperCase() }}
              <template v-if="sk.otherBonus"> · Outros: {{ sk.otherBonus > 0 ? `+${sk.otherBonus}` : sk.otherBonus }}</template>
            </span>
            <span v-if="getSkillEffectiveState(sk).reasons.length > 0" class="sk-talent-hint">
              {{ getSkillEffectiveState(sk).reasons.join(' · ') }}
            </span>
            <div v-if="sk.name === 'Furtividade' && hasAptitude('aura-controlada')" class="sk-apt-row" @click.stop>
              <button
                type="button"
                class="ca-toggle-btn"
                :class="{ on: aptitudeRuntime.auraControladaFullNext }"
                @click="armAuraControladaFull"
              >
                {{ aptitudeRuntime.auraControladaFullNext ? `AU Completo (+${Number(aptitudes.aura) || 0}) ON` : `1 PE → +${Number(aptitudes.aura) || 0}` }}
              </button>
            </div>
            <span v-else-if="sk.name === 'Atletismo' && hasAptitude('aura-de-contencao')" class="sk-apt-hint">
              Agarrar: +{{ Math.floor((Number(aptitudes.aura) || 0) / 2) }}
            </span>
            <span v-else-if="sk.name === 'Percepção' && hasAptitude('leitura-rapida-de-energia')" class="sk-apt-hint">
              +{{ Number(aptitudes.controleLeitura) || 0 }} vs Auras
            </span>
          </div>
          <div class="sk-right-actions">
            <span class="sk-bonus-badge">
              {{ getSkillBonus(sk) >= 0 ? `+${getSkillBonus(sk)}` : getSkillBonus(sk) }}
            </span>
            <div class="btn-dice-icon-pill" title="Rolar com dados">
              <svg class="d20-mini-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
                <polyline points="12 2 12 22" />
                <polyline points="3 8.5 12 13 21 8.5" />
                <polyline points="3 15.5 12 13 21 15.5" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB: INVENTÁRIO -->
    <div v-if="activeTab === 'inventario'" class="sheet-tab-content">
      <div class="section-top-row">
        <div>
          <h2 class="sub-tab-title">Inventário & Equipamentos</h2>
          <p class="sub-tab-desc">Armas selecionadas e todos os seus equipamentos, uniformes, escudos, kits e consumíveis.</p>
        </div>
        <button
          type="button"
          class="btn-use-tech"
          @click="showQuickInvAdd = !showQuickInvAdd"
        >
          {{ showQuickInvAdd ? 'Fechar Catálogo' : '+ Adicionar Item / Equipamento' }}
        </button>
      </div>

      <!-- Barra de Capacidade & Grau -->
      <div class="sv-inv-metrics">
        <div class="sv-inv-card" :class="overloadState.status">
          <span class="sv-inv-lbl">Espaços Ocupados</span>
          <span class="sv-inv-val">{{ usedSpaces }} / {{ carryLimit }}</span>
          <span class="sv-inv-sub">Limite máximo: {{ carryLimit * 2 }} espaços</span>
        </div>
        <div class="sv-inv-card">
          <span class="sv-inv-lbl">Ganho por Grau ({{ sheet.progression.grade }})</span>
          <span class="sv-inv-val grade">{{ gradeBudget.resumo }}</span>
          <span v-if="talentRuntimeAuto.rewardBudgetBonuses.length > 0" class="sv-inv-sub sv-inv-talent-sub">
            Dedicação Recompensadora: {{ talentRuntimeAuto.rewardBudgetBonuses.map(r => `+${r.qtd}× Custo ${r.custo}`).join(' · ') }}
          </span>
          <span v-else class="sv-inv-sub">Equipamentos gratuitos por missão</span>
        </div>
        <div class="sv-inv-card">
          <span class="sv-inv-lbl">Redução de Dano (RD)</span>
          <span class="sv-inv-val">{{ totalDisplayRd }}</span>
          <span class="sv-inv-sub">Inclui escudos e passivas ativas</span>
        </div>
      </div>

      <div v-if="overloadState.status !== 'normal'" class="sv-overload-warn">
        <strong>{{ overloadState.status === 'excedido' ? 'Limite Máximo Excedido!' : 'Sobrecarga Ativa:' }}</strong>
        Carregando {{ usedSpaces }} de {{ carryLimit }} espaços (-5 Defesa e -4,5m Deslocamento).
      </div>

      <div
        v-if="
          equippedEffects.activeDescriptions.length > 0 ||
          talentRuntimeAuto.vitalsBonuses.ignoreShieldDexPenalty
        "
        class="sv-equip-effects"
      >
        <span class="sv-ee-lbl">Equipados:</span>
        <span v-for="(desc, idx) in equippedEffects.activeDescriptions" :key="idx" class="sv-ee-chip">{{ desc }}</span>
        <span v-if="talentRuntimeAuto.vitalsBonuses.ignoreShieldDexPenalty" class="sv-ee-chip sv-ee-chip-talent">
          🛡️ Téc. Defensivas de Escudo: penalidade de DES por escudo ignorada ({{ talentRuntimeAuto.savingThrowStates.destreza.shieldBonus > 0 ? `+${talentRuntimeAuto.savingThrowStates.destreza.shieldBonus} Reflexos` : 'ativo' }})
        </span>
      </div>

      <!-- Painel Rápido para Adicionar Equipamentos / Personalizados -->
      <div v-if="showQuickInvAdd" class="sv-quick-add-panel">
        <div class="sv-custom-item-row">
          <input v-model="quickCustomItem.name" type="text" placeholder="Item personalizado (ex: Pepita de ouro)..." class="sv-input sv-input-wide" />
          <select v-model="quickCustomItem.category" class="sv-input">
            <option value="outro">Outro</option>
            <option value="acessorio">Acessório</option>
            <option value="uniforme">Uniforme</option>
            <option value="escudo">Escudo</option>
            <option value="kit">Kit</option>
            <option value="farmaco">Fármaco</option>
            <option value="mistura">Mistura</option>
            <option value="talisma">Talismã</option>
            <option value="espiritual">Espiritual</option>
          </select>
          <input v-model.number="quickCustomItem.quantity" type="number" min="1" placeholder="Qtd" class="sv-input sv-input-sm" title="Quantidade" />
          <input v-model.number="quickCustomItem.spaces" type="number" min="0" step="0.5" placeholder="Peso" class="sv-input sv-input-sm" title="Espaços" />
          <input v-model.number="quickCustomItem.cost" type="number" min="0" placeholder="Preço" class="sv-input sv-input-sm" title="Custo" />
          <button type="button" class="btn-use-tech" @click="addQuickCustomItem">+ Criar</button>
        </div>

        <div class="sv-catalog-search-row">
          <input v-model="quickInvSearch" type="text" placeholder="Buscar no catálogo oficial..." class="sv-input sv-input-wide" />
          <div class="sv-cat-pills">
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'todos' }" @click="quickInvFilter = 'todos'">Todos</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'uniforme' }" @click="quickInvFilter = 'uniforme'">Uniformes</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'escudo' }" @click="quickInvFilter = 'escudo'">Escudos</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'kit' }" @click="quickInvFilter = 'kit'">Kits</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'acessorio' }" @click="quickInvFilter = 'acessorio'">Acessórios</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'farmaco' }" @click="quickInvFilter = 'farmaco'">Fármacos</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'mistura' }" @click="quickInvFilter = 'mistura'">Misturas</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'talisma' }" @click="quickInvFilter = 'talisma'">Talismãs</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'espiritual' }" @click="quickInvFilter = 'espiritual'">Espirituais</button>
            <button type="button" class="sv-pill-btn" :class="{ active: quickInvFilter === 'arma' }" @click="quickInvFilter = 'arma'">Armas</button>
          </div>
        </div>

        <div class="sv-catalog-grid">
          <div v-for="entry in quickCatalogEntries" :key="entry.key" class="sv-catalog-card">
            <div class="sv-cc-top">
              <div>
                <div class="sv-cc-name">{{ entry.name }}</div>
                <div class="sv-cc-meta">{{ INVENTORY_CATEGORY_LABELS[entry.category] }} · {{ entry.spaces }} esp. · Custo {{ entry.cost }}</div>
              </div>
              <button type="button" class="sv-cc-add" @click="entry.onAdd()">+</button>
            </div>
            <p class="sv-cc-desc">{{ entry.summary }}</p>
          </div>
        </div>
      </div>

      <!-- Tabela INVENTÁRIO -->
      <div class="sv-inv-table-wrap">
        <div class="sv-inv-banner">INVENTÁRIO</div>
        <table class="sv-inv-table">
          <thead>
            <tr>
              <th>NOME DO ITEM</th>
              <th class="col-center">QUANT.</th>
              <th class="col-center">PESO</th>
              <th class="col-center">PREÇO</th>
              <th class="col-center">EQUIP.</th>
              <th class="col-right">AÇÕES</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="physicalWeapons.length === 0 && localInventory.length === 0">
              <td colspan="6" class="sv-inv-empty">Nenhum item no inventário.</td>
            </tr>

            <tr v-for="wp in physicalWeapons" :key="`sv-wp-${wp.id}`">
              <td>
                <div class="sv-item-head">
                  <span class="sv-item-name">{{ wp.name }}</span>
                  <span class="sv-badge arma">Arma</span>
                </div>
                <div class="sv-item-sub">{{ wp.damageDice }} ({{ wp.damageType }}) · Crítico {{ wp.critical }}</div>
              </td>
              <td class="col-center">
                <div class="sv-qty-stepper">
                  <button type="button" class="sv-qty-btn" @click="alterWeaponQuantity(wp, -1)">-</button>
                  <span>{{ wp.quantity ?? 1 }}</span>
                  <button type="button" class="sv-qty-btn" @click="alterWeaponQuantity(wp, 1)">+</button>
                </div>
              </td>
              <td class="col-center">{{ getWeaponDefaultSpaces(wp) }}</td>
              <td class="col-center">{{ getWeaponDefaultCost(wp) }}</td>
              <td class="col-center">
                <button
                  type="button"
                  class="sv-equip-btn"
                  :class="{ on: wp.equipped !== false }"
                  @click="toggleWeaponEquipped(wp)"
                >
                  {{ wp.equipped !== false ? 'Sim' : 'Não' }}
                </button>
              </td>
              <td class="col-right">
                <button type="button" class="sv-del-btn" @click="removeSheetWeapon(wp.id)" title="Remover arma">✕</button>
              </td>
            </tr>

            <tr v-for="item in localInventory" :key="`sv-it-${item.id}`">
              <td>
                <div class="sv-item-head">
                  <span class="sv-item-name">{{ item.name }}</span>
                  <span class="sv-badge" :class="item.category">{{ INVENTORY_CATEGORY_LABELS[item.category] }}</span>
                </div>
                <div v-if="item.summary" class="sv-item-sub">{{ item.summary }}</div>
              </td>
              <td class="col-center">
                <div class="sv-qty-stepper">
                  <button type="button" class="sv-qty-btn" @click="alterItemQuantity(item, -1)">-</button>
                  <span>{{ item.quantity }}</span>
                  <button type="button" class="sv-qty-btn" @click="alterItemQuantity(item, 1)">+</button>
                </div>
              </td>
              <td class="col-center">{{ item.spaces }}</td>
              <td class="col-center">{{ item.cost }}</td>
              <td class="col-center">
                <button
                  v-if="item.category === 'uniforme' || item.category === 'escudo' || item.category === 'acessorio' || item.category === 'outro'"
                  type="button"
                  class="sv-equip-btn"
                  :class="{ on: item.equipped !== false }"
                  @click="toggleItemEquipped(item)"
                >
                  {{ item.equipped !== false ? 'Sim' : 'Não' }}
                </button>
                <span v-else class="sv-dash">—</span>
              </td>
              <td class="col-right">
                <button type="button" class="sv-del-btn" @click="removeSheetInventoryItem(item.id)" title="Remover item">✕</button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="sv-inv-foot">
              <td class="sv-foot-lbl">Espaços Ocupados</td>
              <td class="col-center sv-foot-val" :class="{ warn: overloadState.status !== 'normal' }">{{ usedSpaces }}</td>
              <td colspan="2" class="sv-foot-lbl text-right">Limite de Espaços</td>
              <td colspan="2" class="col-center sv-foot-val">{{ carryLimit }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- TAB: BIOGRAFIA & DADOS -->
    <div v-if="activeTab === 'pessoal'" class="sheet-tab-content">
      <div class="bio-grid">
        <div class="bio-card">
          <h4 class="bio-section-title">Aspectos Físicos</h4>
          <ul class="bio-list">
            <li><strong>Idade:</strong> {{ sheet.personal.age || 'Não informada' }}</li>
            <li><strong>Gênero:</strong> {{ sheet.personal.gender || 'Não informado' }}</li>
            <li><strong>Altura:</strong> {{ sheet.personal.height || 'Não informada' }}</li>
            <li><strong>Peso:</strong> {{ sheet.personal.weight || 'Não informado' }}</li>
          </ul>
        </div>

        <div class="bio-card col-span-2">
          <h4 class="bio-section-title">Aparência</h4>
          <p class="bio-text">{{ sheet.personal.appearance || 'Sem descrição física informada.' }}</p>
        </div>

        <div class="bio-card col-span-2">
          <h4 class="bio-section-title">Personalidade & Traços</h4>
          <p class="bio-text">{{ sheet.personal.personality || 'Sem descrição de personalidade informada.' }}</p>
        </div>

        <div class="bio-card col-span-2">
          <h4 class="bio-section-title">Histórico / Background</h4>
          <p class="bio-text">{{ sheet.personal.history || 'Sem histórico detalhado informado.' }}</p>
        </div>

        <div class="bio-card col-span-2">
          <h4 class="bio-section-title">Vínculos, Mentores & Aliados</h4>
          <p class="bio-text">{{ sheet.personal.allies || 'Nenhum aliado registrado.' }}</p>
        </div>
      </div>
    </div>

    <!-- POP-UP MODAL: Técnica em Detalhes (Requisito 19) -->
    <div v-if="selectedTechModal" class="modal-overlay" @click.self="selectedTechModal = null">
      <div class="tech-modal-card">
        <div class="tech-modal-header">
          <div>
            <h3 class="modal-tech-title">{{ selectedTechModal.name }}</h3>
            <span class="tech-action-tag">{{ selectedTechModal.actionType }}</span>
          </div>
          <button type="button" class="close-btn" @click="selectedTechModal = null">✕</button>
        </div>

        <div class="tech-modal-props">
          <div class="prop-badge">
            <span>Custo:</span>
            <strong>{{ getTechniqueProfile(selectedTechModal).effectivePeCost }} {{ sheet.build.isRestricted ? 'Estamina' : 'PE' }}</strong>
          </div>
          <div class="prop-badge">
            <span>Alcance:</span>
            <strong>{{ selectedTechModal.range }}</strong>
          </div>
          <div v-if="selectedTechModal.damageDice" class="prop-badge">
            <span>Dano / Dados:</span>
            <strong>
              {{ selectedTechModal.damageDice }}
              <template v-if="getTechniqueProfile(selectedTechModal).extraDice.length > 0">
                + {{ getTechniqueProfile(selectedTechModal).extraDice.join(' + ') }}
              </template>
              <template v-if="getTechniqueProfile(selectedTechModal).flatDamageDelta !== 0">
                {{ getTechniqueProfile(selectedTechModal).flatDamageDelta > 0 ? '+' : '-' }} {{ Math.abs(getTechniqueProfile(selectedTechModal).flatDamageDelta) }}
              </template>
            </strong>
          </div>
          <div v-if="getTechniqueProfile(selectedTechModal).dcDelta > 0" class="prop-badge">
            <span>Bônus de CD:</span>
            <strong>+{{ getTechniqueProfile(selectedTechModal).dcDelta }} CD</strong>
          </div>
        </div>

        <div class="tech-modal-desc">
          <h4 class="desc-heading">Efeito & Regras da Técnica:</h4>
          <p>{{ selectedTechModal.description }}</p>
        </div>

        <div class="tech-modal-footer">
          <button 
            type="button" 
            class="btn-use-tech"
            @click="useTechnique(selectedTechModal); selectedTechModal = null;"
          >
            Executar Técnica (-{{ getTechniqueProfile(selectedTechModal).effectivePeCost }} {{ sheet.build.isRestricted ? 'Estamina' : 'PE' }})
          </button>
          <button type="button" class="btn-cancel" @click="selectedTechModal = null">
            Fechar
          </button>
        </div>
      </div>
    </div>

    <!-- Level-Up Alert Modal (in-app alert when added XP reaches a new level) -->
    <div
      v-if="levelUpAlert"
      class="xp-alert-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="levelup-alert-title"
      @click.self="levelUpAlert = null"
    >
      <div class="xp-alert-card">
        <div class="xp-alert-header">
          <span class="xp-alert-kicker">XP Suficiente Alcançado</span>
          <h3 id="levelup-alert-title" class="xp-alert-title">
            Pronto para subir para o Nível {{ levelUpAlert.toLevel }}!
          </h3>
        </div>
        <p class="xp-alert-body">
          Ao adicionar <strong>+{{ formatXp(levelUpAlert.addedAmount) }} XP</strong>,
          <strong>{{ sheet.personal.name }}</strong> chegou a
          <strong>{{ formatXp(levelUpAlert.currentXp) }} XP</strong>
          (mínimo de {{ formatXp(levelUpAlert.requiredXp) }} XP para o Nível {{ levelUpAlert.toLevel }}).
        </p>

        <div class="xp-alert-stats">
          <div class="xp-alert-stat">
            <span>Nível</span>
            <strong>{{ levelUpAlert.fromLevel }} → {{ levelUpAlert.toLevel }}</strong>
          </div>
          <div class="xp-alert-stat">
            <span>Bônus de Treinamento</span>
            <strong>+{{ levelUpAlert.fromBt }} → +{{ levelUpAlert.toBt }}</strong>
          </div>
          <div class="xp-alert-stat">
            <span>Grau</span>
            <strong>{{ levelUpAlert.toGrade }}</strong>
          </div>
        </div>

        <p class="xp-alert-hint">
          Ao confirmar, PV, PE, Defesa, Bônus de Treinamento e Grau serão recalculados e salvos. Você também pode abrir o editor para escolher novas habilidades e talentos do nível.
        </p>

        <div class="xp-alert-actions">
          <button
            type="button"
            class="btn-xp-levelup"
            :disabled="isSaving"
            @click="handleLevelUp(levelUpAlert.toLevel)"
          >
            Subir para o Nível {{ levelUpAlert.toLevel }}
          </button>
          <button
            type="button"
            class="btn-xp-secondary"
            @click="levelUpAlert = null; emit('edit', sheet)"
          >
            Editar Ficha
          </button>
          <button
            type="button"
            class="btn-cancel"
            @click="levelUpAlert = null"
          >
            Depois
          </button>
        </div>
      </div>
    </div>

    <!-- Official Experience Table Modal -->
    <ExperienceTableModal
      :open="showXpTable"
      :current-level="sheet.progression.level"
      :current-xp="localExperience"
      @close="showXpTable = false"
    />

    <!-- Dedicated Print View (mounted on body when printer button is clicked) -->
    <CharacterSheetPrint
      v-if="isPrintMode && printSummary"
      :sheet="sheet"
      :summary="printSummary"
      :print-blocked-hint="printBlockedHint"
      @print="triggerBrowserPrint"
      @close="closePrintMode"
    />
  </div>
</template>

<style scoped>
.sheet-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem 1.5rem 5rem;
  width: 100%;
}

.sheet-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.btn-sheet-nav {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 0.9rem;
  cursor: pointer;
  padding: 0.4rem 0.2rem;
}

.btn-sheet-print {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border-hover);
  color: var(--color-text-main);
  border-radius: 6px;
  padding: 0.5rem 0.9rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.btn-sheet-print:hover:not(:disabled) {
  border-color: var(--color-accent);
  background-color: var(--color-bg-surface-elevated);
}

.btn-sheet-print:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.printer-mini-svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}

.btn-sheet-edit {
  background-color: var(--color-bg-surface-elevated);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 6px;
  padding: 0.5rem 1rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.sheet-top-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.btn-sheet-dice {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, #7f1d1d, #450a0a);
  border: 1px solid #ef4444;
  color: #fff;
  border-radius: 6px;
  padding: 0.5rem 0.85rem;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-sheet-dice:hover {
  background: linear-gradient(135deg, #991b1b, #581c87);
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.4);
}

.d20-mini-svg {
  width: 16px;
  height: 16px;
  stroke: currentColor;
  flex-shrink: 0;
}

.attr-header-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.attr-dice-icon {
  width: 13px;
  height: 13px;
  stroke: #ef4444;
  opacity: 0.8;
}

.st-dice-svg {
  width: 14px;
  height: 14px;
  stroke: currentColor;
  margin-left: 2px;
  opacity: 0.85;
}

.sk-right-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-dice-icon-pill {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: rgba(220, 38, 38, 0.15);
  border: 1px solid rgba(220, 38, 38, 0.4);
  border-radius: 6px;
  color: #ef4444;
  transition: all 0.15s ease;
}

.skill-interactive-card:hover .btn-dice-icon-pill {
  background: #dc2626;
  color: #ffffff;
  transform: scale(1.05);
}

/* Hero card */
.sheet-hero-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1.75rem 2rem;
  margin-bottom: 1.5rem;
  gap: 2rem;
  flex-wrap: wrap;
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.avatar-box {
  width: 72px;
  height: 72px;
  border-radius: 10px;
  overflow: hidden;
  border: 2px solid var(--color-border);
  background-color: var(--color-bg-base);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--color-accent);
}

.char-title {
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--color-text-main);
  margin-bottom: 0.25rem;
}

.char-tags {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  flex-wrap: wrap;
}

.tag-grade {
  color: #38bdf8;
  font-weight: 700;
}

.char-occupation {
  font-size: 0.8rem;
  color: var(--color-text-subtle);
  margin-top: 0.25rem;
}

.hero-right-kpis {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}

.kpi-box {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.6rem 0.85rem;
  text-align: center;
  min-width: 80px;
}

.kpi-label {
  display: block;
  font-size: 0.7rem;
  color: var(--color-text-subtle);
  font-weight: 600;
  text-transform: uppercase;
}

.kpi-val {
  display: block;
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--color-text-main);
  font-variant-numeric: tabular-nums;
}

/* Dice feed */
.dice-feed {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 1.5rem;
}

.dice-feed-item {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.5rem 0.85rem;
  font-size: 0.85rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.dice-feed-item.crit {
  border-color: #f59e0b;
  background-color: rgba(245, 158, 11, 0.1);
}

.crit-badge {
  background-color: #f59e0b;
  color: #000000;
  font-size: 0.7rem;
  font-weight: 800;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
}

.dice-feed-label {
  font-weight: 700;
  color: #38bdf8;
}

.dice-feed-text {
  font-variant-numeric: tabular-nums;
  color: var(--color-text-main);
}

/* Vitals card */
.vitals-dashboard-card {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.vital-control-block {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.vital-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.vital-title {
  display: block;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.text-red {
  color: #ef4444;
}

.text-blue {
  color: #3b82f6;
}

.vital-numbers {
  font-size: 1.25rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-main);
}

.vital-buttons {
  display: flex;
  gap: 0.3rem;
}

.btn-vital-action {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.3rem 0.6rem;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-vital-action:hover {
  border-color: var(--color-accent);
}

.track-bar {
  height: 10px;
  background-color: var(--color-bg-base);
  border-radius: 5px;
  overflow: hidden;
}

.fill-bar {
  height: 100%;
  transition: width 0.25s ease;
}

.fill-red {
  background-color: #ef4444;
}

.fill-blue {
  background-color: #3b82f6;
}

/* 6 Attributes interactive */
.attributes-grid-interactive {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.85rem;
  margin-bottom: 2rem;
}

.attr-card-roll {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 1rem 0.6rem;
  text-align: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.attr-card-roll:hover {
  border-color: var(--color-accent);
  transform: translateY(-2px);
}

.attr-abbr {
  display: block;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--color-text-subtle);
}

.attr-score {
  display: block;
  font-size: 1.6rem;
  font-weight: 900;
  color: var(--color-text-main);
  font-variant-numeric: tabular-nums;
  margin: 0.2rem 0;
}

.attr-raw {
  display: block;
  font-size: 0.7rem;
  color: #38bdf8;
}

/* Tabs nav */
.sheet-tabs-nav {
  display: flex;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 4px;
  margin-bottom: 1.5rem;
  gap: 4px;
  overflow-x: auto;
}

.s-tab-btn {
  flex: 1;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 0.85rem;
  font-weight: 600;
  padding: 0.65rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}

.s-tab-btn.active {
  background-color: var(--color-bg-surface-elevated);
  color: var(--color-text-main);
}

/* Tab content */
.sheet-tab-content {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 2rem;
}

.traits-container {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
  margin-bottom: 2rem;
}

.trait-display-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
}

.trait-header-title {
  font-size: 0.95rem;
  font-weight: 700;
  color: #38bdf8;
  margin-bottom: 0.5rem;
}

.trait-text {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  line-height: 1.5;
}

.subsection-header {
  font-size: 1.15rem;
  font-weight: 700;
  margin-bottom: 1rem;
  color: var(--color-text-main);
}

/* Techniques */
.sub-tab-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin-bottom: 0.25rem;
}

.sub-tab-desc {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  margin-bottom: 1.25rem;
}

.quick-tech-grid,
.full-tech-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.25rem;
}

.quick-tech-card,
.full-tech-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.qt-header,
.ft-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.qt-name,
.ft-name {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--color-text-main);
}

.qt-cost,
.ft-cost {
  font-size: 0.8rem;
  font-weight: 700;
  color: #3b82f6;
  background-color: rgba(59, 130, 246, 0.1);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
}

.ft-action-badge {
  font-size: 0.725rem;
  color: #38bdf8;
  background-color: rgba(56, 189, 248, 0.1);
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  margin-left: 0.5rem;
}

.ft-meta {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.qt-desc,
.ft-desc {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  line-height: 1.4;
}

.qt-actions,
.ft-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: auto;
  padding-top: 0.5rem;
}

.btn-use-tech {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.45rem 0.85rem;
  font-size: 0.825rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-details {
  background: none;
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 6px;
  padding: 0.45rem 0.75rem;
  font-size: 0.825rem;
  cursor: pointer;
}

.vows-section-card {
  margin-top: 2.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--color-border);
}

.vows-display-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.25rem;
  margin-top: 1rem;
}

.vow-display-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
}

.vow-name-title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin-bottom: 0.4rem;
}

.vow-row {
  font-size: 0.825rem;
  line-height: 1.4;
  margin-bottom: 0.35rem;
}

.text-warning {
  color: #fbbf24;
}

.text-success {
  color: #34d399;
}

/* Skills interactive */
.skills-interactive-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0.85rem;
}

.skill-interactive-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.75rem 1rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.skill-interactive-card:hover {
  border-color: var(--color-accent);
  transform: translateY(-1px);
}

.sk-left {
  display: flex;
  flex-direction: column;
}

.sk-name {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-text-main);
}

.sk-training-tag {
  font-size: 0.725rem;
  color: var(--color-text-subtle);
}

.sk-bonus-badge {
  font-size: 1.15rem;
  font-weight: 800;
  color: #38bdf8;
  font-variant-numeric: tabular-nums;
}

/* Biography */
.bio-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
}

.col-span-2 {
  grid-column: span 2;
}

.bio-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
}

.bio-section-title {
  font-size: 0.9rem;
  font-weight: 700;
  color: #38bdf8;
  margin-bottom: 0.5rem;
}

.bio-list {
  list-style: none;
  font-size: 0.875rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.bio-text {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  line-height: 1.5;
}

/* Pop-up modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  z-index: 100;
  backdrop-filter: blur(4px);
}

.tech-modal-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 2rem;
  width: 100%;
  max-width: 500px;
}

.tech-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1.25rem;
}

.modal-tech-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--color-text-main);
  margin-bottom: 0.25rem;
}

.close-btn {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 1.2rem;
  cursor: pointer;
}

.tech-modal-props {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.25rem;
  flex-wrap: wrap;
}

.prop-badge {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.4rem 0.75rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.desc-heading {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin-bottom: 0.4rem;
}

.tech-modal-desc {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  line-height: 1.5;
  background-color: var(--color-bg-base);
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1.5rem;
}

.tech-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-cancel {
  background: none;
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 6px;
  padding: 0.5rem 1rem;
  font-size: 0.85rem;
  cursor: pointer;
}

.empty-note {
  font-size: 0.85rem;
  color: var(--color-text-subtle);
  font-style: italic;
  padding: 1.5rem;
  text-align: center;
}

.restricted-info-box {
  background-color: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.3);
  color: #fde68a;
  border-radius: 8px;
  padding: 1rem;
  font-size: 0.875rem;
}

/* Saving Throws (Salvaguardas) */
.sheet-saving-throws-section {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem 1.25rem;
  margin-bottom: 2rem;
}

.st-section-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.85rem;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.st-section-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-text-main);
}

.st-section-badge {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  letter-spacing: 0.05em;
}

.st-dc-chip {
  background: rgba(147, 51, 234, 0.15);
  border: 1px solid rgba(147, 51, 234, 0.35);
  color: #d8b4fe;
  font-size: 0.78rem;
  padding: 0.25rem 0.6rem;
  border-radius: 6px;
}

.st-dc-chip strong {
  color: #ffffff;
}

.st-interactive-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.6rem;
}

.st-roll-pill {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.5rem 0.6rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: all 0.15s ease;
  color: var(--color-text-main);
}

.st-roll-pill:hover {
  border-color: #38bdf8;
  background-color: rgba(56, 189, 248, 0.08);
  transform: translateY(-1px);
}

.st-roll-pill.trained {
  border-color: rgba(56, 189, 248, 0.5);
  background: rgba(56, 189, 248, 0.06);
}

.st-dot {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.st-roll-pill.trained .st-dot {
  color: #38bdf8;
}

.st-pill-attr {
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.st-pill-bonus {
  font-size: 0.9rem;
  font-weight: 800;
  color: #38bdf8;
  font-family: monospace;
}

/* Quick Attacks & Weapons */
.quick-attacks-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.quick-attack-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
}

.qa-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.qa-badge {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  background: rgba(255, 255, 255, 0.1);
  color: var(--color-text-muted);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.qa-badge.curse {
  background: rgba(147, 51, 234, 0.18);
  color: #c084fc;
}

.qa-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: #ffffff;
  margin: 0;
}

.qa-formula {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  margin-bottom: 1rem;
}

.qa-actions {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.btn-roll-atk {
  background-color: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #38bdf8;
  border-radius: 6px;
  padding: 0.45rem 0.85rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-roll-atk:hover {
  background-color: rgba(56, 189, 248, 0.25);
  transform: translateY(-1px);
}

.btn-roll-dmg {
  background-color: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #f87171;
  border-radius: 6px;
  padding: 0.45rem 0.85rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-roll-dmg:hover {
  background-color: rgba(239, 68, 68, 0.25);
  transform: translateY(-1px);
}

.weapons-section-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.weapons-count {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.empty-sheet-msg {
  background-color: var(--color-bg-surface);
  border: 1px dashed var(--color-border);
  border-radius: 8px;
  padding: 2rem;
  text-align: center;
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.sheet-weapons-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.25rem;
}

.sheet-weapon-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  transition: border-color 0.15s ease;
}

.sheet-weapon-card:hover {
  border-color: rgba(255, 255, 255, 0.2);
}

.sw-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.75rem;
}

.sw-cat {
  display: inline-block;
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.1);
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  margin-bottom: 0.2rem;
}

.sw-name {
  font-size: 1.15rem;
  font-weight: 700;
  color: #ffffff;
  margin: 0;
}

.sw-crit-range {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.sw-crit-range strong {
  color: #ffffff;
}

.sw-details-box {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem;
  background: var(--color-bg-base);
  border-radius: 6px;
  padding: 0.7rem;
  margin-bottom: 0.75rem;
}

.sw-detail-col {
  display: flex;
  flex-direction: column;
}

.sw-lbl {
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.sw-val {
  font-size: 1rem;
  font-weight: 800;
  font-family: monospace;
}

.atk-highlight {
  color: #38bdf8;
}

.dmg-highlight {
  color: #f87171;
}

.sw-dtype {
  font-size: 0.75rem;
  font-weight: normal;
  color: var(--color-text-muted);
  margin-left: 0.2rem;
}

.sw-props {
  font-size: 0.8rem;
  color: #f59e0b;
  margin-bottom: 0.4rem;
}

.sw-desc {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  line-height: 1.4;
  margin-bottom: 1rem;
  flex: 1;
}

.sw-roll-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: auto;
  flex-wrap: wrap;
}

.btn-wp-atk {
  flex: 1;
  background-color: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #38bdf8;
  border-radius: 6px;
  padding: 0.5rem 0.6rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-wp-atk:hover {
  background-color: rgba(56, 189, 248, 0.25);
}

.btn-wp-dmg {
  flex: 1;
  background-color: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #f87171;
  border-radius: 6px;
  padding: 0.5rem 0.6rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-wp-dmg:hover {
  background-color: rgba(239, 68, 68, 0.25);
}

.btn-wp-crit {
  background-color: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.4);
  color: #fbbf24;
  border-radius: 6px;
  padding: 0.5rem 0.6rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-wp-crit:hover {
  background-color: rgba(245, 158, 11, 0.25);
}

@media (max-width: 900px) {
  .attributes-grid-interactive {
    grid-template-columns: repeat(3, 1fr);
  }
  .st-interactive-row {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 640px) {
  .vitals-dashboard-card {
    grid-template-columns: 1fr;
  }
  .attributes-grid-interactive {
    grid-template-columns: repeat(2, 1fr);
  }
  .st-interactive-row {
    grid-template-columns: repeat(2, 1fr);
  }
  .traits-container,
  .bio-grid {
    grid-template-columns: 1fr;
  }
  .col-span-2 {
    grid-column: span 1;
  }
}
.saving-indicator {
  font-size: 0.78rem;
  color: #fbbf24;
  font-weight: 600;
  padding: 0.3rem 0.6rem;
  background: rgba(245, 158, 11, 0.1);
  border-radius: 6px;
}
.btn-sheet-edit:disabled { opacity: 0.5; cursor: not-allowed; }

/* Níveis de Aptidão na Ficha */
.sheet-aptitudes-section {
  margin-bottom: 2rem;
}

.sheet-aptitudes-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
  flex-wrap: wrap;
}

.aptitude-hint {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.sheet-aptitudes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1rem;
}

.sheet-aptitude-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.sa-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.sa-name {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--color-text-main);
}

.sa-badge {
  font-size: 0.74rem;
  font-weight: 700;
  color: #c084fc;
  background: rgba(147, 51, 234, 0.14);
  border: 1px solid rgba(147, 51, 234, 0.35);
  border-radius: 6px;
  padding: 0.15rem 0.5rem;
  white-space: nowrap;
}

.sa-desc {
  font-size: 0.76rem;
  color: var(--color-text-muted);
  line-height: 1.35;
}

.sa-pips {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.35rem;
  margin-top: auto;
}

.sa-pip-btn {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 5px;
  padding: 0.35rem 0;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sa-pip-btn:hover {
  border-color: #38bdf8;
  color: var(--color-text-main);
}

.sa-pip-btn.filled {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.4);
  color: #7dd3fc;
}

.sa-pip-btn.active {
  background-color: var(--color-accent);
  border-color: var(--color-accent);
  color: #ffffff;
}

/* Talentos na Ficha */
.sheet-talents-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.15rem;
}

.sheet-talent-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.st-view-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
}

.st-view-name {
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--color-text-main);
}

.st-view-cat {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
  white-space: nowrap;
}

.st-view-cat.geral {
  background: rgba(56, 189, 248, 0.12);
  color: #38bdf8;
}

.st-view-cat.origem {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
}

.st-view-choice {
  font-size: 0.78rem;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 5px;
  padding: 0.25rem 0.55rem;
  align-self: flex-start;
}

.st-view-summary {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  line-height: 1.45;
}

/* Inventário na Ficha */
.sv-inv-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 0.9rem;
  margin-bottom: 1.1rem;
}

.sv-inv-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.85rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.sv-inv-card.sobrecarga {
  border-color: rgba(245, 158, 11, 0.55);
  background: rgba(245, 158, 11, 0.08);
}

.sv-inv-card.excedido {
  border-color: rgba(239, 68, 68, 0.6);
  background: rgba(239, 68, 68, 0.1);
}

.sv-inv-lbl {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--color-text-subtle);
}

.sv-inv-val {
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--color-text-main);
}

.sv-inv-val.grade {
  font-size: 0.95rem;
  color: #38bdf8;
}

.sv-inv-sub {
  font-size: 0.74rem;
  color: var(--color-text-muted);
}

.sv-overload-warn {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.4);
  color: #fde68a;
  border-radius: 8px;
  padding: 0.7rem 1rem;
  font-size: 0.84rem;
  margin-bottom: 1rem;
}

.sv-equip-effects {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 1rem;
}

.sv-ee-lbl {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--color-text-subtle);
}

.sv-ee-chip {
  font-size: 0.74rem;
  font-weight: 600;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.25);
  border-radius: 4px;
  padding: 0.15rem 0.45rem;
}

.sv-quick-add-panel {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1.25rem;
}

.sv-custom-item-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.85rem;
}

.sv-input {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 6px;
  padding: 0.4rem 0.65rem;
  font-size: 0.82rem;
}

.sv-input-wide {
  flex: 1;
  min-width: 200px;
}

.sv-input-sm {
  width: 75px;
  text-align: center;
}

.sv-catalog-search-row {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-bottom: 0.85rem;
}

.sv-cat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.sv-pill-btn {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 5px;
  padding: 0.3rem 0.65rem;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.sv-pill-btn.active {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: #ffffff;
}

.sv-catalog-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 0.65rem;
  max-height: 320px;
  overflow-y: auto;
  padding-right: 0.25rem;
}

.sv-catalog-card {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.65rem 0.75rem;
}

.sv-cc-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  margin-bottom: 0.3rem;
}

.sv-cc-name {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--color-text-main);
}

.sv-cc-meta {
  font-size: 0.7rem;
  color: var(--color-text-subtle);
}

.sv-cc-add {
  background: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 4px;
  width: 24px;
  height: 24px;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
}

.sv-cc-desc {
  font-size: 0.74rem;
  color: var(--color-text-muted);
  line-height: 1.35;
}

.sv-inv-table-wrap {
  border: 1px solid var(--color-border);
  border-radius: 8px;
  overflow-x: auto;
  background-color: var(--color-bg-base);
}

.sv-inv-banner {
  background: linear-gradient(90deg, rgba(190, 18, 60, 0.38), rgba(88, 28, 135, 0.32));
  color: #ffffff;
  font-weight: 800;
  font-size: 0.92rem;
  letter-spacing: 0.08em;
  text-align: center;
  padding: 0.55rem 1rem;
  border-bottom: 1px solid var(--color-border);
}

.sv-inv-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.sv-inv-table th,
.sv-inv-table td {
  padding: 0.65rem 0.85rem;
  border-bottom: 1px solid var(--color-border);
  vertical-align: middle;
}

.sv-inv-table th {
  background-color: var(--color-bg-surface);
  color: var(--color-text-subtle);
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  text-align: left;
}

.sv-inv-table .col-center {
  text-align: center;
}

.sv-inv-table .col-right {
  text-align: right;
}

.sv-inv-empty {
  text-align: center;
  padding: 1.75rem !important;
  color: var(--color-text-subtle);
  font-style: italic;
}

.sv-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.sv-item-name {
  font-weight: 700;
  color: var(--color-text-main);
}

.sv-item-sub {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
}

.sv-badge {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.1rem 0.45rem;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.15);
  color: #cbd5e1;
}

.sv-badge.arma { background: rgba(225, 29, 72, 0.16); color: #fda4af; }
.sv-badge.uniforme { background: rgba(56, 189, 248, 0.14); color: #7dd3fc; }
.sv-badge.escudo { background: rgba(59, 130, 246, 0.16); color: #93c5fd; }
.sv-badge.kit { background: rgba(245, 158, 11, 0.15); color: #fcd34d; }
.sv-badge.acessorio { background: rgba(168, 85, 247, 0.16); color: #d8b4fe; }
.sv-badge.farmaco { background: rgba(16, 185, 129, 0.15); color: #6ee7b7; }
.sv-badge.mistura { background: rgba(234, 179, 8, 0.15); color: #fde047; }
.sv-badge.talisma { background: rgba(249, 115, 22, 0.15); color: #fdba74; }
.sv-badge.espiritual { background: rgba(99, 102, 241, 0.18); color: #a5b4fc; }

.sv-qty-stepper {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.sv-qty-btn {
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-surface);
  color: var(--color-text-main);
  font-weight: 700;
  cursor: pointer;
}

.sv-equip-btn {
  border-radius: 4px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-surface);
  color: var(--color-text-muted);
  padding: 0.2rem 0.5rem;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.sv-equip-btn.on {
  background: rgba(16, 185, 129, 0.15);
  border-color: rgba(16, 185, 129, 0.4);
  color: #6ee7b7;
}

.sv-del-btn {
  background: none;
  border: none;
  color: var(--color-text-subtle);
  cursor: pointer;
  font-size: 0.95rem;
}

.sv-del-btn:hover {
  color: #ef4444;
}

.sv-dash {
  color: var(--color-text-subtle);
}

.sv-inv-foot {
  background: var(--color-bg-surface);
}

.sv-foot-lbl {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--color-text-subtle);
}

.sv-foot-val {
  font-size: 1.05rem;
  font-weight: 800;
  color: #38bdf8;
}

.sv-foot-val.warn {
  color: #fbbf24;
}

.text-right {
  text-align: right;
}

.sa-name-wrap {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.sa-sigla-chip {
  font-size: 0.68rem;
  font-weight: 800;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
  border-radius: 4px;
  padding: 0.1rem 0.38rem;
}

.sv-action-notice {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.45);
  color: #fca5a5;
  border-radius: 8px;
  padding: 0.65rem 0.9rem;
  margin-bottom: 1rem;
  font-size: 0.85rem;
  font-weight: 600;
}

.sv-aptitudes-block {
  margin-bottom: 1.5rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid var(--color-border);
}

.sv-apt-card {
  border-color: rgba(147, 51, 234, 0.3);
}

.sv-apt-cat {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.14rem 0.45rem;
  border-radius: 4px;
  margin-left: 0.35rem;
}

.sv-apt-cat.aura { background: rgba(56, 189, 248, 0.15); color: #7dd3fc; }
.sv-apt-cat.controle_leitura { background: rgba(168, 85, 247, 0.15); color: #d8b4fe; }
.sv-apt-cat.dominio { background: rgba(239, 68, 68, 0.15); color: #fca5a5; }
.sv-apt-cat.barreira { background: rgba(245, 158, 11, 0.15); color: #fcd34d; }
.sv-apt-cat.energia_reversa { background: rgba(16, 185, 129, 0.15); color: #6ee7b7; }
.sv-apt-cat.especial { background: rgba(236, 72, 153, 0.15); color: #f9a8d4; }

.sv-apt-choice {
  font-size: 0.72rem;
  font-weight: 700;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 5px;
  padding: 0.18rem 0.5rem;
  white-space: nowrap;
}

.sv-apt-metric {
  font-size: 0.78rem;
  font-weight: 600;
  color: #bae6fd;
  background: rgba(14, 165, 233, 0.1);
  border: 1px solid rgba(14, 165, 233, 0.28);
  border-radius: 5px;
  padding: 0.3rem 0.6rem;
  margin-bottom: 0.55rem;
}

.sv-domain-rules-box {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1.25rem;
}

.sv-domain-rules-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.85rem;
}

.sv-domain-rule-card {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.75rem 0.9rem;
}

.sv-domain-rule-card h4 {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin: 0 0 0.45rem 0;
}

.sv-domain-rule-card ul {
  margin: 0 0 0 1rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
  line-height: 1.45;
}

.sv-exaustao-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.78rem;
  color: var(--color-text-muted);
  padding: 0.25rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.sv-exaustao-row strong {
  color: #fca5a5;
}

.sheet-spec-section {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 1.15rem 1.25rem;
  margin-bottom: 1.5rem;
}

.sv-spec-choices-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 0.85rem;
}

.sv-spec-choice-chip {
  font-size: 0.74rem;
  font-weight: 600;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 5px;
  padding: 0.22rem 0.55rem;
}

.sv-base-spec-box {
  margin-bottom: 1rem;
  padding: 0.85rem;
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
}

.sv-base-spec-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.75rem;
}

.sv-base-spec-card {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.7rem 0.85rem;
}

.sv-base-spec-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
  font-size: 0.85rem;
  color: var(--color-text-main);
}

.sv-lvl-pill {
  font-size: 0.68rem;
  font-weight: 700;
  color: #cbd5e1;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0.1rem 0.42rem;
  white-space: nowrap;
}

.sv-base-spec-desc {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  line-height: 1.45;
  margin: 0;
}

.sv-spec-abilities-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 0.85rem;
}

.sv-spec-ability-card {
  background: var(--color-bg-surface);
  border: 1px solid rgba(168, 85, 247, 0.32);
  border-radius: 8px;
  padding: 0.85rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.sv-spec-ab-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
}

.sv-spec-ab-name {
  font-weight: 700;
  font-size: 0.92rem;
  color: var(--color-text-main);
}

.sv-spec-ab-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.sv-spec-origin-badge {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.1rem 0.42rem;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.16);
  color: #e2e8f0;
}

.sv-spec-origin-badge.lutador { background: rgba(239, 68, 68, 0.15); color: #fca5a5; }
.sv-spec-origin-badge.especialista_combate { background: rgba(245, 158, 11, 0.15); color: #fcd34d; }
.sv-spec-origin-badge.especialista_tecnica { background: rgba(168, 85, 247, 0.15); color: #d8b4fe; }
.sv-spec-origin-badge.controlador { background: rgba(56, 189, 248, 0.15); color: #7dd3fc; }
.sv-spec-origin-badge.suporte { background: rgba(16, 185, 129, 0.15); color: #6ee7b7; }
.sv-spec-origin-badge.restringido { background: rgba(236, 72, 153, 0.15); color: #f9a8d4; }

.sv-spec-empty {
  font-size: 0.82rem;
  color: var(--color-text-subtle);
  margin: 0;
  font-style: italic;
}

/* Automated Aptitudes Combat & Sheet UI */
.temp-hp-pill {
  font-size: 0.78rem;
  font-weight: 700;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(16, 185, 129, 0.35);
  border-radius: 5px;
  padding: 0.1rem 0.45rem;
  margin-left: 0.45rem;
}

.temp-hp-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.55rem;
  flex-wrap: wrap;
}

.temp-hp-lbl {
  font-size: 0.76rem;
  color: var(--color-text-muted);
}

.temp-hp-lbl strong {
  color: #6ee7b7;
}

.btn-vital-mini {
  padding: 0.15rem 0.45rem;
  font-size: 0.72rem;
}

.rd-summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.55rem;
}

.rd-chip {
  font-size: 0.72rem;
  font-weight: 700;
  color: #93c5fd;
  background: rgba(59, 130, 246, 0.14);
  border: 1px solid rgba(59, 130, 246, 0.3);
  border-radius: 5px;
  padding: 0.14rem 0.48rem;
}

.rd-chip-apt {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.3);
}

.combat-apt-panel {
  background: var(--color-bg-base);
  border: 1px solid rgba(168, 85, 247, 0.35);
  border-radius: 10px;
  padding: 1rem 1.15rem;
  margin-bottom: 1.5rem;
}

.combat-apt-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.85rem;
}

.combat-apt-title {
  font-size: 0.92rem;
  font-weight: 800;
  color: #f3e8ff;
}

.combat-apt-sub {
  font-size: 0.76rem;
  color: var(--color-text-muted);
}

.combat-apt-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 0.65rem;
}

.combat-apt-chip-box {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.6rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.combat-apt-chip-box.active-passive {
  border-color: rgba(245, 158, 11, 0.35);
}

.ca-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.4rem;
}

.ca-name {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--color-text-main);
}

.ca-detail {
  font-size: 0.74rem;
  color: var(--color-text-muted);
}

.ca-armed-badge {
  font-size: 0.7rem;
  font-weight: 700;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 4px;
  padding: 0.1rem 0.4rem;
}

.ca-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.ca-num-input {
  width: 52px;
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 5px;
  padding: 0.22rem 0.35rem;
  font-size: 0.78rem;
  text-align: center;
}

.ca-select {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 5px;
  padding: 0.24rem 0.45rem;
  font-size: 0.75rem;
  max-width: 170px;
}

.ca-btn {
  background: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 5px;
  padding: 0.26rem 0.55rem;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.ca-btn-ghost {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 5px;
  padding: 0.22rem 0.5rem;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.ca-toggle-btn {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 5px;
  padding: 0.22rem 0.55rem;
  font-size: 0.73rem;
  font-weight: 700;
  cursor: pointer;
}

.ca-toggle-btn.on {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(16, 185, 129, 0.45);
  color: #6ee7b7;
}

.ca-count {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--color-text-main);
  min-width: 34px;
  text-align: center;
}

.ca-checkbox {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.74rem;
  color: var(--color-text-muted);
  cursor: pointer;
}

.sv-combat-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-bottom: 0.55rem;
}

.sv-combat-chip {
  font-size: 0.71rem;
  font-weight: 700;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 4px;
  padding: 0.14rem 0.45rem;
}

.btn-wp-kokusen {
  background: linear-gradient(135deg, #991b1b, #3b0764);
  border: 1px solid rgba(244, 63, 94, 0.55);
  color: #fecdd3;
  border-radius: 6px;
  padding: 0.45rem 0.7rem;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-wp-kokusen:hover {
  filter: brightness(1.15);
}

.sv-apt-header-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.sv-apt-inline-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 0.45rem;
}

.sv-inline-lbl {
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--color-text-subtle);
}

.sv-apt-auto-note {
  font-size: 0.75rem;
  font-weight: 600;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.25);
  border-radius: 5px;
  padding: 0.32rem 0.55rem;
  margin-top: auto;
}

.sv-apt-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin-top: auto;
  padding-top: 0.45rem;
}

.sv-ctrl-meta {
  font-size: 0.74rem;
  color: var(--color-text-muted);
}

.sv-ctrl-meta strong {
  color: #bae6fd;
}

.sv-barrier-box {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  margin-top: auto;
  padding-top: 0.45rem;
}

.sv-walls-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.sv-wall-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.4rem;
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 5px;
  padding: 0.28rem 0.5rem;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.sk-apt-row {
  margin-top: 0.3rem;
}

.sk-apt-hint {
  font-size: 0.7rem;
  color: #7dd3fc;
  margin-top: 0.15rem;
}

.attr-spec-note {
  font-size: 0.65rem;
  color: #7dd3fc;
  font-weight: 700;
  margin-top: 0.15rem;
}

.sa-spec-bonus {
  color: #7dd3fc;
  font-weight: 800;
  margin-left: 0.25rem;
}

.rd-chip-spec {
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.12);
  border-color: rgba(56, 189, 248, 0.35);
}

.combat-spec-panel {
  border-color: rgba(56, 189, 248, 0.38);
}

.combat-spec-title {
  color: #bae6fd;
  display: block;
}

.combat-spec-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

/* Experience & Progression Card */
.xp-dashboard-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1.25rem 1.5rem;
  margin-bottom: 1.5rem;
}

.xp-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.xp-card-heading {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.text-xp {
  color: #c084fc;
}

.xp-numbers {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--color-text-main);
  font-variant-numeric: tabular-nums;
}

.xp-numbers-sub {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.xp-card-header-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.xp-track-bar {
  height: 10px;
}

.fill-xp {
  background: linear-gradient(90deg, #9333ea, #e11d48);
}

.fill-xp-ready {
  background: linear-gradient(90deg, #d97706, #fbbf24);
}

.xp-meta-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.xp-caption-ready {
  color: #fde68a;
}

.xp-caption-range {
  color: var(--color-text-subtle);
  font-size: 0.75rem;
}

.xp-levelup-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.85rem;
  padding: 0.85rem 1rem;
  border-radius: 8px;
  background-color: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.5);
  color: #fef3c7;
}

.xp-levelup-text {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.84rem;
  line-height: 1.4;
}

.xp-levelup-text > strong {
  color: #fbbf24;
  font-size: 0.9rem;
}

.btn-xp-levelup {
  background-color: #d97706;
  color: #ffffff;
  border: 1px solid #f59e0b;
  border-radius: 6px;
  padding: 0.55rem 1rem;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease;
}

.btn-xp-levelup:hover:not(:disabled) {
  background-color: #b45309;
}

.btn-xp-levelup:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.xp-controls-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding-top: 0.25rem;
}

.xp-add-form {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  flex: 1;
  min-width: 240px;
}

.xp-input {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.48rem 0.75rem;
  color: var(--color-text-main);
  font-size: 0.875rem;
  width: 200px;
  font-variant-numeric: tabular-nums;
  outline: none;
}

.xp-input:focus {
  border-color: var(--color-accent);
}

.btn-xp-add {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.5rem 0.95rem;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-xp-add:hover:not(:disabled) {
  background-color: var(--color-accent-hover);
}

.btn-xp-add:disabled,
.btn-xp-remove:disabled,
.btn-xp-secondary:disabled,
.btn-xp-quick:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-xp-remove {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 6px;
  width: 34px;
  height: 34px;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-xp-remove:hover:not(:disabled) {
  color: #fca5a5;
  border-color: rgba(239, 68, 68, 0.5);
}

.btn-xp-secondary {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border-hover);
  color: var(--color-text-main);
  border-radius: 6px;
  padding: 0.45rem 0.8rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.btn-xp-secondary:hover:not(:disabled) {
  border-color: var(--color-accent);
  background-color: var(--color-bg-surface-elevated);
}

.xp-quick-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.btn-xp-quick {
  font-variant-numeric: tabular-nums;
}

.xp-status-msg {
  font-size: 0.8rem;
  padding: 0.45rem 0.7rem;
  border-radius: 6px;
}

.xp-status-msg.is-error {
  background-color: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fca5a5;
}

.xp-status-msg.is-success {
  background-color: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.35);
  color: #6ee7b7;
}

/* Level-Up Alert Modal */
.xp-alert-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(4, 7, 13, 0.78);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  z-index: 1250;
}

.xp-alert-card {
  width: 100%;
  max-width: 480px;
  background-color: var(--color-bg-surface);
  border: 1px solid rgba(245, 158, 11, 0.6);
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 24px 48px -12px rgba(0, 0, 0, 0.7);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.xp-alert-kicker {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #fbbf24;
  margin-bottom: 0.2rem;
}

.xp-alert-title {
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--color-text-main);
  line-height: 1.25;
}

.xp-alert-body {
  font-size: 0.88rem;
  color: var(--color-text-muted);
  line-height: 1.5;
}

.xp-alert-body strong {
  color: var(--color-text-main);
}

.xp-alert-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.6rem;
}

.xp-alert-stat {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.6rem;
  text-align: center;
}

.xp-alert-stat span {
  display: block;
  font-size: 0.68rem;
  text-transform: uppercase;
  color: var(--color-text-subtle);
  font-weight: 600;
}

.xp-alert-stat strong {
  display: block;
  margin-top: 0.2rem;
  font-size: 0.92rem;
  font-weight: 700;
  color: #fde68a;
  font-variant-numeric: tabular-nums;
}

.xp-alert-hint {
  font-size: 0.78rem;
  color: var(--color-text-subtle);
  line-height: 1.45;
}

.xp-alert-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.5rem;
}

@media (max-width: 600px) {
  .xp-dashboard-card {
    padding: 1rem;
  }

  .xp-input {
    width: 100%;
    flex: 1;
  }

  .xp-alert-stats {
    grid-template-columns: 1fr;
  }
}

/* Automação de Talentos na Ficha */
.attr-talent-note {
  font-size: 0.65rem;
  color: #6ee7b7;
  font-weight: 700;
  margin-top: 0.15rem;
}

.st-roll-pill.master {
  border-color: rgba(16, 185, 129, 0.55);
  background: rgba(16, 185, 129, 0.09);
}

.st-roll-pill.master .st-dot {
  color: #34d399;
}

.st-talent-hints {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.6rem;
}

.st-talent-chip {
  font-size: 0.74rem;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 5px;
  padding: 0.22rem 0.55rem;
}

.sa-talent-bonus {
  color: #6ee7b7;
  font-weight: 800;
  margin-left: 0.25rem;
}

.rd-chip-talent {
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.12);
  border-color: rgba(16, 185, 129, 0.35);
}

.sv-talent-tech-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.4rem;
}

.sv-talent-auto-overview {
  background: rgba(16, 185, 129, 0.06);
  border: 1px solid rgba(16, 185, 129, 0.25);
  border-radius: 8px;
  padding: 0.9rem 1rem;
  margin-bottom: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.sv-tao-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.sv-tao-chip {
  font-size: 0.76rem;
  font-weight: 600;
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(16, 185, 129, 0.35);
  border-radius: 999px;
  padding: 0.2rem 0.6rem;
}

.sv-tao-trackers {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0.55rem;
}

.sv-tao-tracker {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.55rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.78rem;
}

.sv-tao-tracker strong {
  color: #fde68a;
  font-size: 0.8rem;
}

.sv-tao-tracker span {
  color: var(--color-text-muted);
}

.st-view-badges {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.st-auto-badge {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.15rem 0.48rem;
  border-radius: 4px;
  white-space: nowrap;
}

.st-auto-badge.auto {
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.35);
}

.st-auto-badge.partial {
  background: rgba(245, 158, 11, 0.14);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.st-auto-badge.manual {
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.3);
}

.st-view-choices-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.st-view-active-effect {
  font-size: 0.76rem;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.25);
  border-radius: 5px;
  padding: 0.25rem 0.55rem;
}

.st-auto-reason {
  font-size: 0.74rem;
  color: var(--color-text-subtle);
  line-height: 1.4;
  border-top: 1px dashed rgba(148, 163, 184, 0.18);
  padding-top: 0.4rem;
  margin-top: auto;
}

.sk-auto-pill {
  font-size: 0.62rem;
  font-weight: 800;
  color: #34d399;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(16, 185, 129, 0.35);
  border-radius: 4px;
  padding: 0.05rem 0.32rem;
  margin-left: 0.35rem;
  vertical-align: middle;
}

.sk-talent-hint {
  font-size: 0.7rem;
  color: #6ee7b7;
  margin-top: 0.12rem;
}

.sv-inv-talent-sub {
  color: #6ee7b7;
  font-weight: 600;
}

.sv-ee-chip-talent {
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.12);
  border-color: rgba(16, 185, 129, 0.35);
}
</style>
