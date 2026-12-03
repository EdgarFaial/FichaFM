<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import type {
  CharacterSheet,
  Technique,
  Skill,
  Weapon,
  AttributeName,
  AptitudeCategoryKey,
  AptitudeLevels,
  SelectedAptitude,
  InventoryItem,
  InventoryItemCategory
} from '../types/character';
import { OFFICIAL_APTITUDES, DEFAULT_APTITUDE_LEVELS } from '../types/character';
import { SPECIALIZATION_BLOCKS, type SpecializationBlockInfo } from '../data/specializationAbilities';
import {
  APTITUDE_SIGLA_BY_KEY,
  APTITUDE_CATEGORY_LABELS,
  APTITUDE_ACTION_LABELS,
  OFFICIAL_APTITUDE_ABILITIES,
  DOMAIN_AND_BARRIER_RULES,
  calculateEarnedAptitudePoints,
  getAptitudeLiveMetrics,
  getAptitudeExecutableAction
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
  calculateSkillBonus,
  calculateSavingThrowBonus,
  calculateSaveDC,
  calculateWeaponAttackBonus,
  calculateWeaponDamageBonus
} from '../utils/characterCalculations';
import { useDiceRoller } from '../composables/useDiceRoller';

const props = defineProps<{
  sheet: CharacterSheet;
  isSaving?: boolean;   // ← NOVO
}>();

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'edit', sheet: CharacterSheet): void;
  (e: 'update-sheet', sheet: CharacterSheet): void;
}>();

// Mutable local vitals, aptitudes & inventory
const currentHp = ref(props.sheet.status.currentHp);
const currentPe = ref(props.sheet.status.currentPe);
const aptitudes = ref<AptitudeLevels>({
  ...DEFAULT_APTITUDE_LEVELS,
  ...(props.sheet.aptitudes || {})
});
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
    currentPe.value = next.status.currentPe;
    aptitudes.value = {
      ...DEFAULT_APTITUDE_LEVELS,
      ...(next.aptitudes || {})
    };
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

const rollDice = (diceStr: string, label: string) => {
  const entry = diceRollerFormula(diceStr, label, 'personalizado');
  rollLog.value.unshift({
    label: entry.label,
    text: entry.breakdown,
    total: entry.total,
    isCrit: entry.isCrit
  });
  if (rollLog.value.length > 5) rollLog.value.pop();
};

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

const triggerActionNotice = (msg: string) => {
  actionNotice.value = msg;
  setTimeout(() => {
    if (actionNotice.value === msg) actionNotice.value = null;
  }, 4500);
};

const sheetSelectedAptitudes = computed<SelectedAptitude[]>(() => props.sheet.selectedAptitudes || []);
const totalAptitudeLevels = computed(() =>
  Object.values(aptitudes.value).reduce((sum, val) => sum + (Number(val) || 0), 0)
);
const earnedAptitudePoints = computed(() =>
  calculateEarnedAptitudePoints(props.sheet.progression.level, props.sheet.talents || [])
);

const aptitudeLiveContext = computed(() => ({
  level: props.sheet.progression.level,
  trainingBonus: props.sheet.progression.trainingBonus,
  aptitudes: aptitudes.value,
  attributes: props.sheet.attributes,
  selectedAptitudes: sheetSelectedAptitudes.value,
  specialization: props.sheet.build.specialization
}));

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

const activateAptitude = (apt: SelectedAptitude) => {
  const action = getSheetAptitudeAction(apt.aptitudeId);
  if (!action) return;

  if (action.peCost > 0 && currentPe.value < action.peCost) {
    const resourceName = props.sheet.build.isRestricted ? 'Estamina' : 'PE';
    triggerActionNotice(`${resourceName} insuficiente! ${apt.name} custa ${action.peCost} (você tem ${currentPe.value}).`);
    return;
  }

  if (action.peCost > 0) {
    alterPe(-action.peCost);
  }

  if (action.rollFormula) {
    const entry = diceRollerFormula(
      action.rollFormula,
      `Aptidão: ${apt.name}`,
      action.rollCategory || 'personalizado'
    );
    rollLog.value.unshift({
      label: entry.label,
      text: entry.breakdown,
      total: entry.total,
      isCrit: entry.isCrit
    });
    if (rollLog.value.length > 5) rollLog.value.pop();

    if (action.healsSelf) {
      alterHp(Math.max(1, entry.total));
    }
  } else {
    rollLog.value.unshift({
      label: `Aptidão: ${apt.name}`,
      text: `${action.effectText}${action.peCost > 0 ? ` (-${action.peCost} PE)` : ''}`,
      total: action.peCost
    });
    if (rollLog.value.length > 5) rollLog.value.pop();
  }
};

const useTechnique = (tech: Technique) => {
  if (tech.peCost > 0 && currentPe.value < tech.peCost) {
    const resourceName = props.sheet.build.isRestricted ? 'Estamina' : 'PE';
    triggerActionNotice(`${resourceName} insuficiente! ${tech.name} custa ${tech.peCost} (você tem ${currentPe.value}).`);
    return;
  }
  alterPe(-tech.peCost);
  if (tech.damageDice) {
    const entry = diceRollerFormula(tech.damageDice, `Técnica: ${tech.name}`, 'dano');
    rollLog.value.unshift({
      label: entry.label,
      text: entry.breakdown,
      total: entry.total,
      isCrit: entry.isCrit
    });
    if (rollLog.value.length > 5) rollLog.value.pop();
  } else {
    rollLog.value.unshift({
      label: `Técnica Ativada`,
      text: `${tech.name} (-${tech.peCost} ${props.sheet.build.isRestricted ? 'Estamina' : 'PE'})`,
      total: tech.peCost
    });
    if (rollLog.value.length > 5) rollLog.value.pop();
  }
};

const getSkillBonus = (sk: Skill) => {
  const attrScore = props.sheet.attributes[sk.attribute] ?? 10;
  let extra = sk.otherBonus || 0;
  if (
    sk.name === 'Furtividade' &&
    !props.sheet.build.isRestricted &&
    sheetSelectedAptitudes.value.some(a => a.aptitudeId === 'aura-controlada')
  ) {
    extra += Math.floor((Number(aptitudes.value.aura) || 0) / 2);
  }
  return calculateSkillBonus(attrScore, sk.training, props.sheet.progression.trainingBonus, extra);
};

const rollSkill = (sk: Skill) => {
  const bonus = getSkillBonus(sk);
  const entry = diceRollerD20(bonus, `Perícia: ${sk.name}`, 'pericia');
  rollLog.value.unshift({
    label: entry.label,
    text: entry.breakdown,
    total: entry.total,
    isCrit: entry.isCrit
  });
  if (rollLog.value.length > 5) rollLog.value.pop();
};

// Testes de Resistência (Salvaguardas)
const getSavingThrowBonus = (attr: AttributeName) => {
  const score = props.sheet.attributes[attr] ?? 10;
  const cfg = props.sheet.savingThrows?.[attr] || { trained: false, otherBonus: 0 };
  return calculateSavingThrowBonus(score, cfg.trained, props.sheet.progression.trainingBonus, cfg.otherBonus);
};

const isSavingThrowTrained = (attr: AttributeName) => {
  return !!props.sheet.savingThrows?.[attr]?.trained;
};

const rollSavingThrow = (attr: AttributeName, label: string) => {
  const bonus = getSavingThrowBonus(attr);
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
  let keyAttrScore = props.sheet.attributes.inteligencia;
  const chosenKey = props.sheet.specializationChoices?.keyAttribute;
  const spec = props.sheet.build.specialization?.toLowerCase() || '';
  if (chosenKey && props.sheet.attributes[chosenKey] !== undefined) {
    keyAttrScore = props.sheet.attributes[chosenKey];
  } else if (spec.includes('suporte')) {
    keyAttrScore = Math.max(props.sheet.attributes.sabedoria, props.sheet.attributes.presenca);
  } else if (spec.includes('controlador')) {
    keyAttrScore = Math.max(props.sheet.attributes.inteligencia, props.sheet.attributes.presenca);
  } else if (props.sheet.build.isRestricted || spec.includes('lutador') || spec.includes('combate')) {
    keyAttrScore = Math.max(props.sheet.attributes.forca, props.sheet.attributes.destreza);
  }
  return calculateSaveDC(keyAttrScore, props.sheet.progression.trainingBonus);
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
  if (ch.maneuvers?.length) chips.push(`Manobras: ${ch.maneuvers.join(', ')}`);
  if (ch.combatStyles?.length) chips.push(`Estilos: ${ch.combatStyles.join(', ')}`);
  if (ch.postures?.length) chips.push(`Posturas: ${ch.postures.join(', ')}`);
  if (ch.controllerImprovements?.length) chips.push(`Melhorias: ${ch.controllerImprovements.join(', ')}`);
  if (ch.advancedSupports?.length) chips.push(`Apoios: ${ch.advancedSupports.join(', ')}`);
  if (ch.heavenlyGifts?.length) chips.push(`Dádivas do Céu: ${ch.heavenlyGifts.join(', ')}`);
  return chips;
});

// Jogadas de Ataque & Teste de Armas
const rollAttack = (bonus: number, critStr: string = '20', label: string) => {
  const entry = diceRollerAttack(bonus, critStr, label);
  rollLog.value.unshift({
    label: entry.label,
    text: entry.breakdown,
    total: entry.total,
    isCrit: entry.isCrit
  });
  if (rollLog.value.length > 5) rollLog.value.pop();
};

const getWeaponAttackBonus = (weapon: Weapon) => {
  return calculateWeaponAttackBonus(weapon, props.sheet.attributes, props.sheet.progression.trainingBonus);
};

const getWeaponDamageBonus = (weapon: Weapon) => {
  return calculateWeaponDamageBonus(weapon, props.sheet.attributes);
};

const rollWeaponAttack = (weapon: Weapon) => {
  const bonus = getWeaponAttackBonus(weapon);
  rollAttack(bonus, weapon.critical || '20/x2', weapon.name);
};

const rollWeaponDamage = (weapon: Weapon, isCritRoll: boolean = false) => {
  const bonus = getWeaponDamageBonus(weapon);
  const entry = diceRollerDamage(weapon.damageDice, bonus, weapon.damageType, weapon.name, isCritRoll);
  rollLog.value.unshift({
    label: entry.label,
    text: entry.breakdown,
    total: entry.total,
    isCrit: entry.isCrit
  });
  if (rollLog.value.length > 5) rollLog.value.pop();
};

// Inventário computado e ações interativas na Ficha
const physicalWeapons = computed(() => localWeapons.value.filter(isPhysicalWeapon));
const usedSpaces = computed(() => calculateUsedSpaces(localWeapons.value, localInventory.value));
const carryLimit = computed(() =>
  calculateCarryLimit(props.sheet.attributes.forca, props.sheet.inventoryCapacityBonus || 0)
);
const overloadState = computed(() => getOverloadState(usedSpaces.value, carryLimit.value));
const equippedEffects = computed(() => calculateEquippedEffects(localInventory.value));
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
          const { weaponKind: _wk, tier: _t, ...weaponFields } = wp;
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

function debounce<T extends (...args: any[]) => void>(fn: T, ms: number): T {
  let t: ReturnType<typeof setTimeout> | null = null;
  return ((...args: Parameters<T>) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  }) as T;
}

const emitSheetUpdateDebounced = debounce(() => {
  const prevEquip = calculateEquippedEffects(props.sheet.inventory || []);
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

  const updatedMaxHp = Math.max(
    1,
    props.sheet.status.maxHp + (nextEquip.maxHpBonus - prevEquip.maxHpBonus)
  );
  const updatedDefense = Math.max(
    0,
    props.sheet.status.defense +
      (nextEquip.defenseBonus - prevEquip.defenseBonus) +
      (nextOverload.defensePenalty - prevOverload.defensePenalty) +
      (nextAuraMacica - prevAuraMacica)
  );
  const updatedMovement = Math.max(
    0,
    props.sheet.status.movement + (nextOverload.movementPenalty - prevOverload.movementPenalty)
  );
  const updatedRd = Math.max(
    0,
    props.sheet.status.damageReduction + (nextEquip.rdBonus - prevEquip.rdBonus)
  );

  emit('update-sheet', {
    ...props.sheet,
    aptitudes: { ...aptitudes.value },
    weapons: localWeapons.value,
    inventory: localInventory.value,
    status: {
      ...props.sheet.status,
      currentHp: Math.min(currentHp.value, updatedMaxHp),
      maxHp: updatedMaxHp,
      soulIntegrity: updatedMaxHp,
      currentPe: currentPe.value,
      defense: updatedDefense,
      movement: updatedMovement,
      damageReduction: updatedRd
    }
  });
}, 400);


</script>

<template>
  <div class="sheet-container">
    <!-- Top Action Bar -->
    <div class="sheet-top-bar">
      <button type="button" class="btn-sheet-nav" @click="emit('back')">← Minhas Fichas</button>
      <div class="sheet-top-right">
        <button type="button" class="btn-sheet-dice" @click="toggleCustomRoller(true)">
          <svg class="d20-mini-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
            <polyline points="3 8.5 12 13 21 8.5" />
            <polyline points="3 15.5 12 13 21 15.5" />
          </svg>
          Rolador & Histórico
        </button>
        <button type="button" class="btn-sheet-edit" @click="emit('edit', sheet)">✎ Editar Ficha</button>
      </div>
            <div class="sheet-top-right">
        <span v-if="isSaving" class="saving-indicator">💾 Salvando…</span>
        <button type="button" class="btn-sheet-dice" @click="toggleCustomRoller(true)">
          <!-- svg e texto existentes -->
          Rolador & Histórico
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
          <span class="kpi-val">{{ sheet.status.defense }}</span>
        </div>
        <div class="kpi-box">
          <span class="kpi-label">Deslocamento</span>
          <span class="kpi-val">{{ sheet.status.movement }}m</span>
        </div>
        <div class="kpi-box">
          <span class="kpi-label">Atenção</span>
          <span class="kpi-val">{{ sheet.status.attention || 10 }}</span>
        </div>
        <div class="kpi-box">
          <span class="kpi-label">Iniciativa</span>
          <span class="kpi-val">{{ calculateModifier(sheet.attributes.destreza) >= 0 ? `+${calculateModifier(sheet.attributes.destreza)}` : calculateModifier(sheet.attributes.destreza) }}</span>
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
            <span class="vital-numbers">{{ currentHp }} / {{ sheet.status.maxHp }}</span>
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
      </div>
    </div>

    <!-- 6 Attributes Row (#10 & p. 17-18) -->
    <div class="attributes-grid-interactive">
      <div 
        class="attr-card-roll" 
        title="Clique para rolar teste de FORÇA (1d20 + modificador)"
        @click="rollD20(calculateModifier(sheet.attributes.forca), `Teste de FORÇA`, 'atributo')"
      >
        <div class="attr-header-row">
          <span class="attr-abbr">FOR</span>
          <svg class="attr-dice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
          </svg>
        </div>
        <span class="attr-score">{{ calculateModifier(sheet.attributes.forca) >= 0 ? `+${calculateModifier(sheet.attributes.forca)}` : calculateModifier(sheet.attributes.forca) }}</span>
        <span class="attr-raw">Valor: {{ sheet.attributes.forca }}</span>
      </div>

      <div 
        class="attr-card-roll" 
        title="Clique para rolar teste de DESTREZA (1d20 + modificador)"
        @click="rollD20(calculateModifier(sheet.attributes.destreza), `Teste de DESTREZA`, 'atributo')"
      >
        <div class="attr-header-row">
          <span class="attr-abbr">DES</span>
          <svg class="attr-dice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
          </svg>
        </div>
        <span class="attr-score">{{ calculateModifier(sheet.attributes.destreza) >= 0 ? `+${calculateModifier(sheet.attributes.destreza)}` : calculateModifier(sheet.attributes.destreza) }}</span>
        <span class="attr-raw">Valor: {{ sheet.attributes.destreza }}</span>
      </div>

      <div 
        class="attr-card-roll" 
        title="Clique para rolar teste de CONSTITUIÇÃO (1d20 + modificador)"
        @click="rollD20(calculateModifier(sheet.attributes.constituicao), `Teste de CONSTITUIÇÃO`, 'atributo')"
      >
        <div class="attr-header-row">
          <span class="attr-abbr">CON</span>
          <svg class="attr-dice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
          </svg>
        </div>
        <span class="attr-score">{{ calculateModifier(sheet.attributes.constituicao) >= 0 ? `+${calculateModifier(sheet.attributes.constituicao)}` : calculateModifier(sheet.attributes.constituicao) }}</span>
        <span class="attr-raw">Valor: {{ sheet.attributes.constituicao }}</span>
      </div>

      <div 
        class="attr-card-roll" 
        title="Clique para rolar teste de INTELIGÊNCIA (1d20 + modificador)"
        @click="rollD20(calculateModifier(sheet.attributes.inteligencia), `Teste de INTELIGÊNCIA`, 'atributo')"
      >
        <div class="attr-header-row">
          <span class="attr-abbr">INT</span>
          <svg class="attr-dice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
          </svg>
        </div>
        <span class="attr-score">{{ calculateModifier(sheet.attributes.inteligencia) >= 0 ? `+${calculateModifier(sheet.attributes.inteligencia)}` : calculateModifier(sheet.attributes.inteligencia) }}</span>
        <span class="attr-raw">Valor: {{ sheet.attributes.inteligencia }}</span>
      </div>

      <div 
        class="attr-card-roll" 
        title="Clique para rolar teste de SABEDORIA (1d20 + modificador)"
        @click="rollD20(calculateModifier(sheet.attributes.sabedoria), `Teste de SABEDORIA`, 'atributo')"
      >
        <div class="attr-header-row">
          <span class="attr-abbr">SAB</span>
          <svg class="attr-dice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
          </svg>
        </div>
        <span class="attr-score">{{ calculateModifier(sheet.attributes.sabedoria) >= 0 ? `+${calculateModifier(sheet.attributes.sabedoria)}` : calculateModifier(sheet.attributes.sabedoria) }}</span>
        <span class="attr-raw">Valor: {{ sheet.attributes.sabedoria }}</span>
      </div>

      <div 
        class="attr-card-roll" 
        title="Clique para rolar teste de PRESENÇA (1d20 + modificador)"
        @click="rollD20(calculateModifier(sheet.attributes.presenca), `Teste de PRESENÇA`, 'atributo')"
      >
        <div class="attr-header-row">
          <span class="attr-abbr">PRE</span>
          <svg class="attr-dice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
            <polyline points="12 2 12 22" />
          </svg>
        </div>
        <span class="attr-score">{{ calculateModifier(sheet.attributes.presenca) >= 0 ? `+${calculateModifier(sheet.attributes.presenca)}` : calculateModifier(sheet.attributes.presenca) }}</span>
        <span class="attr-raw">Valor: {{ sheet.attributes.presenca }}</span>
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
          type="button" 
          class="st-roll-pill" 
          :class="{ trained: isSavingThrowTrained('forca') }"
          title="Clique para rolar Salvaguarda de FOR"
          @click="rollSavingThrow('forca', 'FORÇA')"
        >
          <span class="st-dot">{{ isSavingThrowTrained('forca') ? '●' : '○' }}</span>
          <span class="st-pill-attr">FOR</span>
          <span class="st-pill-bonus">{{ getSavingThrowBonus('forca') >= 0 ? `+${getSavingThrowBonus('forca')}` : getSavingThrowBonus('forca') }}</span>
          <svg class="st-dice-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
          </svg>
        </button>

        <button 
          type="button" 
          class="st-roll-pill" 
          :class="{ trained: isSavingThrowTrained('destreza') }"
          title="Clique para rolar Salvaguarda de DES"
          @click="rollSavingThrow('destreza', 'DESTREZA')"
        >
          <span class="st-dot">{{ isSavingThrowTrained('destreza') ? '●' : '○' }}</span>
          <span class="st-pill-attr">DES</span>
          <span class="st-pill-bonus">{{ getSavingThrowBonus('destreza') >= 0 ? `+${getSavingThrowBonus('destreza')}` : getSavingThrowBonus('destreza') }}</span>
          <svg class="st-dice-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
          </svg>
        </button>

        <button 
          type="button" 
          class="st-roll-pill" 
          :class="{ trained: isSavingThrowTrained('constituicao') }"
          title="Clique para rolar Salvaguarda de CON"
          @click="rollSavingThrow('constituicao', 'CONSTITUIÇÃO')"
        >
          <span class="st-dot">{{ isSavingThrowTrained('constituicao') ? '●' : '○' }}</span>
          <span class="st-pill-attr">CON</span>
          <span class="st-pill-bonus">{{ getSavingThrowBonus('constituicao') >= 0 ? `+${getSavingThrowBonus('constituicao')}` : getSavingThrowBonus('constituicao') }}</span>
          <svg class="st-dice-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
          </svg>
        </button>

        <button 
          type="button" 
          class="st-roll-pill" 
          :class="{ trained: isSavingThrowTrained('inteligencia') }"
          title="Clique para rolar Salvaguarda de INT"
          @click="rollSavingThrow('inteligencia', 'INTELIGÊNCIA')"
        >
          <span class="st-dot">{{ isSavingThrowTrained('inteligencia') ? '●' : '○' }}</span>
          <span class="st-pill-attr">INT</span>
          <span class="st-pill-bonus">{{ getSavingThrowBonus('inteligencia') >= 0 ? `+${getSavingThrowBonus('inteligencia')}` : getSavingThrowBonus('inteligencia') }}</span>
          <svg class="st-dice-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
          </svg>
        </button>

        <button 
          type="button" 
          class="st-roll-pill" 
          :class="{ trained: isSavingThrowTrained('sabedoria') }"
          title="Clique para rolar Salvaguarda de SAB"
          @click="rollSavingThrow('sabedoria', 'SABEDORIA')"
        >
          <span class="st-dot">{{ isSavingThrowTrained('sabedoria') ? '●' : '○' }}</span>
          <span class="st-pill-attr">SAB</span>
          <span class="st-pill-bonus">{{ getSavingThrowBonus('sabedoria') >= 0 ? `+${getSavingThrowBonus('sabedoria')}` : getSavingThrowBonus('sabedoria') }}</span>
          <svg class="st-dice-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
          </svg>
        </button>

        <button 
          type="button" 
          class="st-roll-pill" 
          :class="{ trained: isSavingThrowTrained('presenca') }"
          title="Clique para rolar Salvaguarda de PRE"
          @click="rollSavingThrow('presenca', 'PRESENÇA')"
        >
          <span class="st-dot">{{ isSavingThrowTrained('presenca') ? '●' : '○' }}</span>
          <span class="st-pill-attr">PRE</span>
          <span class="st-pill-bonus">{{ getSavingThrowBonus('presenca') >= 0 ? `+${getSavingThrowBonus('presenca')}` : getSavingThrowBonus('presenca') }}</span>
          <svg class="st-dice-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 21 8.5 21 15.5 12 22 3 15.5 3 8.5 12 2" />
          </svg>
        </button>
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
              <span class="sa-badge">Nível {{ aptitudes[apt.key] }} / 5</span>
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
              <span class="qt-cost">{{ tech.peCost }} PE</span>
            </div>
            <p class="qt-desc">{{ tech.description }}</p>
            <div class="qt-actions">
              <button type="button" class="btn-use-tech" @click="useTechnique(tech)">
                Executar (-{{ tech.peCost }} PE)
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
      <!-- Quick Base Attacks Row -->
      <div class="quick-attacks-row">
        <!-- Ataque Desarmado -->
        <div class="quick-attack-card">
          <div class="qa-header">
            <span class="qa-badge">Desarmado</span>
            <h4 class="qa-title">Golpe Desarmado</h4>
          </div>
          <p class="qa-formula">Acerto: 1d20 {{ (calculateModifier(sheet.attributes.forca) + sheet.progression.trainingBonus) >= 0 ? `+ ${calculateModifier(sheet.attributes.forca) + sheet.progression.trainingBonus}` : `- ${Math.abs(calculateModifier(sheet.attributes.forca) + sheet.progression.trainingBonus)}` }} · Dano: 1d4 {{ calculateModifier(sheet.attributes.forca) >= 0 ? `+ ${calculateModifier(sheet.attributes.forca)}` : `- ${Math.abs(calculateModifier(sheet.attributes.forca))}` }} (Impacto)</p>
          <div class="qa-actions">
            <button 
              type="button" 
              class="btn-roll-atk"
              @click="rollAttack(calculateModifier(sheet.attributes.forca) + sheet.progression.trainingBonus, '20/x2', 'Golpe Desarmado')"
            >
              🎲 Rolar Ataque
            </button>
            <button 
              type="button" 
              class="btn-roll-dmg"
              @click="rollDice(`1d4 ${calculateModifier(sheet.attributes.forca) >= 0 ? '+' : '-'} ${Math.abs(calculateModifier(sheet.attributes.forca))}`, 'Dano: Golpe Desarmado (Impacto)')"
            >
              💥 Rolar Dano
            </button>
          </div>
        </div>

        <!-- Ataque com Técnica / Feitiço -->
        <div v-if="!sheet.build.isRestricted" class="quick-attack-card">
          <div class="qa-header">
            <span class="qa-badge curse">Feitiçaria</span>
            <h4 class="qa-title">Ataque de Técnica / Feitiço</h4>
          </div>
          <p class="qa-formula">Acerto: 1d20 {{ (calculateModifier(sheet.attributes.inteligencia) + sheet.progression.trainingBonus) >= 0 ? `+ ${calculateModifier(sheet.attributes.inteligencia) + sheet.progression.trainingBonus}` : `- ${Math.abs(calculateModifier(sheet.attributes.inteligencia) + sheet.progression.trainingBonus)}` }} · CD de Resistência: {{ spellSaveDC }}</p>
          <div class="qa-actions">
            <button 
              type="button" 
              class="btn-roll-atk"
              @click="rollAttack(calculateModifier(sheet.attributes.inteligencia) + sheet.progression.trainingBonus, '20/x2', 'Ataque de Técnica/Feitiço')"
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
              <span>Crítico: <strong>{{ wp.critical || '20/x2' }}</strong></span>
              <span>Alcance: <strong>{{ wp.range || 'Corpo a corpo' }}</strong></span>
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
                {{ wp.damageDice }}
                <template v-if="getWeaponDamageBonus(wp) !== 0">
                  {{ getWeaponDamageBonus(wp) > 0 ? '+' : '-' }} {{ Math.abs(getWeaponDamageBonus(wp)) }}
                </template>
                <span class="sw-dtype">({{ wp.damageType }})</span>
              </span>
            </div>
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
              @click="rollWeaponDamage(wp, false)"
            >
              💥 Rolar Dano
            </button>
            <button 
              type="button" 
              class="btn-wp-crit"
              @click="rollWeaponDamage(wp, true)"
              title="Rola o dobro dos dados de dano no acerto crítico"
            >
              ★ Crítico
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
            <p class="sub-tab-desc">Fórmulas calculadas em tempo real conforme seus níveis de aptidão (AU, CL, BAR, DOM, ER) e atributos.</p>
          </div>
          <button
            type="button"
            class="btn-details"
            @click="showDomainRulesSheet = !showDomainRulesSheet"
          >
            {{ showDomainRulesSheet ? 'Ocultar Regras de Domínio' : 'Regras de Domínios & Barreiras' }}
          </button>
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
              <span v-if="apt.selectedOption" class="sv-apt-choice">{{ apt.selectedOption }}</span>
            </div>

            <div v-if="getSheetAptitudeLiveMetric(apt.aptitudeId)" class="sv-apt-metric">
              {{ getSheetAptitudeLiveMetric(apt.aptitudeId) }}
            </div>

            <p class="ft-desc">{{ apt.summary }}</p>

            <div v-if="getSheetAptitudeAction(apt.aptitudeId)" class="ft-actions">
              <button type="button" class="btn-use-tech" @click="activateAptitude(apt)">
                {{ getSheetAptitudeAction(apt.aptitudeId)?.buttonLabel }}
              </button>
            </div>
          </div>
        </div>

        <div v-else class="empty-note" style="margin-bottom: 1.75rem;">
          Nenhuma aptidão amaldiçoada selecionada. Clique em "Editar Ficha" para escolher aptidões na aba 6.
        </div>
      </div>

      <div class="section-top-row">
        <h2 class="sub-tab-title">Técnicas Amaldiçoadas & Feitiços</h2>
      </div>

      <div v-if="sheet.build.isRestricted" class="restricted-info-box">
        Personagens com <strong>Restrição Celestial</strong> utilizam artes marciais e ferramentas amaldiçoadas alimentadas por <strong>Estamina</strong>.
      </div>

      <div v-else-if="sheet.techniques && sheet.techniques.length > 0" class="full-tech-grid">
        <div v-for="tech in sheet.techniques" :key="tech.id" class="full-tech-card">
          <div class="ft-header">
            <div>
              <span class="ft-name">{{ tech.name }}</span>
              <span class="ft-action-badge">{{ tech.actionType }}</span>
            </div>
            <span class="ft-cost">{{ tech.peCost }} PE</span>
          </div>
          <div class="ft-meta">
            <span>Alcance: {{ tech.range }}</span>
            <span v-if="tech.damageDice">· Dano: <strong>{{ tech.damageDice }}</strong></span>
          </div>
          <p class="ft-desc">{{ tech.description }}</p>
          <div class="ft-actions">
            <button type="button" class="btn-use-tech" @click="useTechnique(tech)">
              Lançar Feitiço (-{{ tech.peCost }} PE)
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
          <p class="sub-tab-desc">Talentos gerais e de origem adquiridos (Livro Básico v1.1b).</p>
        </div>
      </div>

      <div v-if="sheet.talents && sheet.talents.length > 0" class="sheet-talents-grid">
        <div v-for="tal in sheet.talents" :key="tal.instanceId" class="sheet-talent-card">
          <div class="st-view-header">
            <h4 class="st-view-name">{{ tal.name }}</h4>
            <span class="st-view-cat" :class="tal.category">
              {{ tal.category === 'origem' ? 'Origem' : 'Geral' }}
            </span>
          </div>
          <div v-if="tal.selectedOption" class="st-view-choice">
            Escolha: <strong>{{ tal.selectedOption }}</strong>
          </div>
          <p class="st-view-summary">{{ tal.summary }}</p>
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
            <span class="sk-name">{{ sk.name }}</span>
            <span class="sk-training-tag">
              {{ sk.training }} · {{ sk.attribute.toUpperCase() }}
              <template v-if="sk.otherBonus"> · Outros: {{ sk.otherBonus > 0 ? `+${sk.otherBonus}` : sk.otherBonus }}</template>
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
          <span class="sv-inv-sub">Equipamentos gratuitos por missão</span>
        </div>
        <div class="sv-inv-card">
          <span class="sv-inv-lbl">Redução de Dano (RD)</span>
          <span class="sv-inv-val">{{ sheet.status.damageReduction }}</span>
          <span class="sv-inv-sub">Inclui escudos e passivas ativas</span>
        </div>
      </div>

      <div v-if="overloadState.status !== 'normal'" class="sv-overload-warn">
        <strong>{{ overloadState.status === 'excedido' ? 'Limite Máximo Excedido!' : 'Sobrecarga Ativa:' }}</strong>
        Carregando {{ usedSpaces }} de {{ carryLimit }} espaços (-5 Defesa e -4,5m Deslocamento).
      </div>

      <div v-if="equippedEffects.activeDescriptions.length > 0" class="sv-equip-effects">
        <span class="sv-ee-lbl">Equipados:</span>
        <span v-for="(desc, idx) in equippedEffects.activeDescriptions" :key="idx" class="sv-ee-chip">{{ desc }}</span>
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
            <strong>{{ selectedTechModal.peCost }} {{ sheet.build.isRestricted ? 'Estamina' : 'PE' }}</strong>
          </div>
          <div class="prop-badge">
            <span>Alcance:</span>
            <strong>{{ selectedTechModal.range }}</strong>
          </div>
          <div v-if="selectedTechModal.damageDice" class="prop-badge">
            <span>Dano / Dados:</span>
            <strong>{{ selectedTechModal.damageDice }}</strong>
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
            Executar Técnica (-{{ selectedTechModal.peCost }} {{ sheet.build.isRestricted ? 'Estamina' : 'PE' }})
          </button>
          <button type="button" class="btn-cancel" @click="selectedTechModal = null">
            Fechar
          </button>
        </div>
      </div>
    </div>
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
</style>
