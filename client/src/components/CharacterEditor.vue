<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import type { 
  CharacterSheet, 
  Skill,
  SkillTraining, 
  Technique, 
  BindingVow,
  AttributeName,
  Weapon,
  SavingThrowsMap,
  AptitudeCategoryKey,
  AptitudeLevels,
  AptitudeAbilityCategory,
  SelectedAptitude,
  SelectedSpecializationAbility,
  SpecializationChoices,
  SpecializationId,
  SelectedTalent,
  InventoryItem,
  InventoryItemCategory
} from '../types/character';
import { 
  OFFICIAL_SKILLS, 
  OFFICIAL_ORIGINS, 
  OFFICIAL_SPECIALIZATIONS,
  OFFICIAL_APTITUDES,
  DEFAULT_APTITUDE_LEVELS
} from '../types/character';
import {
  SPECIALIZATION_BLOCKS,
  SPECIALIZATION_ABILITY_CHOICES,
  OFFICIAL_SPECIALIZATION_ABILITIES,
  evaluateSpecAbilityPrerequisites,
  type SpecializationAbilityDefinition,
  type SpecializationBlockInfo
} from '../data/specializationAbilities';
import {
  APTITUDE_SIGLAS,
  APTITUDE_SIGLA_BY_KEY,
  APTITUDE_CATEGORY_LABELS,
  APTITUDE_ACTION_LABELS,
  APTITUDE_CHOICE_OPTIONS,
  ELEMENTAL_DAMAGE_TYPES,
  TECHNIQUE_DAMAGE_TYPES,
  OFFICIAL_APTITUDE_ABILITIES,
  DOMAIN_AND_BARRIER_RULES,
  calculateEarnedAptitudePoints,
  evaluateAptitudePrerequisites,
  getAptitudeLiveMetrics,
  resolveWeaponCombatProfile,
  resolveTechniqueCombatProfile,
  resolveDefensiveAptitudes,
  type AptitudeDefinition
} from '../data/aptitudes';
import {
  ALL_WEAPON_CATALOG,
  UNIFORM_CATALOG,
  SHIELD_CATALOG,
  TOOLKIT_CATALOG,
  SPECIAL_ITEMS_CATALOG,
  INVENTORY_RULES,
  GRADE_EQUIPMENT_BUDGET,
  WEAPON_PROPERTIES_GUIDE,
  INVENTORY_CATEGORY_LABELS,
  isPhysicalWeapon,
  getWeaponDefaultSpaces,
  getWeaponDefaultCost,
  calculateCarryLimit,
  calculateUsedSpaces,
  getOverloadState,
  calculateEquippedEffects,
  type WeaponPreset,
  type UniformDefinition,
  type ShieldDefinition,
  type ToolkitDefinition,
  type SpecialItemDefinition
} from '../data/equipment';
import {
  OFFICIAL_TALENTS,
  TALENT_CHOICE_OPTIONS,
  TALENT_AUTOMATION_META,
  getTalentAutomationMeta,
  getTalentSecondaryChoiceOptions,
  evaluateTalentPrerequisites,
  countAdeptoTalents,
  type TalentDefinition,
  type TalentAutomationStatus
} from '../data/talents';
import {
  computeTalentAutomation,
  stepDamageDice,
  addDamageDiceCount
} from '../utils/talentAutomation';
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
  MIN_LEVEL,
  MAX_LEVEL,
  MAX_EXPERIENCE
} from '../utils/characterCalculations';
import ExperienceTableModal from './ExperienceTableModal.vue';
import {
  resolveSpecializationProfile,
  resolveSpecWeaponProfile,
  resolveSpecTechniqueProfile,
  adjustCriticalString
} from '../utils/specializationAutomation';

const props = defineProps<{
  initialData?: CharacterSheet | null;
  isSaving?: boolean;          // ← NOVO
  saveError?: string | null;   // ← NOVO
}>();

const emit = defineEmits<{
  (e: 'save', sheet: CharacterSheet): void;
  (e: 'cancel'): void;
}>();

const activeTab = ref<'pessoal' | 'origem' | 'habilidades_spec' | 'atributos' | 'pericias' | 'armas' | 'tecnicas' | 'talentos' | 'inventario'>('pessoal');
const validationError = ref<string | null>(null);

// Personal Info (#12)
const name = ref(props.initialData?.personal.name || '');
const age = ref(props.initialData?.personal.age || '');
const gender = ref(props.initialData?.personal.gender || '');
const height = ref(props.initialData?.personal.height || '');
const weight = ref(props.initialData?.personal.weight || '');
const occupation = ref(props.initialData?.personal.occupation || '');
const appearance = ref(props.initialData?.personal.appearance || '');
const personality = ref(props.initialData?.personal.personality || '');
const history = ref(props.initialData?.personal.history || '');
const allies = ref(props.initialData?.personal.allies || '');
const avatarUrl = ref(props.initialData?.personal.avatarUrl || '');

const handleAvatarUpload = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const result = e.target?.result as string;
    if (!result) return;

    const img = new Image();
    img.onload = () => {
      const maxSize = 512;
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        if (width > height) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        avatarUrl.value = canvas.toDataURL('image/webp', 0.85);
      } else {
        avatarUrl.value = result;
      }
    };
    img.src = result;
  };
  reader.readAsDataURL(file);
  target.value = '';
};

// Progression (#11)
const initialLevel = clampLevel(props.initialData?.progression.level || 1);
const level = ref(initialLevel);
const experience = ref(
  typeof props.initialData?.progression.experience === 'number' &&
    Number.isFinite(props.initialData.progression.experience)
    ? Math.max(0, Math.floor(props.initialData.progression.experience))
    : getXpForLevel(initialLevel)
);
const showXpTable = ref(false);
const xpAddAmount = ref<number | string>('');
const xpSyncNotice = ref<string | null>(null);
const EDITOR_XP_PRESETS = [100, 250, 500, 1000];

const editorXpProgress = computed(() =>
  getExperienceProgress(Number(level.value), Number(experience.value) || 0)
);

watch(level, (newRaw, oldRaw) => {
  const nextLvl = clampLevel(newRaw);
  const prevLvl = clampLevel(oldRaw);
  if (nextLvl === prevLvl) return;

  const currentXp = Number.isFinite(Number(experience.value))
    ? Math.max(0, Math.floor(Number(experience.value)))
    : 0;
  const prevMinXp = getXpForLevel(prevLvl);
  const nextMinXp = getXpForLevel(nextLvl);

  if (nextLvl > prevLvl && currentXp < nextMinXp) {
    experience.value = nextMinXp;
    xpSyncNotice.value = `XP atualizado automaticamente para ${formatXp(nextMinXp)} XP (Nível ${nextLvl}).`;
  } else if (currentXp === prevMinXp) {
    experience.value = nextMinXp;
    xpSyncNotice.value = `XP sincronizado para ${formatXp(nextMinXp)} XP (Nível ${nextLvl}).`;
  } else {
    xpSyncNotice.value = null;
  }
});

const stepLevel = (delta: number) => {
  level.value = clampLevel(Number(level.value) + delta);
};

const addEditorXp = (rawAmount: number) => {
  const amount = Math.floor(Number(rawAmount));
  if (!Number.isFinite(amount) || amount <= 0) return;
  const currentXp = Number.isFinite(Number(experience.value))
    ? Math.max(0, Math.floor(Number(experience.value)))
    : 0;
  experience.value = Math.min(MAX_EXPERIENCE, currentXp + amount);
  xpAddAmount.value = '';
  xpSyncNotice.value = null;
};

const applyEditorLevelUp = (targetLevel: number) => {
  const nextLvl = clampLevel(targetLevel);
  if (nextLvl <= Number(level.value)) return;
  level.value = nextLvl;
};

// Build & Origins (#13)
const selectedOriginId = ref(
  props.initialData?.build.origin
    ? OFFICIAL_ORIGINS.find(o => o.name === props.initialData?.build.origin)?.id || 'inato'
    : 'inato'
);

const isRestricted = computed(() => selectedOriginId.value === 'restringido');

const selectedSpecId = ref(
  props.initialData?.build.specialization
    ? OFFICIAL_SPECIALIZATIONS.find(s => s.name === props.initialData?.build.specialization)?.id || 'lutador'
    : 'lutador'
);

// 6 Official Attributes (p. 17-18)
const forca = ref(props.initialData?.attributes.forca ?? 10);
const destreza = ref(props.initialData?.attributes.destreza ?? 10);
const constituicao = ref(props.initialData?.attributes.constituicao ?? 10);
const inteligencia = ref(props.initialData?.attributes.inteligencia ?? 10);
const sabedoria = ref(props.initialData?.attributes.sabedoria ?? 10);
const presenca = ref(props.initialData?.attributes.presenca ?? 10);

// Base Modifiers (antes de Pináculo Físico; os efetivos ficam em specProfile.effectiveAttributes)
const modFor = computed(() => calculateModifier(specProfile.value.effectiveAttributes.forca));
const modDes = computed(() => calculateModifier(specProfile.value.effectiveAttributes.destreza));
const modCon = computed(() => calculateModifier(specProfile.value.effectiveAttributes.constituicao));
const modInt = computed(() => calculateModifier(specProfile.value.effectiveAttributes.inteligencia));
const modSab = computed(() => calculateModifier(specProfile.value.effectiveAttributes.sabedoria));
const modPre = computed(() => calculateModifier(specProfile.value.effectiveAttributes.presenca));

// Automatic calculations (#11, #17)
const calculatedTrainingBonus = computed(() => calculateTrainingBonus(level.value));
const calculatedGrade = computed(() => calculateGrade(level.value));

const effectiveSpecId = computed<SpecializationId>(() => {
  return (isRestricted.value ? 'restringido' : selectedSpecId.value) as SpecializationId;
});

// Habilidades de Especialização (Capítulo 4, p. 49–126)
const selectedSpecializationAbilities = ref<SelectedSpecializationAbility[]>(
  props.initialData?.specializationAbilities
    ? JSON.parse(JSON.stringify(props.initialData.specializationAbilities))
    : []
);

const specializationChoices = ref<SpecializationChoices>(
  props.initialData?.specializationChoices
    ? JSON.parse(JSON.stringify(props.initialData.specializationChoices))
    : {}
);

const specAbilitySearch = ref('');
const specBlockFilter = ref<'todos' | 'ativa' | 'disponiveis'>('todos');
const collapsedSpecBlocks = ref<Record<string, boolean>>({});
const expandedBaseSpec = ref<Record<string, boolean>>({});
const pendingSpecAbilityChoices = ref<Record<string, string>>({});

const activeSpecBlock = computed<SpecializationBlockInfo>(() => {
  return (
    SPECIALIZATION_BLOCKS.find(b => b.id === effectiveSpecId.value) ||
    SPECIALIZATION_BLOCKS[0]
  );
});

const orderedSpecializationBlocks = computed<SpecializationBlockInfo[]>(() => {
  const active = SPECIALIZATION_BLOCKS.find(b => b.id === effectiveSpecId.value);
  const rest = SPECIALIZATION_BLOCKS.filter(b => b.id !== effectiveSpecId.value);
  return active ? [active, ...rest] : SPECIALIZATION_BLOCKS;
});

const specAbilityPrereqContext = computed(() => ({
  level: Number(level.value),
  activeSpecId: effectiveSpecId.value,
  attributes: {
    forca: Number(forca.value),
    destreza: Number(destreza.value),
    constituicao: Number(constituicao.value),
    inteligencia: Number(inteligencia.value),
    sabedoria: Number(sabedoria.value),
    presenca: Number(presenca.value)
  },
  skills: skills.value,
  savingThrows: savingThrows.value,
  selectedAptitudes: selectedAptitudes.value,
  selectedAbilities: selectedSpecializationAbilities.value,
  apogeuChoice: specializationChoices.value.apogeu
}));

const getSpecAbilityEval = (ability: SpecializationAbilityDefinition) => {
  return evaluateSpecAbilityPrerequisites(ability, specAbilityPrereqContext.value);
};

const getSpecAbilityChoiceOptions = (ability: SpecializationAbilityDefinition): string[] => {
  return SPECIALIZATION_ABILITY_CHOICES[ability.id] || [];
};

const isSpecAbilityDisabled = (ability: SpecializationAbilityDefinition): boolean => {
  const choices = getSpecAbilityChoiceOptions(ability);
  if (!ability.repeatable && choices.length === 0) {
    return selectedSpecializationAbilities.value.some(a => a.abilityId === ability.id);
  }
  if (!ability.repeatable && choices.length > 0) {
    const chosen = pendingSpecAbilityChoices.value[ability.id] || choices[0];
    if (ability.id === 'lutador-dedicacao-em-arma') {
      return selectedSpecializationAbilities.value.some(a => a.abilityId === ability.id);
    }
    return selectedSpecializationAbilities.value.some(
      a => a.abilityId === ability.id && a.selectedOption === chosen
    );
  }
  return false;
};

const isSpecAbilitySelected = (abilityId: string): boolean => {
  return selectedSpecializationAbilities.value.some(a => a.abilityId === abilityId);
};

const addSpecAbility = (ability: SpecializationAbilityDefinition) => {
  if (isSpecAbilityDisabled(ability)) return;
  const choices = getSpecAbilityChoiceOptions(ability);
  const chosen =
    choices.length > 0
      ? pendingSpecAbilityChoices.value[ability.id] || choices[0]
      : undefined;

  selectedSpecializationAbilities.value.push({
    instanceId: `spec-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    abilityId: ability.id,
    name: ability.name,
    specializationId: ability.specializationId,
    minLevel: ability.minLevel,
    description: ability.description,
    selectedOption: chosen,
    page: ability.page
  });
};

const removeSpecAbility = (instanceId: string) => {
  selectedSpecializationAbilities.value = selectedSpecializationAbilities.value.filter(
    a => a.instanceId !== instanceId
  );
};

const toggleSpecBlockCollapse = (blockId: string) => {
  collapsedSpecBlocks.value[blockId] = !collapsedSpecBlocks.value[blockId];
};

const toggleSpecBaseFeatures = (blockId: string) => {
  expandedBaseSpec.value[blockId] = !isBaseSpecExpanded(blockId);
};

const isBaseSpecExpanded = (blockId: string): boolean => {
  if (expandedBaseSpec.value[blockId] !== undefined) {
    return expandedBaseSpec.value[blockId];
  }
  return blockId === effectiveSpecId.value;
};

const getVisibleAbilitiesForBlock = (blockId: SpecializationId): SpecializationAbilityDefinition[] => {
  const q = specAbilitySearch.value.trim().toLowerCase();
  return OFFICIAL_SPECIALIZATION_ABILITIES.filter(ab => {
    if (ab.specializationId !== blockId) return false;
    if (specBlockFilter.value === 'disponiveis' && !getSpecAbilityEval(ab).met) {
      return false;
    }
    if (!q) return true;
    return (
      ab.name.toLowerCase().includes(q) ||
      ab.description.toLowerCase().includes(q) ||
      ab.actionType.toLowerCase().includes(q) ||
      (ab.costLabel && ab.costLabel.toLowerCase().includes(q)) ||
      (ab.prerequisitesText && ab.prerequisitesText.toLowerCase().includes(q))
    );
  });
};

const getFilteredBlocks = computed<SpecializationBlockInfo[]>(() => {
  if (specBlockFilter.value === 'ativa') {
    return [activeSpecBlock.value];
  }
  const q = specAbilitySearch.value.trim();
  return orderedSpecializationBlocks.value.filter(block => {
    if (!q && specBlockFilter.value === 'todos') return true;
    if (block.blockTitle.toLowerCase().includes(q.toLowerCase())) return true;
    return getVisibleAbilitiesForBlock(block.id).length > 0;
  });
});

const groupBlockAbilitiesByLevel = (blockId: SpecializationId) => {
  const list = getVisibleAbilitiesForBlock(blockId);
  const levels = Array.from(new Set(list.map(a => a.minLevel))).sort((a, b) => a - b);
  return levels.map(lvl => ({
    level: lvl,
    abilities: list.filter(a => a.minLevel === lvl)
  }));
};

const getSelectedCountInBlock = (blockId: SpecializationId): number => {
  return selectedSpecializationAbilities.value.filter(a => a.specializationId === blockId).length;
};

const toggleSpecSubChoice = (
  field: 'maneuvers' | 'combatStyles' | 'postures' | 'controllerImprovements' | 'advancedSupports' | 'heavenlyGifts',
  itemName: string
) => {
  const current = specializationChoices.value[field] ? [...specializationChoices.value[field]!] : [];
  const idx = current.indexOf(itemName);
  if (idx >= 0) current.splice(idx, 1);
  else current.push(itemName);
  specializationChoices.value = {
    ...specializationChoices.value,
    [field]: current
  };
};

const isSpecSubChoiceSelected = (
  field: 'maneuvers' | 'combatStyles' | 'postures' | 'controllerImprovements' | 'advancedSupports' | 'heavenlyGifts',
  itemName: string
): boolean => {
  return (specializationChoices.value[field] || []).includes(itemName);
};

const getSpecChoiceGroupField = (
  blockId: SpecializationId,
  groupTitle: string
): 'maneuvers' | 'combatStyles' | 'postures' | 'controllerImprovements' | 'advancedSupports' | 'heavenlyGifts' | null => {
  const t = groupTitle.toLowerCase();
  if (blockId === 'lutador' && t.includes('manobra')) return 'maneuvers';
  if (blockId === 'especialista_combate' && t.includes('postura')) return 'postures';
  if (blockId === 'controlador' && t.includes('melhoria')) return 'controllerImprovements';
  if (blockId === 'suporte' && t.includes('apoio')) return 'advancedSupports';
  if (blockId === 'restringido' && t.includes('dádiva')) return 'heavenlyGifts';
  return null;
};

const getBaseFeatureChoiceField = (
  blockId: SpecializationId,
  featureName: string
): 'maneuvers' | 'combatStyles' | null => {
  const n = featureName.toLowerCase();
  if (blockId === 'lutador' && n.includes('empolgação')) return 'maneuvers';
  if (blockId === 'especialista_combate' && n.includes('repertório')) return 'combatStyles';
  return null;
};

const ATTR_LABEL_MAP: Record<AttributeName, string> = {
  forca: 'Força (FOR)',
  destreza: 'Destreza (DES)',
  constituicao: 'Constituição (CON)',
  inteligencia: 'Inteligência (INT)',
  sabedoria: 'Sabedoria (SAB)',
  presenca: 'Presença (PRE)'
};

const specLiveContext = computed(() => ({
  level: Number(level.value),
  trainingBonus: calculatedTrainingBonus.value,
  specializationId: effectiveSpecId.value,
  isRestricted: isRestricted.value,
  attributes: { ...talentAuto.value.effectiveAttributes },
  selectedAbilities: selectedSpecializationAbilities.value,
  choices: specializationChoices.value,
  weapons: weapons.value,
  inventory: inventory.value,
  skills: talentAuto.value.effectiveSkills
}));

const specProfile = computed(() =>
  resolveSpecializationProfile(specLiveContext.value, {})
);

const togglePinaculoAttr = (attr: AttributeName) => {
  const current = [...(specializationChoices.value.pinaculoFisicoAttrs || ['forca', 'destreza'])];
  const idx = current.indexOf(attr);
  if (idx >= 0) {
    current.splice(idx, 1);
  } else {
    if (current.length >= 2) current.shift();
    current.push(attr);
  }
  specializationChoices.value = {
    ...specializationChoices.value,
    pinaculoFisicoAttrs: current
  };
};

const toggleStringListChoice = (
  field: 'dedicatedWeapons' | 'combatTechWeaponNames' | 'dominanciaTechIds' | 'manipulacaoTechIds',
  value: string,
  maxItems: number
) => {
  const current = [...(specializationChoices.value[field] || [])];
  const idx = current.indexOf(value);
  if (idx >= 0) {
    current.splice(idx, 1);
  } else {
    if (current.length >= maxItems) current.shift();
    current.push(value);
  }
  specializationChoices.value = {
    ...specializationChoices.value,
    [field]: current
  };
};

const vitals = computed(() => {
  const eff = specProfile.value.effectiveAttributes;
  const effModFor = calculateModifier(eff.forca);
  const effModDes = calculateModifier(eff.destreza);
  const effModCon = calculateModifier(eff.constituicao);

  const base = calculateVitals(
    level.value,
    effectiveSpecId.value,
    eff.forca,
    eff.destreza,
    eff.constituicao,
    eff.inteligencia,
    eff.sabedoria,
    eff.presenca,
    isRestricted.value
  );

  // Suporte: Físico Controlado (troca CON por PRE ou SAB com teto +4)
  let hpSwapDelta = 0;
  if (specProfile.value.swapConForHpAttr) {
    const altMod = calculateModifier(eff[specProfile.value.swapConForHpAttr]);
    const cappedAlt = specProfile.value.hpAttrCap !== null ? Math.min(specProfile.value.hpAttrCap, altMod) : altMod;
    hpSwapDelta = Number(level.value) * (cappedAlt - effModCon);
  }

  const talVitals = talentAuto.value.vitalsBonuses;
  const hasAuraMacica = !isRestricted.value && selectedAptitudes.value.some(a => a.aptitudeId === 'aura-macica');
  const hasRaioNegro = !isRestricted.value && selectedAptitudes.value.some(a => a.aptitudeId === 'raio-negro');
  const auraMacicaBonus = hasAuraMacica ? (Number(effectiveAptitudes.value.aura) || 0) : 0;
  const raioNegroPeBonus = hasRaioNegro ? Number(level.value) : 0;
  const equipBonus = equippedEffects.value;
  const overload = overloadState.value;

  const defSwapDelta = specProfile.value.defense.useForInDefense ? (effModFor - effModDes) : 0;

  const totalMaxHp = Math.max(
    1,
    base.maxHp + talVitals.maxHpBonus + equipBonus.maxHpBonus + specProfile.value.maxHpDelta + hpSwapDelta
  );
  const totalMaxPe = Math.max(0, base.maxPe + raioNegroPeBonus + specProfile.value.maxPeDelta);
  const totalDefense = Math.max(
    0,
    base.defense +
      equipBonus.defenseBonus +
      talVitals.defenseBonus +
      overload.defensePenalty +
      auraMacicaBonus +
      defSwapDelta +
      specProfile.value.defense.defenseBonus
  );
  const totalMovement = Math.max(
    0,
    base.movement + talVitals.movementBonus + overload.movementPenalty + specProfile.value.movementDelta
  );
  const totalRd = Math.max(
    0,
    base.damageReduction + equipBonus.rdBonus + talVitals.shieldExtraRdBonus + specProfile.value.defense.generalRd
  );

  return {
    ...base,
    maxHp: totalMaxHp,
    maxPe: totalMaxPe,
    soulIntegrity: totalMaxHp,
    defense: totalDefense,
    movement: totalMovement,
    damageReduction: totalRd,
    initiative: base.initiative + talVitals.initiativeBonus + specProfile.value.initiativeDelta
  };
});

// Skills (#17 & p. 284)
const skills = ref<Skill[]>(
  props.initialData?.skills && props.initialData.skills.length > 0
    ? props.initialData.skills.map((s: Skill) => ({
        ...s,
        otherBonus: s.otherBonus || 0
      }))
    : OFFICIAL_SKILLS.map((s, index) => ({
        id: `skill-${index}`,
        name: s.name,
        attribute: s.attribute,
        training: 'destreinado' as SkillTraining,
        requiresTraining: s.requiresTraining,
        otherBonus: 0
      }))
);

const newCustomSkillName = ref('');
const newCustomSkillAttr = ref<AttributeName>('destreza');

const addCustomSkill = () => {
  if (!newCustomSkillName.value.trim()) return;
  skills.value.push({
    id: `custom-${Date.now()}`,
    name: newCustomSkillName.value.trim(),
    attribute: newCustomSkillAttr.value,
    training: 'treinado',
    otherBonus: 0
  });
  newCustomSkillName.value = '';
};

// Techniques (#16)
const techniques = ref<Technique[]>(
  props.initialData?.techniques
    ? JSON.parse(JSON.stringify(props.initialData.techniques))
    : []
);

const newTech = ref<Partial<Technique>>({
  name: '',
  actionType: 'Padrao',
  peCost: 2,
  range: 'Curto (9m)',
  spellLevel: 1,
  targetScope: 'alvo_unico',
  damageDice: '2d8',
  damageType: 'Energético',
  description: ''
});
const showAddTechForm = ref(false);

const handleAddTechnique = () => {
  if (!newTech.value.name?.trim()) return;
  techniques.value.push({
    id: `tech-${Date.now()}`,
    name: newTech.value.name.trim(),
    actionType: newTech.value.actionType || 'Padrao',
    peCost: Number(newTech.value.peCost) || 0,
    range: newTech.value.range?.trim() || 'Pessoal',
    spellLevel: newTech.value.spellLevel !== undefined ? Number(newTech.value.spellLevel) : 1,
    targetScope: newTech.value.targetScope || 'alvo_unico',
    damageDice: newTech.value.damageDice?.trim() || '',
    damageType: newTech.value.damageType?.trim() || 'Energético',
    description: newTech.value.description?.trim() || ''
  });
  newTech.value = {
    name: '',
    actionType: 'Padrao',
    peCost: 2,
    range: 'Curto (9m)',
    spellLevel: 1,
    targetScope: 'alvo_unico',
    damageDice: '2d8',
    damageType: 'Energético',
    description: ''
  };
  showAddTechForm.value = false;
};

const removeTechnique = (id: string) => {
  techniques.value = techniques.value.filter(t => t.id !== id);
};

// Binding Vows (#16 & #20)
const bindingVows = ref<BindingVow[]>(
  props.initialData?.bindingVows
    ? JSON.parse(JSON.stringify(props.initialData.bindingVows))
    : []
);

const newVow = ref({
  name: '',
  restriction: '',
  benefit: ''
});
const showAddVowForm = ref(false);

const handleAddVow = () => {
  if (!newVow.value.name.trim()) return;
  bindingVows.value.push({
    id: `vow-${Date.now()}`,
    name: newVow.value.name.trim(),
    restriction: newVow.value.restriction.trim(),
    benefit: newVow.value.benefit.trim()
  });
  newVow.value = { name: '', restriction: '', benefit: '' };
  showAddVowForm.value = false;
};

const removeVow = (id: string) => {
  bindingVows.value = bindingVows.value.filter(v => v.id !== id);
};

// Níveis de Aptidão Amaldiçoada (0 a 5)
const aptitudes = ref<AptitudeLevels>({
  ...DEFAULT_APTITUDE_LEVELS,
  ...(props.initialData?.aptitudes || {})
});

const setAptitudeLevel = (key: AptitudeCategoryKey, lvl: number) => {
  const clamped = Math.max(0, Math.min(5, Math.floor(lvl)));
  aptitudes.value[key] = clamped;
};

const totalAptitudeLevels = computed(() =>
  Object.values(aptitudes.value).reduce((sum, val) => sum + (Number(val) || 0), 0)
);

// Aptidões Amaldiçoadas Adquiridas (67 aptidões oficiais)
const selectedAptitudes = ref<SelectedAptitude[]>(
  props.initialData?.selectedAptitudes
    ? JSON.parse(JSON.stringify(props.initialData.selectedAptitudes))
    : []
);

const aptitudeSearch = ref('');
const aptitudeCategoryFilter = ref<'todos' | AptitudeAbilityCategory | 'disponiveis'>('todos');
const pendingAptitudeChoices = ref<Record<string, string>>({});
const showDomainRules = ref(false);

const earnedAptitudePoints = computed(() =>
  calculateEarnedAptitudePoints(level.value, talents.value)
);

const effectiveAptitudes = computed<AptitudeLevels>(() => {
  const b = specProfile.value.aptitudeLevelBonuses;
  const t = talentAuto.value.aptitudeBonuses;
  return {
    aura: Math.min(5, (Number(aptitudes.value.aura) || 0) + (t.aura || 0) + (b.aura || 0)),
    controleLeitura: Math.min(5, (Number(aptitudes.value.controleLeitura) || 0) + (t.controleLeitura || 0) + (b.controleLeitura || 0)),
    barreira: Math.min(5, (Number(aptitudes.value.barreira) || 0) + (t.barreira || 0) + (b.barreira || 0)),
    dominio: Math.min(5, (Number(aptitudes.value.dominio) || 0) + (t.dominio || 0) + (b.dominio || 0)),
    energiaReversa: Math.min(5, (Number(aptitudes.value.energiaReversa) || 0) + (t.energiaReversa || 0) + (b.energiaReversa || 0))
  };
});

const aptitudePrereqContext = computed(() => ({
  level: Number(level.value),
  isRestricted: isRestricted.value,
  aptitudes: effectiveAptitudes.value,
  attributes: specProfile.value.effectiveAttributes,
  skills: skills.value,
  savingThrows: savingThrows.value,
  selectedAptitudes: selectedAptitudes.value
}));

const aptitudeLiveContext = computed(() => {
  const specObj = OFFICIAL_SPECIALIZATIONS.find(s => s.id === selectedSpecId.value);
  return {
    level: Number(level.value),
    trainingBonus: calculatedTrainingBonus.value,
    aptitudes: effectiveAptitudes.value,
    attributes: specProfile.value.effectiveAttributes,
    selectedAptitudes: selectedAptitudes.value,
    specialization: isRestricted.value ? 'Restringido' : specObj?.name
  };
});

const getAptitudeChoiceOptions = (apt: AptitudeDefinition): string[] => {
  return APTITUDE_CHOICE_OPTIONS[apt.id] || [];
};

const getAptitudeEval = (apt: AptitudeDefinition) => {
  return evaluateAptitudePrerequisites(apt, aptitudePrereqContext.value);
};

const getLiveMetric = (aptitudeId: string): string | null => {
  return getAptitudeLiveMetrics(aptitudeId, aptitudeLiveContext.value);
};

const hasSelectedAptitude = (aptitudeId: string): boolean => {
  return selectedAptitudes.value.some(a => a.aptitudeId === aptitudeId);
};

const addAptitude = (apt: AptitudeDefinition) => {
  if (isRestricted.value || hasSelectedAptitude(apt.id)) return;
  const choices = getAptitudeChoiceOptions(apt);
  const chosen = choices.length > 0 ? (pendingAptitudeChoices.value[apt.id] || choices[0]) : undefined;

  selectedAptitudes.value.push({
    instanceId: `apt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    aptitudeId: apt.id,
    name: apt.nome,
    category: apt.categoria,
    summary: apt.resumo,
    selectedOption: chosen
  });
};

const removeAptitude = (instanceId: string) => {
  selectedAptitudes.value = selectedAptitudes.value.filter(a => a.instanceId !== instanceId);
};

const filteredAptitudes = computed(() => {
  const q = aptitudeSearch.value.trim().toLowerCase();
  return OFFICIAL_APTITUDE_ABILITIES.filter(apt => {
    if (aptitudeCategoryFilter.value === 'disponiveis') {
      if (!getAptitudeEval(apt).met) return false;
    } else if (aptitudeCategoryFilter.value !== 'todos' && apt.categoria !== aptitudeCategoryFilter.value) {
      return false;
    }

    if (!q) return true;
    return (
      apt.nome.toLowerCase().includes(q) ||
      apt.resumo.toLowerCase().includes(q) ||
      APTITUDE_CATEGORY_LABELS[apt.categoria].toLowerCase().includes(q)
    );
  });
});

const getEditorWeaponProfile = (wp: Weapon) => {
  const aptProf = resolveWeaponCombatProfile(wp, aptitudeLiveContext.value, props.initialData?.aptitudeRuntime || {}, isRestricted.value);
  const specWep = resolveSpecWeaponProfile(wp, specLiveContext.value, props.initialData?.specRuntime || {}, specProfile.value);
  const talWep = talentAuto.value.getWeaponModifiers(wp);

  let effectiveDamageDice = stepDamageDice(specWep.effectiveDamageDice, talWep.diceStepDelta);
  effectiveDamageDice = addDamageDiceCount(effectiveDamageDice, talWep.extraDiceCount);

  return {
    aptProf,
    specWep,
    talWep,
    extraDice: [...specWep.extraDice, ...aptProf.extraDice],
    flatDamageDelta: aptProf.flatDamageDelta + specWep.flatDamageDelta + talWep.damageBonus,
    attackBonusDelta: aptProf.attackBonusDelta + specWep.attackBonusDelta + talWep.attackBonus,
    extraRangeMeters: talWep.extraRangeMeters,
    effectiveDamageDice,
    effectiveCritical: adjustCriticalString(wp.critical, specWep.critMarginReduction),
    damageTypeNote: aptProf.damageTypeNote,
    activeChips: [
      ...specWep.activeChips.map(c => ({ key: c.id, label: c.label })),
      ...aptProf.activeChips.map(c => ({ key: c.aptitudeId, label: c.label })),
      ...talWep.reasons.map((r, idx) => ({ key: `tal-${wp.id}-${idx}`, label: r }))
    ]
  };
};

const getEditorWeaponRange = (wp: Weapon): string => {
  const baseRange = wp.range || 'Corpo a corpo';
  const extra = talentAuto.value.getWeaponModifiers(wp).extraRangeMeters;
  if (!extra) return baseRange;
  return `${baseRange} (+${String(extra).replace('.', ',')}m talento)`;
};

const getEditorWeaponAttackBonus = (wp: Weapon) => {
  const { specWep, attackBonusDelta } = getEditorWeaponProfile(wp);
  const effectiveWp: Weapon = {
    ...wp,
    attackAttribute: specWep.effectiveAttackAttr || wp.attackAttribute,
    isTrained: specWep.countsAsTrained || wp.isTrained
  };
  return (
    calculateWeaponAttackBonus(effectiveWp, specProfile.value.effectiveAttributes, calculatedTrainingBonus.value) +
    attackBonusDelta
  );
};

const getEditorWeaponDamageBonus = (wp: Weapon) => {
  const { specWep, flatDamageDelta } = getEditorWeaponProfile(wp);
  const effectiveWp: Weapon = {
    ...wp,
    damageAttribute: specWep.removeDamageAttrMod ? 'nenhum' : (specWep.effectiveDamageAttr || wp.damageAttribute)
  };
  return (
    calculateWeaponDamageBonus(effectiveWp, specProfile.value.effectiveAttributes) +
    flatDamageDelta
  );
};

const getEditorTechProfile = (tech: Technique) => {
  const aptTech = resolveTechniqueCombatProfile(tech, aptitudeLiveContext.value, props.initialData?.aptitudeRuntime || {}, isRestricted.value);
  const specTech = resolveSpecTechniqueProfile(tech, specLiveContext.value, props.initialData?.specRuntime || {}, specProfile.value);
  return {
    effectiveDamageType: aptTech.effectiveDamageType,
    effectivePeCost: specTech.effectivePeCost,
    extraDice: specTech.extraDice,
    flatDamageDelta: aptTech.flatDamageDelta + specTech.flatDamageDelta,
    activeChips: [
      ...specTech.activeChips.map(c => ({ key: c.id, label: c.label })),
      ...aptTech.activeChips.map(c => ({ key: c.aptitudeId, label: c.label }))
    ]
  };
};

const passiveAptitudeSummary = computed(() => {
  if (isRestricted.value) return [];
  const chips: string[] = [];
  const AU = Number(aptitudes.value.aura) || 0;
  const CL = Number(aptitudes.value.controleLeitura) || 0;
  if (hasSelectedAptitude('aura-macica') && AU > 0) {
    chips.push(`Aura Maciça: +${AU} Defesa`);
  }
  const defSummary = resolveDefensiveAptitudes(aptitudeLiveContext.value, {}, isRestricted.value);
  for (const n of defSummary.notes) {
    chips.push(n);
  }
  const afinidade = selectedAptitudes.value.find(a => a.aptitudeId === 'afinidade-ampliada');
  if (afinidade) {
    chips.push(`Afinidade Ampliada (${afinidade.selectedOption || 'Elemento'}): +${1 + AU} dano`);
  }
  const auraElem = selectedAptitudes.value.find(a => a.aptitudeId === 'aura-elemental');
  if (auraElem) {
    const die = AU >= 5 ? '1d10' : AU >= 3 ? '1d8' : AU >= 2 ? '1d6' : '1d4';
    chips.push(`Aura Elemental (${auraElem.selectedOption || 'Elemento'}): +${die} em ataques não amaldiçoados`);
  }
  if (hasSelectedAptitude('aura-controlada') && Math.floor(AU / 2) > 0) {
    chips.push(`Aura Controlada: +${Math.floor(AU / 2)} Furtividade`);
  }
  if (hasSelectedAptitude('aura-de-contencao') && Math.floor(AU / 2) > 0) {
    chips.push(`Aura de Contenção: +${Math.floor(AU / 2)} Atletismo (Agarrar)`);
  }
  if (hasSelectedAptitude('raio-negro')) {
    chips.push(`Raio Negro: +${Number(level.value)} PE Máx`);
  }
  if (hasSelectedAptitude('abencoado-pelas-faiscas-negras')) {
    chips.push(`Faíscas Negras: Kokusen 19–20 (+${Math.floor(CL / 2)} atk / +${totalAptitudeLevels.value} dano pós-kokusen)`);
  }
  return chips;
});

// Talentos (Livro Básico v1.1b)
const talents = ref<SelectedTalent[]>(
  props.initialData?.talents
    ? JSON.parse(JSON.stringify(props.initialData.talents))
    : []
);

const talentSearch = ref('');
const talentCategoryFilter = ref<'todos' | 'geral' | 'origem' | 'disponiveis'>('todos');
const talentAutomationFilter = ref<'todos' | TalentAutomationStatus>('todos');
const pendingTalentChoices = ref<Record<string, string>>({});
const pendingSecondaryTalentChoices = ref<Record<string, string>>({});

const adeptoCount = computed(() => countAdeptoTalents(talents.value));

const talentAutomationCounts = computed(() => {
  let auto = 0;
  let partial = 0;
  let manual = 0;
  for (const t of OFFICIAL_TALENTS) {
    const status = (TALENT_AUTOMATION_META[t.id]?.status) || 'manual';
    if (status === 'auto') auto += 1;
    else if (status === 'partial') partial += 1;
    else manual += 1;
  }
  return { auto, partial, manual };
});

const talentContext = computed(() => {
  const originObj = OFFICIAL_ORIGINS.find(o => o.id === selectedOriginId.value) || OFFICIAL_ORIGINS[0];
  return {
    level: Number(level.value),
    originName: originObj.name,
    isRestricted: isRestricted.value,
    attributes: { ...specProfile.value.effectiveAttributes },
    skills: talentAuto.value.effectiveSkills,
    savingThrows: talentAuto.value.effectiveSavingThrows,
    techniquesCount: techniques.value.length,
    selectedTalents: talents.value
  };
});

const getTalentChoiceOptions = (talent: TalentDefinition): string[] => {
  return talent.opcoes || TALENT_CHOICE_OPTIONS[talent.id] || [];
};

const getTalentSecondaryChoices = (talentId: string, primaryOpt?: string): string[] => {
  return getTalentSecondaryChoiceOptions(talentId, primaryOpt);
};

const getTalentDefById = (talentId: string): TalentDefinition | undefined => {
  return OFFICIAL_TALENTS.find(t => t.id === talentId);
};

const handlePendingPrimaryChoiceChange = (talentId: string, val: string) => {
  pendingTalentChoices.value[talentId] = val;
  const secOpts = getTalentSecondaryChoiceOptions(talentId, val);
  if (secOpts.length === 0) {
    delete pendingSecondaryTalentChoices.value[talentId];
  } else if (!secOpts.includes(pendingSecondaryTalentChoices.value[talentId])) {
    pendingSecondaryTalentChoices.value[talentId] = secOpts[0];
  }
};

const handleSelectedPrimaryChoiceChange = (sel: SelectedTalent, val: string) => {
  sel.selectedOption = val;
  const secOpts = getTalentSecondaryChoiceOptions(sel.talentId, val);
  if (secOpts.length === 0) {
    sel.secondaryOption = undefined;
  } else if (!sel.secondaryOption || !secOpts.includes(sel.secondaryOption)) {
    sel.secondaryOption = secOpts[0];
  }
};

const getTalentEval = (talent: TalentDefinition) => {
  return evaluateTalentPrerequisites(talent, talentContext.value);
};

const isTalentBlockedByRepeatRule = (talent: TalentDefinition): boolean => {
  if (!talent.repetivel?.permitido) {
    return talents.value.some(t => t.talentId === talent.id);
  }
  const choices = getTalentChoiceOptions(talent);
  const chosen = pendingTalentChoices.value[talent.id] || choices[0];
  if (!chosen) return false;
  return talents.value.some(t => t.talentId === talent.id && t.selectedOption === chosen);
};

const addTalent = (talent: TalentDefinition) => {
  if (isTalentBlockedByRepeatRule(talent)) return;
  const choices = getTalentChoiceOptions(talent);
  const chosen = choices.length > 0 ? (pendingTalentChoices.value[talent.id] || choices[0]) : undefined;
  const secChoices = getTalentSecondaryChoiceOptions(talent.id, chosen);
  const secondary = secChoices.length > 0 ? (pendingSecondaryTalentChoices.value[talent.id] || secChoices[0]) : undefined;

  talents.value.push({
    instanceId: `tal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    talentId: talent.id,
    name: talent.nome,
    category: talent.categoria,
    summary: talent.resumo,
    selectedOption: chosen,
    secondaryOption: secondary
  });
};

const removeTalent = (instanceId: string) => {
  talents.value = talents.value.filter(t => t.instanceId !== instanceId);
};

const filteredTalents = computed(() => {
  const q = talentSearch.value.trim().toLowerCase();
  return OFFICIAL_TALENTS.filter(talent => {
    if (talentCategoryFilter.value === 'geral' && talent.categoria !== 'geral') return false;
    if (talentCategoryFilter.value === 'origem' && talent.categoria !== 'origem') return false;
    if (talentCategoryFilter.value === 'disponiveis' && !getTalentEval(talent).met) return false;

    if (talentAutomationFilter.value !== 'todos') {
      const meta = getTalentAutomationMeta(talent.id);
      if (meta.status !== talentAutomationFilter.value) return false;
    }

    if (!q) return true;
    return (
      talent.nome.toLowerCase().includes(q) ||
      talent.resumo.toLowerCase().includes(q) ||
      (talent.prerequisitos.origem && talent.prerequisitos.origem.toLowerCase().includes(q))
    );
  });
});

// Attribute helper (usa atributos efetivos considerando Talentos + Pináculo Físico)
const getAttributeScore = (attr: AttributeName): number => {
  return specProfile.value.effectiveAttributes[attr] ?? 10;
};

const getAttrCardHint = (attr: AttributeName): string => {
  const parts: string[] = [];
  const talReasons = talentAuto.value.attributeReasons[attr] || [];
  if (talReasons.length > 0) {
    parts.push(talReasons.join(' · '));
  }
  const specNote = specProfile.value.attributeBonusNotes[attr];
  if (specNote) {
    parts.push(specNote);
  }
  return parts.join(' · ');
};

const getSkillTotal = (attr: AttributeName, training: SkillTraining, otherBonus: number = 0, skillName?: string) => {
  const score = getAttributeScore(attr);
  const st = skillName ? talentAuto.value.getSkillState(skillName, training) : null;
  const effTraining = st ? st.effectiveTraining : training;
  let extra = (Number(otherBonus) || 0) + (st ? st.autoBonus : 0) + specProfile.value.allSkillBonus;
  if (skillName && specProfile.value.skillBonuses[skillName]) {
    extra += specProfile.value.skillBonuses[skillName];
  }
  if (
    skillName === 'Furtividade' &&
    !isRestricted.value &&
    selectedAptitudes.value.some(a => a.aptitudeId === 'aura-controlada')
  ) {
    extra += Math.floor((Number(effectiveAptitudes.value.aura) || 0) / 2);
  }
  return calculateSkillBonus(score, effTraining, calculatedTrainingBonus.value, extra);
};

const attentionSummary = computed(() => {
  const percepcaoSkill = skills.value.find((s: Skill) => s.name === 'Percepção');
  const perceptionBonus = percepcaoSkill
    ? getSkillTotal(
        percepcaoSkill.attribute,
        percepcaoSkill.training,
        percepcaoSkill.otherBonus || 0,
        'Percepção'
      )
    : calculateModifier(getAttributeScore('sabedoria'));
  const talentBonus = talentAuto.value.vitalsBonuses.attentionBonus;
  const specBonus = specProfile.value.attentionDelta;
  const otherBonus = talentBonus + specBonus;
  return {
    total: 10 + perceptionBonus + otherBonus,
    perceptionBonus,
    talentBonus,
    specBonus,
    otherBonus
  };
});

// Testes de Resistência (Salvaguardas)
const savingThrows = ref<SavingThrowsMap>(
  props.initialData?.savingThrows || {
    forca: { trained: false, otherBonus: 0 },
    destreza: { trained: false, otherBonus: 0 },
    constituicao: { trained: false, otherBonus: 0 },
    inteligencia: { trained: false, otherBonus: 0 },
    sabedoria: { trained: false, otherBonus: 0 },
    presenca: { trained: false, otherBonus: 0 }
  }
);

const getSavingThrowTotal = (attr: AttributeName) => {
  const score = getAttributeScore(attr);
  const cfg = savingThrows.value[attr] || { trained: false, otherBonus: 0 };
  const stState = talentAuto.value.savingThrowStates[attr];
  const isTrained = stState.effectiveRank !== 'destreinado';
  const mestreExtra = stState.effectiveRank === 'mestre' ? Math.floor(calculatedTrainingBonus.value / 2) : 0;
  const extra =
    (Number(cfg.otherBonus) || 0) +
    stState.autoBonus +
    stState.shieldBonus +
    mestreExtra +
    (specProfile.value.savingThrowBonuses[attr] || 0);
  return calculateSavingThrowBonus(score, isTrained, calculatedTrainingBonus.value, extra);
};

// CD de Resistência de Técnicas e Habilidades: 8 + BT + Modificador Chave + Bônus Equip. + Bônus Especialização
const spellSaveDC = computed(() => {
  let keyAttrScore = getAttributeScore('inteligencia');
  if (specializationChoices.value.keyAttribute) {
    keyAttrScore = getAttributeScore(specializationChoices.value.keyAttribute);
  } else if (effectiveSpecId.value === 'suporte') {
    keyAttrScore = Math.max(getAttributeScore('sabedoria'), getAttributeScore('presenca'));
  } else if (effectiveSpecId.value === 'controlador') {
    keyAttrScore = Math.max(getAttributeScore('inteligencia'), getAttributeScore('presenca'));
  } else if (effectiveSpecId.value === 'especialista_combate') {
    keyAttrScore = Math.max(getAttributeScore('forca'), getAttributeScore('destreza'), getAttributeScore('sabedoria'));
  } else if (isRestricted.value || effectiveSpecId.value === 'lutador') {
    keyAttrScore = Math.max(getAttributeScore('forca'), getAttributeScore('destreza'));
  }
  return calculateSaveDC(
    keyAttrScore,
    calculatedTrainingBonus.value,
    equippedEffects.value.cdBonus + specProfile.value.dcBonus
  );
});

// Armas & Teste de Armas
const weapons = ref<Weapon[]>(
  props.initialData?.weapons && props.initialData.weapons.length > 0
    ? JSON.parse(JSON.stringify(props.initialData.weapons))
    : [
        {
          id: `wp-${Date.now()}-1`,
          catalogId: 'ataque-desarmado',
          name: 'Ataque Desarmado',
          category: 'Desarmado',
          attackAttribute: 'forca',
          isTrained: true,
          damageDice: '1d4',
          damageType: 'Impacto',
          damageAttribute: 'forca',
          critical: '20/x2',
          range: 'Corpo a corpo (1,5m)',
          properties: 'Leve',
          description: 'Golpes desarmados infundidos com energia amaldiçoada.',
          spaces: 0,
          cost: 0,
          quantity: 1,
          equipped: true
        }
      ]
);

const weaponSearch = ref('');
const weaponFilter = ref<'todos' | 'simples' | 'complexa' | 'corpo_a_corpo' | 'distancia' | 'arremesso' | 'amaldiçoada'>('todos');

const filteredWeaponCatalog = computed(() => {
  const q = weaponSearch.value.trim().toLowerCase();
  return ALL_WEAPON_CATALOG.filter((preset) => {
    if (weaponFilter.value === 'simples' && preset.tier !== 'simples') return false;
    if (weaponFilter.value === 'complexa' && preset.tier !== 'complexa') return false;
    if (weaponFilter.value === 'amaldiçoada' && preset.tier !== 'amaldiçoada') return false;
    if (weaponFilter.value === 'corpo_a_corpo' && preset.weaponKind !== 'corpo_a_corpo') return false;
    if (weaponFilter.value === 'distancia' && preset.weaponKind !== 'distancia') return false;
    if (weaponFilter.value === 'arremesso' && preset.weaponKind !== 'arremesso') return false;

    if (!q) return true;
    return (
      preset.name.toLowerCase().includes(q) ||
      preset.category.toLowerCase().includes(q) ||
      (preset.properties && preset.properties.toLowerCase().includes(q)) ||
      (preset.group && preset.group.toLowerCase().includes(q))
    );
  });
});

const newWeapon = ref<Partial<Weapon>>({
  name: '',
  category: 'Simples',
  attackAttribute: 'forca',
  isTrained: true,
  attackOtherBonus: 0,
  damageDice: '1d8',
  damageType: 'Corte',
  damageAttribute: 'forca',
  damageOtherBonus: 0,
  critical: '20/x2',
  range: 'Corpo a corpo (1,5m)',
  properties: '',
  description: '',
  spaces: 1,
  cost: 1,
  quantity: 1,
  equipped: true
});
const showAddWeaponForm = ref(false);

const handleAddWeapon = () => {
  if (!newWeapon.value.name?.trim()) return;
  weapons.value.push({
    id: `wp-${Date.now()}`,
    name: newWeapon.value.name.trim(),
    category: newWeapon.value.category || 'Simples',
    attackAttribute: (newWeapon.value.attackAttribute as AttributeName) || 'forca',
    isTrained: newWeapon.value.isTrained ?? true,
    attackOtherBonus: Number(newWeapon.value.attackOtherBonus) || 0,
    damageDice: newWeapon.value.damageDice?.trim() || '1d6',
    damageType: newWeapon.value.damageType?.trim() || 'Impacto',
    damageAttribute: (newWeapon.value.damageAttribute as AttributeName | 'nenhum') || newWeapon.value.attackAttribute || 'forca',
    damageOtherBonus: Number(newWeapon.value.damageOtherBonus) || 0,
    critical: newWeapon.value.critical?.trim() || '20/x2',
    range: newWeapon.value.range?.trim() || 'Corpo a corpo',
    properties: newWeapon.value.properties?.trim() || '',
    description: newWeapon.value.description?.trim() || '',
    spaces: Math.max(0, Number(newWeapon.value.spaces ?? 1)),
    cost: Math.max(0, Number(newWeapon.value.cost ?? 1)),
    quantity: Math.max(1, Number(newWeapon.value.quantity ?? 1)),
    equipped: newWeapon.value.equipped ?? true
  });
  newWeapon.value = {
    name: '',
    category: 'Simples',
    attackAttribute: 'forca',
    isTrained: true,
    attackOtherBonus: 0,
    damageDice: '1d8',
    damageType: 'Corte',
    damageAttribute: 'forca',
    damageOtherBonus: 0,
    critical: '20/x2',
    range: 'Corpo a corpo (1,5m)',
    properties: '',
    description: '',
    spaces: 1,
    cost: 1,
    quantity: 1,
    equipped: true
  };
  showAddWeaponForm.value = false;
};

const addWeaponPreset = (preset: WeaponPreset | Omit<Weapon, 'id'>) => {
  const weaponFields = { ...preset } as Partial<WeaponPreset>;
  delete weaponFields.weaponKind;
  delete weaponFields.tier;
  weapons.value.push({
    id: `wp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    ...JSON.parse(JSON.stringify(weaponFields)),
    quantity: weaponFields.quantity ?? 1,
    equipped: weaponFields.equipped ?? true
  });
};

const removeWeapon = (id: string) => {
  weapons.value = weapons.value.filter(w => w.id !== id);
};

// Inventário & Equipamentos (Livro Básico v1.1b)
const inventory = ref<InventoryItem[]>(
  props.initialData?.inventory
    ? JSON.parse(JSON.stringify(props.initialData.inventory))
    : []
);
const inventoryCapacityBonus = ref<number>(props.initialData?.inventoryCapacityBonus ?? 0);

// Motor central de automação de Talentos (calcula bônus passivos sobre os atributos/perícias/armas base)
const talentAuto = computed(() => {
  const specObj = OFFICIAL_SPECIALIZATIONS.find(s => s.id === effectiveSpecId.value);
  return computeTalentAutomation({
    level: Number(level.value),
    grade: calculatedGrade.value,
    specializationId: effectiveSpecId.value,
    specializationName: specObj?.name,
    isRestricted: isRestricted.value,
    baseAttributes: {
      forca: Number(forca.value),
      destreza: Number(destreza.value),
      constituicao: Number(constituicao.value),
      inteligencia: Number(inteligencia.value),
      sabedoria: Number(sabedoria.value),
      presenca: Number(presenca.value)
    },
    baseSkills: skills.value,
    baseSavingThrows: savingThrows.value,
    baseAptitudes: aptitudes.value,
    selectedTalents: talents.value,
    weapons: weapons.value,
    inventory: inventory.value
  });
});

const inventorySearch = ref('');
const inventoryCatalogFilter = ref<'todos' | 'uniforme' | 'escudo' | 'kit' | 'acessorio' | 'farmaco' | 'mistura' | 'talisma' | 'espiritual' | 'arma'>('todos');
const showCustomItemForm = ref(false);
const showPropertiesGuide = ref(false);

const newCustomItem = ref<{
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

const physicalWeapons = computed(() => weapons.value.filter(isPhysicalWeapon));
const usedSpaces = computed(() => calculateUsedSpaces(weapons.value, inventory.value));
const carryLimit = computed(() =>
  calculateCarryLimit(
    specProfile.value.effectiveAttributes.forca,
    (Number(inventoryCapacityBonus.value) || 0) + specProfile.value.inventoryCapacityBonus
  )
);
const overloadState = computed(() => getOverloadState(usedSpaces.value, carryLimit.value));
const equippedEffects = computed(() =>
  calculateEquippedEffects(inventory.value, {
    ignoreShieldDexPenalty: talentAuto.value.vitalsBonuses.ignoreShieldDexPenalty
  })
);
const currentGradeBudget = computed(() => GRADE_EQUIPMENT_BUDGET[calculatedGrade.value] || GRADE_EQUIPMENT_BUDGET['Quarto Grau']);
const totalInventoryCount = computed(() => physicalWeapons.value.length + inventory.value.length);

const addUniformToInventory = (u: UniformDefinition) => {
  inventory.value.push({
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
};

const addShieldToInventory = (s: ShieldDefinition) => {
  inventory.value.push({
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
};

const addToolkitToInventory = (k: ToolkitDefinition) => {
  inventory.value.push({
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
};

const addSpecialItemToInventory = (item: SpecialItemDefinition) => {
  const existing = inventory.value.find(
    (entry) => entry.catalogId === item.id && item.categoria !== 'acessorio'
  );
  if (existing) {
    existing.quantity = (Number(existing.quantity) || 1) + 1;
    return;
  }
  inventory.value.push({
    id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    catalogId: item.id,
    name: item.nome,
    category: item.categoria,
    quantity: 1,
    spaces: item.espacos,
    cost: item.custo,
    equipped: item.categoria === 'acessorio',
    summary: item.efeito,
    maxHpBonus: item.maxHpBonus,
    cdBonus: item.cdBonus
  });
};

const handleAddCustomItem = () => {
  if (!newCustomItem.value.name.trim()) return;
  inventory.value.push({
    id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: newCustomItem.value.name.trim(),
    category: newCustomItem.value.category,
    quantity: Math.max(1, Number(newCustomItem.value.quantity) || 1),
    spaces: Math.max(0, Number(newCustomItem.value.spaces) || 0),
    cost: Math.max(0, Number(newCustomItem.value.cost) || 0),
    equipped: newCustomItem.value.category === 'acessorio' || newCustomItem.value.category === 'uniforme' || newCustomItem.value.category === 'escudo',
    summary: newCustomItem.value.summary.trim()
  });
  newCustomItem.value = {
    name: '',
    category: 'outro',
    quantity: 1,
    spaces: 1,
    cost: 0,
    summary: ''
  };
  showCustomItemForm.value = false;
};

const removeInventoryItem = (id: string) => {
  inventory.value = inventory.value.filter(i => i.id !== id);
};

interface CatalogEntry {
  key: string;
  name: string;
  category: InventoryItemCategory | 'arma';
  spaces: number;
  cost: number;
  summary: string;
  onAdd: () => void;
}

const filteredInventoryCatalog = computed<CatalogEntry[]>(() => {
  const q = inventorySearch.value.trim().toLowerCase();
  const list: CatalogEntry[] = [];

  const filterCat = inventoryCatalogFilter.value;

  if (filterCat === 'todos' || filterCat === 'uniforme') {
    for (const u of UNIFORM_CATALOG) {
      list.push({
        key: `u-${u.id}`,
        name: u.nome,
        category: 'uniforme',
        spaces: u.espacos,
        cost: u.custo,
        summary: u.resumo,
        onAdd: () => addUniformToInventory(u)
      });
    }
  }
  if (filterCat === 'todos' || filterCat === 'escudo') {
    for (const s of SHIELD_CATALOG) {
      list.push({
        key: `s-${s.id}`,
        name: s.nome,
        category: 'escudo',
        spaces: s.espacos,
        cost: s.custo,
        summary: s.resumo,
        onAdd: () => addShieldToInventory(s)
      });
    }
  }
  if (filterCat === 'todos' || filterCat === 'kit') {
    for (const k of TOOLKIT_CATALOG) {
      list.push({
        key: `k-${k.id}`,
        name: k.nome,
        category: 'kit',
        spaces: k.espacos,
        cost: k.custo,
        summary: `Cria: ${k.cria.join(', ')}. ${k.limites}`,
        onAdd: () => addToolkitToInventory(k)
      });
    }
  }
  for (const item of SPECIAL_ITEMS_CATALOG) {
    if (filterCat === 'todos' || filterCat === item.categoria) {
      list.push({
        key: `sp-${item.id}`,
        name: item.nome,
        category: item.categoria,
        spaces: item.espacos,
        cost: item.custo,
        summary: item.efeito,
        onAdd: () => addSpecialItemToInventory(item)
      });
    }
  }
  if (filterCat === 'arma') {
    for (const w of ALL_WEAPON_CATALOG.filter(wp => wp.tier !== 'desarmado')) {
      list.push({
        key: `w-${w.catalogId}`,
        name: w.name,
        category: 'arma',
        spaces: w.spaces,
        cost: w.cost,
        summary: `${w.damageDice} (${w.damageType}) · Crítico ${w.critical} · ${w.range}${w.properties ? ` · ${w.properties}` : ''}`,
        onAdd: () => addWeaponPreset(w)
      });
    }
  }

  if (!q) return list;
  return list.filter(
    (entry) =>
      entry.name.toLowerCase().includes(q) ||
      entry.summary.toLowerCase().includes(q) ||
      INVENTORY_CATEGORY_LABELS[entry.category].toLowerCase().includes(q)
  );
});

// Save Sheet
const handleSave = () => {
  if (!name.value.trim()) {
    activeTab.value = 'pessoal';
    validationError.value = 'Por favor, informe ao menos o Nome do Personagem.';
    return;
  }
  validationError.value = null;

  const originObj = OFFICIAL_ORIGINS.find(o => o.id === selectedOriginId.value) || OFFICIAL_ORIGINS[0];
  const specObj = isRestricted.value 
    ? OFFICIAL_SPECIALIZATIONS.find(s => s.id === 'restringido')
    : (OFFICIAL_SPECIALIZATIONS.find(s => s.id === selectedSpecId.value) || OFFICIAL_SPECIALIZATIONS[0]);

  // Percepção total para Atenção (p. 18) + bônus de talentos (Atenção Infalível) + Especialização
  const attention = attentionSummary.value.total;

  const sheet: CharacterSheet = {
    id: props.initialData?.id || `char-${Date.now()}`,
    createdAt: props.initialData?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    personal: {
      name: name.value.trim(),
      age: age.value,
      gender: gender.value,
      height: height.value,
      weight: weight.value,
      occupation: occupation.value,
      appearance: appearance.value,
      personality: personality.value,
      history: history.value,
      allies: allies.value,
      avatarUrl: avatarUrl.value
    },
    progression: {
      level: clampLevel(Number(level.value)),
      grade: calculatedGrade.value,
      experience: Math.max(0, Math.min(MAX_EXPERIENCE, Math.floor(Number(experience.value) || 0))),
      trainingBonus: calculatedTrainingBonus.value
    },
    build: {
      origin: originObj.name,
      specialization: specObj ? specObj.name : 'Restringido',
      isRestricted: isRestricted.value,
      originTrait: originObj.trait,
      specializationTrait: specObj ? specObj.trait : undefined
    },
    attributes: {
      forca: Number(forca.value),
      destreza: Number(destreza.value),
      constituicao: Number(constituicao.value),
      inteligencia: Number(inteligencia.value),
      sabedoria: Number(sabedoria.value),
      presenca: Number(presenca.value)
    },
    status: {
      currentHp: vitals.value.maxHp,
      maxHp: vitals.value.maxHp,
      tempHp: 0,
      currentPe: vitals.value.maxPe,
      maxPe: vitals.value.maxPe,
      defense: vitals.value.defense,
      movement: vitals.value.movement,
      damageReduction: vitals.value.damageReduction,
      soulIntegrity: vitals.value.maxHp,
      initiative: vitals.value.initiative,
      attention
    },
    skills: skills.value,
    techniques: isRestricted.value ? [] : techniques.value,
    bindingVows: bindingVows.value,
    aptitudes: isRestricted.value ? { ...DEFAULT_APTITUDE_LEVELS } : { ...aptitudes.value },
    selectedAptitudes: isRestricted.value ? [] : selectedAptitudes.value,
    aptitudeRuntime: isRestricted.value ? undefined : props.initialData?.aptitudeRuntime,
    specializationAbilities: selectedSpecializationAbilities.value,
    specializationChoices: specializationChoices.value,
    specRuntime: props.initialData?.specRuntime,
    talents: talents.value,
    savingThrows: savingThrows.value,
    weapons: weapons.value.map((w) => ({
      ...w,
      spaces: getWeaponDefaultSpaces(w),
      cost: getWeaponDefaultCost(w),
      quantity: Math.max(1, Number(w.quantity ?? 1)),
      equipped: w.equipped ?? true
    })),
    inventory: inventory.value,
    inventoryCapacityBonus: Number(inventoryCapacityBonus.value) || 0
  };

  emit('save', sheet);
};
</script>

<template>
  <div class="creator-container">
    <!-- Header -->
    <div class="creator-header">
      <div>
        <button type="button" class="btn-back" @click="emit('cancel')">← Voltar</button>
        <h1 class="creator-title">{{ initialData ? 'Editar Ficha' : 'Criar Nova Ficha de Personagem' }}</h1>
        <p class="creator-subtitle">Regras Oficiais de Feiticeiros & Maldições v2.5.2</p>
      </div>

      <div class="creator-top-actions">
        <button type="button" class="btn-cancel" :disabled="isSaving" @click="emit('cancel')">Cancelar</button>
        <button
          type="button"
          class="btn-save"
          :disabled="isSaving"
          @click="handleSave"
        >
          {{ isSaving ? 'Salvando…' : 'Salvar Personagem' }}
        </button>
      </div>
    </div>
    <div v-if="saveError || validationError" class="editor-error-banner">
      <strong>Erro ao salvar:</strong> {{ saveError || validationError }}
    </div>
    <!-- Stepper / Tabs -->
    <div class="creator-tabs">
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'pessoal' }"
        @click="activeTab = 'pessoal'"
      >
        1. Aspectos Pessoais
      </button>
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'origem' }"
        @click="activeTab = 'origem'"
      >
        2. Origem & Especialização
      </button>
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'habilidades_spec' }"
        @click="activeTab = 'habilidades_spec'"
      >
        3. Habilidades de Especialização ({{ selectedSpecializationAbilities.length }})
      </button>
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'atributos' }"
        @click="activeTab = 'atributos'"
      >
        4. Atributos & Resistências
      </button>
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'pericias' }"
        @click="activeTab = 'pericias'"
      >
        5. Perícias
      </button>
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'armas' }"
        @click="activeTab = 'armas'"
      >
        6. Armas & Ataques ({{ weapons.length }})
      </button>
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'tecnicas' }"
        @click="activeTab = 'tecnicas'"
      >
        7. Aptidões ({{ isRestricted ? 0 : selectedAptitudes.length }}), Técnicas & Votos
      </button>
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'talentos' }"
        @click="activeTab = 'talentos'"
      >
        8. Talentos ({{ talents.length }})
      </button>
      <button 
        type="button" 
        class="tab-btn" 
        :class="{ active: activeTab === 'inventario' }"
        @click="activeTab = 'inventario'"
      >
        9. Inventário ({{ totalInventoryCount }})
      </button>
    </div>

    <!-- Live Status Bar -->
    <div class="live-status-bar">
      <div class="live-stat">
        <span class="live-label">Nível:</span>
        <span class="live-val">{{ level }}</span>
      </div>
      <div class="live-stat">
        <span class="live-label">Grau:</span>
        <span class="live-val highlight-grade">{{ calculatedGrade }}</span>
      </div>
      <div class="live-stat">
        <span class="live-label">Bônus Treinamento:</span>
        <span class="live-val">+{{ calculatedTrainingBonus }}</span>
      </div>
      <div class="live-stat">
        <span class="live-label">PV Máx:</span>
        <span class="live-val text-red">{{ vitals.maxHp }}</span>
      </div>
      <div class="live-stat">
        <span class="live-label">{{ isRestricted ? 'Estamina Máx:' : 'PE Máx:' }}</span>
        <span class="live-val text-blue">
          {{ vitals.maxPe }} {{ isRestricted ? 'Estamina' : 'PE' }}
        </span>
      </div>
      <div class="live-stat">
        <span class="live-label">Defesa:</span>
        <span class="live-val">{{ vitals.defense }}</span>
      </div>
      <div class="live-stat">
        <span class="live-label">Deslocamento:</span>
        <span class="live-val">{{ vitals.movement }}m</span>
      </div>
    </div>

    <!-- TAB 1: Aspectos Pessoais (#12 & Livro p. 15) -->
    <section v-if="activeTab === 'pessoal'" class="tab-pane">
      <h2 class="section-title">Aspectos Pessoais do Personagem (Capítulo 2)</h2>
      <p class="section-desc">Identidade, aparência e histórico que definem o feiticeiro perante a sociedade jujutsu.</p>

      <div class="form-grid">
        <div class="form-group col-2">
          <label class="field-label">Nome Completo *</label>
          <input v-model="name" type="text" placeholder="Nome do personagem..." class="field-input" required />
        </div>

        <div class="form-group">
          <label class="field-label">Idade</label>
          <input v-model="age" type="text" placeholder="Ex: 16 anos" class="field-input" />
        </div>

        <div class="form-group">
          <label class="field-label">Gênero</label>
          <input v-model="gender" type="text" placeholder="Gênero do personagem" class="field-input" />
        </div>

        <div class="form-group">
          <label class="field-label">Altura</label>
          <input v-model="height" type="text" placeholder="Ex: 1,75 m" class="field-input" />
        </div>

        <div class="form-group">
          <label class="field-label">Peso</label>
          <input v-model="weight" type="text" placeholder="Ex: 70 kg" class="field-input" />
        </div>

        <div class="form-group col-2">
          <label class="field-label">Ocupação / Posição</label>
          <input v-model="occupation" type="text" placeholder="Ex: Aluno do 1° Ano do Colégio de Tokyo" class="field-input" />
        </div>

        <div class="form-group col-2">
          <label class="field-label">Imagem / Avatar do Personagem</label>
          <div style="display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap;">
            <img
              v-if="avatarUrl"
              :src="avatarUrl"
              alt="Preview do Avatar"
              style="width: 56px; height: 56px; object-fit: cover; border-radius: 8px; border: 1px solid rgba(255,255,255,0.15);"
            />
            <input
              v-model="avatarUrl"
              type="url"
              placeholder="Cole uma URL (https://...) ou envie uma imagem"
              class="field-input"
              style="flex: 1; min-width: 200px;"
            />
            <label class="btn-secondary" style="cursor: pointer; margin: 0; white-space: nowrap;">
              Enviar Imagem
              <input
                type="file"
                accept="image/*"
                style="display: none;"
                @change="handleAvatarUpload"
              />
            </label>
            <button
              v-if="avatarUrl"
              type="button"
              class="btn-secondary"
              @click="avatarUrl = ''"
            >
              Remover
            </button>
          </div>
        </div>

        <div class="form-group col-2">
          <label class="field-label">Aparência Física</label>
          <textarea v-model="appearance" rows="3" placeholder="Uniforme, marcas de jujutsu, expressões e porte..." class="field-textarea"></textarea>
        </div>

        <div class="form-group col-2">
          <label class="field-label">Personalidade</label>
          <textarea v-model="personality" rows="3" placeholder="Comportamento, ideais e postura em combate..." class="field-textarea"></textarea>
        </div>

        <div class="form-group col-2">
          <label class="field-label">Histórico / Background</label>
          <textarea v-model="history" rows="3" placeholder="Origem e passado do personagem antes ou durante seu ingresso no mundo jujutsu..." class="field-textarea"></textarea>
        </div>

        <div class="form-group col-2">
          <label class="field-label">Aliados, Mentores & Vínculos</label>
          <textarea v-model="allies" rows="2" placeholder="Amigos, professores, clã ou vínculos significativos..." class="field-textarea"></textarea>
        </div>
      </div>

      <div class="tab-nav-row">
        <span></span>
        <button type="button" class="btn-next" @click="activeTab = 'origem'">
          Próximo: Origens & Especializações →
        </button>
      </div>
    </section>

    <!-- TAB 2: Origem & Especializações (Capítulo 3 e 4) -->
    <section v-if="activeTab === 'origem'" class="tab-pane">
      <h2 class="section-title">Origem do Personagem (Capítulo 3)</h2>
      <p class="section-desc">Selecione uma das 7 origens oficiais do livro de regras v2.5.2.</p>

      <div class="cards-select-grid">
        <div 
          v-for="orig in OFFICIAL_ORIGINS" 
          :key="orig.id"
          class="select-card"
          :class="{ selected: selectedOriginId === orig.id }"
          @click="selectedOriginId = orig.id"
        >
          <div class="select-card-header">
            <span class="card-title">{{ orig.name }}</span>
            <span v-if="selectedOriginId === orig.id" class="check-icon">✓</span>
          </div>
          <p class="card-desc">{{ orig.description }}</p>
          <div class="trait-box">
            <strong>Característica:</strong> {{ orig.trait }}
          </div>
        </div>
      </div>

      <!-- Especialização: Skip if Restringido as defined in rules p. 33 & 114 -->
      <div class="specialization-section">
        <h2 class="section-title">Especialização Jujutsu (Capítulo 4)</h2>

        <!-- Notice for Restringido -->
        <div v-if="isRestricted" class="restricted-notice">
          <div class="notice-title">⚡ Restrição Celestial Ativada (Origem Restringido)</div>
          <p class="notice-body">
            Conforme a regra oficial (Capítulo 3, pág. 33 e Capítulo 4, pág. 114): 
            <em>"O restringido é a única origem presa a uma especialização, que compartilha o mesmo nome."</em>
            Portanto, a seleção de outras especializações é dispensada. O personagem recebe automaticamente a Especialização <strong>Restringido</strong>,
            com 0 PE, Pontos de Estamina (4 + 4/nível), Físico Abençoado (+3m deslocamento), e soma Força ou Constituição na Defesa.
          </p>
        </div>

        <!-- Normal specialization selection -->
        <div v-else>
          <p class="section-desc">Escolha a especialização que define seus dados de vida, progressão de PE e foco em combate.</p>

          <div class="cards-select-grid">
            <div 
              v-for="spec in OFFICIAL_SPECIALIZATIONS.filter(s => s.id !== 'restringido')" 
              :key="spec.id"
              class="select-card"
              :class="{ selected: selectedSpecId === spec.id }"
              @click="selectedSpecId = spec.id"
            >
              <div class="select-card-header">
                <span class="card-title">{{ spec.name }}</span>
                <span v-if="selectedSpecId === spec.id" class="check-icon">✓</span>
              </div>
              <p class="card-desc">{{ spec.description }}</p>
              <div class="spec-stats-tags">
                <span>PV: {{ spec.hpInitial }} + CON (depois {{ spec.hpPerLevel }}+CON)</span>
                <span>PE: {{ spec.pePerLevel }}/nível</span>
              </div>
              <div class="trait-box">
                <strong>Habilidade:</strong> {{ spec.trait }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="tab-nav-row">
        <button type="button" class="btn-prev" @click="activeTab = 'pessoal'">← Aspectos Pessoais</button>
        <button type="button" class="btn-next" @click="activeTab = 'habilidades_spec'">Próximo: Habilidades de Especialização →</button>
      </div>
    </section>

    <!-- TAB 3: Habilidades de Especialização (Capítulo 4, p. 49–126) -->
    <section v-if="activeTab === 'habilidades_spec'" class="tab-pane">
      <div class="spec-abilities-hero">
        <div class="spec-hero-top">
          <div>
            <h2 class="section-title">Habilidades de Especialização (Capítulo 4)</h2>
            <p class="section-desc">
              Todas as habilidades de especialização organizadas em blocos oficiais. A sua especialização atual
              (<strong>{{ activeSpecBlock.name }}</strong>) aparece em destaque primeiro.
            </p>
          </div>
          <div class="spec-hero-badges">
            <span class="aptitude-total-pill">
              Selecionadas: <strong>{{ selectedSpecializationAbilities.length }}</strong>
            </span>
            <span class="spec-level-pill">
              Nível {{ level }} · Recurso: <strong>{{ activeSpecBlock.resourceName }}</strong>
            </span>
          </div>
        </div>

        <!-- Opções Principais da Especialização Ativa -->
        <div class="spec-config-row">
          <div class="spec-config-field">
            <label class="choice-label">Atributo-Chave da Especialização ({{ activeSpecBlock.name }}):</label>
            <select v-model="specializationChoices.keyAttribute" class="field-select-sm">
              <option :value="undefined">Automático ({{ activeSpecBlock.keyAttributesLabel }})</option>
              <option
                v-for="attrKey in activeSpecBlock.keyAttributes"
                :key="attrKey"
                :value="attrKey"
              >
                {{ ATTR_LABEL_MAP[attrKey] }}
              </option>
            </select>
          </div>

          <div v-if="effectiveSpecId === 'controlador'" class="spec-config-field">
            <label class="choice-label">Apogeu (Controlador Nv 6):</label>
            <select v-model="specializationChoices.apogeu" class="field-select-sm">
              <option :value="undefined">Selecionar Apogeu...</option>
              <option value="Especialista em Invocações">Especialista em Invocações</option>
              <option value="Unificação Focada">Unificação Focada</option>
            </select>
          </div>

          <div v-if="effectiveSpecId === 'especialista_tecnica' && level >= 10" class="spec-config-field">
            <label class="choice-label">Foco Amaldiçoado (Nv 10):</label>
            <select v-model="specializationChoices.cursedFocus" class="field-select-sm">
              <option :value="undefined">Selecionar Foco...</option>
              <option value="Destruição">Destruição (+dano em técnicas)</option>
              <option value="Economia">Economia (+BT PE Máx / -PE em 1º nível)</option>
              <option value="Refino">Refino (+1/2 BT CD e Ataque)</option>
            </select>
          </div>

          <div v-if="effectiveSpecId === 'lutador'" class="spec-config-field">
            <label class="checkbox-inline-label">
              <input v-model="specializationChoices.corpoTreinadoUseDes" type="checkbox" />
              <span>Corpo Treinado: Usar DES em Ataque Desarmado</span>
            </label>
          </div>

          <div v-if="isSpecAbilitySelected('lutador-musculos-desenvolvidos')" class="spec-config-field">
            <label class="checkbox-inline-label">
              <input
                type="checkbox"
                :checked="specializationChoices.musculosDesenvolvidosActive !== false"
                @change="specializationChoices.musculosDesenvolvidosActive = ($event.target as HTMLInputElement).checked"
              />
              <span>Músculos Desenvolvidos: Usar FOR na Defesa</span>
            </label>
          </div>

          <div v-if="isSpecAbilitySelected('lutador-corpo-supremo')" class="spec-config-field">
            <label class="choice-label">Corpo Supremo (RD Elemental Extra):</label>
            <select v-model="specializationChoices.corpoSupremoExtraRdType" class="field-select-sm">
              <option :value="undefined">Nenhum / Escolher...</option>
              <option v-for="el in ELEMENTAL_DAMAGE_TYPES" :key="el" :value="el">{{ el }}</option>
            </select>
          </div>

          <div v-if="isSpecAbilitySelected('lutador-dedicacao-em-arma')" class="spec-config-field spec-config-wide">
            <label class="choice-label">Dedicação em Arma (até 3 armas da ficha):</label>
            <div class="spec-pill-picker">
              <button
                v-for="wp in weapons.filter(w => w.category !== 'Desarmado')"
                :key="wp.id"
                type="button"
                class="spec-mini-pill"
                :class="{ active: (specializationChoices.dedicatedWeapons || []).includes(wp.name) }"
                @click="toggleStringListChoice('dedicatedWeapons', wp.name, 3)"
              >
                {{ wp.name }}
              </button>
              <span v-if="weapons.filter(w => w.category !== 'Desarmado').length === 0" class="spec-hint-muted">
                Adicione armas na Aba 6 para vinculá-las aqui.
              </span>
            </div>
          </div>

          <div v-if="isSpecAbilitySelected('especialista_combate-armas-escolhidas')" class="spec-config-field">
            <label class="choice-label">Armas Escolhidas (Grupo):</label>
            <select v-model="specializationChoices.armasEscolhidasGroup" class="field-select-sm">
              <option :value="undefined">Selecionar Grupo...</option>
              <option value="Espadas">Espadas</option>
              <option value="Armas de Haste">Armas de Haste</option>
              <option value="Machados">Machados</option>
              <option value="Martelos">Martelos e Maças</option>
              <option value="Facas/Adagas">Facas e Adagas</option>
              <option value="Bastões/Clavas">Bastões e Clavas</option>
              <option value="Arcos/Bestas">Arcos e Bestas</option>
              <option value="Armas de Fogo">Armas de Fogo</option>
              <option value="Arremesso">Armas de Arremesso</option>
            </select>
          </div>

          <div v-if="isSpecAbilitySelected('especialista_combate-guarda-estudada')" class="spec-config-field">
            <label class="choice-label">Guarda Estudada (+2 TR):</label>
            <select v-model="specializationChoices.guardaEstudadaSave" class="field-select-sm">
              <option :value="undefined">Vontade (SAB - Padrão)</option>
              <option v-for="(lbl, key) in ATTR_LABEL_MAP" :key="key" :value="key">{{ lbl }}</option>
            </select>
          </div>

          <div v-if="isSpecAbilitySelected('especialista_tecnica-energia-focalizada')" class="spec-config-field">
            <label class="choice-label">Energia Focalizada (+1/2 Chave em TR):</label>
            <select v-model="specializationChoices.energiaFocalizadaSave" class="field-select-sm">
              <option :value="undefined">Vontade (SAB - Padrão)</option>
              <option v-for="(lbl, key) in ATTR_LABEL_MAP" :key="key" :value="key">{{ lbl }}</option>
            </select>
          </div>

          <div
            v-if="isSpecAbilitySelected('especialista_tecnica-tecnicas-de-combate') || isSpecAbilitySelected('controlador-tecnicas-de-combate')"
            class="spec-config-field spec-config-wide"
          >
            <label class="choice-label">Técnicas de Combate (Atributo & até 2 armas):</label>
            <div class="spec-inline-controls">
              <select v-model="specializationChoices.combatTechAttr" class="field-select-sm">
                <option value="inteligencia">Inteligência (INT)</option>
                <option value="sabedoria">Sabedoria (SAB)</option>
                <option v-if="effectiveSpecId === 'controlador'" value="presenca">Presença (PRE)</option>
              </select>
              <div class="spec-pill-picker">
                <button
                  v-for="wp in weapons"
                  :key="wp.id"
                  type="button"
                  class="spec-mini-pill"
                  :class="{ active: (specializationChoices.combatTechWeaponNames || []).includes(wp.name) }"
                  @click="toggleStringListChoice('combatTechWeaponNames', wp.name, 2)"
                >
                  {{ wp.name }}
                </button>
              </div>
            </div>
          </div>

          <div v-if="isSpecAbilitySelected('especialista_tecnica-dominancia-em-feitico')" class="spec-config-field spec-config-wide">
            <label class="choice-label">Dominância em Feitiço (até 2 técnicas: +2/-2 PE e bônus):</label>
            <div class="spec-pill-picker">
              <button
                v-for="tech in techniques"
                :key="tech.id"
                type="button"
                class="spec-mini-pill"
                :class="{ active: (specializationChoices.dominanciaTechIds || []).includes(tech.id) }"
                @click="toggleStringListChoice('dominanciaTechIds', tech.id, 2)"
              >
                {{ tech.name }}
              </button>
              <span v-if="techniques.length === 0" class="spec-hint-muted">Cadastre técnicas na Aba 7 para vinculá-las.</span>
            </div>
          </div>

          <div v-if="isSpecAbilitySelected('especialista_tecnica-manipulacao-perfeita')" class="spec-config-field spec-config-wide">
            <label class="choice-label">Manipulação Perfeita (até 2 técnicas: 1/2 custo PE):</label>
            <div class="spec-pill-picker">
              <button
                v-for="tech in techniques"
                :key="tech.id"
                type="button"
                class="spec-mini-pill"
                :class="{ active: (specializationChoices.manipulacaoTechIds || []).includes(tech.id) }"
                @click="toggleStringListChoice('manipulacaoTechIds', tech.id, 2)"
              >
                {{ tech.name }}
              </button>
              <span v-if="techniques.length === 0" class="spec-hint-muted">Cadastre técnicas na Aba 7 para vinculá-las.</span>
            </div>
          </div>

          <div v-if="isSpecAbilitySelected('suporte-fisico-controlado')" class="spec-config-field">
            <label class="choice-label">Físico Controlado (Atributo de PV):</label>
            <select v-model="specializationChoices.fisicoControladoAttr" class="field-select-sm">
              <option value="sabedoria">Sabedoria (SAB, máx +4)</option>
              <option value="presenca">Presença (PRE, máx +4)</option>
            </select>
          </div>

          <div v-if="isSpecAbilitySelected('suporte-expandir-repertorio')" class="spec-config-field">
            <label class="choice-label">Expandir Repertório (+2 Perícia):</label>
            <select v-model="specializationChoices.expandirRepertorioSkill" class="field-select-sm">
              <option :value="undefined">Selecionar Perícia...</option>
              <option v-for="sk in skills" :key="sk.id" :value="sk.name">{{ sk.name }}</option>
            </select>
          </div>

          <div v-if="isSpecAbilitySelected('suporte-taticas-defensivas')" class="spec-config-field">
            <label class="choice-label">Táticas Defensivas (Resistência Elemental):</label>
            <select v-model="specializationChoices.taticasDefensivasElement" class="field-select-sm">
              <option :value="undefined">Selecionar Elemento...</option>
              <option v-for="el in ELEMENTAL_DAMAGE_TYPES" :key="el" :value="el">{{ el }}</option>
            </select>
          </div>

          <div v-if="isSpecAbilitySelected('restringido-pinaculo-fisico')" class="spec-config-field spec-config-wide">
            <label class="choice-label">Pináculo Físico (2 atributos físicos +{{ level >= 16 ? 4 : 2 }}):</label>
            <div class="spec-pill-picker">
              <button
                v-for="attrKey in (['forca', 'destreza', 'constituicao'] as AttributeName[])"
                :key="attrKey"
                type="button"
                class="spec-mini-pill"
                :class="{ active: (specializationChoices.pinaculoFisicoAttrs || ['forca', 'destreza']).includes(attrKey) }"
                @click="togglePinaculoAttr(attrKey)"
              >
                {{ ATTR_LABEL_MAP[attrKey] }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Habilidades já escolhidas na ficha -->
      <div class="spec-selected-panel">
        <div class="block-top">
          <div>
            <h3 class="subsection-title">Habilidades Adquiridas na Ficha ({{ selectedSpecializationAbilities.length }})</h3>
            <p class="section-desc">
              Conforme o livro, a partir do 2º nível você recebe 1 habilidade de especialização por nível (ou pode substituí-la por um Talento).
            </p>
          </div>
        </div>

        <div v-if="selectedSpecializationAbilities.length > 0" class="selected-talents-grid">
          <div
            v-for="sel in selectedSpecializationAbilities"
            :key="sel.instanceId"
            class="selected-talent-card spec-selected-card"
          >
            <div class="st-card-top">
              <div class="st-title-group">
                <span class="talent-name">{{ sel.name }}</span>
                <span class="spec-origin-tag" :class="sel.specializationId">
                  {{ SPECIALIZATION_BLOCKS.find(b => b.id === sel.specializationId)?.name || sel.specializationId }}
                </span>
                <span class="spec-lvl-chip">Nv {{ sel.minLevel }}+</span>
                <span v-if="sel.page" class="apt-meta-badge">p. {{ sel.page }}</span>
              </div>
              <button
                type="button"
                class="btn-remove"
                title="Remover habilidade"
                @click="removeSpecAbility(sel.instanceId)"
              >
                ✕
              </button>
            </div>
            <div v-if="sel.selectedOption" class="selected-option-pill">
              Opção: <strong>{{ sel.selectedOption }}</strong>
            </div>
            <p class="talent-summary">{{ sel.description }}</p>
          </div>
        </div>

        <div v-else class="empty-sub">
          Nenhuma habilidade de especialização adicionada ainda. Escolha nos blocos abaixo.
        </div>
      </div>

      <!-- Barra de Busca e Filtros -->
      <div class="talents-catalog-block">
        <div class="talents-toolbar">
          <div>
            <h3 class="subsection-title">Conjuntos por Especialização (6 Blocos)</h3>
            <p class="section-desc">Explore cada bloco de habilidades separado por especialização e nível mínimo.</p>
          </div>
          <div class="talents-controls">
            <input
              v-model="specAbilitySearch"
              type="text"
              placeholder="Buscar habilidade, ação, custo ou pré-requisito..."
              class="field-input-sm talent-search-input"
            />
          </div>
        </div>

        <div class="talent-filter-pills">
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: specBlockFilter === 'todos' }"
            @click="specBlockFilter = 'todos'"
          >
            Todos os 6 Blocos ({{ OFFICIAL_SPECIALIZATION_ABILITIES.length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: specBlockFilter === 'ativa' }"
            @click="specBlockFilter = 'ativa'"
          >
            Apenas {{ activeSpecBlock.name }} ({{ OFFICIAL_SPECIALIZATION_ABILITIES.filter(a => a.specializationId === activeSpecBlock.id).length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: specBlockFilter === 'disponiveis' }"
            @click="specBlockFilter = 'disponiveis'"
          >
            Pré-requisitos Atendidos
          </button>
        </div>

        <!-- 6 Blocos de Especialização -->
        <div class="spec-blocks-stack">
          <div
            v-for="block in getFilteredBlocks"
            :key="block.id"
            class="spec-block-section"
            :class="{ 'is-active-spec': block.id === effectiveSpecId }"
          >
            <!-- Cabeçalho do Bloco -->
            <div class="spec-block-header">
              <div class="spec-block-title-col">
                <div class="spec-block-title-row">
                  <h3 class="spec-block-title">{{ block.blockTitle }}</h3>
                  <span v-if="block.id === effectiveSpecId" class="spec-active-badge">
                    ★ Especialização Atual
                  </span>
                  <span class="apt-meta-badge">Págs. {{ block.pages }}</span>
                  <span class="spec-count-badge">
                    {{ getVisibleAbilitiesForBlock(block.id).length }} habilidades · {{ getSelectedCountInBlock(block.id) }} na ficha
                  </span>
                </div>
                <p class="spec-block-focus">{{ block.focus }}</p>
                <p class="spec-block-examples"><strong>Exemplos:</strong> {{ block.examples }}</p>
              </div>

              <div class="spec-block-actions">
                <button
                  type="button"
                  class="btn-secondary btn-sm-spec"
                  @click="toggleSpecBaseFeatures(block.id)"
                >
                  {{ isBaseSpecExpanded(block.id) ? 'Ocultar Regras Base' : `Ver Regras Base (${block.baseFeatures.length})` }}
                </button>
                <button
                  type="button"
                  class="btn-secondary btn-sm-spec"
                  @click="toggleSpecBlockCollapse(block.id)"
                >
                  {{ collapsedSpecBlocks[block.id] ? 'Expandir Bloco ▼' : 'Recolher Bloco ▲' }}
                </button>
              </div>
            </div>

            <!-- Características, Habilidades Base e Grupos de Opções -->
            <div v-if="isBaseSpecExpanded(block.id) && !collapsedSpecBlocks[block.id]" class="spec-base-panel">
              <div class="spec-char-grid">
                <div class="spec-char-item">
                  <span class="spec-char-lbl">PV Nível 1</span>
                  <span class="spec-char-val">{{ block.characteristics.hpLevel1 }}</span>
                </div>
                <div class="spec-char-item">
                  <span class="spec-char-lbl">PV / Nível</span>
                  <span class="spec-char-val">{{ block.characteristics.hpPerLevel }}</span>
                </div>
                <div class="spec-char-item">
                  <span class="spec-char-lbl">{{ block.resourceName }} / Nível</span>
                  <span class="spec-char-val">{{ block.characteristics.energyPerLevel }}</span>
                </div>
                <div class="spec-char-item">
                  <span class="spec-char-lbl">Treinamentos</span>
                  <span class="spec-char-val">{{ block.characteristics.trainings }}</span>
                </div>
              </div>

              <p class="spec-progression-note">
                <strong>Progressão:</strong> {{ block.progressionNote }}
              </p>

              <div class="spec-base-features-list">
                <h4 class="spec-subpanel-title">Habilidades Base de {{ block.name }}</h4>
                <div class="spec-base-cards-grid">
                  <div v-for="bf in block.baseFeatures" :key="bf.name" class="spec-base-card">
                    <div class="spec-base-card-top">
                      <span class="spec-base-name">{{ bf.name }}</span>
                      <div class="spec-base-tags">
                        <span class="spec-lvl-chip" :class="{ unlocked: level >= bf.minLevel && block.id === effectiveSpecId }">
                          Nv {{ bf.minLevel }}
                        </span>
                        <span class="apt-meta-badge">p. {{ bf.page }}</span>
                      </div>
                    </div>
                    <p class="spec-base-desc">{{ bf.description }}</p>

                    <div v-if="bf.subOptions && bf.subOptions.length > 0" class="spec-suboptions-wrap">
                      <div
                        v-for="sub in bf.subOptions"
                        :key="sub.name"
                        class="spec-suboption-item"
                        :class="{
                          clickable: block.id === effectiveSpecId && !!getBaseFeatureChoiceField(block.id, bf.name),
                          chosen:
                            block.id === effectiveSpecId &&
                            getBaseFeatureChoiceField(block.id, bf.name) &&
                            isSpecSubChoiceSelected(getBaseFeatureChoiceField(block.id, bf.name)!, sub.name)
                        }"
                        @click="
                          block.id === effectiveSpecId && getBaseFeatureChoiceField(block.id, bf.name)
                            ? toggleSpecSubChoice(getBaseFeatureChoiceField(block.id, bf.name)!, sub.name)
                            : undefined
                        "
                      >
                        <div class="spec-subopt-head">
                          <strong>{{ sub.name }}</strong>
                          <span
                            v-if="
                              block.id === effectiveSpecId &&
                              getBaseFeatureChoiceField(block.id, bf.name) &&
                              isSpecSubChoiceSelected(getBaseFeatureChoiceField(block.id, bf.name)!, sub.name)
                            "
                            class="spec-subopt-check"
                          >
                            ✓ Selecionada
                          </span>
                        </div>
                        <span>{{ sub.description }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="block.choiceGroups.length > 0" class="spec-choice-groups">
                <div v-for="cg in block.choiceGroups" :key="cg.title" class="spec-choice-group-box">
                  <div class="spec-cg-header">
                    <h4 class="spec-subpanel-title">{{ cg.title }}</h4>
                    <span class="apt-meta-badge">p. {{ cg.page }}</span>
                  </div>
                  <div class="spec-suboptions-wrap">
                    <div
                      v-for="item in cg.items"
                      :key="item.name"
                      class="spec-suboption-item"
                      :class="{
                        clickable: block.id === effectiveSpecId && !!getSpecChoiceGroupField(block.id, cg.title),
                        chosen:
                          block.id === effectiveSpecId &&
                          getSpecChoiceGroupField(block.id, cg.title) &&
                          isSpecSubChoiceSelected(getSpecChoiceGroupField(block.id, cg.title)!, item.name)
                      }"
                      @click="
                        block.id === effectiveSpecId && getSpecChoiceGroupField(block.id, cg.title)
                          ? toggleSpecSubChoice(getSpecChoiceGroupField(block.id, cg.title)!, item.name)
                          : undefined
                      "
                    >
                      <div class="spec-subopt-head">
                        <strong>{{ item.name }}</strong>
                        <span
                          v-if="
                            block.id === effectiveSpecId &&
                            getSpecChoiceGroupField(block.id, cg.title) &&
                            isSpecSubChoiceSelected(getSpecChoiceGroupField(block.id, cg.title)!, item.name)
                          "
                          class="spec-subopt-check"
                        >
                          ✓ Na ficha
                        </span>
                      </div>
                      <span>{{ item.description }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Habilidades Selecionáveis do Bloco (separadas por nível) -->
            <div v-if="!collapsedSpecBlocks[block.id]" class="spec-block-body">
              <div
                v-for="tier in groupBlockAbilitiesByLevel(block.id)"
                :key="`${block.id}-lvl-${tier.level}`"
                class="spec-level-tier"
              >
                <div class="spec-tier-header">
                  <span class="spec-tier-badge">Habilidades de {{ tier.level }}º Nível</span>
                  <span class="spec-tier-count">{{ tier.abilities.length }} opções</span>
                </div>

                <div class="talents-catalog-grid">
                  <div
                    v-for="ability in tier.abilities"
                    :key="ability.id"
                    class="talent-catalog-card spec-ability-card"
                    :class="{
                      'req-unmet': !getSpecAbilityEval(ability).met,
                      'is-selected-card': isSpecAbilitySelected(ability.id)
                    }"
                  >
                    <div class="talent-card-header">
                      <div>
                        <h4 class="talent-name">{{ ability.name }}</h4>
                        <div class="talent-badges-row">
                          <span class="spec-lvl-chip">Nv {{ ability.minLevel }}+</span>
                          <span class="apt-meta-badge">{{ ability.actionType }}</span>
                          <span v-if="ability.costLabel" class="apt-cost-badge">{{ ability.costLabel }}</span>
                          <span v-if="ability.repeatable" class="talent-badge-repeat">Repetível</span>
                          <span class="apt-meta-badge">p. {{ ability.page }}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        class="btn-add-talent"
                        :disabled="isSpecAbilityDisabled(ability)"
                        @click="addSpecAbility(ability)"
                      >
                        {{
                          isSpecAbilityDisabled(ability)
                            ? 'Adicionada ✓'
                            : isSpecAbilitySelected(ability.id)
                              ? '+ Repetir'
                              : '+ Adicionar'
                        }}
                      </button>
                    </div>

                    <div v-if="getSpecAbilityEval(ability).checks.length > 0" class="prereq-list">
                      <span
                        v-for="(chk, idx) in getSpecAbilityEval(ability).checks"
                        :key="idx"
                        class="prereq-chip"
                        :class="chk.ok ? 'ok' : 'missing'"
                      >
                        {{ chk.ok ? '✓' : '✕' }} {{ chk.label }}
                      </span>
                    </div>

                    <p class="talent-summary">{{ ability.description }}</p>

                    <div v-if="getSpecAbilityChoiceOptions(ability).length > 0" class="talent-choice-box">
                      <label class="choice-label">Escolha / Foco:</label>
                      <select
                        :value="pendingSpecAbilityChoices[ability.id] || getSpecAbilityChoiceOptions(ability)[0]"
                        class="field-select-sm"
                        @change="pendingSpecAbilityChoices[ability.id] = ($event.target as HTMLSelectElement).value"
                      >
                        <option
                          v-for="opt in getSpecAbilityChoiceOptions(ability)"
                          :key="opt"
                          :value="opt"
                        >
                          {{ opt }}
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="groupBlockAbilitiesByLevel(block.id).length === 0" class="empty-sub">
                Nenhuma habilidade neste bloco corresponde ao filtro atual.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="tab-nav-row">
        <button type="button" class="btn-prev" @click="activeTab = 'origem'">← Origem & Especialização</button>
        <button type="button" class="btn-next" @click="activeTab = 'atributos'">Próximo: Atributos & Resistências →</button>
      </div>
    </section>

    <!-- TAB 4: 6 Atributos & Status (Capítulo 2, p. 17-21) -->
    <section v-if="activeTab === 'atributos'" class="tab-pane">
      <h2 class="section-title">Nível, Atributos e Status (Regras Oficiais)</h2>
      <p class="section-desc">Progressão de nível e os seis atributos oficiais do sistema (p. 17): FOR, DES, CON, INT, SAB e PRE.</p>

      <!-- Progression (#11) -->
      <div class="progression-box">
        <div class="form-group">
          <div class="progression-level-header">
            <label class="field-label">Nível do Personagem: <strong>Nível {{ level }}</strong></label>
            <div class="progression-level-actions">
              <button
                type="button"
                class="btn-prog-step"
                :disabled="Number(level) <= MIN_LEVEL"
                aria-label="Diminuir nível"
                @click="stepLevel(-1)"
              >
                −
              </button>
              <button
                type="button"
                class="btn-prog-step"
                :disabled="Number(level) >= MAX_LEVEL"
                aria-label="Aumentar nível"
                @click="stepLevel(1)"
              >
                +
              </button>
              <button type="button" class="btn-prog-table" @click="showXpTable = true">
                Tabela de XP
              </button>
            </div>
          </div>
          <input v-model.number="level" type="range" min="1" max="20" class="range-slider" />
        </div>

        <div class="progression-metrics">
          <div class="metric-card">
            <span class="metric-label">Grau Oficial</span>
            <span class="metric-value text-accent">{{ calculatedGrade }}</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">Bônus de Treinamento</span>
            <span class="metric-value">+{{ calculatedTrainingBonus }}</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">Pontos de Experiência (XP)</span>
            <input v-model.number="experience" type="number" min="0" :max="MAX_EXPERIENCE" step="1" class="field-input-sm" />
            <span class="metric-sub-hint">
              Mínimo Nível {{ level }}: {{ formatXp(editorXpProgress.currentLevelXp) }} XP
            </span>
          </div>
        </div>

        <div class="prog-xp-bar-wrap">
          <div class="prog-xp-track">
            <div
              class="prog-xp-fill"
              :class="{ 'is-ready': editorXpProgress.canLevelUp }"
              :style="{ width: `${editorXpProgress.progressPercent}%` }"
            ></div>
          </div>
          <div class="prog-xp-caption">
            <span v-if="editorXpProgress.isMaxLevel">Nível máximo alcançado (20).</span>
            <span v-else-if="editorXpProgress.canLevelUp" class="text-xp-ready">
              {{ formatXp(editorXpProgress.currentXp) }} XP acumulados — pronto para o Nível {{ editorXpProgress.eligibleLevel }}!
            </span>
            <span v-else>
              {{ formatXp(editorXpProgress.currentXp) }} / {{ formatXp(editorXpProgress.nextLevelXp) }} XP
              (faltam {{ formatXp(editorXpProgress.missingXp) }} XP para o Nível {{ editorXpProgress.nextLevel }})
            </span>
            <span v-if="xpSyncNotice" class="prog-xp-sync-note">{{ xpSyncNotice }}</span>
          </div>
        </div>

        <div class="prog-xp-add-row">
          <input
            v-model="xpAddAmount"
            type="number"
            min="1"
            :max="MAX_EXPERIENCE"
            step="1"
            placeholder="Somar XP (ex: 500)"
            class="field-input-sm prog-xp-input"
            aria-label="Adicionar pontos de XP"
            @keydown.enter.prevent="addEditorXp(Number(xpAddAmount))"
          />
          <button
            type="button"
            class="btn-prog-add"
            :disabled="!Number(xpAddAmount) || Number(xpAddAmount) <= 0"
            @click="addEditorXp(Number(xpAddAmount))"
          >
            + Adicionar XP
          </button>
          <div class="prog-xp-presets">
            <button
              v-for="preset in EDITOR_XP_PRESETS"
              :key="preset"
              type="button"
              class="btn-prog-preset"
              @click="addEditorXp(preset)"
            >
              +{{ formatXp(preset) }}
            </button>
          </div>
        </div>

        <div v-if="editorXpProgress.canLevelUp" class="prog-levelup-alert" role="alert">
          <div>
            <strong>XP suficiente para subir de nível!</strong>
            <span>
              Este personagem já tem {{ formatXp(editorXpProgress.currentXp) }} XP e pode avançar do Nível {{ level }} para o Nível {{ editorXpProgress.eligibleLevel }}.
            </span>
          </div>
          <button
            type="button"
            class="btn-prog-levelup"
            @click="applyEditorLevelUp(editorXpProgress.eligibleLevel)"
          >
            Subir para o Nível {{ editorXpProgress.eligibleLevel }}
          </button>
        </div>
      </div>

      <!-- 6 Attributes (p. 17-18) -->
      <div class="attributes-config-section">
        <h3 class="subsection-title">Os Seis Atributos Oficiais</h3>
        <p class="section-desc">Insira os valores numéricos dos atributos (10 é a média humana, gerando modificador 0; a cada 2 pontos acima gera +1).</p>

        <div class="attributes-inputs-grid">
          <div class="attr-input-card">
            <div class="attr-card-header">FORÇA (FOR)</div>
            <input v-model.number="forca" type="number" min="1" :max="talentAuto.attributeLimits.forca" class="attr-val-input" />
            <span class="attr-mod">Modificador: <strong>{{ modFor >= 0 ? `+${modFor}` : modFor }}</strong></span>
            <span v-if="getAttrCardHint('forca')" class="attr-bonus-note">{{ getAttrCardHint('forca') }} (Total: {{ specProfile.effectiveAttributes.forca }} / Limite {{ talentAuto.attributeLimits.forca }})</span>
            <span v-else-if="talentAuto.attributeLimits.forca > 20" class="attr-bonus-note">Limite: {{ talentAuto.attributeLimits.forca }}</span>
            <span class="attr-sub">Dano físico e Atletismo</span>
          </div>

          <div class="attr-input-card">
            <div class="attr-card-header">DESTREZA (DES)</div>
            <input v-model.number="destreza" type="number" min="1" :max="talentAuto.attributeLimits.destreza" class="attr-val-input" />
            <span class="attr-mod">Modificador: <strong>{{ modDes >= 0 ? `+${modDes}` : modDes }}</strong></span>
            <span v-if="getAttrCardHint('destreza')" class="attr-bonus-note">{{ getAttrCardHint('destreza') }} (Total: {{ specProfile.effectiveAttributes.destreza }} / Limite {{ talentAuto.attributeLimits.destreza }})</span>
            <span v-else-if="talentAuto.attributeLimits.destreza > 20" class="attr-bonus-note">Limite: {{ talentAuto.attributeLimits.destreza }}</span>
            <span class="attr-sub">Defesa, Acrobacia e Furtividade</span>
          </div>

          <div class="attr-input-card">
            <div class="attr-card-header">CONSTITUIÇÃO (CON)</div>
            <input v-model.number="constituicao" type="number" min="1" :max="talentAuto.attributeLimits.constituicao" class="attr-val-input" />
            <span class="attr-mod">Modificador: <strong>{{ modCon >= 0 ? `+${modCon}` : modCon }}</strong></span>
            <span v-if="getAttrCardHint('constituicao')" class="attr-bonus-note">{{ getAttrCardHint('constituicao') }} (Total: {{ specProfile.effectiveAttributes.constituicao }} / Limite {{ talentAuto.attributeLimits.constituicao }})</span>
            <span v-else-if="talentAuto.attributeLimits.constituicao > 20" class="attr-bonus-note">Limite: {{ talentAuto.attributeLimits.constituicao }}</span>
            <span class="attr-sub">Pontos de Vida e Fortitude</span>
          </div>

          <div class="attr-input-card">
            <div class="attr-card-header">INTELIGÊNCIA (INT)</div>
            <input v-model.number="inteligencia" type="number" min="1" :max="talentAuto.attributeLimits.inteligencia" class="attr-val-input" />
            <span class="attr-mod">Modificador: <strong>{{ modInt >= 0 ? `+${modInt}` : modInt }}</strong></span>
            <span v-if="getAttrCardHint('inteligencia')" class="attr-bonus-note">{{ getAttrCardHint('inteligencia') }} (Total: {{ specProfile.effectiveAttributes.inteligencia }} / Limite {{ talentAuto.attributeLimits.inteligencia }})</span>
            <span v-else-if="talentAuto.attributeLimits.inteligencia > 20" class="attr-bonus-note">Limite: {{ talentAuto.attributeLimits.inteligencia }}</span>
            <span class="attr-sub">Feitiçaria, Investigação e PE</span>
          </div>

          <div class="attr-input-card">
            <div class="attr-card-header">SABEDORIA (SAB)</div>
            <input v-model.number="sabedoria" type="number" min="1" :max="talentAuto.attributeLimits.sabedoria" class="attr-val-input" />
            <span class="attr-mod">Modificador: <strong>{{ modSab >= 0 ? `+${modSab}` : modSab }}</strong></span>
            <span v-if="getAttrCardHint('sabedoria')" class="attr-bonus-note">{{ getAttrCardHint('sabedoria') }} (Total: {{ specProfile.effectiveAttributes.sabedoria }} / Limite {{ talentAuto.attributeLimits.sabedoria }})</span>
            <span v-else-if="talentAuto.attributeLimits.sabedoria > 20" class="attr-bonus-note">Limite: {{ talentAuto.attributeLimits.sabedoria }}</span>
            <span class="attr-sub">Percepção, Intuição e Ocultismo</span>
          </div>

          <div class="attr-input-card">
            <div class="attr-card-header">PRESENÇA (PRE)</div>
            <input v-model.number="presenca" type="number" min="1" :max="talentAuto.attributeLimits.presenca" class="attr-val-input" />
            <span class="attr-mod">Modificador: <strong>{{ modPre >= 0 ? `+${modPre}` : modPre }}</strong></span>
            <span v-if="getAttrCardHint('presenca')" class="attr-bonus-note">{{ getAttrCardHint('presenca') }} (Total: {{ specProfile.effectiveAttributes.presenca }} / Limite {{ talentAuto.attributeLimits.presenca }})</span>
            <span v-else-if="talentAuto.attributeLimits.presenca > 20" class="attr-bonus-note">Limite: {{ talentAuto.attributeLimits.presenca }}</span>
            <span class="attr-sub">Enganação, Persuasão e Vontade</span>
          </div>
        </div>
      </div>

      <!-- Calculated Status Summary (#17 & Livro p. 18-21) -->
      <div class="calculated-summary-card">
        <h3 class="subsection-title">Valores Adicionais Calculados (Livro p. 18-21)</h3>
        <div class="status-summary-grid">
          <div class="summary-item">
            <span class="summary-label">Pontos de Vida Máximos (PV)</span>
            <span class="summary-value text-red">{{ vitals.maxHp }}</span>
            <span class="summary-formula">Inicial de Especialização + CON + (Nível - 1) * (Ganho + CON){{ talentAuto.vitalsBonuses.maxHpBonus > 0 ? ` + ${talentAuto.vitalsBonuses.maxHpBonus} Talentos` : '' }}</span>
          </div>

          <div class="summary-item">
            <span class="summary-label">{{ isRestricted ? 'Pontos de Estamina' : 'Pontos de Energia (PE)' }}</span>
            <span class="summary-value text-blue">{{ vitals.maxPe }}</span>
            <span class="summary-formula">{{ isRestricted ? '4 + 4 por nível (Sem PE)' : 'Definido pela Especialização + Nível + Atributo-chave' }}</span>
          </div>

          <div class="summary-item">
            <span class="summary-label">Defesa</span>
            <span class="summary-value">{{ vitals.defense }}</span>
            <span class="summary-formula">10 + Mod. {{ specProfile.defense.useForInDefense ? 'Força' : 'Destreza' }} + Metade do Nível ({{ Math.floor(level / 2) }}) + Equip/Espec{{ talentAuto.vitalsBonuses.defenseBonus > 0 ? `/Talento (+${talentAuto.vitalsBonuses.defenseBonus})` : '' }}</span>
          </div>

          <div class="summary-item">
            <span class="summary-label">Deslocamento</span>
            <span class="summary-value">{{ vitals.movement }} metros</span>
            <span class="summary-formula">{{ isRestricted ? '12m base (Físico Abençoado)' : '9m base' }}{{ talentAuto.vitalsBonuses.movementBonus > 0 ? ` + ${talentAuto.vitalsBonuses.movementBonus}m Talento` : '' }}{{ specProfile.movementDelta > 0 ? ` + ${specProfile.movementDelta}m Espec.` : '' }}</span>
          </div>

          <div class="summary-item">
            <span class="summary-label">Iniciativa</span>
            <span class="summary-value">{{ vitals.initiative >= 0 ? `+${vitals.initiative}` : vitals.initiative }}</span>
            <span class="summary-formula">Mod. Destreza{{ talentAuto.vitalsBonuses.initiativeBonus > 0 ? ` + ${talentAuto.vitalsBonuses.initiativeBonus} Talento` : '' }}{{ specProfile.initiativeDelta > 0 ? ` + ${specProfile.initiativeDelta} Espec.` : '' }}</span>
          </div>

          <div class="summary-item">
            <span class="summary-label">Integridade da Alma</span>
            <span class="summary-value">{{ vitals.maxHp }}</span>
            <span class="summary-formula">Igual ao máximo de Pontos de Vida (p. 20){{ talentAuto.vitalsBonuses.soulRdBonus > 0 ? ` · RD Alma ${talentAuto.vitalsBonuses.soulRdBonus}` : '' }}</span>
          </div>

          <div class="summary-item">
            <span class="summary-label">Atenção</span>
            <span class="summary-value">{{ attentionSummary.total }}</span>
            <span class="summary-formula">
              10 + Percepção ({{ attentionSummary.perceptionBonus >= 0 ? `+${attentionSummary.perceptionBonus}` : attentionSummary.perceptionBonus }}){{ attentionSummary.talentBonus > 0 ? ` + ${attentionSummary.talentBonus} Talento` : '' }}{{ attentionSummary.specBonus !== 0 ? ` ${attentionSummary.specBonus > 0 ? `+ ${attentionSummary.specBonus}` : `- ${Math.abs(attentionSummary.specBonus)}`} Espec.` : '' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Testes de Resistência (Salvaguardas) & CD de Resistência -->
      <div class="saving-throws-card">
        <div class="st-header-row">
          <div>
            <h3 class="subsection-title">Testes de Resistência (Salvaguardas)</h3>
            <p class="section-desc">Testes usados para resistir a técnicas amaldiçoadas, venenos, sobrecargas mentais e efeitos adversos. Se for treinado, soma o Bônus de Treinamento (+{{ calculatedTrainingBonus }}).</p>
          </div>
          <div class="dc-badge" title="Dificuldade para resistir às suas técnicas e manobras">
            <span class="dc-label">Sua CD de Resistência</span>
            <span class="dc-value">CD {{ spellSaveDC }}</span>
            <span class="dc-formula">8 + BT (+{{ calculatedTrainingBonus }}) + Mod. Chave</span>
          </div>
        </div>

        <div class="saving-throws-grid">
          <!-- FOR -->
          <div class="st-item-card" :class="{ 'is-trained': talentAuto.savingThrowStates.forca.effectiveRank !== 'destreinado' }">
            <div class="st-item-top">
              <label class="st-checkbox-label">
                <input v-model="savingThrows.forca.trained" type="checkbox" class="st-checkbox" />
                <span class="st-name">Força (FOR)</span>
              </label>
              <span class="st-total">{{ getSavingThrowTotal('forca') >= 0 ? `+${getSavingThrowTotal('forca')}` : getSavingThrowTotal('forca') }}</span>
            </div>
            <div class="st-calc-row">
              <span class="st-mod-sub">
                Mod: {{ modFor >= 0 ? `+${modFor}` : modFor }}
                {{ talentAuto.savingThrowStates.forca.effectiveRank === 'mestre' ? `+ Mestre (+${calculatedTrainingBonus + Math.floor(calculatedTrainingBonus / 2)})` : talentAuto.savingThrowStates.forca.effectiveRank === 'treinado' ? `+ BT (+${calculatedTrainingBonus})` : '' }}
              </span>
              <div class="st-other-box">
                <label>Outros:</label>
                <input v-model.number="savingThrows.forca.otherBonus" type="number" placeholder="0" class="st-other-input" />
              </div>
            </div>
            <div v-if="talentAuto.savingThrowStates.forca.reasons.length > 0" class="st-talent-notes">
              {{ talentAuto.savingThrowStates.forca.reasons.join(' · ') }}
            </div>
          </div>

          <!-- DES -->
          <div class="st-item-card" :class="{ 'is-trained': talentAuto.savingThrowStates.destreza.effectiveRank !== 'destreinado' }">
            <div class="st-item-top">
              <label class="st-checkbox-label">
                <input v-model="savingThrows.destreza.trained" type="checkbox" class="st-checkbox" />
                <span class="st-name">Destreza (DES)</span>
              </label>
              <span class="st-total">{{ getSavingThrowTotal('destreza') >= 0 ? `+${getSavingThrowTotal('destreza')}` : getSavingThrowTotal('destreza') }}</span>
            </div>
            <div class="st-calc-row">
              <span class="st-mod-sub">
                Mod: {{ modDes >= 0 ? `+${modDes}` : modDes }}
                {{ talentAuto.savingThrowStates.destreza.effectiveRank === 'mestre' ? `+ Mestre (+${calculatedTrainingBonus + Math.floor(calculatedTrainingBonus / 2)})` : talentAuto.savingThrowStates.destreza.effectiveRank === 'treinado' ? `+ BT (+${calculatedTrainingBonus})` : '' }}
              </span>
              <div class="st-other-box">
                <label>Outros:</label>
                <input v-model.number="savingThrows.destreza.otherBonus" type="number" placeholder="0" class="st-other-input" />
              </div>
            </div>
            <div v-if="talentAuto.savingThrowStates.destreza.reasons.length > 0" class="st-talent-notes">
              {{ talentAuto.savingThrowStates.destreza.reasons.join(' · ') }}
            </div>
          </div>

          <!-- CON -->
          <div class="st-item-card" :class="{ 'is-trained': talentAuto.savingThrowStates.constituicao.effectiveRank !== 'destreinado' }">
            <div class="st-item-top">
              <label class="st-checkbox-label">
                <input v-model="savingThrows.constituicao.trained" type="checkbox" class="st-checkbox" />
                <span class="st-name">Constituição (CON)</span>
              </label>
              <span class="st-total">{{ getSavingThrowTotal('constituicao') >= 0 ? `+${getSavingThrowTotal('constituicao')}` : getSavingThrowTotal('constituicao') }}</span>
            </div>
            <div class="st-calc-row">
              <span class="st-mod-sub">
                Mod: {{ modCon >= 0 ? `+${modCon}` : modCon }}
                {{ talentAuto.savingThrowStates.constituicao.effectiveRank === 'mestre' ? `+ Mestre (+${calculatedTrainingBonus + Math.floor(calculatedTrainingBonus / 2)})` : talentAuto.savingThrowStates.constituicao.effectiveRank === 'treinado' ? `+ BT (+${calculatedTrainingBonus})` : '' }}
              </span>
              <div class="st-other-box">
                <label>Outros:</label>
                <input v-model.number="savingThrows.constituicao.otherBonus" type="number" placeholder="0" class="st-other-input" />
              </div>
            </div>
            <div v-if="talentAuto.savingThrowStates.constituicao.reasons.length > 0" class="st-talent-notes">
              {{ talentAuto.savingThrowStates.constituicao.reasons.join(' · ') }}
            </div>
          </div>

          <!-- INT -->
          <div class="st-item-card" :class="{ 'is-trained': talentAuto.savingThrowStates.inteligencia.effectiveRank !== 'destreinado' }">
            <div class="st-item-top">
              <label class="st-checkbox-label">
                <input v-model="savingThrows.inteligencia.trained" type="checkbox" class="st-checkbox" />
                <span class="st-name">Inteligência (INT)</span>
              </label>
              <span class="st-total">{{ getSavingThrowTotal('inteligencia') >= 0 ? `+${getSavingThrowTotal('inteligencia')}` : getSavingThrowTotal('inteligencia') }}</span>
            </div>
            <div class="st-calc-row">
              <span class="st-mod-sub">
                Mod: {{ modInt >= 0 ? `+${modInt}` : modInt }}
                {{ talentAuto.savingThrowStates.inteligencia.effectiveRank === 'mestre' ? `+ Mestre (+${calculatedTrainingBonus + Math.floor(calculatedTrainingBonus / 2)})` : talentAuto.savingThrowStates.inteligencia.effectiveRank === 'treinado' ? `+ BT (+${calculatedTrainingBonus})` : '' }}
              </span>
              <div class="st-other-box">
                <label>Outros:</label>
                <input v-model.number="savingThrows.inteligencia.otherBonus" type="number" placeholder="0" class="st-other-input" />
              </div>
            </div>
            <div v-if="talentAuto.savingThrowStates.inteligencia.reasons.length > 0" class="st-talent-notes">
              {{ talentAuto.savingThrowStates.inteligencia.reasons.join(' · ') }}
            </div>
          </div>

          <!-- SAB -->
          <div class="st-item-card" :class="{ 'is-trained': talentAuto.savingThrowStates.sabedoria.effectiveRank !== 'destreinado' }">
            <div class="st-item-top">
              <label class="st-checkbox-label">
                <input v-model="savingThrows.sabedoria.trained" type="checkbox" class="st-checkbox" />
                <span class="st-name">Sabedoria (SAB)</span>
              </label>
              <span class="st-total">{{ getSavingThrowTotal('sabedoria') >= 0 ? `+${getSavingThrowTotal('sabedoria')}` : getSavingThrowTotal('sabedoria') }}</span>
            </div>
            <div class="st-calc-row">
              <span class="st-mod-sub">
                Mod: {{ modSab >= 0 ? `+${modSab}` : modSab }}
                {{ talentAuto.savingThrowStates.sabedoria.effectiveRank === 'mestre' ? `+ Mestre (+${calculatedTrainingBonus + Math.floor(calculatedTrainingBonus / 2)})` : talentAuto.savingThrowStates.sabedoria.effectiveRank === 'treinado' ? `+ BT (+${calculatedTrainingBonus})` : '' }}
              </span>
              <div class="st-other-box">
                <label>Outros:</label>
                <input v-model.number="savingThrows.sabedoria.otherBonus" type="number" placeholder="0" class="st-other-input" />
              </div>
            </div>
            <div v-if="talentAuto.savingThrowStates.sabedoria.reasons.length > 0" class="st-talent-notes">
              {{ talentAuto.savingThrowStates.sabedoria.reasons.join(' · ') }}
            </div>
          </div>

          <!-- PRE -->
          <div class="st-item-card" :class="{ 'is-trained': talentAuto.savingThrowStates.presenca.effectiveRank !== 'destreinado' }">
            <div class="st-item-top">
              <label class="st-checkbox-label">
                <input v-model="savingThrows.presenca.trained" type="checkbox" class="st-checkbox" />
                <span class="st-name">Presença (PRE)</span>
              </label>
              <span class="st-total">{{ getSavingThrowTotal('presenca') >= 0 ? `+${getSavingThrowTotal('presenca')}` : getSavingThrowTotal('presenca') }}</span>
            </div>
            <div class="st-calc-row">
              <span class="st-mod-sub">
                Mod: {{ modPre >= 0 ? `+${modPre}` : modPre }}
                {{ talentAuto.savingThrowStates.presenca.effectiveRank === 'mestre' ? `+ Mestre (+${calculatedTrainingBonus + Math.floor(calculatedTrainingBonus / 2)})` : talentAuto.savingThrowStates.presenca.effectiveRank === 'treinado' ? `+ BT (+${calculatedTrainingBonus})` : '' }}
              </span>
              <div class="st-other-box">
                <label>Outros:</label>
                <input v-model.number="savingThrows.presenca.otherBonus" type="number" placeholder="0" class="st-other-input" />
              </div>
            </div>
            <div v-if="talentAuto.savingThrowStates.presenca.reasons.length > 0" class="st-talent-notes">
              {{ talentAuto.savingThrowStates.presenca.reasons.join(' · ') }}
            </div>
          </div>
        </div>

        <div v-if="talentAuto.trAgainstAptitudesBonus > 0 || talentAuto.trPenaltyResistBonus > 0 || talentAuto.vitalsBonuses.trainedInIntegrity" class="st-extra-chips-row">
          <span v-if="talentAuto.vitalsBonuses.trainedInIntegrity" class="st-extra-chip">
            Integridade: Treinado (Alma Inquebrável · RD Alma {{ talentAuto.vitalsBonuses.soulRdBonus }})
          </span>
          <span v-if="talentAuto.trAgainstAptitudesBonus > 0" class="st-extra-chip">
            +{{ talentAuto.trAgainstAptitudesBonus }} TR vs Aptidões (Noção e Preparação)
          </span>
          <span v-if="talentAuto.trPenaltyResistBonus > 0" class="st-extra-chip">
            +{{ talentAuto.trPenaltyResistBonus }} p/ resistir a redução de Defesa/TR (Guarda Infalível)
          </span>
        </div>
      </div>

      <div class="tab-nav-row">
        <button type="button" class="btn-prev" @click="activeTab = 'habilidades_spec'">← Habilidades de Especialização</button>
        <button type="button" class="btn-next" @click="activeTab = 'pericias'">Próximo: Perícias →</button>
      </div>
    </section>

    <!-- TAB 4: 20 Perícias Oficiais (Livro p. 284) -->
    <section v-if="activeTab === 'pericias'" class="tab-pane">
      <div class="pericias-header">
        <div>
          <h2 class="section-title">Perícias Oficiais (Capítulo 12, p. 284)</h2>
          <p class="section-desc">Cálculo exato: <strong>Modificador de Atributo + Bônus de Treinamento (+{{ calculatedTrainingBonus }})</strong>.</p>
        </div>

        <div class="add-custom-skill-box">
          <input v-model="newCustomSkillName" type="text" placeholder="Nova perícia personalizada..." class="field-input-sm" />
          <select v-model="newCustomSkillAttr" class="field-select-sm">
            <option value="forca">FOR</option>
            <option value="destreza">DES</option>
            <option value="constituicao">CON</option>
            <option value="inteligencia">INT</option>
            <option value="sabedoria">SAB</option>
            <option value="presenca">PRE</option>
          </select>
          <button type="button" class="btn-add-skill" @click="addCustomSkill">+ Adicionar</button>
        </div>
      </div>

      <div class="skills-table-container">
        <table class="skills-table">
          <thead>
            <tr>
              <th>Perícia</th>
              <th>Atributo Chave</th>
              <th>Treinamento</th>
              <th style="width: 100px;">Outros</th>
              <th class="text-right">Bônus Calculado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="sk in skills" :key="sk.id">
              <td class="font-semibold">
                <div>
                  {{ sk.name }}
                  <span v-if="sk.requiresTraining" class="tag-req-train" title="Requer Treinamento">*</span>
                  <span
                    v-if="talentAuto.getSkillState(sk.name, sk.training).upgradedByTalent"
                    class="sk-talent-badge"
                    :title="talentAuto.getSkillState(sk.name, sk.training).reasons.join(' · ')"
                  >
                    {{ talentAuto.getSkillState(sk.name, sk.training).effectiveTraining === 'especialista' ? 'Mestre (Talento)' : 'Treinada (Talento)' }}
                  </span>
                </div>
                <div v-if="talentAuto.getSkillState(sk.name, sk.training).reasons.length > 0" class="sk-talent-hint">
                  {{ talentAuto.getSkillState(sk.name, sk.training).reasons.join(' · ') }}
                </div>
              </td>
              <td>
                <span class="attr-tag">
                  {{ sk.attribute.toUpperCase() }} ({{ calculateModifier(getAttributeScore(sk.attribute)) >= 0 ? `+${calculateModifier(getAttributeScore(sk.attribute))}` : calculateModifier(getAttributeScore(sk.attribute)) }})
                </span>
              </td>
              <td>
                <select v-model="sk.training" class="field-select-training">
                  <option value="destreinado">Destreinado (+0)</option>
                  <option value="treinado">Treinado (+{{ calculatedTrainingBonus }})</option>
                  <option value="especialista">Mestre (+{{ calculatedTrainingBonus + Math.floor(calculatedTrainingBonus / 2) }})</option>
                </select>
              </td>
              <td>
                <input
                  v-model.number="sk.otherBonus"
                  type="number"
                  placeholder="0"
                  class="field-input-other"
                  title="Bônus manual / outros modificadores"
                />
              </td>
              <td class="text-right tabular-nums font-bold bonus-cell">
                {{ getSkillTotal(sk.attribute, sk.training, sk.otherBonus, sk.name) >= 0 ? `+${getSkillTotal(sk.attribute, sk.training, sk.otherBonus, sk.name)}` : getSkillTotal(sk.attribute, sk.training, sk.otherBonus, sk.name) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="tab-nav-row">
        <button type="button" class="btn-prev" @click="activeTab = 'atributos'">← Atributos & Resistências</button>
        <button type="button" class="btn-next" @click="activeTab = 'armas'">Próximo: Armas & Ataques →</button>
      </div>
    </section>

    <!-- TAB 5: Armas & Jogadas de Ataque -->
    <section v-if="activeTab === 'armas'" class="tab-pane">
      <div class="weapons-header">
        <div>
          <h2 class="section-title">Armas & Jogadas de Ataque</h2>
          <p class="section-desc">Armas convencionais, armas marciais, armas de fogo e ferramentas amaldiçoadas. Testes de ataque e dano calculados automaticamente.</p>
        </div>

        <button 
          type="button" 
          class="btn-action-primary" 
          @click="showAddWeaponForm = !showAddWeaponForm"
        >
          {{ showAddWeaponForm ? 'Fechar Formulário' : '+ Nova Arma Personalizada' }}
        </button>
      </div>

      <!-- Quick Presets (Catálogo Completo de Armas v1.1b) -->
      <div class="presets-bar">
        <div class="presets-top-row">
          <div>
            <span class="presets-label">Catálogo Oficial de Armas ({{ ALL_WEAPON_CATALOG.length }} armas disponíveis):</span>
            <p class="presets-subhint">As armas físicas selecionadas aqui aparecem automaticamente na aba 8. Inventário.</p>
          </div>
          <input
            v-model="weaponSearch"
            type="text"
            placeholder="Buscar arma, grupo ou propriedade..."
            class="field-input-sm weapon-search-input"
          />
        </div>

        <div class="weapon-filter-pills">
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: weaponFilter === 'todos' }"
            @click="weaponFilter = 'todos'"
          >
            Todas ({{ ALL_WEAPON_CATALOG.length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: weaponFilter === 'simples' }"
            @click="weaponFilter = 'simples'"
          >
            Simples ({{ ALL_WEAPON_CATALOG.filter(w => w.tier === 'simples').length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: weaponFilter === 'complexa' }"
            @click="weaponFilter = 'complexa'"
          >
            Complexas ({{ ALL_WEAPON_CATALOG.filter(w => w.tier === 'complexa').length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: weaponFilter === 'corpo_a_corpo' }"
            @click="weaponFilter = 'corpo_a_corpo'"
          >
            Corpo a Corpo
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: weaponFilter === 'distancia' }"
            @click="weaponFilter = 'distancia'"
          >
            À Distância
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: weaponFilter === 'arremesso' }"
            @click="weaponFilter = 'arremesso'"
          >
            Arremesso
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: weaponFilter === 'amaldiçoada' }"
            @click="weaponFilter = 'amaldiçoada'"
          >
            Amaldiçoadas
          </button>
        </div>

        <div class="presets-buttons">
          <button 
            v-for="preset in filteredWeaponCatalog" 
            :key="preset.catalogId" 
            type="button" 
            class="btn-preset"
            :title="preset.description || preset.properties"
            @click="addWeaponPreset(preset)"
          >
            <span>+ {{ preset.name }}</span>
            <span class="preset-meta-tag">{{ preset.damageDice }} · {{ preset.spaces }} esp. · Custo {{ preset.cost }}</span>
          </button>
        </div>
      </div>

      <!-- Add Weapon Form Modal/Inline -->
      <div v-if="showAddWeaponForm" class="form-modal-box">
        <h3 class="form-modal-title">Cadastrar Arma / Ataque</h3>
        <div class="form-grid">
          <div class="form-group col-2">
            <label class="field-label">Nome da Arma / Ataque *</label>
            <input v-model="newWeapon.name" type="text" placeholder="Ex: Katana Amaldiçoada, Revólver, Soqueira..." class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Categoria</label>
            <select v-model="newWeapon.category" class="field-select">
              <option value="Simples">Arma Simples</option>
              <option value="Complexa">Arma Complexa</option>
              <option value="Marcial">Arma Marcial</option>
              <option value="Amaldiçoada">Ferramenta Amaldiçoada</option>
              <option value="Desarmado">Ataque Desarmado</option>
              <option value="Fogo">Arma de Fogo</option>
              <option value="Exótica">Exótica</option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label">Atributo de Ataque (Acerto)</label>
            <select v-model="newWeapon.attackAttribute" class="field-select">
              <option value="forca">Força (FOR)</option>
              <option value="destreza">Destreza (DES - Ágil/Distância)</option>
              <option value="inteligencia">Inteligência (INT)</option>
              <option value="sabedoria">Sabedoria (SAB)</option>
              <option value="presenca">Presença (PRE)</option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label">Treinamento / Proficiência</label>
            <label class="checkbox-inline-label">
              <input v-model="newWeapon.isTrained" type="checkbox" />
              <span>Treinado (Soma BT +{{ calculatedTrainingBonus }} no ataque)</span>
            </label>
          </div>

          <div class="form-group">
            <label class="field-label">Bônus Adicional de Ataque (Outros)</label>
            <input v-model.number="newWeapon.attackOtherBonus" type="number" placeholder="0" class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Dados de Dano *</label>
            <input v-model="newWeapon.damageDice" type="text" placeholder="Ex: 1d8, 2d6, 1d4..." class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Tipo de Dano</label>
            <input v-model="newWeapon.damageType" type="text" list="weapon-damage-types" placeholder="Ex: Corte, Impacto, Queimante (Fogo)..." class="field-input" />
            <datalist id="weapon-damage-types">
              <option value="Corte" />
              <option value="Impacto" />
              <option value="Perfuração" />
              <option value="Balístico" />
              <option value="Amaldiçoado" />
              <option value="Energético" />
              <option v-for="el in ELEMENTAL_DAMAGE_TYPES" :key="el" :value="el" />
            </datalist>
          </div>

          <div class="form-group">
            <label class="field-label">Atributo no Dano</label>
            <select v-model="newWeapon.damageAttribute" class="field-select">
              <option value="forca">Força (FOR)</option>
              <option value="destreza">Destreza (DES)</option>
              <option value="inteligencia">Inteligência (INT)</option>
              <option value="sabedoria">Sabedoria (SAB)</option>
              <option value="presenca">Presença (PRE)</option>
              <option value="nenhum">Nenhum (Armas de Fogo)</option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label">Bônus Fixo no Dano (Outros)</label>
            <input v-model.number="newWeapon.damageOtherBonus" type="number" placeholder="0" class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Margem de Crítico</label>
            <input v-model="newWeapon.critical" type="text" placeholder="Ex: 20/x2, 19-20/x2..." class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Alcance</label>
            <input v-model="newWeapon.range" type="text" placeholder="Ex: Corpo a corpo (1,5m), 9m, 18m..." class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Peso no Inventário (Espaços)</label>
            <input v-model.number="newWeapon.spaces" type="number" min="0" step="0.5" placeholder="1" class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Preço / Custo</label>
            <input v-model.number="newWeapon.cost" type="number" min="0" max="10" placeholder="1" class="field-input" />
          </div>

          <div class="form-group col-2">
            <label class="field-label">Propriedades</label>
            <input v-model="newWeapon.properties" type="text" placeholder="Ex: Ágil, Versátil, Duas Mãos, Amaldiçoada Grau 2..." class="field-input" />
          </div>

          <div class="form-group col-2">
            <label class="field-label">Descrição / Efeitos Especiais</label>
            <textarea v-model="newWeapon.description" rows="2" placeholder="Detalhes, história ou efeitos adicionais da arma..." class="field-textarea"></textarea>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-cancel" @click="showAddWeaponForm = false">Cancelar</button>
          <button type="button" class="btn-save" @click="handleAddWeapon">Adicionar Arma</button>
        </div>
      </div>

      <!-- Weapons List -->
      <div v-if="weapons.length === 0" class="empty-placeholder">
        <p>Nenhuma arma cadastrada. Use os botões acima para adicionar armas do livro ou criar uma personalizada.</p>
      </div>

      <div v-else class="weapons-grid">
        <div v-for="wp in weapons" :key="wp.id" class="weapon-editor-card">
          <div class="wp-card-header">
            <div>
              <span class="wp-category-badge">{{ wp.category }}</span>
              <h4 class="wp-name">{{ wp.name }}</h4>
            </div>
            <button type="button" class="btn-del-sm" @click="removeWeapon(wp.id)" title="Remover Arma">✕</button>
          </div>

          <div class="wp-stats-row">
            <div class="wp-stat-box">
              <span class="wp-stat-label">Teste de Ataque</span>
              <span class="wp-stat-val text-blue">
                1d20 {{ getEditorWeaponAttackBonus(wp) >= 0 ? `+ ${getEditorWeaponAttackBonus(wp)}` : `- ${Math.abs(getEditorWeaponAttackBonus(wp))}` }}
              </span>
            </div>

            <div class="wp-stat-box">
              <span class="wp-stat-label">Dano</span>
              <span class="wp-stat-val text-red">
                {{ getEditorWeaponProfile(wp).effectiveDamageDice }}
                <template v-if="getEditorWeaponProfile(wp).extraDice.length > 0">
                  + {{ getEditorWeaponProfile(wp).extraDice.join(' + ') }}
                </template>
                <template v-if="getEditorWeaponDamageBonus(wp) !== 0">
                  {{ getEditorWeaponDamageBonus(wp) > 0 ? '+' : '-' }}
                  {{ Math.abs(getEditorWeaponDamageBonus(wp)) }}
                </template>
                <span class="wp-damage-type">({{ getEditorWeaponProfile(wp).damageTypeNote }})</span>
              </span>
            </div>

            <div class="wp-stat-box">
              <span class="wp-stat-label">Crítico</span>
              <span class="wp-stat-val">{{ getEditorWeaponProfile(wp).effectiveCritical }}</span>
            </div>

            <div class="wp-stat-box">
              <span class="wp-stat-label">Alcance</span>
              <span class="wp-stat-val">{{ getEditorWeaponRange(wp) }}</span>
            </div>
          </div>

          <div v-if="getEditorWeaponProfile(wp).activeChips.length > 0" class="apt-auto-chips-row">
            <span
              v-for="chip in getEditorWeaponProfile(wp).activeChips"
              :key="chip.key"
              class="apt-auto-chip"
            >
              ⚡ {{ chip.label }}
            </span>
          </div>

          <div v-if="wp.properties" class="wp-props">
            <strong>Propriedades:</strong> {{ wp.properties }}
          </div>

          <div v-if="isPhysicalWeapon(wp)" class="wp-inv-meta">
            <span>Espaços: <strong>{{ getWeaponDefaultSpaces(wp) }}</strong></span>
            <span>·</span>
            <span>Custo: <strong>{{ getWeaponDefaultCost(wp) }}</strong></span>
            <span>·</span>
            <span>Qtd: <strong>{{ wp.quantity ?? 1 }}</strong></span>
          </div>

          <p v-if="wp.description" class="wp-desc">{{ wp.description }}</p>
        </div>
      </div>

      <div class="tab-nav-row">
        <button type="button" class="btn-prev" @click="activeTab = 'pericias'">← Perícias</button>
        <button type="button" class="btn-next" @click="activeTab = 'tecnicas'">Próximo: Técnicas & Votos →</button>
      </div>
    </section>

    <!-- TAB 6: Aptidões, Técnicas e Votos Vinculativos -->
    <section v-if="activeTab === 'tecnicas'" class="tab-pane">
      <!-- Níveis de Aptidão Amaldiçoada -->
      <div class="aptitudes-block">
        <div class="block-top">
          <div>
            <h2 class="section-title">Níveis de Aptidão Amaldiçoada</h2>
            <p class="section-desc">
              Distribua seus pontos de aptidão (0 a 5) entre os 5 ramos. Ganha +1 ponto nos níveis pares e +2 nos níveis 10 e 20 (+bônus de talentos).
            </p>
          </div>
          <div v-if="!isRestricted" class="aptitude-budget-pills">
            <div
              class="aptitude-total-pill"
              :class="{ 'over-budget': totalAptitudeLevels > earnedAptitudePoints.total }"
              title="Pontos ganhos por nível e talentos (Aptidão Desenvolvida / Estudo Amaldiçoado)"
            >
              Distribuídos: <strong>{{ totalAptitudeLevels }}</strong> / {{ earnedAptitudePoints.total }} ganhos
            </div>
            <div class="aptitude-sub-pill">
              Nível: +{{ earnedAptitudePoints.fromLevel }} · Talentos: +{{ earnedAptitudePoints.fromTalents }}
            </div>
          </div>
        </div>

        <div v-if="isRestricted" class="restricted-notice">
          <div class="notice-title">Restrição Celestial</div>
          <p class="notice-body">Personagens com Restrição Celestial não possuem energia amaldiçoada nem níveis de aptidão em Jujutsu.</p>
        </div>

        <template v-else>
          <div class="aptitudes-grid">
            <div v-for="apt in OFFICIAL_APTITUDES" :key="apt.key" class="aptitude-card">
              <div class="aptitude-card-header">
                <div>
                  <div class="aptitude-title-line">
                    <span class="aptitude-sigla-chip">{{ APTITUDE_SIGLA_BY_KEY[apt.key] }}</span>
                    <h3 class="aptitude-name">{{ apt.name }}</h3>
                  </div>
                  <p class="aptitude-desc">{{ apt.description }}</p>
                </div>
                <span class="aptitude-level-badge">
                  Nível {{ aptitudes[apt.key] }}
                  <template v-if="talentAuto.aptitudeBonuses[apt.key] > 0 || specProfile.aptitudeLevelBonuses[apt.key] > 0">
                    ({{ talentAuto.aptitudeBonuses[apt.key] > 0 ? `+${talentAuto.aptitudeBonuses[apt.key]} Tal.` : '' }}{{ talentAuto.aptitudeBonuses[apt.key] > 0 && specProfile.aptitudeLevelBonuses[apt.key] > 0 ? ' ' : '' }}{{ specProfile.aptitudeLevelBonuses[apt.key] > 0 ? `+${specProfile.aptitudeLevelBonuses[apt.key]} Espec.` : '' }} → {{ effectiveAptitudes[apt.key] }})
                  </template>
                </span>
              </div>

              <div class="aptitude-levels-row">
                <button
                  v-for="lvl in [0, 1, 2, 3, 4, 5]"
                  :key="lvl"
                  type="button"
                  class="aptitude-lvl-btn"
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

          <div v-if="passiveAptitudeSummary.length > 0" class="apt-passive-bar">
            <span class="apt-passive-lbl">Bônus Passivos Ativos:</span>
            <span v-for="(chip, idx) in passiveAptitudeSummary" :key="idx" class="apt-passive-chip">
              {{ chip }}
            </span>
          </div>
        </template>
      </div>

      <!-- Aptidões Amaldiçoadas Adquiridas & Catálogo (67 Aptidões Oficiais) -->
      <div v-if="!isRestricted" class="aptitude-abilities-block">
        <div class="block-top">
          <div>
            <h2 class="section-title">Aptidões Amaldiçoadas Adquiridas ({{ selectedAptitudes.length }})</h2>
            <p class="section-desc">Aptidões ativas e passivas escolhidas dos ramos de Aura, Controle & Leitura, Domínio, Barreira, Energia Reversa e Especial.</p>
          </div>
          <button
            type="button"
            class="btn-secondary"
            @click="showDomainRules = !showDomainRules"
          >
            {{ showDomainRules ? 'Ocultar Regras de Domínio' : 'Regras de Domínios & Barreiras' }}
          </button>
        </div>

        <div v-if="showDomainRules" class="rules-guide-box">
          <h3 class="subsection-title">Regras de Domínios & Barreiras</h3>
          <div class="domain-rules-grid">
            <div class="domain-rule-card">
              <h4>Confronto de Domínios</h4>
              <ul class="guide-rules-list">
                <li v-for="(item, idx) in DOMAIN_AND_BARRIER_RULES.confronto" :key="idx">{{ item }}</li>
              </ul>
            </div>
            <div class="domain-rule-card">
              <h4>Contestação de Domínio</h4>
              <ul class="guide-rules-list">
                <li v-for="(item, idx) in DOMAIN_AND_BARRIER_RULES.contestacao" :key="idx">{{ item }}</li>
              </ul>
            </div>
            <div class="domain-rule-card">
              <h4>Barreiras & Cortinas</h4>
              <ul class="guide-rules-list">
                <li v-for="(item, idx) in DOMAIN_AND_BARRIER_RULES.barreirasECortinas" :key="idx">{{ item }}</li>
              </ul>
            </div>
            <div class="domain-rule-card">
              <h4>Exaustão de Técnica</h4>
              <div class="exaustao-list">
                <div v-for="(ex, idx) in DOMAIN_AND_BARRIER_RULES.exaustao" :key="idx" class="exaustao-row">
                  <span>{{ ex.tipo }}</span>
                  <strong>{{ ex.rodadas }}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="selectedAptitudes.length > 0" class="selected-aptitudes-grid">
          <div v-for="sel in selectedAptitudes" :key="sel.instanceId" class="selected-aptitude-card">
            <div class="st-card-top">
              <div class="st-title-group">
                <span class="talent-name">{{ sel.name }}</span>
                <span class="apt-cat-tag" :class="sel.category">
                  {{ APTITUDE_CATEGORY_LABELS[sel.category] }}
                </span>
              </div>
              <button type="button" class="btn-remove" title="Remover aptidão" @click="removeAptitude(sel.instanceId)">✕</button>
            </div>
            <div v-if="APTITUDE_CHOICE_OPTIONS[sel.aptitudeId]?.length" class="talent-choice-box" style="margin-bottom: 0.4rem;">
              <label class="choice-label">Elemento:</label>
              <select v-model="sel.selectedOption" class="field-select-sm">
                <option v-for="opt in APTITUDE_CHOICE_OPTIONS[sel.aptitudeId]" :key="opt" :value="opt">
                  {{ opt }}
                </option>
              </select>
            </div>
            <div v-else-if="sel.selectedOption" class="selected-option-pill">
              Elemento: <strong>{{ sel.selectedOption }}</strong>
            </div>
            <div v-if="getLiveMetric(sel.aptitudeId)" class="apt-live-metric-pill">
              {{ getLiveMetric(sel.aptitudeId) }}
            </div>
            <p class="talent-summary">{{ sel.summary }}</p>
          </div>
        </div>

        <div v-else class="empty-sub" style="margin-bottom: 1.75rem;">
          Nenhuma aptidão amaldiçoada adicionada ainda. Explore o catálogo abaixo.
        </div>

        <!-- Catálogo das 67 Aptidões -->
        <div class="talents-catalog-block" style="margin-top: 1.25rem;">
          <div class="talents-toolbar">
            <div>
              <h3 class="subsection-title" style="margin-bottom: 0.25rem;">Catálogo de Aptidões Amaldiçoadas ({{ OFFICIAL_APTITUDE_ABILITIES.length }})</h3>
              <p class="section-desc" style="margin-bottom: 0;">Verifique os pré-requisitos em tempo real, escolha elementos quando aplicável e adicione à ficha.</p>
            </div>
            <div class="talents-controls">
              <input
                v-model="aptitudeSearch"
                type="text"
                placeholder="Buscar aptidão por nome ou efeito..."
                class="field-input-sm talent-search-input"
              />
            </div>
          </div>

          <div class="talent-filter-pills">
            <button
              type="button"
              class="talent-filter-btn"
              :class="{ active: aptitudeCategoryFilter === 'todos' }"
              @click="aptitudeCategoryFilter = 'todos'"
            >
              Todas ({{ OFFICIAL_APTITUDE_ABILITIES.length }})
            </button>
            <button
              v-for="sig in APTITUDE_SIGLAS"
              :key="sig.sigla"
              type="button"
              class="talent-filter-btn"
              :class="{ active: aptitudeCategoryFilter === (sig.key === 'controleLeitura' ? 'controle_leitura' : sig.key === 'energiaReversa' ? 'energia_reversa' : sig.key) }"
              @click="aptitudeCategoryFilter = (sig.key === 'controleLeitura' ? 'controle_leitura' : sig.key === 'energiaReversa' ? 'energia_reversa' : sig.key)"
            >
              {{ sig.nome }} ({{ sig.sigla }})
            </button>
            <button
              type="button"
              class="talent-filter-btn"
              :class="{ active: aptitudeCategoryFilter === 'especial' }"
              @click="aptitudeCategoryFilter = 'especial'"
            >
              Especiais ({{ OFFICIAL_APTITUDE_ABILITIES.filter(a => a.categoria === 'especial').length }})
            </button>
            <button
              type="button"
              class="talent-filter-btn"
              :class="{ active: aptitudeCategoryFilter === 'disponiveis' }"
              @click="aptitudeCategoryFilter = 'disponiveis'"
            >
              Pré-requisitos Atendidos
            </button>
          </div>

          <div class="talents-catalog-grid">
            <div
              v-for="apt in filteredAptitudes"
              :key="apt.id"
              class="talent-catalog-card"
              :class="{ 'req-unmet': !getAptitudeEval(apt).met }"
            >
              <div class="talent-card-header">
                <div>
                  <h3 class="talent-name">{{ apt.nome }}</h3>
                  <div class="talent-badges-row">
                    <span class="apt-cat-tag" :class="apt.categoria">
                      {{ APTITUDE_CATEGORY_LABELS[apt.categoria] }}
                    </span>
                    <span v-if="apt.acao" class="apt-meta-badge">
                      {{ APTITUDE_ACTION_LABELS[apt.acao] || apt.acao }}
                    </span>
                    <span v-if="apt.custo_pe !== undefined" class="apt-cost-badge">
                      {{ apt.custo_pe }} PE
                    </span>
                    <span v-else-if="apt.custo" class="apt-cost-badge">
                      {{ apt.custo }}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  class="btn-add-talent"
                  :disabled="hasSelectedAptitude(apt.id)"
                  @click="addAptitude(apt)"
                >
                  {{ hasSelectedAptitude(apt.id) ? 'Adicionada ✓' : '+ Adicionar' }}
                </button>
              </div>

              <div v-if="getAptitudeEval(apt).checks.length > 0" class="prereq-list">
                <span
                  v-for="(chk, idx) in getAptitudeEval(apt).checks"
                  :key="idx"
                  class="prereq-chip"
                  :class="chk.ok ? 'ok' : 'missing'"
                >
                  {{ chk.ok ? '✓' : '✕' }} {{ chk.label }}
                </span>
              </div>

              <div v-if="getLiveMetric(apt.id)" class="apt-live-metric-pill">
                {{ getLiveMetric(apt.id) }}
              </div>

              <p class="talent-summary">{{ apt.resumo }}</p>

              <div v-if="getAptitudeChoiceOptions(apt).length > 0" class="talent-choice-box">
                <label class="choice-label">Elemento:</label>
                <select
                  :value="pendingAptitudeChoices[apt.id] || getAptitudeChoiceOptions(apt)[0]"
                  class="field-select-sm"
                  @change="pendingAptitudeChoices[apt.id] = ($event.target as HTMLSelectElement).value"
                >
                  <option v-for="opt in getAptitudeChoiceOptions(apt)" :key="opt" :value="opt">
                    {{ opt }}
                  </option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="techniques-block">
        <div class="block-top">
          <div>
            <h2 class="section-title">Técnicas Amaldiçoadas & Feitiços (Capítulo 9)</h2>
            <p class="section-desc">Crie técnicas inatas, habilidades herdadas, feitiços e aplicações da energia amaldiçoada.</p>
          </div>

          <div class="tech-header-actions">
            <span v-if="!isRestricted && talentAuto.extraSpellsCount > 0" class="aptitude-total-pill" title="Afinidade com Técnica">
              +{{ talentAuto.extraSpellsCount }} Feitiço(s) extras (Talento)
            </span>
            <span v-if="!isRestricted && talentAuto.extraSignatureSpellsCount > 0" class="aptitude-sub-pill" title="Familiaridade com Técnica">
              +{{ talentAuto.extraSignatureSpellsCount }} Marca(s) Registrada(s) (-2 PE)
            </span>
            <button 
              v-if="!isRestricted" 
              type="button" 
              class="btn-action-primary" 
              @click="showAddTechForm = !showAddTechForm"
            >
              {{ showAddTechForm ? 'Cancelar' : '+ Nova Técnica' }}
            </button>
          </div>
        </div>

        <div v-if="isRestricted" class="restricted-notice">
          <div class="notice-title">Restrição Celestial</div>
          <p class="notice-body">Personagens com a Origem Restringido não possuem energia amaldiçoada nem técnicas mágicas convencionais, utilizando ferramentas amaldiçoadas e técnicas marciais alimentadas por Estamina.</p>
        </div>

        <div v-if="showAddTechForm && !isRestricted" class="tech-form-card">
          <h3 class="subsection-title">Adicionar Nova Técnica</h3>
          <div class="form-grid">
            <div class="form-group col-2">
              <label class="field-label">Nome da Técnica *</label>
              <input v-model="newTech.name" type="text" placeholder="Nome da técnica..." class="field-input" />
            </div>

            <div class="form-group">
              <label class="field-label">Tipo de Ação</label>
              <select v-model="newTech.actionType" class="field-input">
                <option value="Padrao">Ação Padrão</option>
                <option value="Bonus">Ação Bônus</option>
                <option value="Reacao">Reação</option>
                <option value="Ritual">Ritual</option>
                <option value="Passiva">Passiva</option>
              </select>
            </div>

            <div class="form-group">
              <label class="field-label">Custo em PE</label>
              <input v-model.number="newTech.peCost" type="number" min="0" class="field-input" />
            </div>

            <div class="form-group">
              <label class="field-label">Nível do Feitiço</label>
              <select v-model.number="newTech.spellLevel" class="field-input">
                <option :value="0">Sem nível</option>
                <option :value="1">1º Nível</option>
                <option :value="2">2º Nível</option>
                <option :value="3">3º Nível</option>
                <option :value="4">4º Nível</option>
                <option :value="5">5º Nível</option>
                <option :value="6">Técnica Máxima</option>
              </select>
            </div>

            <div class="form-group">
              <label class="field-label">Alvo</label>
              <select v-model="newTech.targetScope" class="field-input">
                <option value="alvo_unico">Alvo Único</option>
                <option value="area">Área</option>
              </select>
            </div>

            <div class="form-group">
              <label class="field-label">Alcance</label>
              <input v-model="newTech.range" type="text" placeholder="Ex: Toque, 9m, 18m" class="field-input" />
            </div>

            <div class="form-group">
              <label class="field-label">Dano / Efeito de Dados</label>
              <input v-model="newTech.damageDice" type="text" placeholder="Ex: 2d8 + 3, 3d10" class="field-input" />
            </div>

            <div class="form-group">
              <label class="field-label">Tipo de Dano / Elemento</label>
              <select v-model="newTech.damageType" class="field-input">
                <option v-for="dt in TECHNIQUE_DAMAGE_TYPES" :key="dt" :value="dt">{{ dt }}</option>
              </select>
            </div>

            <div class="form-group col-2">
              <label class="field-label">Descrição das Regras e Efeitos</label>
              <textarea v-model="newTech.description" rows="3" placeholder="Descrição da técnica, resistências necessárias e efeitos..." class="field-textarea"></textarea>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="showAddTechForm = false">Cancelar</button>
            <button type="button" class="btn-save" @click="handleAddTechnique">Salvar Técnica</button>
          </div>
        </div>

        <div v-if="!isRestricted && techniques.length > 0" class="tech-list-grid">
          <div v-for="tech in techniques" :key="tech.id" class="tech-card">
            <div class="tech-card-header">
              <div>
                <span class="tech-name">{{ tech.name }}</span>
                <span class="tech-action-tag">{{ tech.actionType }}</span>
              </div>
              <button type="button" class="btn-remove" @click="removeTechnique(tech.id)">✕</button>
            </div>
            <div class="tech-meta">
              <span>
                Custo:
                <strong>{{ getEditorTechProfile(tech).effectivePeCost }} PE</strong>
                <template v-if="getEditorTechProfile(tech).effectivePeCost !== tech.peCost">
                  (base {{ tech.peCost }})
                </template>
              </span>
              <span>·</span>
              <span>Alcance: <strong>{{ tech.range }}</strong></span>
              <span v-if="tech.damageDice">
                · Dano:
                <strong>
                  {{ tech.damageDice }}
                  <template v-if="getEditorTechProfile(tech).extraDice.length > 0">
                    + {{ getEditorTechProfile(tech).extraDice.join(' + ') }}
                  </template>
                  <template v-if="getEditorTechProfile(tech).flatDamageDelta !== 0">
                    {{ getEditorTechProfile(tech).flatDamageDelta > 0 ? '+' : '-' }}{{ Math.abs(getEditorTechProfile(tech).flatDamageDelta) }}
                  </template>
                </strong>
              </span>
              <span v-if="tech.damageType">· Tipo: <strong>{{ tech.damageType }}</strong></span>
            </div>
            <div class="tech-inline-config-row">
              <div class="talent-choice-box">
                <label class="choice-label">Nível:</label>
                <select v-model.number="tech.spellLevel" class="field-select-sm">
                  <option :value="undefined">Sem nível</option>
                  <option :value="1">1º Nível</option>
                  <option :value="2">2º Nível</option>
                  <option :value="3">3º Nível</option>
                  <option :value="4">4º Nível</option>
                  <option :value="5">5º Nível</option>
                  <option :value="6">Técnica Máxima</option>
                </select>
              </div>
              <div class="talent-choice-box">
                <label class="choice-label">Alvo:</label>
                <select v-model="tech.targetScope" class="field-select-sm">
                  <option :value="undefined">Alvo Único</option>
                  <option value="alvo_unico">Alvo Único</option>
                  <option value="area">Área</option>
                </select>
              </div>
              <div v-if="tech.damageDice" class="talent-choice-box">
                <label class="choice-label">Tipo de Dano:</label>
                <select v-model="tech.damageType" class="field-select-sm">
                  <option :value="undefined">Padrão (Energético)</option>
                  <option v-for="dt in TECHNIQUE_DAMAGE_TYPES" :key="dt" :value="dt">{{ dt }}</option>
                </select>
              </div>
            </div>
            <div v-if="getEditorTechProfile(tech).activeChips.length > 0" class="apt-auto-chips-row">
              <span
                v-for="chip in getEditorTechProfile(tech).activeChips"
                :key="chip.key"
                class="apt-auto-chip"
              >
                ⚡ {{ chip.label }}
              </span>
            </div>
            <p class="tech-desc">{{ tech.description }}</p>
          </div>
        </div>

        <div v-else-if="!isRestricted" class="empty-sub">
          Nenhuma técnica cadastrada.
        </div>
      </div>

      <!-- Votos Vinculativos -->
      <div class="vows-block">
        <div class="block-top">
          <div>
            <h2 class="section-title">Votos Vinculativos (Pactos)</h2>
            <p class="section-desc">Pactos impostos com sacrifício e restrição mútua para ampliação de poder.</p>
          </div>

          <button 
            type="button" 
            class="btn-action-primary" 
            @click="showAddVowForm = !showAddVowForm"
          >
            {{ showAddVowForm ? 'Cancelar' : '+ Novo Voto' }}
          </button>
        </div>

        <div v-if="showAddVowForm" class="tech-form-card">
          <h3 class="subsection-title">Registrar Voto Vinculativo</h3>
          <div class="form-grid">
            <div class="form-group col-2">
              <label class="field-label">Nome do Voto</label>
              <input v-model="newVow.name" type="text" placeholder="Ex: Revelar as Cartas na Manga" class="field-input" />
            </div>

            <div class="form-group">
              <label class="field-label">Restrição / Condição (Sacrifício)</label>
              <textarea v-model="newVow.restriction" rows="2" placeholder="O que o feiticeiro é proibido de fazer ou abdica..." class="field-textarea"></textarea>
            </div>

            <div class="form-group">
              <label class="field-label">Benefício Concedido (Ganho)</label>
              <textarea v-model="newVow.benefit" rows="2" placeholder="O bônus ou efeito que recebe em troca..." class="field-textarea"></textarea>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="showAddVowForm = false">Cancelar</button>
            <button type="button" class="btn-save" @click="handleAddVow">Salvar Voto</button>
          </div>
        </div>

        <div v-if="bindingVows.length > 0" class="vows-grid">
          <div v-for="vow in bindingVows" :key="vow.id" class="vow-card">
            <div class="vow-header">
              <span class="vow-title">{{ vow.name }}</span>
              <button type="button" class="btn-remove" @click="removeVow(vow.id)">✕</button>
            </div>
            <div class="vow-body">
              <div class="vow-clause text-warning">
                <strong>Restrição:</strong> {{ vow.restriction }}
              </div>
              <div class="vow-clause text-success">
                <strong>Benefício:</strong> {{ vow.benefit }}
              </div>
            </div>
          </div>
        </div>

        <div v-else class="empty-sub">
          Nenhum voto vinculativo registrado.
        </div>
      </div>

      <div class="tab-nav-row">
        <button type="button" class="btn-prev" @click="activeTab = 'armas'">← Armas & Ataques</button>
        <button type="button" class="btn-next" @click="activeTab = 'talentos'">Próximo: Talentos →</button>
      </div>
    </section>

    <!-- TAB 7: Talentos (Livro Básico v1.1b) -->
    <section v-if="activeTab === 'talentos'" class="tab-pane">
      <div class="talents-selected-block">
        <div class="block-top">
          <div>
            <h2 class="section-title">Talentos Selecionados ({{ talents.length }})</h2>
            <p class="section-desc">Talentos adicionados à ficha do personagem. Talentos com o título "Adepto" têm limite máximo de 2 por personagem.</p>
          </div>
          <div class="aptitude-total-pill">
            Adeptos: <strong>{{ adeptoCount }}</strong> / 2
          </div>
        </div>

        <div v-if="talents.length > 0" class="selected-talents-grid">
          <div v-for="sel in talents" :key="sel.instanceId" class="selected-talent-card">
            <div class="st-card-top">
              <div class="st-title-group">
                <span class="talent-name">{{ sel.name }}</span>
                <span class="talent-cat-tag" :class="sel.category">
                  {{ sel.category === 'origem' ? 'Origem' : 'Geral' }}
                </span>
                <span
                  class="talent-auto-badge"
                  :class="getTalentAutomationMeta(sel.talentId).status"
                  :title="getTalentAutomationMeta(sel.talentId).detail"
                >
                  {{ getTalentAutomationMeta(sel.talentId).label }}
                </span>
              </div>
              <button type="button" class="btn-remove" @click="removeTalent(sel.instanceId)" title="Remover talento">✕</button>
            </div>

            <div
              v-if="getTalentDefById(sel.talentId) && getTalentChoiceOptions(getTalentDefById(sel.talentId)!).length > 0"
              class="talent-inline-choices"
            >
              <div class="talent-choice-box">
                <label class="choice-label">Opção / Foco:</label>
                <select
                  :value="sel.selectedOption || getTalentChoiceOptions(getTalentDefById(sel.talentId)!)[0]"
                  class="field-select-sm"
                  @change="handleSelectedPrimaryChoiceChange(sel, ($event.target as HTMLSelectElement).value)"
                >
                  <option
                    v-for="opt in getTalentChoiceOptions(getTalentDefById(sel.talentId)!)"
                    :key="opt"
                    :value="opt"
                  >
                    {{ opt }}
                  </option>
                </select>
              </div>
              <div
                v-if="getTalentSecondaryChoices(sel.talentId, sel.selectedOption).length > 0"
                class="talent-choice-box"
              >
                <label class="choice-label">2ª Escolha:</label>
                <select v-model="sel.secondaryOption" class="field-select-sm">
                  <option
                    v-for="opt in getTalentSecondaryChoices(sel.talentId, sel.selectedOption)"
                    :key="opt"
                    :value="opt"
                  >
                    {{ opt }}
                  </option>
                </select>
              </div>
            </div>
            <div v-else-if="sel.selectedOption" class="selected-option-pill">
              Escolha: <strong>{{ sel.selectedOption }}</strong>
              <template v-if="sel.secondaryOption"> · <strong>{{ sel.secondaryOption }}</strong></template>
            </div>

            <div v-if="talentAuto.getTalentEffectSummary(sel)" class="talent-effect-pill">
              ✓ {{ talentAuto.getTalentEffectSummary(sel) }}
            </div>
            <div v-else class="talent-manual-note">
              {{ getTalentAutomationMeta(sel.talentId).detail }}
            </div>

            <p class="talent-summary">{{ sel.summary }}</p>
          </div>
        </div>

        <div v-else class="empty-sub">
          Nenhum talento selecionado ainda. Escolha abaixo no catálogo de Talentos Gerais e de Origem.
        </div>

        <div v-if="talentAuto.trackers.length > 0 || talentAuto.passiveChips.length > 0" class="talent-auto-overview">
          <span class="tao-title">Efeitos &amp; Rastreadores Automatizados:</span>
          <div v-if="talentAuto.trackers.length > 0" class="tao-trackers-row">
            <div v-for="tr in talentAuto.trackers" :key="tr.talentId" class="tao-tracker-chip" :title="tr.detail">
              <strong>{{ tr.title }}:</strong> {{ tr.value }}
            </div>
          </div>
          <div v-if="talentAuto.passiveChips.length > 0" class="tao-chips-row">
            <span v-for="(chip, idx) in talentAuto.passiveChips" :key="idx" class="tao-passive-chip">
              {{ chip }}
            </span>
          </div>
        </div>
      </div>

      <div class="talents-catalog-block">
        <div class="talents-toolbar">
          <div>
            <h2 class="section-title">Catálogo de Talentos (v1.1b)</h2>
            <p class="section-desc">Consulte pré-requisitos, status de automação (Automatizado, Parcial ou Não automatizado) e adicione os talentos ao personagem.</p>
          </div>
          <div class="talents-controls">
            <input
              v-model="talentSearch"
              type="text"
              placeholder="Buscar talento por nome ou efeito..."
              class="field-input-sm talent-search-input"
            />
          </div>
        </div>

        <div class="talent-filter-pills">
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: talentCategoryFilter === 'todos' }"
            @click="talentCategoryFilter = 'todos'"
          >
            Todos ({{ OFFICIAL_TALENTS.length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: talentCategoryFilter === 'geral' }"
            @click="talentCategoryFilter = 'geral'"
          >
            Gerais ({{ OFFICIAL_TALENTS.filter(t => t.categoria === 'geral').length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: talentCategoryFilter === 'origem' }"
            @click="talentCategoryFilter = 'origem'"
          >
            De Origem ({{ OFFICIAL_TALENTS.filter(t => t.categoria === 'origem').length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: talentCategoryFilter === 'disponiveis' }"
            @click="talentCategoryFilter = 'disponiveis'"
          >
            Pré-requisitos Atendidos
          </button>
        </div>

        <div class="talent-filter-pills talent-auto-filter-row">
          <span class="taf-label">Status de Automação:</span>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: talentAutomationFilter === 'todos' }"
            @click="talentAutomationFilter = 'todos'"
          >
            Todos ({{ OFFICIAL_TALENTS.length }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: talentAutomationFilter === 'auto' }"
            @click="talentAutomationFilter = 'auto'"
          >
            Automatizados ({{ talentAutomationCounts.auto }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: talentAutomationFilter === 'partial' }"
            @click="talentAutomationFilter = 'partial'"
          >
            Parciais ({{ talentAutomationCounts.partial }})
          </button>
          <button
            type="button"
            class="talent-filter-btn"
            :class="{ active: talentAutomationFilter === 'manual' }"
            @click="talentAutomationFilter = 'manual'"
          >
            Não automatizados ({{ talentAutomationCounts.manual }})
          </button>
        </div>

        <div class="talents-catalog-grid">
          <div
            v-for="talent in filteredTalents"
            :key="talent.id"
            class="talent-catalog-card"
            :class="{ 'req-unmet': !getTalentEval(talent).met }"
          >
            <div class="talent-card-header">
              <div>
                <h3 class="talent-name">{{ talent.nome }}</h3>
                <div class="talent-badges-row">
                  <span class="talent-cat-tag" :class="talent.categoria">
                    {{ talent.categoria === 'origem' ? `Origem · ${talent.prerequisitos.origem}` : 'Talento Geral' }}
                  </span>
                  <span
                    class="talent-auto-badge"
                    :class="getTalentAutomationMeta(talent.id).status"
                    :title="getTalentAutomationMeta(talent.id).detail"
                  >
                    {{ getTalentAutomationMeta(talent.id).label }}
                  </span>
                  <span v-if="talent.limite_adepto" class="talent-badge-adepto">Adepto (máx. 2)</span>
                  <span v-if="talent.repetivel?.permitido" class="talent-badge-repeat">Repetível</span>
                </div>
              </div>

              <button
                type="button"
                class="btn-add-talent"
                :disabled="isTalentBlockedByRepeatRule(talent)"
                @click="addTalent(talent)"
              >
                {{ isTalentBlockedByRepeatRule(talent) ? 'Já adicionado ✓' : '+ Adicionar' }}
              </button>
            </div>

            <div v-if="getTalentEval(talent).checks.length > 0" class="prereq-list">
              <span
                v-for="(chk, idx) in getTalentEval(talent).checks"
                :key="idx"
                class="prereq-chip"
                :class="chk.ok ? 'ok' : 'missing'"
              >
                {{ chk.ok ? '✓' : '✕' }} {{ chk.label }}
              </span>
            </div>

            <p class="talent-summary">{{ talent.resumo }}</p>

            <div class="talent-auto-detail-note" :class="getTalentAutomationMeta(talent.id).status">
              {{ getTalentAutomationMeta(talent.id).detail }}
            </div>

            <div v-if="getTalentChoiceOptions(talent).length > 0" class="talent-choice-stack">
              <div class="talent-choice-box">
                <label class="choice-label">Opção / Foco:</label>
                <select
                  :value="pendingTalentChoices[talent.id] || getTalentChoiceOptions(talent)[0]"
                  class="field-select-sm"
                  @change="handlePendingPrimaryChoiceChange(talent.id, ($event.target as HTMLSelectElement).value)"
                >
                  <option v-for="opt in getTalentChoiceOptions(talent)" :key="opt" :value="opt">
                    {{ opt }}
                  </option>
                </select>
              </div>
              <div
                v-if="getTalentSecondaryChoices(talent.id, pendingTalentChoices[talent.id] || getTalentChoiceOptions(talent)[0]).length > 0"
                class="talent-choice-box"
              >
                <label class="choice-label">2ª Escolha:</label>
                <select
                  :value="pendingSecondaryTalentChoices[talent.id] || getTalentSecondaryChoices(talent.id, pendingTalentChoices[talent.id] || getTalentChoiceOptions(talent)[0])[0]"
                  class="field-select-sm"
                  @change="pendingSecondaryTalentChoices[talent.id] = ($event.target as HTMLSelectElement).value"
                >
                  <option
                    v-for="opt in getTalentSecondaryChoices(talent.id, pendingTalentChoices[talent.id] || getTalentChoiceOptions(talent)[0])"
                    :key="opt"
                    :value="opt"
                  >
                    {{ opt }}
                  </option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="tab-nav-row">
        <button type="button" class="btn-prev" @click="activeTab = 'tecnicas'">← Aptidões, Técnicas & Votos</button>
        <button type="button" class="btn-next" @click="activeTab = 'inventario'">Próximo: Inventário →</button>
      </div>
    </section>

    <!-- TAB 8: Inventário & Equipamentos (Livro Básico v1.1b) -->
    <section v-if="activeTab === 'inventario'" class="tab-pane">
      <div class="weapons-header">
        <div>
          <h2 class="section-title">Inventário & Equipamentos</h2>
          <p class="section-desc">Gerencie armas, uniformes, escudos, kits de ferramentas e itens especiais. Todas as armas físicas selecionadas na aba 6 aparecem automaticamente aqui.</p>
        </div>

        <div class="inv-header-actions">
          <button
            type="button"
            class="btn-secondary"
            @click="showPropertiesGuide = !showPropertiesGuide"
          >
            {{ showPropertiesGuide ? 'Ocultar Regras' : 'Regras & Propriedades' }}
          </button>
          <button
            type="button"
            class="btn-action-primary"
            @click="showCustomItemForm = !showCustomItemForm"
          >
            {{ showCustomItemForm ? 'Fechar Formulário' : '+ Item Personalizado' }}
          </button>
        </div>
      </div>

      <!-- Capacidade de Carga & Grau -->
      <div class="inventory-metrics-bar">
        <div class="inv-metric-card" :class="overloadState.status">
          <span class="inv-metric-lbl">Espaços Ocupados</span>
          <span class="inv-metric-val">
            {{ usedSpaces }} / {{ carryLimit }}
          </span>
          <span class="inv-metric-sub">
            Limite máximo absoluto: {{ carryLimit * 2 }} espaços
          </span>
        </div>

        <div class="inv-metric-card">
          <span class="inv-metric-lbl">Regra de Limite (FOR)</span>
          <span class="inv-metric-val">{{ carryLimit }} espaços</span>
          <div class="inv-cap-bonus-row">
            <span>Base 8 + 2×({{ modFor >= 0 ? `+${modFor}` : modFor }})</span>
            <label class="inv-cap-extra">
              Extra:
              <input v-model.number="inventoryCapacityBonus" type="number" class="inv-tiny-input" title="Bônus de espaço (ex: Maldição de Bolso, talento)" />
            </label>
          </div>
        </div>

        <div class="inv-metric-card">
          <span class="inv-metric-lbl">Ganho por Grau ({{ calculatedGrade }})</span>
          <span class="inv-metric-val grade-val">{{ currentGradeBudget.resumo }}</span>
          <span class="inv-metric-sub">Conjunto gratuito de equipamentos por missão</span>
          <span v-if="talentAuto.rewardBudgetBonuses.length > 0" class="inv-talent-budget-bonus">
            + Dedicação Recompensadora: {{ talentAuto.rewardBudgetBonuses.map(r => `${r.qtd}× Custo ${r.custo}`).join(' e ') }}
          </span>
        </div>
      </div>

      <!-- Overload / Active Effects Banners -->
      <div v-if="overloadState.status !== 'normal'" class="overload-banner" :class="overloadState.status">
        <strong>
          {{ overloadState.status === 'excedido' ? 'Capacidade Máxima Excedida!' : 'Sobrecarga Ativa:' }}
        </strong>
        Você está carregando {{ usedSpaces }} espaços (limite {{ carryLimit }}).
        Penalidade aplicada: <strong>-5 na Defesa</strong> e <strong>-4,5m no Deslocamento</strong>.
      </div>

      <div v-if="equippedEffects.activeDescriptions.length > 0 || talentAuto.vitalsBonuses.shieldExtraRdBonus > 0 || talentAuto.vitalsBonuses.ignoreShieldDexPenalty" class="active-equip-bar">
        <span class="ae-title">Efeitos de Equipamentos Equipados:</span>
        <span v-for="(desc, idx) in equippedEffects.activeDescriptions" :key="idx" class="ae-chip">
          {{ desc }}
        </span>
        <span v-if="talentAuto.vitalsBonuses.shieldExtraRdBonus > 0" class="ae-chip">
          Mestre Defensivo: +{{ talentAuto.vitalsBonuses.shieldExtraRdBonus }} RD no escudo
        </span>
        <span v-if="talentAuto.vitalsBonuses.ignoreShieldDexPenalty" class="ae-chip">
          Téc. Defensivas de Escudo: Penalidade de DES do escudo zerada
        </span>
        <span v-if="equippedEffects.dexPenalty !== 0" class="ae-chip penalty">
          Penalidade em perícias de DES: {{ equippedEffects.dexPenalty }}
        </span>
      </div>

      <!-- Formulário de Item Personalizado -->
      <div v-if="showCustomItemForm" class="tech-form-card">
        <h3 class="subsection-title">Adicionar Item Personalizado ao Inventário</h3>
        <div class="form-grid">
          <div class="form-group col-2">
            <label class="field-label">Nome do Item *</label>
            <input v-model="newCustomItem.name" type="text" placeholder="Ex: Pepita de ouro, Mochila tática, Lanterna..." class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Categoria</label>
            <select v-model="newCustomItem.category" class="field-select-training">
              <option value="outro">Outro / Geral</option>
              <option value="acessorio">Acessório</option>
              <option value="uniforme">Uniforme</option>
              <option value="escudo">Escudo</option>
              <option value="kit">Kit de Ferramentas</option>
              <option value="farmaco">Fármaco</option>
              <option value="mistura">Mistura</option>
              <option value="talisma">Talismã</option>
              <option value="espiritual">Espiritual</option>
            </select>
          </div>

          <div class="form-group">
            <label class="field-label">Quantidade</label>
            <input v-model.number="newCustomItem.quantity" type="number" min="1" class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Peso (Espaços por unidade)</label>
            <input v-model.number="newCustomItem.spaces" type="number" min="0" step="0.5" class="field-input" />
          </div>

          <div class="form-group">
            <label class="field-label">Preço / Custo</label>
            <input v-model.number="newCustomItem.cost" type="number" min="0" class="field-input" />
          </div>

          <div class="form-group col-2">
            <label class="field-label">Descrição / Observação</label>
            <textarea v-model="newCustomItem.summary" rows="2" placeholder="Efeito, notas ou detalhes do item..." class="field-textarea"></textarea>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-cancel" @click="showCustomItemForm = false">Cancelar</button>
          <button type="button" class="btn-save" @click="handleAddCustomItem">Adicionar Item</button>
        </div>
      </div>

      <!-- Tabela Principal do Inventário (Armas da aba 5 + Equipamentos) -->
      <div class="inventory-table-wrap">
        <div class="inv-table-banner">INVENTÁRIO</div>
        <table class="inventory-table">
          <thead>
            <tr>
              <th>NOME DO ITEM</th>
              <th class="col-num">QUANT.</th>
              <th class="col-num">PESO</th>
              <th class="col-num">PREÇO</th>
              <th class="col-center">EQUIP.</th>
              <th class="col-right">AÇÕES</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="physicalWeapons.length === 0 && inventory.length === 0">
              <td colspan="6" class="inv-empty-cell">
                Nenhum item ou arma física no inventário. Adicione armas na aba 5 ou escolha equipamentos no catálogo abaixo.
              </td>
            </tr>

            <!-- Armas sincronizadas automaticamente da Aba 5 -->
            <tr v-for="wp in physicalWeapons" :key="`inv-wp-${wp.id}`" class="inv-row weapon-sync-row">
              <td>
                <div class="inv-item-title-row">
                  <span class="inv-item-name">{{ wp.name }}</span>
                  <span class="inv-cat-badge arma">Arma · Aba 5</span>
                </div>
                <div class="inv-item-sub">
                  {{ wp.damageDice }} ({{ wp.damageType }}) · Crítico {{ wp.critical }}
                  <template v-if="wp.properties"> · {{ wp.properties }}</template>
                </div>
              </td>
              <td class="col-num">
                <input
                  :value="wp.quantity ?? 1"
                  type="number"
                  min="1"
                  class="inv-cell-input"
                  @input="wp.quantity = Math.max(1, Number(($event.target as HTMLInputElement).value) || 1)"
                />
              </td>
              <td class="col-num">
                <input
                  :value="getWeaponDefaultSpaces(wp)"
                  type="number"
                  min="0"
                  step="0.5"
                  class="inv-cell-input"
                  @input="wp.spaces = Math.max(0, Number(($event.target as HTMLInputElement).value) || 0)"
                />
              </td>
              <td class="col-num">
                <input
                  :value="getWeaponDefaultCost(wp)"
                  type="number"
                  min="0"
                  class="inv-cell-input"
                  @input="wp.cost = Math.max(0, Number(($event.target as HTMLInputElement).value) || 0)"
                />
              </td>
              <td class="col-center">
                <input
                  :checked="wp.equipped !== false"
                  type="checkbox"
                  class="st-checkbox"
                  title="Arma equipada"
                  @change="wp.equipped = ($event.target as HTMLInputElement).checked"
                />
              </td>
              <td class="col-right">
                <button
                  type="button"
                  class="btn-del-sm"
                  title="Remover arma (também remove da Aba 5)"
                  @click="removeWeapon(wp.id)"
                >
                  ✕
                </button>
              </td>
            </tr>

            <!-- Demais itens do Inventário -->
            <tr v-for="item in inventory" :key="item.id" class="inv-row">
              <td>
                <div class="inv-item-title-row">
                  <span class="inv-item-name">{{ item.name }}</span>
                  <span class="inv-cat-badge" :class="item.category">
                    {{ INVENTORY_CATEGORY_LABELS[item.category] }}
                  </span>
                </div>
                <div v-if="item.summary" class="inv-item-sub">{{ item.summary }}</div>
              </td>
              <td class="col-num">
                <input
                  v-model.number="item.quantity"
                  type="number"
                  min="1"
                  class="inv-cell-input"
                />
              </td>
              <td class="col-num">
                <input
                  v-model.number="item.spaces"
                  type="number"
                  min="0"
                  step="0.5"
                  class="inv-cell-input"
                />
              </td>
              <td class="col-num">
                <input
                  v-model.number="item.cost"
                  type="number"
                  min="0"
                  class="inv-cell-input"
                />
              </td>
              <td class="col-center">
                <input
                  v-if="item.category === 'uniforme' || item.category === 'escudo' || item.category === 'acessorio' || item.category === 'outro'"
                  :checked="item.equipped !== false"
                  type="checkbox"
                  class="st-checkbox"
                  title="Item equipado / em uso"
                  @change="item.equipped = ($event.target as HTMLInputElement).checked"
                />
                <span v-else class="inv-dash">—</span>
              </td>
              <td class="col-right">
                <button
                  type="button"
                  class="btn-del-sm"
                  title="Remover item"
                  @click="removeInventoryItem(item.id)"
                >
                  ✕
                </button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="inv-footer-row">
              <td colspan="2" class="inv-footer-label">Espaços Ocupados</td>
              <td class="col-num inv-footer-val" :class="{ 'text-warn': overloadState.status !== 'normal' }">{{ usedSpaces }}</td>
              <td class="inv-footer-label text-right" colspan="2">Limite de Espaços</td>
              <td class="col-right inv-footer-val">{{ carryLimit }}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Guia Rápido de Regras & Propriedades (Opcional) -->
      <div v-if="showPropertiesGuide" class="rules-guide-box">
        <h3 class="subsection-title">Regras de Inventário, Venenos & Propriedades de Armas (v1.1b)</h3>
        <ul class="guide-rules-list">
          <li v-for="(obs, idx) in INVENTORY_RULES.observacoes" :key="idx">{{ obs }}</li>
          <li><strong>Venenos (Fortitude):</strong> CD 15 (Custo 1), CD 25 (Custo 2), CD 35 (Custo 3), CD 45 (Custo 4). Não removidos por Energia Reversa.</li>
        </ul>
        <div class="props-guide-grid">
          <div v-for="prop in WEAPON_PROPERTIES_GUIDE" :key="prop.nome" class="prop-guide-item">
            <strong>{{ prop.nome }}:</strong> {{ prop.resumo }}
          </div>
        </div>
      </div>

      <!-- Catálogo de Equipamentos & Itens (v1.1b) -->
      <div class="talents-catalog-block">
        <div class="talents-toolbar">
          <div>
            <h2 class="section-title">Catálogo de Equipamentos & Itens Especiais</h2>
            <p class="section-desc">Adicione uniformes, escudos, kits de ferramentas, acessórios, fármacos, misturas, talismãs, itens espirituais ou armas.</p>
          </div>
          <div class="talents-controls">
            <input
              v-model="inventorySearch"
              type="text"
              placeholder="Buscar equipamento ou efeito..."
              class="field-input-sm talent-search-input"
            />
          </div>
        </div>

        <div class="talent-filter-pills">
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'todos' }" @click="inventoryCatalogFilter = 'todos'">
            Todos Equipamentos
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'uniforme' }" @click="inventoryCatalogFilter = 'uniforme'">
            Uniformes ({{ UNIFORM_CATALOG.length }})
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'escudo' }" @click="inventoryCatalogFilter = 'escudo'">
            Escudos ({{ SHIELD_CATALOG.length }})
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'kit' }" @click="inventoryCatalogFilter = 'kit'">
            Kits ({{ TOOLKIT_CATALOG.length }})
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'acessorio' }" @click="inventoryCatalogFilter = 'acessorio'">
            Acessórios
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'farmaco' }" @click="inventoryCatalogFilter = 'farmaco'">
            Fármacos
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'mistura' }" @click="inventoryCatalogFilter = 'mistura'">
            Misturas
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'talisma' }" @click="inventoryCatalogFilter = 'talisma'">
            Talismãs
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'espiritual' }" @click="inventoryCatalogFilter = 'espiritual'">
            Espirituais
          </button>
          <button type="button" class="talent-filter-btn" :class="{ active: inventoryCatalogFilter === 'arma' }" @click="inventoryCatalogFilter = 'arma'">
            Armas ({{ ALL_WEAPON_CATALOG.length - 1 }})
          </button>
        </div>

        <div class="talents-catalog-grid">
          <div v-for="entry in filteredInventoryCatalog" :key="entry.key" class="talent-catalog-card">
            <div class="talent-card-header">
              <div>
                <h3 class="talent-name">{{ entry.name }}</h3>
                <div class="talent-badges-row">
                  <span class="inv-cat-badge" :class="entry.category">
                    {{ INVENTORY_CATEGORY_LABELS[entry.category] }}
                  </span>
                  <span class="inv-meta-chip">Peso: {{ entry.spaces }} esp.</span>
                  <span class="inv-meta-chip">Custo: {{ entry.cost }}</span>
                </div>
              </div>

              <button type="button" class="btn-add-talent" @click="entry.onAdd()">
                + Adicionar
              </button>
            </div>
            <p class="talent-summary">{{ entry.summary }}</p>
          </div>
        </div>
      </div>

      <div class="tab-nav-row">
        <button type="button" class="btn-prev" @click="activeTab = 'talentos'">← Talentos</button>
        <button type="button" class="btn-save" :disabled="isSaving" @click="handleSave">
          {{ isSaving ? 'Salvando…' : 'Finalizar e Salvar Ficha ✓' }}
        </button>
      </div>
    </section>

    <ExperienceTableModal
      :open="showXpTable"
      :current-level="Number(level)"
      :current-xp="Number(experience) || 0"
      @close="showXpTable = false"
    />
  </div>
</template>

<style scoped>
.creator-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 5rem;
  width: 100%;
}

.creator-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2rem;
  gap: 1.5rem;
  flex-wrap: wrap;
}

.btn-back {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 0.85rem;
  cursor: pointer;
  margin-bottom: 0.5rem;
  display: inline-block;
}

.creator-title {
  font-size: 1.85rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--color-text-main);
}

.creator-subtitle {
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.creator-top-actions {
  display: flex;
  gap: 0.75rem;
}

.btn-cancel {
  background: none;
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 6px;
  padding: 0.6rem 1.1rem;
  font-size: 0.875rem;
  cursor: pointer;
}

.btn-save {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.6rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-save:hover {
  background-color: var(--color-accent-hover);
}

/* Tabs */
.creator-tabs {
  display: flex;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 4px;
  margin-bottom: 1.5rem;
  overflow-x: auto;
  gap: 4px;
}

.tab-btn {
  flex: 1;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 0.85rem;
  font-weight: 600;
  padding: 0.65rem 0.75rem;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.tab-btn.active {
  background-color: var(--color-bg-surface-elevated);
  color: var(--color-text-main);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

/* Live status bar */
.live-status-bar {
  display: flex;
  align-items: center;
  justify-content: space-around;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.85rem 1rem;
  margin-bottom: 2rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.live-stat {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
}

.live-label {
  color: var(--color-text-subtle);
  font-weight: 500;
}

.live-val {
  font-weight: 700;
  color: var(--color-text-main);
  font-variant-numeric: tabular-nums;
}

.highlight-grade {
  color: #38bdf8;
}

.text-red {
  color: #ef4444;
}

.text-blue {
  color: #3b82f6;
}

/* Pane */
.tab-pane {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 2.25rem 2rem;
}

.section-title {
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-text-main);
  margin-bottom: 0.35rem;
}

.section-desc {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  margin-bottom: 1.75rem;
}

.subsection-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin-bottom: 0.75rem;
}

/* Form inputs */
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
  margin-bottom: 2rem;
}

.col-2 {
  grid-column: span 2;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.field-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-text-main);
}

.field-input,
.field-textarea {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.65rem 0.85rem;
  color: var(--color-text-main);
  font-size: 0.9rem;
  outline: none;
  width: 100%;
}

.field-input:focus,
.field-textarea:focus {
  border-color: var(--color-accent);
}

/* Cards selection grid */
.cards-select-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.25rem;
  margin-bottom: 2.5rem;
}

.select-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.select-card:hover {
  border-color: var(--color-border-hover);
}

.select-card.selected {
  border-color: var(--color-accent);
  background-color: rgba(225, 29, 72, 0.05);
}

.select-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--color-text-main);
}

.check-icon {
  color: var(--color-accent);
  font-weight: bold;
}

.card-desc {
  font-size: 0.825rem;
  color: var(--color-text-muted);
  line-height: 1.4;
}

.spec-stats-tags {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
  font-size: 0.725rem;
  color: #38bdf8;
}

.trait-box {
  margin-top: auto;
  font-size: 0.775rem;
  color: #cbd5e1;
  background-color: rgba(255, 255, 255, 0.04);
  border-radius: 4px;
  padding: 0.5rem;
  line-height: 1.4;
}

.restricted-notice {
  background-color: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 8px;
  padding: 1.25rem;
  margin-bottom: 2rem;
}

.notice-title {
  font-size: 1rem;
  font-weight: 700;
  color: #fbbf24;
  margin-bottom: 0.35rem;
}

.notice-body {
  font-size: 0.875rem;
  color: #fde68a;
  line-height: 1.5;
}

/* Progression box */
.progression-box {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 2rem;
}

.range-slider {
  width: 100%;
  accent-color: var(--color-accent);
  margin-top: 0.5rem;
}

.progression-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1rem;
  margin-top: 1.25rem;
}

.metric-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.85rem;
  text-align: center;
}

.metric-label {
  display: block;
  font-size: 0.75rem;
  color: var(--color-text-subtle);
  font-weight: 600;
}

.metric-value {
  display: block;
  font-size: 1.25rem;
  font-weight: 700;
  margin-top: 0.25rem;
  font-variant-numeric: tabular-nums;
}

.field-input-sm {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.25rem 0.5rem;
  font-size: 0.85rem;
  width: 90px;
  margin-top: 0.35rem;
  text-align: center;
}

/* 6 Attributes inputs (#10) */
.attributes-inputs-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.85rem;
  margin-bottom: 2rem;
}

.attr-input-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem 0.6rem;
  text-align: center;
}

.attr-card-header {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--color-text-muted);
  margin-bottom: 0.5rem;
}

.attr-val-input {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  color: var(--color-text-main);
  font-size: 1.5rem;
  font-weight: 800;
  width: 55px;
  text-align: center;
  padding: 0.35rem;
  margin: 0 auto 0.35rem;
  display: block;
}

.attr-mod {
  display: block;
  font-size: 0.775rem;
  color: #38bdf8;
  margin-bottom: 0.25rem;
}

.attr-sub {
  display: block;
  font-size: 0.675rem;
  color: var(--color-text-subtle);
  line-height: 1.2;
}

/* Status summary */
.calculated-summary-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.5rem;
}

.status-summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.25rem;
  margin-top: 1rem;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.summary-label {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.summary-value {
  font-size: 1.4rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.summary-formula {
  font-size: 0.725rem;
  color: var(--color-text-subtle);
}

/* Skills */
.pericias-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1.5rem;
  gap: 1rem;
  flex-wrap: wrap;
}

.add-custom-skill-box {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.field-select-sm {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.35rem 0.5rem;
  font-size: 0.8rem;
}

.btn-add-skill {
  background-color: var(--color-bg-surface-elevated);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.35rem 0.75rem;
  font-size: 0.8rem;
  cursor: pointer;
}

.skills-table-container {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: 8px;
}

.skills-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.skills-table th,
.skills-table td {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--color-border);
}

.skills-table th {
  background-color: var(--color-bg-base);
  color: var(--color-text-subtle);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  text-align: left;
}

.tag-req-train {
  color: #f59e0b;
  font-weight: bold;
}

.attr-tag {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  font-weight: 600;
}

.field-select-training {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.35rem 0.6rem;
  font-size: 0.85rem;
}

.field-input-other {
  width: 70px;
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.35rem 0.5rem;
  font-size: 0.85rem;
  text-align: center;
  transition: border-color 0.15s ease;
}

.field-input-other:focus {
  outline: none;
  border-color: #38bdf8;
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.3);
}

.bonus-cell {
  font-size: 1rem;
  color: #38bdf8;
}

.text-right {
  text-align: right;
}

/* Techniques */
.techniques-block,
.vows-block {
  margin-bottom: 2.5rem;
}

.block-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1.25rem;
  gap: 1rem;
}

.btn-action-primary {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.5rem 1rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.tech-form-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
}

.tech-list-grid,
.vows-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.25rem;
}

.tech-card,
.vow-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.tech-card-header,
.vow-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tech-name,
.vow-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--color-text-main);
}

.tech-action-tag {
  font-size: 0.75rem;
  color: #38bdf8;
  background-color: rgba(56, 189, 248, 0.1);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  margin-left: 0.5rem;
}

.btn-remove {
  background: none;
  border: none;
  color: var(--color-text-subtle);
  font-size: 1rem;
  cursor: pointer;
}

.btn-remove:hover {
  color: #ef4444;
}

.tech-meta {
  display: flex;
  gap: 0.5rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.tech-desc {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  line-height: 1.4;
}

.vow-clause {
  font-size: 0.825rem;
  line-height: 1.4;
  margin-bottom: 0.4rem;
}

.text-warning {
  color: #fbbf24;
}

.text-success {
  color: #34d399;
}

.empty-sub {
  font-size: 0.875rem;
  color: var(--color-text-subtle);
  font-style: italic;
  padding: 1.5rem;
  text-align: center;
  background-color: var(--color-bg-base);
  border-radius: 8px;
  border: 1px dashed var(--color-border);
}

/* Nav row */
.tab-nav-row {
  display: flex;
  justify-content: space-between;
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--color-border);
}

.btn-prev {
  background: none;
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 6px;
  padding: 0.6rem 1.25rem;
  font-size: 0.875rem;
  cursor: pointer;
}

.btn-next {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.6rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

/* Saving Throws (Salvaguardas) */
.saving-throws-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.5rem;
  margin-top: 1.5rem;
}

.st-header-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1.25rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.dc-badge {
  background: rgba(147, 51, 234, 0.15);
  border: 1px solid rgba(147, 51, 234, 0.4);
  border-radius: 8px;
  padding: 0.6rem 1rem;
  text-align: center;
  min-width: 140px;
}

.dc-label {
  display: block;
  font-size: 0.72rem;
  color: #c084fc;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.dc-value {
  display: block;
  font-size: 1.4rem;
  font-weight: 800;
  color: #ffffff;
}

.dc-formula {
  display: block;
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.saving-throws-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

.st-item-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.85rem 1rem;
  transition: all 0.2s ease;
}

.st-item-card.is-trained {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.05);
}

.st-item-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}

.st-checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.9rem;
}

.st-checkbox {
  width: 16px;
  height: 16px;
  accent-color: #38bdf8;
  cursor: pointer;
}

.st-name {
  color: var(--color-text-main);
}

.st-total {
  font-size: 1.15rem;
  font-weight: 800;
  color: #38bdf8;
  font-family: monospace;
}

.st-calc-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.75rem;
  color: var(--color-text-muted);
  gap: 0.5rem;
}

.st-other-box {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.st-other-input {
  width: 50px;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.2rem 0.35rem;
  font-size: 0.75rem;
  text-align: center;
}

/* Weapons & Attacks */
.weapons-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.presets-bar {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1.5rem;
}

.presets-label {
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 0.6rem;
}

.presets-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.btn-preset {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 6px;
  padding: 0.4rem 0.75rem;
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-preset:hover {
  border-color: var(--color-accent);
  color: #ffffff;
  background: rgba(220, 38, 38, 0.15);
}

.weapons-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.25rem;
  margin-bottom: 1.5rem;
}

.weapon-editor-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
  position: relative;
  transition: border-color 0.15s ease;
}

.weapon-editor-card:hover {
  border-color: rgba(255, 255, 255, 0.2);
}

.wp-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.75rem;
}

.wp-category-badge {
  display: inline-block;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.1);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  margin-bottom: 0.25rem;
}

.wp-name {
  font-size: 1.1rem;
  font-weight: 700;
  color: #ffffff;
  margin: 0;
}

.wp-stats-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem;
  background: var(--color-bg-base);
  border-radius: 6px;
  padding: 0.6rem;
  margin-bottom: 0.75rem;
}

.wp-stat-box {
  display: flex;
  flex-direction: column;
}

.wp-stat-label {
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.wp-stat-val {
  font-size: 0.95rem;
  font-weight: 700;
  color: #ffffff;
  font-family: monospace;
}

.wp-damage-type {
  font-size: 0.75rem;
  font-weight: normal;
  color: var(--color-text-muted);
  margin-left: 0.25rem;
}

.wp-props {
  font-size: 0.8rem;
  color: #f59e0b;
  margin-bottom: 0.4rem;
}

.wp-desc {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  line-height: 1.4;
  margin: 0;
}

.checkbox-inline-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  cursor: pointer;
  padding-top: 0.4rem;
}

.btn-del-sm {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 1rem;
  cursor: pointer;
  padding: 0.2rem 0.4rem;
}

.btn-del-sm:hover {
  color: #ef4444;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1rem;
}

@media (max-width: 900px) {
  .attributes-inputs-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 640px) {
  .attributes-inputs-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
  .col-2 {
    grid-column: span 1;
  }
}
.editor-error-banner {
  background-color: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #fca5a5;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  margin-bottom: 1.5rem;
  font-size: 0.875rem;
}
.btn-save:disabled { opacity: 0.6; cursor: not-allowed; }

/* Níveis de Aptidão */
.aptitudes-block {
  margin-bottom: 2.25rem;
  padding-bottom: 2rem;
  border-bottom: 1px solid var(--color-border);
}

.aptitude-total-pill {
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #38bdf8;
  border-radius: 8px;
  padding: 0.45rem 0.9rem;
  font-size: 0.85rem;
  white-space: nowrap;
}

.aptitudes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1rem;
  margin-top: 1rem;
}

.aptitude-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1rem 1.15rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.9rem;
}

.aptitude-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.aptitude-name {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin-bottom: 0.25rem;
}

.aptitude-desc {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  line-height: 1.4;
}

.aptitude-level-badge {
  background: rgba(147, 51, 234, 0.15);
  border: 1px solid rgba(147, 51, 234, 0.4);
  color: #c084fc;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.25rem 0.6rem;
  border-radius: 6px;
  white-space: nowrap;
}

.aptitude-levels-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.4rem;
}

.aptitude-lvl-btn {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 6px;
  padding: 0.45rem 0;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.aptitude-lvl-btn:hover {
  border-color: #38bdf8;
  color: var(--color-text-main);
}

.aptitude-lvl-btn.filled {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.45);
  color: #7dd3fc;
}

.aptitude-lvl-btn.active {
  background-color: var(--color-accent);
  border-color: var(--color-accent);
  color: #ffffff;
}

/* Talentos */
.talents-selected-block {
  margin-bottom: 2.25rem;
  padding-bottom: 2rem;
  border-bottom: 1px solid var(--color-border);
}

.selected-talents-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1rem;
  margin-top: 1rem;
}

.selected-talent-card {
  background-color: var(--color-bg-base);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 8px;
  padding: 1rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.st-card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.st-title-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.selected-option-pill {
  font-size: 0.78rem;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 6px;
  padding: 0.25rem 0.6rem;
  align-self: flex-start;
}

.talents-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.talent-search-input {
  min-width: 280px;
}

.talent-filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
}

.talent-filter-btn {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 6px;
  padding: 0.45rem 0.9rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.talent-filter-btn.active {
  background-color: var(--color-accent);
  border-color: var(--color-accent);
  color: #ffffff;
}

.talents-catalog-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 1rem;
}

.talent-catalog-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.talent-catalog-card.req-unmet {
  border-color: rgba(245, 158, 11, 0.28);
}

.talent-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.talent-name {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text-main);
}

.talent-badges-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.3rem;
}

.talent-cat-tag {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
}

.talent-cat-tag.geral {
  background: rgba(56, 189, 248, 0.12);
  color: #38bdf8;
}

.talent-cat-tag.origem {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
}

.talent-badge-adepto {
  font-size: 0.7rem;
  font-weight: 700;
  background: rgba(245, 158, 11, 0.14);
  color: #fbbf24;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.talent-badge-repeat {
  font-size: 0.7rem;
  font-weight: 700;
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.btn-add-talent {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.4rem 0.8rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.btn-add-talent:disabled {
  background-color: rgba(16, 185, 129, 0.15);
  color: #6ee7b7;
  cursor: default;
}

.prereq-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.prereq-chip {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.prereq-chip.ok {
  background: rgba(16, 185, 129, 0.12);
  color: #6ee7b7;
  border: 1px solid rgba(16, 185, 129, 0.28);
}

.prereq-chip.missing {
  background: rgba(239, 68, 68, 0.12);
  color: #fca5a5;
  border: 1px solid rgba(239, 68, 68, 0.28);
}

.talent-summary {
  font-size: 0.84rem;
  color: var(--color-text-muted);
  line-height: 1.45;
}

.talent-choice-box {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: auto;
  padding-top: 0.35rem;
}

.choice-label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text-subtle);
  white-space: nowrap;
}

/* Weapon catalog enhancements */
.presets-top-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 0.75rem;
}

.presets-subhint {
  font-size: 0.76rem;
  color: var(--color-text-subtle);
  margin: 0.15rem 0 0;
}

.weapon-search-input {
  min-width: 240px;
}

.weapon-filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-bottom: 0.85rem;
}

.preset-meta-tag {
  display: inline-block;
  margin-left: 0.35rem;
  font-size: 0.7rem;
  color: var(--color-text-subtle);
}

.wp-inv-meta {
  display: flex;
  gap: 0.45rem;
  font-size: 0.76rem;
  color: #38bdf8;
  margin-bottom: 0.4rem;
}

/* Inventário */
.inv-header-actions {
  display: flex;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.inventory-metrics-bar {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.inv-metric-card {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.9rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.inv-metric-card.sobrecarga {
  border-color: rgba(245, 158, 11, 0.55);
  background: rgba(245, 158, 11, 0.08);
}

.inv-metric-card.excedido {
  border-color: rgba(239, 68, 68, 0.6);
  background: rgba(239, 68, 68, 0.1);
}

.inv-metric-lbl {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-text-subtle);
}

.inv-metric-val {
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--color-text-main);
}

.inv-metric-val.grade-val {
  font-size: 0.96rem;
  color: #38bdf8;
}

.inv-metric-sub {
  font-size: 0.74rem;
  color: var(--color-text-muted);
}

.inv-cap-bonus-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.74rem;
  color: var(--color-text-muted);
}

.inv-cap-extra {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.inv-tiny-input {
  width: 54px;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.15rem 0.3rem;
  font-size: 0.76rem;
  text-align: center;
}

.overload-banner {
  border-radius: 8px;
  padding: 0.75rem 1rem;
  margin-bottom: 1.25rem;
  font-size: 0.85rem;
}

.overload-banner.sobrecarga {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.4);
  color: #fde68a;
}

.overload-banner.excedido {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.45);
  color: #fca5a5;
}

.active-equip-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.65rem 0.9rem;
  margin-bottom: 1.25rem;
}

.ae-title {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--color-text-subtle);
}

.ae-chip {
  font-size: 0.75rem;
  font-weight: 600;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.28);
  border-radius: 4px;
  padding: 0.15rem 0.5rem;
}

.ae-chip.penalty {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.3);
}

.inventory-table-wrap {
  border: 1px solid var(--color-border);
  border-radius: 8px;
  overflow-x: auto;
  margin-bottom: 2rem;
  background-color: var(--color-bg-base);
}

.inv-table-banner {
  background: linear-gradient(90deg, rgba(190, 18, 60, 0.35), rgba(88, 28, 135, 0.3));
  color: #ffffff;
  font-weight: 800;
  font-size: 0.9rem;
  letter-spacing: 0.08em;
  text-align: center;
  padding: 0.55rem 1rem;
  border-bottom: 1px solid var(--color-border);
}

.inventory-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
}

.inventory-table th,
.inventory-table td {
  padding: 0.65rem 0.85rem;
  border-bottom: 1px solid var(--color-border);
  vertical-align: middle;
}

.inventory-table th {
  background-color: var(--color-bg-surface);
  color: var(--color-text-subtle);
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  text-align: left;
}

.inventory-table th.col-num,
.inventory-table td.col-num {
  text-align: center;
  width: 90px;
}

.inventory-table th.col-center,
.inventory-table td.col-center {
  text-align: center;
  width: 75px;
}

.inventory-table th.col-right,
.inventory-table td.col-right {
  text-align: right;
  width: 70px;
}

.inv-empty-cell {
  text-align: center;
  padding: 1.75rem 1rem !important;
  color: var(--color-text-subtle);
  font-style: italic;
}

.inv-item-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.inv-item-name {
  font-weight: 700;
  color: var(--color-text-main);
}

.inv-item-sub {
  font-size: 0.76rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
  line-height: 1.35;
}

.inv-cat-badge {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.12rem 0.45rem;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.15);
  color: #cbd5e1;
}

.inv-cat-badge.arma {
  background: rgba(225, 29, 72, 0.16);
  color: #fda4af;
}

.inv-cat-badge.uniforme {
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.inv-cat-badge.escudo {
  background: rgba(59, 130, 246, 0.16);
  color: #93c5fd;
}

.inv-cat-badge.kit {
  background: rgba(245, 158, 11, 0.15);
  color: #fcd34d;
}

.inv-cat-badge.acessorio {
  background: rgba(168, 85, 247, 0.16);
  color: #d8b4fe;
}

.inv-cat-badge.farmaco {
  background: rgba(16, 185, 129, 0.15);
  color: #6ee7b7;
}

.inv-cat-badge.mistura {
  background: rgba(234, 179, 8, 0.15);
  color: #fde047;
}

.inv-cat-badge.talisma {
  background: rgba(249, 115, 22, 0.15);
  color: #fdba74;
}

.inv-cat-badge.espiritual {
  background: rgba(99, 102, 241, 0.18);
  color: #a5b4fc;
}

.inv-cell-input {
  width: 64px;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 4px;
  padding: 0.28rem 0.35rem;
  font-size: 0.82rem;
  text-align: center;
}

.inv-dash {
  color: var(--color-text-subtle);
}

.inv-footer-row {
  background-color: var(--color-bg-surface);
}

.inv-footer-label {
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-text-subtle);
}

.inv-footer-val {
  font-size: 1.05rem;
  font-weight: 800;
  color: #38bdf8;
}

.inv-footer-val.text-warn {
  color: #fbbf24;
}

.inv-meta-chip {
  font-size: 0.7rem;
  color: var(--color-text-muted);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0.1rem 0.4rem;
}

.rules-guide-box {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 1.25rem;
  margin-bottom: 2rem;
}

.guide-rules-list {
  margin: 0 0 1rem 1.15rem;
  font-size: 0.82rem;
  color: var(--color-text-muted);
  line-height: 1.5;
}

.props-guide-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.65rem;
}

.prop-guide-item {
  font-size: 0.77rem;
  color: var(--color-text-muted);
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.5rem 0.65rem;
  line-height: 1.35;
}

/* Aptidões Amaldiçoadas (Catálogo & Progressão) */
.aptitude-budget-pills {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;
}

.aptitude-total-pill.over-budget {
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.45);
  color: #fbbf24;
}

.aptitude-sub-pill {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.aptitude-title-line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
}

.aptitude-title-line .aptitude-name {
  margin-bottom: 0;
}

.aptitude-sigla-chip {
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
  border-radius: 4px;
  padding: 0.12rem 0.4rem;
}

.apt-passive-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
  padding: 0.65rem 0.9rem;
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.28);
  border-radius: 8px;
}

.apt-passive-lbl {
  font-size: 0.78rem;
  font-weight: 700;
  color: #6ee7b7;
}

.apt-passive-chip {
  font-size: 0.78rem;
  font-weight: 600;
  background: var(--color-bg-base);
  border: 1px solid rgba(16, 185, 129, 0.35);
  color: var(--color-text-main);
  padding: 0.18rem 0.55rem;
  border-radius: 5px;
}

.aptitude-abilities-block {
  margin-bottom: 2.25rem;
  padding-bottom: 2rem;
  border-bottom: 1px solid var(--color-border);
}

.selected-aptitudes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 0.9rem;
  margin-bottom: 1.5rem;
}

.selected-aptitude-card {
  background-color: var(--color-bg-base);
  border: 1px solid rgba(147, 51, 234, 0.35);
  border-radius: 8px;
  padding: 0.9rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.apt-cat-tag {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  border: 1px solid transparent;
}

.apt-cat-tag.aura {
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
  border-color: rgba(56, 189, 248, 0.35);
}

.apt-cat-tag.controle_leitura {
  background: rgba(168, 85, 247, 0.15);
  color: #d8b4fe;
  border-color: rgba(168, 85, 247, 0.35);
}

.apt-cat-tag.dominio {
  background: rgba(239, 68, 68, 0.14);
  color: #fca5a5;
  border-color: rgba(239, 68, 68, 0.35);
}

.apt-cat-tag.barreira {
  background: rgba(245, 158, 11, 0.14);
  color: #fcd34d;
  border-color: rgba(245, 158, 11, 0.35);
}

.apt-cat-tag.energia_reversa {
  background: rgba(16, 185, 129, 0.14);
  color: #6ee7b7;
  border-color: rgba(16, 185, 129, 0.35);
}

.apt-cat-tag.especial {
  background: rgba(236, 72, 153, 0.15);
  color: #f9a8d4;
  border-color: rgba(236, 72, 153, 0.35);
}

.apt-meta-badge {
  font-size: 0.7rem;
  color: var(--color-text-muted);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0.14rem 0.42rem;
}

.apt-cost-badge {
  font-size: 0.7rem;
  font-weight: 700;
  color: #93c5fd;
  background: rgba(59, 130, 246, 0.14);
  border: 1px solid rgba(59, 130, 246, 0.35);
  border-radius: 4px;
  padding: 0.14rem 0.42rem;
}

.apt-live-metric-pill {
  font-size: 0.76rem;
  font-weight: 600;
  color: #bae6fd;
  background: rgba(14, 165, 233, 0.1);
  border: 1px solid rgba(14, 165, 233, 0.3);
  border-radius: 5px;
  padding: 0.28rem 0.55rem;
}

.domain-rules-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 0.85rem;
}

.domain-rule-card {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.85rem 1rem;
}

.domain-rule-card h4 {
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin: 0 0 0.5rem 0;
}

.domain-rule-card .guide-rules-list {
  margin-bottom: 0;
}

.exaustao-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.exaustao-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 5px;
  padding: 0.35rem 0.6rem;
}

.exaustao-row strong {
  color: #fca5a5;
}

/* Habilidades de Especialização */
.spec-abilities-hero {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 1.15rem 1.25rem;
  margin-bottom: 1.5rem;
}

.spec-hero-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
}

.spec-hero-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.spec-level-pill {
  background: rgba(168, 85, 247, 0.14);
  border: 1px solid rgba(168, 85, 247, 0.35);
  color: #d8b4fe;
  border-radius: 8px;
  padding: 0.45rem 0.9rem;
  font-size: 0.85rem;
  white-space: nowrap;
}

.spec-config-row {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
}

.spec-config-field {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.spec-selected-panel {
  margin-bottom: 2rem;
  padding-bottom: 1.75rem;
  border-bottom: 1px solid var(--color-border);
}

.spec-selected-card {
  border-color: rgba(168, 85, 247, 0.42);
}

.spec-origin-tag {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.14rem 0.48rem;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.16);
  color: #e2e8f0;
  border: 1px solid rgba(148, 163, 184, 0.3);
}

.spec-origin-tag.lutador { background: rgba(239, 68, 68, 0.14); color: #fca5a5; border-color: rgba(239, 68, 68, 0.35); }
.spec-origin-tag.especialista_combate { background: rgba(245, 158, 11, 0.14); color: #fcd34d; border-color: rgba(245, 158, 11, 0.35); }
.spec-origin-tag.especialista_tecnica { background: rgba(168, 85, 247, 0.15); color: #d8b4fe; border-color: rgba(168, 85, 247, 0.35); }
.spec-origin-tag.controlador { background: rgba(56, 189, 248, 0.14); color: #7dd3fc; border-color: rgba(56, 189, 248, 0.35); }
.spec-origin-tag.suporte { background: rgba(16, 185, 129, 0.14); color: #6ee7b7; border-color: rgba(16, 185, 129, 0.35); }
.spec-origin-tag.restringido { background: rgba(236, 72, 153, 0.15); color: #f9a8d4; border-color: rgba(236, 72, 153, 0.35); }

.spec-lvl-chip {
  font-size: 0.7rem;
  font-weight: 700;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.32);
  border-radius: 4px;
  padding: 0.14rem 0.45rem;
}

.spec-lvl-chip.unlocked {
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.15);
  border-color: rgba(16, 185, 129, 0.35);
}

.spec-blocks-stack {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.spec-block-section {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  overflow: hidden;
}

.spec-block-section.is-active-spec {
  border-color: rgba(56, 189, 248, 0.55);
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.15);
}

.spec-block-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
  padding: 1.1rem 1.25rem;
  background: linear-gradient(90deg, rgba(30, 41, 59, 0.85), rgba(15, 23, 42, 0.6));
  border-bottom: 1px solid var(--color-border);
}

.spec-block-section.is-active-spec .spec-block-header {
  background: linear-gradient(90deg, rgba(14, 165, 233, 0.18), rgba(88, 28, 135, 0.16));
}

.spec-block-title-col {
  flex: 1;
  min-width: 260px;
}

.spec-block-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 0.35rem;
}

.spec-block-title {
  font-size: 1.15rem;
  font-weight: 800;
  color: var(--color-text-main);
  margin: 0;
}

.spec-active-badge {
  font-size: 0.72rem;
  font-weight: 800;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.45);
  border-radius: 5px;
  padding: 0.16rem 0.55rem;
}

.spec-count-badge {
  font-size: 0.72rem;
  font-weight: 600;
  color: #cbd5e1;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--color-border);
  border-radius: 5px;
  padding: 0.16rem 0.55rem;
}

.spec-block-focus {
  font-size: 0.84rem;
  color: var(--color-text-muted);
  margin: 0 0 0.25rem 0;
  line-height: 1.4;
}

.spec-block-examples {
  font-size: 0.76rem;
  color: var(--color-text-subtle);
  margin: 0;
}

.spec-block-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.btn-sm-spec {
  padding: 0.4rem 0.75rem;
  font-size: 0.78rem;
}

.spec-base-panel {
  padding: 1.1rem 1.25rem;
  background-color: rgba(15, 23, 42, 0.45);
  border-bottom: 1px solid var(--color-border);
}

.spec-char-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 0.65rem;
  margin-bottom: 0.85rem;
}

.spec-char-item {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.5rem 0.7rem;
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
}

.spec-char-lbl {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-text-subtle);
}

.spec-char-val {
  font-size: 0.8rem;
  color: var(--color-text-main);
  line-height: 1.35;
}

.spec-progression-note {
  font-size: 0.8rem;
  color: #bae6fd;
  background: rgba(14, 165, 233, 0.08);
  border: 1px solid rgba(14, 165, 233, 0.25);
  border-radius: 6px;
  padding: 0.5rem 0.75rem;
  margin: 0 0 1rem 0;
}

.spec-subpanel-title {
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin: 0 0 0.6rem 0;
}

.spec-base-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 0.75rem;
}

.spec-base-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 7px;
  padding: 0.75rem 0.9rem;
}

.spec-base-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
}

.spec-base-name {
  font-weight: 700;
  font-size: 0.88rem;
  color: var(--color-text-main);
}

.spec-base-tags {
  display: flex;
  gap: 0.3rem;
  align-items: center;
}

.spec-base-desc {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  line-height: 1.42;
  margin: 0;
}

.spec-suboptions-wrap {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 0.45rem;
  margin-top: 0.6rem;
}

.spec-suboption-item {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 5px;
  padding: 0.45rem 0.6rem;
  font-size: 0.74rem;
  color: var(--color-text-muted);
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  line-height: 1.35;
}

.spec-suboption-item.clickable {
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.spec-suboption-item.clickable:hover {
  border-color: #38bdf8;
}

.spec-suboption-item.chosen {
  border-color: rgba(16, 185, 129, 0.55);
  background: rgba(16, 185, 129, 0.1);
}

.spec-subopt-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.4rem;
  color: var(--color-text-main);
}

.spec-subopt-check {
  font-size: 0.68rem;
  font-weight: 700;
  color: #6ee7b7;
}

.spec-choice-groups {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin-top: 1rem;
}

.spec-choice-group-box {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 7px;
  padding: 0.75rem 0.9rem;
}

.spec-cg-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.35rem;
}

.spec-block-body {
  padding: 1.15rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.spec-level-tier {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.spec-tier-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px dashed var(--color-border);
  padding-bottom: 0.35rem;
}

.spec-tier-badge {
  font-size: 0.82rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #7dd3fc;
}

.spec-tier-count {
  font-size: 0.74rem;
  color: var(--color-text-subtle);
}

.spec-ability-card.is-selected-card {
  border-color: rgba(16, 185, 129, 0.5);
  background: rgba(16, 185, 129, 0.04);
}

.apt-auto-chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.45rem;
}

.apt-auto-chip {
  font-size: 0.72rem;
  font-weight: 700;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 5px;
  padding: 0.16rem 0.48rem;
}

.spec-config-wide {
  flex: 1 1 100%;
}

.spec-inline-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.spec-pill-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.spec-mini-pill {
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 6px;
  padding: 0.3rem 0.65rem;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.spec-mini-pill:hover {
  border-color: #38bdf8;
  color: var(--color-text-main);
}

.spec-mini-pill.active {
  background: rgba(56, 189, 248, 0.18);
  border-color: #38bdf8;
  color: #7dd3fc;
}

.spec-hint-muted {
  font-size: 0.75rem;
  color: var(--color-text-subtle);
  font-style: italic;
}

.attr-bonus-note {
  font-size: 0.72rem;
  font-weight: 700;
  color: #34d399;
  margin-top: 0.15rem;
}

.tech-inline-config-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.35rem;
}

/* Progression XP controls */
.progression-level-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.progression-level-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.btn-prog-step {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border-hover);
  color: var(--color-text-main);
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-prog-step:hover:not(:disabled) {
  border-color: var(--color-accent);
}

.btn-prog-step:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-prog-table {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border-hover);
  color: var(--color-text-main);
  border-radius: 6px;
  padding: 0.35rem 0.75rem;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-prog-table:hover {
  border-color: var(--color-accent);
}

.metric-sub-hint {
  display: block;
  margin-top: 0.3rem;
  font-size: 0.7rem;
  color: var(--color-text-subtle);
  font-variant-numeric: tabular-nums;
}

.prog-xp-bar-wrap {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.prog-xp-track {
  width: 100%;
  height: 8px;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  overflow: hidden;
}

.prog-xp-fill {
  height: 100%;
  background: linear-gradient(90deg, #9333ea, #e11d48);
  transition: width 0.2s ease;
}

.prog-xp-fill.is-ready {
  background: linear-gradient(90deg, #d97706, #fbbf24);
}

.prog-xp-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.text-xp-ready {
  color: #fde68a;
  font-weight: 600;
}

.prog-xp-sync-note {
  color: #6ee7b7;
  font-size: 0.75rem;
}

.prog-xp-add-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.85rem;
}

.prog-xp-input {
  width: 170px;
  padding: 0.4rem 0.65rem;
}

.btn-prog-add {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.42rem 0.85rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-prog-add:hover:not(:disabled) {
  background-color: var(--color-accent-hover);
}

.btn-prog-add:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.prog-xp-presets {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.btn-prog-preset {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  border-radius: 5px;
  padding: 0.3rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}

.btn-prog-preset:hover {
  color: var(--color-text-main);
  border-color: var(--color-border-hover);
}

.prog-levelup-alert {
  margin-top: 0.9rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 0.75rem 0.95rem;
  border-radius: 8px;
  background-color: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.5);
  color: #fef3c7;
  font-size: 0.82rem;
}

.prog-levelup-alert strong {
  display: block;
  color: #fbbf24;
  margin-bottom: 0.1rem;
}

.btn-prog-levelup {
  background-color: #d97706;
  color: #ffffff;
  border: 1px solid #f59e0b;
  border-radius: 6px;
  padding: 0.45rem 0.9rem;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-prog-levelup:hover {
  background-color: #b45309;
}

/* Automação de Talentos */
.talent-auto-badge {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.14rem 0.48rem;
  border-radius: 4px;
  border: 1px solid transparent;
}

.talent-auto-badge.auto {
  background: rgba(16, 185, 129, 0.14);
  border-color: rgba(16, 185, 129, 0.35);
  color: #6ee7b7;
}

.talent-auto-badge.partial {
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.38);
  color: #fcd34d;
}

.talent-auto-badge.manual {
  background: rgba(148, 163, 184, 0.14);
  border-color: rgba(148, 163, 184, 0.32);
  color: #cbd5e1;
}

.talent-auto-filter-row {
  align-items: center;
  margin-top: -0.5rem;
}

.taf-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--color-text-subtle);
  margin-right: 0.2rem;
}

.talent-effect-pill {
  font-size: 0.76rem;
  font-weight: 700;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 6px;
  padding: 0.28rem 0.58rem;
}

.talent-manual-note,
.talent-auto-detail-note {
  font-size: 0.74rem;
  line-height: 1.4;
  border-radius: 5px;
  padding: 0.28rem 0.55rem;
}

.talent-manual-note,
.talent-auto-detail-note.manual {
  color: #94a3b8;
  background: rgba(148, 163, 184, 0.08);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.talent-auto-detail-note.auto {
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.22);
}

.talent-auto-detail-note.partial {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.22);
}

.talent-inline-choices,
.talent-choice-stack {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-top: auto;
}

.talent-auto-overview {
  margin-top: 1.15rem;
  padding: 0.85rem 1rem;
  background: var(--color-bg-base);
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.tao-title {
  font-size: 0.78rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #6ee7b7;
}

.tao-trackers-row,
.tao-chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.tao-tracker-chip {
  font-size: 0.76rem;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 6px;
  padding: 0.24rem 0.6rem;
}

.tao-passive-chip {
  font-size: 0.74rem;
  font-weight: 600;
  color: #bae6fd;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 5px;
  padding: 0.2rem 0.52rem;
}

.st-talent-notes {
  margin-top: 0.35rem;
  font-size: 0.72rem;
  font-weight: 600;
  color: #6ee7b7;
}

.st-extra-chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.9rem;
}

.st-extra-chip {
  font-size: 0.75rem;
  font-weight: 600;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 6px;
  padding: 0.24rem 0.6rem;
}

.sk-talent-badge {
  display: inline-block;
  margin-left: 0.4rem;
  font-size: 0.68rem;
  font-weight: 700;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(16, 185, 129, 0.32);
  border-radius: 4px;
  padding: 0.08rem 0.4rem;
}

.sk-talent-hint {
  font-size: 0.7rem;
  font-weight: 500;
  color: #6ee7b7;
  margin-top: 0.15rem;
}

.tech-header-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.inv-talent-budget-bonus {
  display: block;
  margin-top: 0.3rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: #6ee7b7;
}
</style>
