export type AttributeName = 'forca' | 'destreza' | 'constituicao' | 'inteligencia' | 'sabedoria' | 'presenca';

export type SkillTraining = 'destreinado' | 'treinado' | 'especialista';

export interface Skill {
  id: string;
  name: string;
  attribute: AttributeName;
  training: SkillTraining;
  requiresTraining?: boolean;
  otherBonus?: number;
}

export interface Technique {
  id: string;
  name: string;
  actionType: 'Padrao' | 'Bonus' | 'Reacao' | 'Ritual' | 'Passiva';
  peCost: number;
  range: string;
  spellLevel?: number; // 1-5 ou 6 (Técnica Máxima)
  targetScope?: 'alvo_unico' | 'area';
  damageDice?: string;
  damageType?: string;
  description: string;
}

export interface Weapon {
  id: string;
  catalogId?: string;
  name: string;
  category: string; // 'Simples' | 'Complexa' | 'Marcial' | 'Amaldiçoada' | 'Desarmado' | 'Fogo'
  attackAttribute: AttributeName; // 'forca' | 'destreza'
  isTrained: boolean;
  attackOtherBonus?: number;
  damageDice: string; // Ex: '1d8', '2d6', '1d4'
  damageType: string; // 'Corte', 'Impacto', 'Perfuração', 'Amaldiçoado'
  damageAttribute?: AttributeName | 'nenhum';
  damageOtherBonus?: number;
  critical: string; // Ex: '20/x2', '19-20/x2'
  range: string; // Ex: 'Corpo a corpo (1,5m)', '9m', '18m'
  properties?: string; // Ex: 'Ágil, Versátil'
  description?: string;
  spaces?: number; // Peso em espaços no inventário
  cost?: number; // Preço / Custo (0 a 4)
  quantity?: number; // Quantidade no inventário (padrão 1)
  equipped?: boolean; // Se está equipada/empunhada
  group?: string;
}

export type InventoryItemCategory =
  | 'uniforme'
  | 'escudo'
  | 'kit'
  | 'acessorio'
  | 'espiritual'
  | 'farmaco'
  | 'mistura'
  | 'talisma'
  | 'outro';

export interface InventoryItem {
  id: string;
  catalogId?: string;
  name: string;
  category: InventoryItemCategory;
  quantity: number;
  spaces: number; // Peso em espaços por unidade
  cost: number; // Preço / Custo (0 a 4)
  equipped?: boolean;
  summary?: string;
  notes?: string;
  defenseBonus?: number;
  rdBonus?: number;
  dexPenalty?: number;
  maxHpBonus?: number;
  cdBonus?: number;
}

export interface SavingThrowConfig {
  trained: boolean;
  otherBonus?: number;
}

export type SavingThrowsMap = {
  [key in AttributeName]: SavingThrowConfig;
};

export interface BindingVow {
  id: string;
  name: string;
  restriction: string;
  benefit: string;
}

export type AptitudeCategoryKey =
  | 'aura'
  | 'controleLeitura'
  | 'barreira'
  | 'dominio'
  | 'energiaReversa';

export interface AptitudeLevels {
  aura: number;
  controleLeitura: number;
  barreira: number;
  dominio: number;
  energiaReversa: number;
}

export const DEFAULT_APTITUDE_LEVELS: AptitudeLevels = {
  aura: 0,
  controleLeitura: 0,
  barreira: 0,
  dominio: 0,
  energiaReversa: 0
};

export type AptitudeAbilityCategory =
  | 'aura'
  | 'controle_leitura'
  | 'dominio'
  | 'barreira'
  | 'energia_reversa'
  | 'especial';

export interface SelectedAptitude {
  instanceId: string;
  aptitudeId: string;
  name: string;
  category: AptitudeAbilityCategory;
  summary: string;
  selectedOption?: string;
  notes?: string;
}

export interface BarrierWallInstance {
  id: string;
  hp: number;
  maxHp: number;
}

export interface AptitudeRuntimeState {
  auraElementalActive?: boolean;
  auraEmbacadaActive?: boolean;
  auraExcessivaActive?: boolean;
  auraImpenetravelActive?: boolean;
  casuloDeEnergiaActive?: boolean;
  auraLaceranteActive?: boolean;
  revestimentoDeDominioActive?: boolean;
  dominioSimplesActive?: boolean;
  dominioSimplesDurability?: number;
  cestaOcaActive?: boolean;
  cestaOcaDurability?: number;
  concentrarAuraCount?: number;
  canalizarPeSpent?: number;
  canalizarEnergiaReversaPerSpent?: number;
  absorcaoElementalElement?: string;
  golpeComAuraArmed?: boolean;
  auraControladaFullNext?: boolean;
  estimuloMuscularSkillPe?: number;
  conscienciaAbsolutaStacks?: number;
  posKokusenCenaActive?: boolean;
  auraAnuladoraUsed?: number;
  auraDeContencaoUsed?: number;
  barreiraWalls?: BarrierWallInstance[];
}

export type SpecializationId =
  | 'lutador'
  | 'especialista_combate'
  | 'especialista_tecnica'
  | 'controlador'
  | 'suporte'
  | 'restringido';

export interface SelectedSpecializationAbility {
  instanceId: string;
  abilityId: string;
  name: string;
  specializationId: SpecializationId;
  minLevel: number;
  description: string;
  selectedOption?: string;
  isReplacedWithTalent?: boolean;
  page?: number;
  notes?: string;
}

export interface SpecializationChoices {
  keyAttribute?: AttributeName;
  maneuvers?: string[];
  combatStyles?: string[];
  postures?: string[];
  foundationChanges?: string[];
  cursedFocus?: string;
  apogeu?: string;
  controllerImprovements?: string[];
  advancedSupports?: string[];
  heavenlyGifts?: string[];
  // Opções específicas de habilidades automatizadas
  dedicatedWeapons?: string[];
  musculosDesenvolvidosActive?: boolean;
  corpoTreinadoUseDes?: boolean;
  corpoSupremoExtraRdType?: string;
  armasEscolhidasGroup?: string;
  guardaEstudadaSave?: AttributeName;
  energiaFocalizadaSave?: AttributeName;
  combatTechAttr?: AttributeName;
  combatTechWeaponNames?: string[];
  dominanciaTechIds?: string[];
  manipulacaoTechIds?: string[];
  fisicoControladoAttr?: 'presenca' | 'sabedoria';
  expandirRepertorioSkill?: string;
  taticasDefensivasElement?: string;
  pinaculoFisicoAttrs?: AttributeName[];
}

export interface SpecRuntimeState {
  // Lutador
  empolgacaoLevel?: number;
  ajusteActive?: boolean;
  trabalhoDePesActive?: boolean;
  trabalhoDePesBonus?: number;
  impactoMistoActive?: boolean;
  ataqueInconsequenteActive?: boolean;
  brutalidadeActive?: boolean;
  brutalidadeExtraTiers?: number;
  brutalidadeSanguinariaStacks?: number;
  armasAbsolutasMode?: 'off' | 'defesa' | 'ataque';
  puxarUmArUsed?: number;

  // Especialista em Combate
  activePostures?: string[];
  devastacaoStacks?: number;
  preparoPoints?: number;
  espiritoDeLutaActive?: boolean;
  espiritoIncansavelActive?: boolean;
  precisaoDefinitivaStacks?: number;
  precisaoDefinitivaMode?: 'acerto' | 'dano';
  arremessosPotentesActive?: boolean;
  ataqueConcentradoActive?: boolean;
  revigorarUsed?: number;

  // Especialista em Técnica
  conjuracaoDefensivaSpellLevel?: number;
  economiaDeEnergiaReserve?: number;
  sobrecarregarPe?: number;
  ciclagemMalditaActive?: boolean;
  combateAmaldicoadoActive?: boolean;
  ateUltimaGotaUsed?: number;

  // Suporte
  versatilidadeSuporteActive?: boolean;
  versatilidadeSuporteUsed?: number;
  suporteEmCombateUsed?: number;
  medicinaInfalivelUsed?: number;
  medicinaInfalivelMaximizeNext?: boolean;
  necessidadeDeContinuarUsed?: number;

  // Restringido
  surtoAdrenalinaActive?: boolean;
  adrenalinaAbsolutaActive?: boolean;
  adrenalinaIntensificadoraActive?: boolean;
  adrenalinaAtletismoBonus?: number;
  adrenalinaAcrobaciaBonus?: number;
  cacadorDeFeiticeirosTiers?: number;
  focoNoInimigoActive?: boolean;
  ataqueFurtivoActive?: boolean;
  corpoDeAcoActive?: boolean;
  aindaDePeUsed?: number;
}

export interface SelectedTalent {
  instanceId: string;
  talentId: string;
  name: string;
  category: 'geral' | 'origem';
  summary: string;
  selectedOption?: string;
  secondaryOption?: string;
  notes?: string;
}

export interface PersonalInfo {
  name: string;
  age?: number | string;
  gender?: string;
  height?: string;
  weight?: string;
  occupation?: string;
  appearance?: string;
  personality?: string;
  history?: string;
  allies?: string;
  avatarUrl?: string;
}

export interface CharacterSheet {
  id: string;
  userId?: string;
  createdAt: string;
  updatedAt: string;
  personal: PersonalInfo;
  progression: {
    level: number; // 1 - 20
    grade: string; // Quarto Grau, Terceiro Grau, Segundo Grau, Primeiro Grau, Grau Especial
    experience: number;
    trainingBonus: number; // +2 a +6 (Bônus de Treinamento oficial)
  };
  build: {
    origin: string;
    specialization: string;
    isRestricted: boolean;
    originTrait: string;
    specializationTrait?: string;
  };
  attributes: {
    forca: number; // Valor bruto (ex: 10 a 20)
    destreza: number;
    constituicao: number;
    inteligencia: number;
    sabedoria: number;
    presenca: number;
  };
  status: {
    currentHp: number;
    maxHp: number;
    tempHp: number;
    currentPe: number; // PE ou Estamina se Restringido
    maxPe: number;
    defense: number;
    movement: number;
    damageReduction: number;
    soulIntegrity: number; // Integridade da Alma = PV Máx
    initiative: number;
    attention: number; // Atenção = 10 + Percepção
  };
  skills: Skill[];
  techniques: Technique[];
  bindingVows: BindingVow[];
  aptitudes?: AptitudeLevels;
  selectedAptitudes?: SelectedAptitude[];
  aptitudeRuntime?: AptitudeRuntimeState;
  specializationAbilities?: SelectedSpecializationAbility[];
  specializationChoices?: SpecializationChoices;
  specRuntime?: SpecRuntimeState;
  talents?: SelectedTalent[];
  savingThrows?: SavingThrowsMap;
  weapons?: Weapon[];
  inventory?: InventoryItem[];
  inventoryCapacityBonus?: number;
}

export const OFFICIAL_APTITUDES: {
  key: AptitudeCategoryKey;
  name: string;
  description: string;
  maxLevel: number;
}[] = [
  {
    key: 'aura',
    name: 'Aura',
    description: 'Manipulação e alteração das propriedades da energia amaldiçoada ao redor do corpo.',
    maxLevel: 5
  },
  {
    key: 'controleLeitura',
    name: 'Controle e Leitura',
    description: 'Eficiência no fluxo bruto de energia, precisão técnica e leitura de rastros e auras.',
    maxLevel: 5
  },
  {
    key: 'barreira',
    name: 'Barreira',
    description: 'Criação de cortinas, estruturas espaciais restritivas, proteção e barreiras defensivas.',
    maxLevel: 5
  },
  {
    key: 'dominio',
    name: 'Domínio',
    description: 'Manifestação do espaço inato, amplificação e Expansão de Domínio.',
    maxLevel: 5
  },
  {
    key: 'energiaReversa',
    name: 'Energia Reversa',
    description: 'Conversão de energia amaldiçoada negativa em positiva para regeneração e cura.',
    maxLevel: 5
  }
];

// 20 Perícias Oficiais (Livro de Regras v2.5.2, p. 284)
export const OFFICIAL_SKILLS: { name: string; attribute: AttributeName; requiresTraining?: boolean }[] = [
  { name: 'Acrobacia', attribute: 'destreza' },
  { name: 'Atletismo', attribute: 'forca' },
  { name: 'Direção', attribute: 'sabedoria' },
  { name: 'Enganação', attribute: 'presenca' },
  { name: 'Feitiçaria', attribute: 'inteligencia', requiresTraining: true },
  { name: 'Furtividade', attribute: 'destreza' },
  { name: 'História', attribute: 'inteligencia' },
  { name: 'Intimidação', attribute: 'presenca' },
  { name: 'Intuição', attribute: 'sabedoria' },
  { name: 'Investigação', attribute: 'inteligencia' },
  { name: 'Medicina', attribute: 'sabedoria', requiresTraining: true },
  { name: 'Ocultismo', attribute: 'sabedoria' },
  { name: 'Ofício (Alquimista)', attribute: 'inteligencia', requiresTraining: true },
  { name: 'Ofício (Artesão)', attribute: 'inteligencia', requiresTraining: true },
  { name: 'Ofício (Canalisador)', attribute: 'inteligencia', requiresTraining: true },
  { name: 'Ofício (Ferreiro)', attribute: 'inteligencia', requiresTraining: true },
  { name: 'Percepção', attribute: 'sabedoria' },
  { name: 'Performance', attribute: 'presenca' },
  { name: 'Persuasão', attribute: 'presenca' },
  { name: 'Prestidigitação', attribute: 'destreza', requiresTraining: true },
  { name: 'Sobrevivência', attribute: 'sabedoria' },
  { name: 'Tecnologia', attribute: 'inteligencia' },
  { name: 'Teologia', attribute: 'inteligencia' }
];

// 7 Origens Oficiais (Capítulo 3)
export const OFFICIAL_ORIGINS = [
  {
    id: 'inato',
    name: 'Inato',
    description: 'Despertou com uma técnica amaldiçoada única e própria gravada em sua alma.',
    trait: 'Domínio Inato: +2 em testes de Feitiçaria e flexibilidade no aprimoramento da técnica inata.'
  },
  {
    id: 'herdado',
    name: 'Herdado',
    description: 'Nascido em um clã nobre de feiticeiros, com técnicas passadas de geração em geração.',
    trait: 'Linhagem Nobre: Acesso ao conhecimento herdado do clã e suporte de ferramentas de família.'
  },
  {
    id: 'derivado',
    name: 'Derivado',
    description: 'Sua energia e técnica derivaram de uma fonte alternativa, como consumo de objeto amaldiçoado ou alteração de alma (como Yuji Itadori ou Junpei).',
    trait: 'Corpo Adaptável: Resistência contra possessão e efeitos que alterem sua integridade de alma.'
  },
  {
    id: 'restringido',
    name: 'Restringido (Restrição Celestial)',
    description: 'Nasceu com zero de energia amaldiçoada em troca de um físico absoluto sobre-humano (como Toji Fushiguro e Maki Zenin).',
    trait: 'Físico Abençoado: Deslocamento +3m (total 12m), Pontos de Estamina no lugar de PE, imune a doenças mundanas e vantagem contra venenos.'
  },
  {
    id: 'feto_hibrido',
    name: 'Feto Amaldiçoado Híbrido',
    description: 'Híbrido entre humano e maldição em estado embrionário desenvolvido, como Choso.',
    trait: 'Herança Maldita & Vigor Maldito: Anatomia especial e capacidade de converter estamina em regeneração.'
  },
  {
    id: 'sem_tecnica',
    name: 'Sem Técnica',
    description: 'Não possui técnica amaldiçoada inata, dedicando-se com maestria extrema ao uso de armas e Domínio Simples (como Kasumi Miwa e Kusakabe).',
    trait: 'Dedicação Extrema: Treinamento adicional em armas marciais e bônus no aprendizado de técnicas de barreira simples.'
  },
  {
    id: 'corpo_mutante',
    name: 'Corpo Amaldiçoado Mutante',
    description: 'Corpo amaldiçoado com consciência própria e múltiplos núcleos que alternam características (como Panda).',
    trait: 'Múltiplos Núcleos: Possui núcleos com focos e propriedades corporais alternáveis.'
  }
];

// 6 Especializações Oficiais (Capítulo 4)
export const OFFICIAL_SPECIALIZATIONS = [
  {
    id: 'lutador',
    name: 'Lutador',
    description: 'Especialista em combate físico, artes marciais e ataques desarmados brutais (como Yuji Itadori, Hakari e Kashimo).',
    hpInitial: 12,
    hpPerLevel: 6,
    pePerLevel: 4,
    trait: 'Corpo Treinado: Dano desarmado aprimorado (inicia em 1d8) e ataque desarmado adicional como ação bônus.'
  },
  {
    id: 'especialista_combate',
    name: 'Especialista em Combate',
    description: 'Mestre em táticas de guerra, armas marciais e ferramentas amaldiçoadas cortantes e de impacto.',
    hpInitial: 12,
    hpPerLevel: 6,
    pePerLevel: 4,
    trait: 'Maestria com Armas: Proficiência com todas as armas marciais e manobras avançadas de combate.'
  },
  {
    id: 'especialista_tecnica',
    name: 'Especialista em Técnica',
    description: 'Focado em desenvolver, refinar e expandir ao máximo a força e o alcance da sua técnica amaldiçoada.',
    hpInitial: 10,
    hpPerLevel: 5,
    pePerLevel: 6,
    trait: 'Refinamento de Técnica: +INT em PE inicial e maior número de aptidões amaldiçoadas e feitiços.'
  },
  {
    id: 'controlador',
    name: 'Controlador',
    description: 'Manipulador do campo de batalha, impondo condições, barreiras, regras e domínio de espaço.',
    hpInitial: 10,
    hpPerLevel: 5,
    pePerLevel: 5,
    trait: 'Controle de Campo: +INT ou PRE em PE inicial e habilidades para ditar a movimentação e alcance dos inimigos.'
  },
  {
    id: 'suporte',
    name: 'Suporte',
    description: 'Auxilia aliados com barreiras, técnicas de amplificação e aplicação de Técnica Reversa para cura.',
    hpInitial: 10,
    hpPerLevel: 5,
    pePerLevel: 5,
    trait: 'Técnica Reversa & Auxílio: +SAB ou PRE em PE inicial e facilidade em estabilizar e regenerar aliados.'
  },
  {
    id: 'restringido',
    name: 'Restringido',
    description: 'Especialização obrigatória e exclusiva da Origem Restringido (Restrição Celestial). Físico sobre-humano e combate com ferramentas.',
    hpInitial: 16,
    hpPerLevel: 7,
    pePerLevel: 0,
    trait: 'Restrito pelos Céus: 0 PE, Pontos de Estamina (4 + 4/nível), soma FOR ou CON na Defesa e Ataque Furtivo.'
  }
];

export const STANDARD_WEAPON_PRESETS: Omit<Weapon, 'id'>[] = [
  {
    name: 'Ataque Desarmado',
    category: 'Desarmado',
    attackAttribute: 'forca',
    isTrained: true,
    damageDice: '1d4',
    damageType: 'Impacto',
    damageAttribute: 'forca',
    critical: '20/x2',
    range: 'Corpo a corpo (1,5m)',
    properties: 'Leve, Condução Básica',
    description: 'Golpes marciais desarmados (socos, chutes e joelhadas) infundidos com energia.'
  },
  {
    name: 'Katana',
    category: 'Marcial',
    attackAttribute: 'destreza',
    isTrained: true,
    damageDice: '1d8',
    damageType: 'Corte',
    damageAttribute: 'destreza',
    critical: '19-20/x2',
    range: 'Corpo a corpo (1,5m)',
    properties: 'Ágil, Versátil (1d10 com duas mãos)',
    description: 'Espada tradicional japonesa afiada e balanceada, ideal para feiticeiros de combate ágil.'
  },
  {
    name: 'Adaga',
    category: 'Simples',
    attackAttribute: 'destreza',
    isTrained: true,
    damageDice: '1d4',
    damageType: 'Perfuração',
    damageAttribute: 'destreza',
    critical: '19-20/x2',
    range: 'Corpo a corpo / Arremesso 6m',
    properties: 'Ágil, Leve, Ocultável',
    description: 'Lâmina curta e leve para golpes rápidos, ataques furtivos e arremessos.'
  },
  {
    name: 'Espada Grande (Montante)',
    category: 'Marcial',
    attackAttribute: 'forca',
    isTrained: true,
    damageDice: '2d6',
    damageType: 'Corte',
    damageAttribute: 'forca',
    critical: '20/x2',
    range: 'Corpo a corpo (1,5m)',
    properties: 'Pesada, Duas Mãos',
    description: 'Espada massiva que requer força considerável para desferir golpes devastadores.'
  },
  {
    name: 'Nunchaku Amaldiçoado',
    category: 'Amaldiçoada',
    attackAttribute: 'destreza',
    isTrained: true,
    damageDice: '1d6',
    damageType: 'Impacto',
    damageAttribute: 'destreza',
    critical: '20/x2',
    range: 'Corpo a corpo (1,5m)',
    properties: 'Ágil, Amaldiçoada Grau 3',
    description: 'Arma articulada que conduz facilmente energia amaldiçoada em impactos sequenciais.'
  },
  {
    name: 'Arco Curto',
    category: 'Simples',
    attackAttribute: 'destreza',
    isTrained: true,
    damageDice: '1d6',
    damageType: 'Perfuração',
    damageAttribute: 'destreza',
    critical: '20/x2',
    range: 'À distância (24m)',
    properties: 'Duas Mãos, Munição',
    description: 'Arma de longo alcance para disparos de flechas amaldiçoadas.'
  },
  {
    name: 'Pistola 9mm',
    category: 'Fogo',
    attackAttribute: 'destreza',
    isTrained: true,
    damageDice: '2d6',
    damageType: 'Balístico',
    damageAttribute: 'nenhum',
    critical: '19-20/x2',
    range: 'À distância (15m)',
    properties: 'Fogo, Leve, Recarga',
    description: 'Arma de fogo portátil utilizada para disparos surpresa ou com projéteis modificados.'
  },
  {
    name: 'Nuvem Flutuante (Playful Cloud)',
    category: 'Amaldiçoada',
    attackAttribute: 'forca',
    isTrained: true,
    attackOtherBonus: 2,
    damageDice: '1d12',
    damageType: 'Impacto Amaldiçoado',
    damageAttribute: 'forca',
    damageOtherBonus: 2,
    critical: '19-20/x2',
    range: 'Corpo a corpo (1,5m)',
    properties: 'Grau Especial, Três Seções, Condução Pura de Força',
    description: 'Ferramenta amaldiçoada de grau especial que multiplica seu poder puramente com base na força física bruta do portador.'
  }
];
