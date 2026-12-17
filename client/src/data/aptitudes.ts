import type {
  AptitudeAbilityCategory,
  AptitudeCategoryKey,
  AptitudeLevels,
  AptitudeRuntimeState,
  AttributeName,
  SavingThrowsMap,
  SelectedAptitude,
  SelectedTalent,
  Skill,
  Technique,
  Weapon
} from '../types/character';
import { calculateModifier } from '../utils/characterCalculations';

export type AptitudeSigla = 'AU' | 'CL' | 'BAR' | 'DOM' | 'ER';

export interface AptitudeAttributeReq {
  opcoes: AttributeName[];
  minimo: number;
}

export interface AptitudeSkillReq {
  opcoes: string[];
}

export interface AptitudePrerequisites {
  nivel_minimo?: number;
  aptidoes?: string[];
  niveis_aptidao?: Partial<Record<AptitudeSigla, number>>;
  atributos?: AptitudeAttributeReq[];
  pericias_treinadas?: AptitudeSkillReq[];
  pericias_mestre?: string[];
  outros?: string[];
}

export interface AptitudeDefinition {
  id: string;
  nome: string;
  categoria: AptitudeAbilityCategory;
  prerequisitos: AptitudePrerequisites;
  resumo: string;
  acao?: string;
  custo_pe?: number | string;
  custo_pe_adicional?: number;
  custo?: string;
  alcance_m?: number | string;
  formula?: string;
  dano_por_ponto?: string;
  duracao_rodadas?: string;
  exaustao_tecnica_rodadas?: number;
  recarga_rodadas?: string;
  bonus?: Array<{ alvo: string; valor: string }>;
  recursos?: Array<{ usos: string; recarga: string }>;
  efeitos?: Array<{ nome: string; resumo: string }>;
  estimulos?: Array<{ gatilho: string; efeito: string }>;
  melhorias?: string[];
}

export const APTITUDE_SIGLAS: Array<{
  sigla: AptitudeSigla;
  key: AptitudeCategoryKey;
  nome: string;
  resumo: string;
}> = [
  {
    sigla: 'AU',
    key: 'aura',
    nome: 'Aura',
    resumo: 'Compreensão da própria energia amaldiçoada; quanto mais refinada, mais refinada a aura.'
  },
  {
    sigla: 'CL',
    key: 'controleLeitura',
    nome: 'Controle e Leitura',
    resumo: 'Capacidade de liberar e controlar a energia e de ler fluxos e auras.'
  },
  {
    sigla: 'BAR',
    key: 'barreira',
    nome: 'Barreira',
    resumo: 'Uso e qualidade das técnicas de barreira.'
  },
  {
    sigla: 'DOM',
    key: 'dominio',
    nome: 'Domínio',
    resumo: 'Técnicas de domínio, de usos simples à expansão de domínio.'
  },
  {
    sigla: 'ER',
    key: 'energiaReversa',
    nome: 'Energia Reversa',
    resumo: 'Proficiência no uso da energia reversa, capaz de restaurar o corpo.'
  }
];

export const APTITUDE_KEY_BY_SIGLA: Record<AptitudeSigla, AptitudeCategoryKey> = {
  AU: 'aura',
  CL: 'controleLeitura',
  BAR: 'barreira',
  DOM: 'dominio',
  ER: 'energiaReversa'
};

export const APTITUDE_SIGLA_BY_KEY: Record<AptitudeCategoryKey, AptitudeSigla> = {
  aura: 'AU',
  controleLeitura: 'CL',
  barreira: 'BAR',
  dominio: 'DOM',
  energiaReversa: 'ER'
};

export const APTITUDE_POINTS_BY_LEVEL: Record<number, number> = {
  2: 1,
  4: 1,
  6: 1,
  8: 1,
  10: 2,
  12: 1,
  14: 1,
  16: 1,
  18: 1,
  20: 2
};

export function calculateEarnedAptitudePoints(
  level: number,
  selectedTalents: SelectedTalent[] = []
): {
  fromLevel: number;
  fromTalents: number;
  total: number;
} {
  const lvl = Math.max(1, Math.min(20, Math.floor(Number(level) || 1)));
  let fromLevel = 0;
  for (let i = 2; i <= lvl; i++) {
    fromLevel += APTITUDE_POINTS_BY_LEVEL[i] || 0;
  }

  let fromTalents = 0;
  for (const t of selectedTalents) {
    if (t.talentId === 'aptidao-desenvolvida') fromTalents += 1;
    else if (t.talentId === 'estudo-amaldicoado') fromTalents += 2;
  }

  return {
    fromLevel,
    fromTalents,
    total: fromLevel + fromTalents
  };
}

export const APTITUDE_CATEGORY_LABELS: Record<AptitudeAbilityCategory, string> = {
  aura: 'Aura',
  controle_leitura: 'Controle e Leitura',
  dominio: 'Domínio',
  barreira: 'Barreira',
  energia_reversa: 'Energia Reversa',
  especial: 'Especial'
};

export const APTITUDE_ACTION_LABELS: Record<string, string> = {
  livre: 'Ação Livre',
  livre_para_desabilitar: 'Livre p/ desabilitar',
  bonus: 'Ação Bônus',
  reacao: 'Reação',
  comum: 'Ação Comum',
  movimento: 'Ação de Movimento',
  bonus_ou_reacao: 'Bônus ou Reação',
  reacao_ou_bonus: 'Reação ou Bônus',
  livre_ou_reacao: 'Livre ou Reação'
};

export const ELEMENTAL_DAMAGE_TYPES: string[] = [
  'Queimante (Fogo)',
  'Congelante (Gelo)',
  'Choque (Relâmpago)',
  'Ácido',
  'Necrótico',
  'Sônico'
];

export const TECHNIQUE_DAMAGE_TYPES: string[] = [
  'Energético',
  'Amaldiçoado',
  ...ELEMENTAL_DAMAGE_TYPES,
  'Corte',
  'Impacto',
  'Perfuração',
  'Na Alma'
];

export const APTITUDE_CHOICE_OPTIONS: Record<string, string[]> = {
  'afinidade-ampliada': [...ELEMENTAL_DAMAGE_TYPES],
  'aura-elemental': [...ELEMENTAL_DAMAGE_TYPES]
};

export function normalizeElementType(raw?: string): string | null {
  if (!raw) return null;
  const s = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (!s) return null;
  if (s.includes('queimante') || s.includes('fogo') || s.includes('igneo') || s.includes('chama')) return 'queimante';
  if (s.includes('congelante') || s.includes('gelo') || s.includes('frio')) return 'congelante';
  if (s.includes('choque') || s.includes('relampago') || s.includes('eletrico') || s.includes('raio')) return 'choque';
  if (s.includes('acido')) return 'acido';
  if (s.includes('necrotico') || s.includes('necro')) return 'necrotico';
  if (s.includes('sonico') || s.includes('som') || s.includes('trovejante')) return 'sonico';
  return null;
}

export function elementsMatch(a?: string, b?: string): boolean {
  const na = normalizeElementType(a);
  const nb = normalizeElementType(b);
  return !!na && !!nb && na === nb;
}

export const PASSIVE_AURA_APTITUDE_IDS = new Set<string>([
  'afinidade-ampliada',
  'aura-chamativa',
  'aura-controlada',
  'aura-de-contencao',
  'aura-do-bastiao',
  'aura-elemental',
  'aura-elemental-reforcada',
  'aura-inofensiva',
  'aura-macabra',
  'aura-macica',
  'aura-movedica',
  'aura-reforcada'
]);

export const OFFICIAL_APTITUDE_ABILITIES: AptitudeDefinition[] = [
  // AURA (27)
  {
    id: 'afinidade-ampliada',
    nome: 'Afinidade Ampliada',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Escolhe um tipo de dano elemental; sempre que infligir esse tipo, causa dano adicional igual a 1 + AU.',
    bonus: [{ alvo: 'dano_elemental_escolhido', valor: '1 + AU' }]
  },
  {
    id: 'aura-anuladora',
    nome: 'Aura Anuladora',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Um número de vezes igual ao bônus de treinamento, ao sofrer uma condição, paga PE para ignorá-la (Fraca: 2 PE, Média: 4 PE, Forte: 6 PE, Extrema: 10 PE). Não anula manobras e efeitos físicos (Agarrar, Ferimentos Complexos). Recupera os usos em descanso longo.',
    recursos: [{ usos: 'bonus de treinamento', recarga: 'descanso longo' }]
  },
  {
    id: 'aura-chamativa',
    nome: 'Aura Chamativa',
    categoria: 'aura',
    prerequisitos: { nivel_minimo: 6, atributos: [{ opcoes: ['presenca'], minimo: 18 }] },
    resumo: 'Criatura não aliada que começa o turno a até 4,5 m faz TR de Vontade (atributo principal da técnica); em falha fica enfeitiçada e pode repetir no próximo turno. Cada falha dá +2 para resistir até o fim da cena.',
    alcance_m: 4.5
  },
  {
    id: 'aura-controlada',
    nome: 'Aura Controlada',
    categoria: 'aura',
    prerequisitos: {
      pericias_treinadas: [{ opcoes: ['Furtividade'] }],
      atributos: [{ opcoes: ['destreza'], minimo: 16 }]
    },
    resumo: 'Soma metade de AU em Furtividade. Ao rolar Furtividade, pode gastar 1 PE para somar AU completo.',
    custo_pe: 1,
    bonus: [{ alvo: 'pericia:furtividade', valor: 'AU / 2' }]
  },
  {
    id: 'aura-de-contencao',
    nome: 'Aura de Contenção',
    categoria: 'aura',
    prerequisitos: { atributos: [{ opcoes: ['forca', 'constituicao'], minimo: 16 }] },
    resumo: 'Soma metade de AU em Atletismo ao agarrar e ao evitar que escapem. Um número de vezes por cena igual à metade de AU, gasta 1 PE para vantagem em agarrar ou impor desvantagem a quem tenta escapar.',
    custo_pe: 1
  },
  {
    id: 'aura-do-bastiao',
    nome: 'Aura do Bastião',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Aliados a até 4,5 m recebem bônus na Defesa igual a AU.',
    alcance_m: 4.5,
    bonus: [{ alvo: 'defesa_aliados', valor: 'AU' }]
  },
  {
    id: 'aura-do-comandante',
    nome: 'Aura do Comandante',
    categoria: 'aura',
    prerequisitos: { nivel_minimo: 8, atributos: [{ opcoes: ['presenca'], minimo: 16 }] },
    resumo: 'Ação Bônus: aliados a até 4,5 m recebem 1 + metade de AU em rolagens de dano e testes de perícia em combate. Custa 2 PE por turno para manter.',
    acao: 'bonus',
    custo_pe: 2,
    alcance_m: 4.5,
    bonus: [{ alvo: 'dano_e_pericias_aliados', valor: '1 + AU / 2' }]
  },
  {
    id: 'aura-do-comandante-evoluida',
    nome: 'Aura do Comandante Evoluída',
    categoria: 'aura',
    prerequisitos: { nivel_minimo: 12, aptidoes: ['aura-do-comandante'] },
    resumo: 'Aura do Comandante pode somar AU total em vez de 1 + metade, e concede +2 em ataques e TRs; o custo para manter sobe de 2 para 4 PE.',
    acao: 'bonus',
    custo_pe: 4
  },
  {
    id: 'aura-drenadora',
    nome: 'Aura Drenadora',
    categoria: 'aura',
    prerequisitos: { nivel_minimo: 6, niveis_aptidao: { AU: 2 } },
    resumo: 'Ao matar um inimigo, ganha PV temporários iguais a Xd8 + mod. de Constituição (X = AU). Podem acumular.',
    formula: 'pv_temp = AU d8 + mod_constituicao'
  },
  {
    id: 'aura-elemental',
    nome: 'Aura Elemental',
    categoria: 'aura',
    prerequisitos: { nivel_minimo: 6 },
    resumo: 'Escolhe um tipo de dano elemental como o novo tipo dos ataques não amaldiçoados e causa dano adicional desse tipo (AU 1: 1d4, AU 2: 1d6, AU 3: 1d8, AU 5: 1d10). Pode desabilitar como ação livre.',
    acao: 'livre_para_desabilitar'
  },
  {
    id: 'aura-elemental-reforcada',
    nome: 'Aura Elemental Reforçada',
    categoria: 'aura',
    prerequisitos: { aptidoes: ['aura-elemental', 'aura-reforcada'] },
    resumo: 'RD ao tipo de dano da aura elemental igual à redução de Aura Reforçada somada a AU.',
    bonus: [{ alvo: 'rd_tipo_aura_elemental', valor: 'reducao_aura_reforcada + AU' }]
  },
  {
    id: 'absorcao-elemental',
    nome: 'Absorção Elemental',
    categoria: 'aura',
    prerequisitos: { aptidoes: ['aura-elemental'] },
    resumo: 'Ao receber dano elemental, usa a reação para absorver parte dele (sem reduzir o dano) e na próxima vez que atacar soma Xd6 do mesmo tipo (X = AU). Não é cumulativa; AU 3 passa a d8 e AU 5 a d10.',
    acao: 'reacao'
  },
  {
    id: 'aura-embacada',
    nome: 'Aura Embaçada',
    categoria: 'aura',
    prerequisitos: { nivel_minimo: 6 },
    resumo: 'Ação bônus, 2 PE: ataques corpo a corpo ou à distância contra você têm 20% de chance de falhar (1 ou 2 em 1d10). Custa 2 PE por rodada para manter.',
    acao: 'bonus',
    custo_pe: 2
  },
  {
    id: 'aura-inofensiva',
    nome: 'Aura Inofensiva',
    categoria: 'aura',
    prerequisitos: { atributos: [{ opcoes: ['presenca'], minimo: 16 }] },
    resumo: 'Ao iniciar combate, faz teste de Feitiçaria contra a Atenção de todos os inimigos que poderiam detectar sua energia; fica automaticamente escondido (regras de Furtividade, p.297) de quem for superado.'
  },
  {
    id: 'casulo-de-energia',
    nome: 'Casulo de Energia',
    categoria: 'aura',
    prerequisitos: { nivel_minimo: 16, aptidoes: ['aura-impenetravel'], niveis_aptidao: { AU: 5 } },
    resumo: 'Ação Comum, 6 PE: forma um casulo por 1 rodada. Imunidade a dano cortante, perfurante e de impacto de fontes mundanas; contra técnicas, RD adicional igual ao dobro de AU.',
    acao: 'comum',
    custo_pe: 6
  },
  {
    id: 'aura-excessiva',
    nome: 'Aura Excessiva',
    categoria: 'aura',
    prerequisitos: {
      nivel_minimo: 8,
      aptidoes: ['aura-reforcada'],
      atributos: [{ opcoes: ['constituicao'], minimo: 16 }]
    },
    resumo: 'No começo da rodada, pode pagar 2 PE para ter RD contra todos os tipos de dano, exceto na alma, igual ao valor de redução de Aura Reforçada.',
    custo_pe: 2
  },
  {
    id: 'concentrar-aura',
    nome: 'Concentrar Aura',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Ação livre: desabilita aptidões de aura passivas por 1 rodada (até 1 + AU). Para cada uma desabilitada, após acertar ataque desarmado ou com arma, o alvo recebe 1d8 de dano energético. Não vale para Feitiços.',
    acao: 'livre'
  },
  {
    id: 'enganacao-projetada',
    nome: 'Enganação Projetada',
    categoria: 'aura',
    prerequisitos: {
      nivel_minimo: 4,
      pericias_treinadas: [{ opcoes: ['Enganação'] }],
      atributos: [{ opcoes: ['destreza'], minimo: 18 }]
    },
    resumo: 'Ao atacar, o alvo faz TR de Astúcia (atributo principal da técnica); em falha, você tem vantagem no ataque. Cada ataque após o primeiro no turno custa 1 PE.',
    custo_pe: 1
  },
  {
    id: 'golpe-com-aura',
    nome: 'Golpe com Aura',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Gasta 1 PE para imbuir um golpe com aptidão de aura que force TR: o alvo faz o TR se o ataque acertar e a CD aumenta em AU. Se a aptidão causa dano, é considerado dano após o ataque. Não vale para Feitiços.',
    custo_pe: 1,
    bonus: [{ alvo: 'cd_aptidao_aura_imbuida', valor: 'AU' }]
  },
  {
    id: 'transferencia-de-aura',
    nome: 'Transferência de Aura',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Ação bônus, 2 PE: transfere uma aptidão de aura específica a uma criatura a até 9 m por 1 rodada. Manter por mais rodadas custa 1 PE por rodada adicional.',
    acao: 'bonus',
    custo_pe: 2,
    alcance_m: 9
  },
  {
    id: 'aura-lacerante',
    nome: 'Aura Lacerante',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Ação livre, ativa por 1 rodada: criatura que inicia o turno a até 3 m faz TR de Fortitude (atributo principal da técnica); em falha sofre Xd6 + mod. do atributo principal de dano energético (X = AU; AU 3 usa d8; AU 5 usa d10).',
    acao: 'livre',
    alcance_m: 3
  },
  {
    id: 'aura-macabra',
    nome: 'Aura Macabra',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Criatura agressiva que começa o turno a até 1,5 m faz TR de Vontade (atributo principal da técnica); em falha fica Abalada (repete no próximo turno). Ação livre, 1 PE: o alcance vai a 4,5 m por 1 rodada. A partir de AU 3, inflige Amedrontado em vez de Abalado.',
    acao: 'livre',
    alcance_m: 1.5,
    custo_pe: 1
  },
  {
    id: 'aura-macica',
    nome: 'Aura Maciça',
    categoria: 'aura',
    prerequisitos: { atributos: [{ opcoes: ['constituicao'], minimo: 16 }] },
    resumo: 'Defesa aumenta em valor igual a AU.',
    bonus: [{ alvo: 'defesa', valor: 'AU' }]
  },
  {
    id: 'aura-movedica',
    nome: 'Aura Movediça',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Quadrados adjacentes viram terreno difícil; o raio cresce com AU (AU 1: 1,5m, AU 2: 3m, AU 4: 4,5m, AU 5: 6m). Não pode ser aumentada por Expandir Aura.'
  },
  {
    id: 'aura-redirecionadora',
    nome: 'Aura Redirecionadora',
    categoria: 'aura',
    prerequisitos: { atributos: [{ opcoes: ['destreza'], minimo: 16 }] },
    resumo: 'Gasta 2 PE para imbuir projétil ou arma de arremesso antes do ataque; se errar, rola outra vez contra criatura a até 6 m do primeiro alvo, com bônus no acerto de 1 + metade de AU.',
    custo_pe: 2
  },
  {
    id: 'aura-reforcada',
    nome: 'Aura Reforçada',
    categoria: 'aura',
    prerequisitos: {},
    resumo: 'Redução contra danos físicos (cortante, perfurante e impacto) igual ao dobro de AU.',
    bonus: [{ alvo: 'rd_fisico', valor: '2 x AU' }]
  },
  {
    id: 'aura-impenetravel',
    nome: 'Aura Impenetrável',
    categoria: 'aura',
    prerequisitos: { nivel_minimo: 10, aptidoes: ['aura-reforcada'], niveis_aptidao: { AU: 3 } },
    resumo: 'Ação Bônus, 3 PE: aura impenetrável por 1 rodada, com resistência a dano cortante, perfurante e de impacto.',
    acao: 'bonus',
    custo_pe: 3
  },

  // CONTROLE E LEITURA (17)
  {
    id: 'canalizar-em-golpe',
    nome: 'Canalizar em Golpe',
    categoria: 'controle_leitura',
    prerequisitos: {},
    resumo: 'Ação de Movimento: gasta PE (até CL) e o próximo ataque causa 1d6 adicional por ponto gasto. Vale para um ataque, não funciona em Feitiços e errar não consome o uso.',
    acao: 'movimento',
    dano_por_ponto: '1d6'
  },
  {
    id: 'canalizacao-avancada',
    nome: 'Canalização Avançada',
    categoria: 'controle_leitura',
    prerequisitos: { nivel_minimo: 8, aptidoes: ['canalizar-em-golpe'], niveis_aptidao: { CL: 2 } },
    resumo: 'Canalizar em Golpe também pode ser feito como reação ao atacar, e o bônus passa de 1d6 para 1d8 por ponto.',
    acao: 'reacao',
    dano_por_ponto: '1d8'
  },
  {
    id: 'canalizacao-maxima',
    nome: 'Canalização Máxima',
    categoria: 'controle_leitura',
    prerequisitos: { nivel_minimo: 16, aptidoes: ['canalizacao-avancada'], niveis_aptidao: { CL: 4 } },
    resumo: 'Pode gastar 1 PE adicional ao Canalizar em Golpe; o bônus por ponto sobe de 1d8 para 1d10 e soma AU ao total de dano da aptidão.',
    dano_por_ponto: '1d10'
  },
  {
    id: 'cobrir-se',
    nome: 'Cobrir-se',
    categoria: 'controle_leitura',
    prerequisitos: {},
    resumo: 'Reação ao receber dano: gasta PE igual a 2 + o dobro de CL e recebe 4 PV temporários por ponto gasto. Os PV são avulsos às outras fontes e duram até o fim do turno da criatura contra a qual usou a reação.',
    acao: 'reacao',
    formula: 'custo_pe = 2 + 2 x CL; pv_temp = 4 por PE gasto'
  },
  {
    id: 'cobertura-avancada',
    nome: 'Cobertura Avançada',
    categoria: 'controle_leitura',
    prerequisitos: { nivel_minimo: 10, aptidoes: ['cobrir-se'], niveis_aptidao: { CL: 2 } },
    resumo: 'Ao usar Cobrir-se, cada ponto gasto passa a conceder 8 PV temporários.',
    formula: 'pv_temp = 8 por PE gasto'
  },
  {
    id: 'estimulo-muscular',
    nome: 'Estímulo Muscular',
    categoria: 'controle_leitura',
    prerequisitos: {},
    resumo: 'Em ação de movimento (+deslocamento/2 por 1 PE), teste de perícia (até CL PE para +1/PE), empurrar/arremessar (+CL × 1,5m por 2 PE) ou Pular (dobra distância por 1 PE). Cada estímulo 1x/rodada.',
    estimulos: [
      { gatilho: 'Ação de movimento', efeito: 'Gasta 1 PE para aumentar a distância em metade do deslocamento' },
      { gatilho: 'Teste de perícia (comum ou oposto)', efeito: 'Gasta até CL PE e recebe +1 por PE até o início do próximo turno' },
      { gatilho: 'Empurrar ou arremessar objeto', efeito: 'Gasta 2 PE para aumentar a distância em CL × 1,5 m' },
      { gatilho: 'Ação de Pular', efeito: 'Gasta 1 PE para dobrar a distância' }
    ]
  },
  {
    id: 'estimulo-muscular-avancado',
    nome: 'Estímulo Muscular Avançado',
    categoria: 'controle_leitura',
    prerequisitos: { nivel_minimo: 4, aptidoes: ['estimulo-muscular'], niveis_aptidao: { CL: 3 } },
    resumo: 'Cada estímulo pode ser usado duas vezes por rodada, com melhorias: Movimento (2 PE = +deslocamento total), Teste (+2 por PE), Empurrar/arremessar (+CL × 3m).',
    melhorias: [
      'Movimento: pode gastar 2 PE (em vez de 1) para aumentar a distância em valor igual ao deslocamento total.',
      'Teste: cada PE gasto soma +2.',
      'Empurrar ou arremessar: a distância aumenta em CL × 3 m.'
    ]
  },
  {
    id: 'expandir-aura',
    nome: 'Expandir Aura',
    categoria: 'controle_leitura',
    prerequisitos: { nivel_minimo: 6 },
    resumo: 'Ação livre no seu turno, 2 PE: dobra o alcance de todas as aptidões de aura passivas por 1 rodada. Manter custa 1 PE por rodada adicional.',
    acao: 'livre',
    custo_pe: 2
  },
  {
    id: 'leitura-de-aura',
    nome: 'Leitura de Aura',
    categoria: 'controle_leitura',
    prerequisitos: {},
    resumo: 'Ao ver criatura com aura amaldiçoada, rola Feitiçaria contra a CD Amaldiçoada dela; em sucesso descobre as propriedades passivas e ativas da aura.'
  },
  {
    id: 'leitura-rapida-de-energia',
    nome: 'Leitura Rápida de Energia',
    categoria: 'controle_leitura',
    prerequisitos: {},
    resumo: 'Ação de Movimento: teste de Percepção contra a CD Amaldiçoada de uma criatura, com bônus igual a CL. Em sucesso, não sofre desvantagem ou prejuízos para acertá-la por causa de aura e ignora aumentos de Defesa de auras até o fim da cena.',
    acao: 'movimento'
  },
  {
    id: 'projetar-energia',
    nome: 'Projetar Energia',
    categoria: 'controle_leitura',
    prerequisitos: {},
    resumo: 'Gasta 1 + CL PE (máximo) para criar um projétil disparado com ação comum. Cada ponto causa 1d10 de dano energético, somando o mod. do maior atributo no total. Alcance de 9 m + 1,5 m × bônus de treinamento. Pode ser ataque amaldiçoado (sem crítico) ou TR de Reflexos (maior atributo) que anula o dano em sucesso.',
    acao: 'comum',
    dano_por_ponto: '1d10',
    alcance_m: '9 + 1,5 x bonus_treinamento'
  },
  {
    id: 'projecao-avancada',
    nome: 'Projeção Avançada',
    categoria: 'controle_leitura',
    prerequisitos: { nivel_minimo: 8, aptidoes: ['projetar-energia'], niveis_aptidao: { CL: 2 } },
    resumo: 'Dano por ponto sobe para 2d8 e soma o dobro do modificador. Como ataque, +2 para acertar; com TR, a CD aumenta em 2.',
    acao: 'comum',
    dano_por_ponto: '2d8'
  },
  {
    id: 'projecao-maxima',
    nome: 'Projeção Máxima',
    categoria: 'controle_leitura',
    prerequisitos: { nivel_minimo: 16, aptidoes: ['projecao-avancada'], niveis_aptidao: { CL: 4 } },
    resumo: 'Dano por ponto sobe para 3d8; o bônus para acertar vira +6 e o aumento da CD vira +4; com TR, o dano é reduzido à metade em vez de anulado em sucesso.',
    acao: 'comum',
    dano_por_ponto: '3d8'
  },
  {
    id: 'projecao-dividida',
    nome: 'Projeção Dividida',
    categoria: 'controle_leitura',
    prerequisitos: { nivel_minimo: 12, aptidoes: ['projecao-avancada'], niveis_aptidao: { CL: 3 } },
    resumo: 'Ao disparar, paga até metade da energia gasta para duplicar o projétil como parte da mesma ação, contra criatura a até 4,5 m do alvo original. O dano é equivalente à energia gasta nele, e a duplicata sempre usa o método de TR.'
  },
  {
    id: 'punho-divergente',
    nome: 'Punho Divergente',
    categoria: 'controle_leitura',
    prerequisitos: {},
    resumo: 'Ao acertar ataque desarmado, pode causar metade do dano e guardar a outra metade para o turno seguinte. O alvo faz TR de Fortitude (maior atributo físico); em falha, a segunda metade é causada como se tivesse vulnerabilidade. A CD sobe 1 a cada 5 pontos de dano da primeira metade. Não pode ser usado em raio negro.'
  },
  {
    id: 'emocao-da-petala-decadente',
    nome: 'Emoção da Pétala Decadente',
    categoria: 'controle_leitura',
    prerequisitos: {
      nivel_minimo: 5,
      aptidoes: ['cobrir-se'],
      niveis_aptidao: { CL: 3 },
      outros: ['Aprender de um dos Três Grandes Clãs (Zenin, Gojo ou Kamo)']
    },
    resumo: 'Reação a expansão de domínio ou ação bônus; é efeito de Concentração. Ao receber acerto garantido físico de uma expansão, gasta PE igual ao nível de DOM de quem expandiu para anulá-lo. Ofensivamente: quando criatura entra no alcance corpo a corpo ou começa o turno nele, ação livre, 5 PE, ataque corpo a corpo com sucesso garantido.',
    acao: 'reacao_ou_bonus',
    custo_pe: 5
  },
  {
    id: 'rastreio-avancado',
    nome: 'Rastreio Avançado',
    categoria: 'controle_leitura',
    prerequisitos: {},
    resumo: 'Em cena com energia amaldiçoada usada ou deixada, detecta vestígios na hora; se conhece a origem, descobre quem foi. Se não, teste de Investigação ou Percepção contra a CD Amaldiçoada de quem originou; em sucesso percebe características da energia e pode seguir o rastro.'
  },

  // DOMÍNIO (6)
  {
    id: 'revestimento-de-dominio',
    nome: 'Revestimento de Domínio',
    categoria: 'dominio',
    prerequisitos: { nivel_minimo: 10, niveis_aptidao: { CL: 3, DOM: 1 } },
    resumo: 'Ação Bônus ou reação ao ser alvo de Feitiço, 5 PE (mais 5 PE no início do turno para sustentar): reduz o dano de técnicas ofensivas em valor igual ao nível de personagem; técnica de nível ≤ metade de DOM (arredondado p/ cima) é anulada. Seus golpes anulam efeitos de Feitiço compatíveis. Não pode usar nem sofrer Feitiços enquanto ativo.',
    acao: 'bonus_ou_reacao',
    custo_pe: 5
  },
  {
    id: 'anular-tecnica',
    nome: 'Anular Técnica',
    categoria: 'dominio',
    prerequisitos: { nivel_minimo: 8, aptidoes: ['dominio-simples'], niveis_aptidao: { DOM: 3 } },
    resumo: 'Reação ao ser alvo de Feitiço de nível a que tenha acesso: gasta PE igual ao usado na conjuração e faz teste de Feitiçaria contra a Feitiçaria de quem usou. Se anular um Feitiço em área, ninguém sofre o efeito. Usos por descanso longo iguais a DOM.',
    acao: 'reacao',
    recursos: [{ usos: 'DOM', recarga: 'descanso longo' }]
  },
  {
    id: 'expansao-de-dominio-incompleta',
    nome: 'Expansão de Domínio Incompleta',
    categoria: 'dominio',
    prerequisitos: { nivel_minimo: 8, niveis_aptidao: { DOM: 1 } },
    resumo: 'Ação comum, duas mãos livres, 15 PE: expande o domínio incompleto em área de 4,5 m × bônus de treinamento, adaptada ao ambiente. Efeitos montados pelo Guia de Criação de Expansões de Domínio. Dura 1 + DOM rodadas. Exaustão de técnica: 1 rodada.',
    acao: 'comum',
    custo_pe: 15,
    duracao_rodadas: '1 + DOM',
    exaustao_tecnica_rodadas: 1
  },
  {
    id: 'expansao-de-dominio-completa',
    nome: 'Expansão de Domínio Completa',
    categoria: 'dominio',
    prerequisitos: {
      nivel_minimo: 10,
      aptidoes: ['tecnicas-de-barreira', 'expansao-de-dominio-incompleta'],
      niveis_aptidao: { BAR: 3, DOM: 3 }
    },
    resumo: 'Ação comum, duas mãos livres, 20 PE: expande domínio completo em área esférica de 9 m, prendendo os alvos. Dura 3 + DOM rodadas. Exaustão de técnica: 2 rodadas.',
    acao: 'comum',
    custo_pe: 20,
    duracao_rodadas: '3 + DOM',
    exaustao_tecnica_rodadas: 2
  },
  {
    id: 'acerto-garantido',
    nome: 'Acerto Garantido',
    categoria: 'dominio',
    prerequisitos: {
      nivel_minimo: 14,
      aptidoes: ['expansao-de-dominio-completa'],
      pericias_treinadas: [{ opcoes: ['Feitiçaria'] }],
      niveis_aptidao: { BAR: 4, DOM: 4 }
    },
    resumo: 'Adiciona o efeito Acerto Garantido à expansão (não conta para o máximo de efeitos). Em expansão completa, aumenta o custo em 5 PE. Exaustão de técnica: 4 rodadas.',
    custo_pe_adicional: 5,
    exaustao_tecnica_rodadas: 4
  },
  {
    id: 'expansao-de-dominio-sem-barreiras',
    nome: 'Expansão de Domínio sem Barreiras',
    categoria: 'dominio',
    prerequisitos: {
      nivel_minimo: 20,
      aptidoes: ['acerto-garantido'],
      pericias_mestre: ['Feitiçaria'],
      niveis_aptidao: { BAR: 5, DOM: 5 }
    },
    resumo: 'Mesmos efeitos e custo de uma expansão completa com acerto garantido, mas sem levantar barreiras; o alcance do acerto garantido é superior e pode superar barreiras de outras expansões. Exaustão de técnica: 5 rodadas.',
    exaustao_tecnica_rodadas: 5
  },

  // BARREIRA (5)
  {
    id: 'tecnicas-de-barreira',
    nome: 'Técnicas de Barreira',
    categoria: 'barreira',
    prerequisitos: { niveis_aptidao: { BAR: 1 } },
    resumo: 'Ação Comum: cria até 6 paredes ao redor (1 PE cada), cada uma com 1,5 m e vida igual a 5 + BAR × metade do nível de personagem. Manipular/mover usa outra ação comum.',
    acao: 'comum',
    custo_pe: '1 por parede',
    formula: 'pv_parede = 5 + BAR x (nivel / 2)'
  },
  {
    id: 'paredes-resistentes',
    nome: 'Paredes Resistentes',
    categoria: 'barreira',
    prerequisitos: { nivel_minimo: 4, aptidoes: ['tecnicas-de-barreira'], niveis_aptidao: { BAR: 2 } },
    resumo: 'Os pontos de vida de cada parede passam a ser 10 + BAR × nível de personagem.',
    formula: 'pv_parede = 10 + BAR x nivel'
  },
  {
    id: 'barreira-rapida',
    nome: 'Barreira Rápida',
    categoria: 'barreira',
    prerequisitos: { nivel_minimo: 6, aptidoes: ['tecnicas-de-barreira'], niveis_aptidao: { BAR: 3 } },
    resumo: 'Erguer ou manipular barreiras vira ação bônus.',
    acao: 'bonus'
  },
  {
    id: 'cesta-oca-de-vime',
    nome: 'Cesta Oca de Vime',
    categoria: 'barreira',
    prerequisitos: {
      nivel_minimo: 5,
      niveis_aptidao: { BAR: 1 },
      outros: ['Ser de uma época em que era utilizada ou Mestre em História']
    },
    resumo: 'Ação bônus ou reação a expansão, 3 PE: não é afetado pelo acerto garantido enquanto ativa. Concentração; Durabilidade BAR + 1. Pode manter o selo com as duas mãos para só perder durabilidade por falha de concentração.',
    acao: 'bonus_ou_reacao',
    custo_pe: 3,
    formula: 'durabilidade = BAR + 1'
  },
  {
    id: 'cortina',
    nome: 'Cortina',
    categoria: 'barreira',
    prerequisitos: { aptidoes: ['tecnicas-de-barreira'] },
    resumo: 'Campo de força negro que oculta uma área. Custa 1 PE por 9 m de área e não há custo de manutenção. Pode ter condições (como bloquear feiticeiros ou prender não feiticeiros).',
    custo_pe: '1 por 9 m de área'
  },

  // ENERGIA REVERSA (7)
  {
    id: 'energia-reversa',
    nome: 'Energia Reversa',
    categoria: 'energia_reversa',
    prerequisitos: {
      nivel_minimo: 8,
      pericias_treinadas: [{ opcoes: ['Feitiçaria'] }],
      niveis_aptidao: { CL: 3 }
    },
    resumo: 'Libera as aptidões de energia reversa, que usam PER (1 PER = 2 PE). Cura 2d6 por PER gasto + mod. de Presença ou Sabedoria (sobe +1d6 nos níveis 10, 15 e 20). Máx de PER por vez: 1 + metade de ER. Ação comum em combate.',
    acao: 'comum',
    custo: 'PER (1 PER = 2 PE)',
    formula: 'cura = 2d6 por PER + mod_presenca_ou_sabedoria; max_per = 1 + ER / 2'
  },
  {
    id: 'cura-amplificada',
    nome: 'Cura Amplificada',
    categoria: 'energia_reversa',
    prerequisitos: { nivel_minimo: 12, aptidoes: ['energia-reversa'], niveis_aptidao: { ER: 3 } },
    resumo: 'O dado da cura vira d8 e soma o dobro do mod. de Presença ou Sabedoria. O máximo de pontos por vez passa a 1 + ER.',
    formula: 'cura = d8 por PER + 2 x mod; max_per = 1 + ER'
  },
  {
    id: 'fluxo-constante',
    nome: 'Fluxo Constante',
    categoria: 'energia_reversa',
    prerequisitos: { nivel_minimo: 12, aptidoes: ['energia-reversa'], niveis_aptidao: { ER: 3 } },
    resumo: 'No começo do turno, pode se curar com energia reversa (mesmas regras da cura básica) como ação livre. Se não o fizer, pode se curar como reação ao ter a vida reduzida.',
    acao: 'livre_ou_reacao'
  },
  {
    id: 'regeneracao-aprimorada',
    nome: 'Regeneração Aprimorada',
    categoria: 'energia_reversa',
    prerequisitos: { nivel_minimo: 15, aptidoes: ['cura-amplificada'], niveis_aptidao: { ER: 4 } },
    resumo: 'Ação comum: regenera Ferimentos Complexos por 8 PER (3 PER e ação bônus com membro em mãos). Remove venenos com Ação Bônus e 4 PER. Com ER 5, gasta 10 PER para ação livre. Cura PV igual à metade dos PER gastos.',
    acao: 'comum',
    custo: '8 PER (Ferimento) / 3 PER (Membro) / 4 PER (Veneno)'
  },
  {
    id: 'liberacao-de-energia-reversa',
    nome: 'Liberação de Energia Reversa',
    categoria: 'energia_reversa',
    prerequisitos: { nivel_minimo: 10, aptidoes: ['energia-reversa'] },
    resumo: 'Permite curar outras criaturas com a habilidade Energia Reversa, desde que no alcance de toque.'
  },
  {
    id: 'canalizar-energia-reversa',
    nome: 'Canalizar Energia Reversa',
    categoria: 'energia_reversa',
    prerequisitos: { aptidoes: ['liberacao-de-energia-reversa', 'canalizar-em-golpe'] },
    resumo: 'Ação de Movimento: gasta PER (até o bônus de treinamento) para adicionar 2d6 de dano de energia reversa por ponto a um ataque contra maldição. Não funciona em Feitiços nem junto de Canalizar em Golpe.',
    acao: 'movimento',
    dano_por_ponto: '2d6',
    custo: 'PER (1 PER = 2 PE)'
  },
  {
    id: 'cura-em-grupo',
    nome: 'Cura em Grupo',
    categoria: 'energia_reversa',
    prerequisitos: { aptidoes: ['liberacao-de-energia-reversa'] },
    resumo: 'Em vez de um alvo, divide o total da rolagem de cura entre todas as criaturas num alcance de 4,5 m + 1,5 m por nível de ER. O máximo de pontos gastos aumenta em 2.',
    alcance_m: '4,5 + 1,5 x ER'
  },

  // ESPECIAL (5)
  {
    id: 'raio-negro',
    nome: 'Raio Negro',
    categoria: 'especial',
    prerequisitos: {
      nivel_minimo: 10,
      niveis_aptidao: { CL: 3 },
      atributos: [{ opcoes: ['forca', 'destreza'], minimo: 16 }]
    },
    resumo: 'Fenômeno do kokusen: aumenta PE máx em +nível e AU em +1 na 1ª vez; ao tirar 20 no ataque corpo a corpo causa 1,5× dano ignorando RD/resistências; reduz a margem de kokusen em 1 por 1 rodada após acertar (até CL/2 vezes).',
    efeitos: [
      { nome: 'Compreensão Avançada', resumo: 'Máximo de energia aumenta em +nível de personagem e AU sobe +1.' },
      { nome: 'Raio Negro', resumo: 'Em 20 no ataque corpo a corpo, causa dano adicional igual à metade do dano rolado (1,5×), ignorando RD/resistências.' },
      { nome: 'Estado de Consciência Absoluta', resumo: 'Margem de kokusen reduz em 1 por 1 rodada após acertar, acumulando até metade de CL vezes.' }
    ]
  },
  {
    id: 'abencoado-pelas-faiscas-negras',
    nome: 'Abençoado pelas Faíscas Negras',
    categoria: 'especial',
    prerequisitos: {
      nivel_minimo: 15,
      aptidoes: ['raio-negro'],
      niveis_aptidao: { CL: 4, AU: 3 }
    },
    resumo: 'Usa o kokusen por padrão em 19 e 20. Em Estado de Consciência Absoluta, reduz o valor necessário 1 vez a mais. Após acertar kokusen, recebe +CL/2 em ataques e +total de níveis de aptidão em dano pelo resto da cena.'
  },
  {
    id: 'dominio-simples',
    nome: 'Domínio Simples',
    categoria: 'especial',
    prerequisitos: { nivel_minimo: 5, niveis_aptidao: { BAR: 1 } },
    resumo: 'Reação contra expansão ou Ação Bônus no seu turno, 5 PE: esfera de raio 1,5 m + DOM × 1,5 m. Imune a acerto garantido e efeitos ambientais do domínio dentro dela. Concentração; Durabilidade BAR + 1 (perde 1,5m de área a cada perda).',
    acao: 'reacao_ou_bonus',
    custo_pe: 5,
    formula: 'raio_m = 1,5 + DOM x 1,5; durabilidade = BAR + 1'
  },
  {
    id: 'reversao-de-tecnica',
    nome: 'Reversão de Técnica',
    categoria: 'especial',
    prerequisitos: { nivel_minimo: 12, aptidoes: ['energia-reversa'] },
    resumo: 'Ao obter um novo Feitiço, pode criar uma Reversão no lugar (custo +nível do Feitiço, invertendo o conceito). Ao obter a aptidão, recebe um Feitiço adicional que obrigatoriamente é uma reversão.'
  },
  {
    id: 'tecnica-maxima',
    nome: 'Técnica Máxima',
    categoria: 'especial',
    prerequisitos: {
      pericias_mestre: ['Feitiçaria'],
      outros: ['Capacidade de conjurar Feitiços de Nível 4']
    },
    resumo: 'Recebe um novo Feitiço (Técnica Máxima; usa valores de Nível 5 se ainda estiver no Nível 4). Custa 25 PE e tem recarga de 6 - metade do bônus de treinamento em rodadas.',
    custo_pe: 25,
    recarga_rodadas: '6 - bonus_treinamento / 2'
  }
];

export const DOMAIN_AND_BARRIER_RULES = {
  confronto: [
    'Reação contra uma expansão sendo ativada para expandir o próprio domínio (perde a Ação Comum do próximo turno).',
    'Mesmo DOM: teste de 1d10 + metade do nível + DOM + bônus. Superar por 5+ vence na hora; senão, inicia Confronto Estendido.',
    'DOM diferente: DOM superior vence na hora (salvo se o desafiante tiver bônus 5+ superior e diferença de apenas 1 DOM).',
    'Confronto Estendido: ambos ficam sem Acerto Garantido/Efeitos até derrubar o domínio inimigo ou deixá-lo inconsciente.',
    'Expansão Incompleta nunca participa de Confronto (apenas Contestação).'
  ],
  contestacao: [
    'Ocorre ao usar Expansão Incompleta contra domínio ativo, ou Completa com DOM inferior.',
    'Área: metade da área padrão da expansão. Desativa o Acerto Garantido inimigo dentro dessa área.',
    'Causa DOM × 25 de dano na barreira/rodada (Incompleta) ou DOM × 50 (Completa). Exige Concentração e mãos livres.'
  ],
  exaustao: [
    { tipo: 'Incompleta', rodadas: '1 rodada' },
    { tipo: 'Completa', rodadas: '2 rodadas' },
    { tipo: 'Completa c/ Acerto Garantido', rodadas: '4 rodadas' },
    { tipo: 'Sem Barreiras', rodadas: '5 rodadas' }
  ],
  barreirasECortinas: [
    'Paredes: até 3 m do usuário em espaços desocupados (4 paredes cercam, 5 fecham um cubo). Não empilham no mesmo espaço.',
    'Cortina: 1 PE por 9 m, sem manutenção; PV igual à soma de 3 paredes. Oculta a área para não feiticeiros.',
    'Domo da Expansão: PV = dobro do total de 6 paredes. Resistente a todo dano por dentro (só Feitiços Nv. 3+ ou Energia Reversa danificam).'
  ]
};

export interface AptitudePrereqCheck {
  label: string;
  ok: boolean;
}

export interface AptitudePrereqContext {
  level: number;
  isRestricted: boolean;
  aptitudes: AptitudeLevels;
  attributes: Record<AttributeName, number>;
  skills: Skill[];
  savingThrows?: SavingThrowsMap;
  selectedAptitudes: SelectedAptitude[];
}

const ATTR_ABBR: Record<AttributeName, string> = {
  forca: 'FOR',
  destreza: 'DES',
  constituicao: 'CON',
  inteligencia: 'INT',
  sabedoria: 'SAB',
  presenca: 'PRE'
};

export function evaluateAptitudePrerequisites(
  aptitude: AptitudeDefinition,
  ctx: AptitudePrereqContext
): { met: boolean; checks: AptitudePrereqCheck[] } {
  const checks: AptitudePrereqCheck[] = [];
  const req = aptitude.prerequisitos;

  if (ctx.isRestricted) {
    checks.push({
      label: 'Origem não Restringida',
      ok: false
    });
  }

  if (req.nivel_minimo) {
    checks.push({
      label: `Nível ${req.nivel_minimo}+`,
      ok: ctx.level >= req.nivel_minimo
    });
  }

  if (req.niveis_aptidao) {
    for (const [sigla, minVal] of Object.entries(req.niveis_aptidao) as Array<[AptitudeSigla, number]>) {
      const key = APTITUDE_KEY_BY_SIGLA[sigla];
      const currentVal = Number(ctx.aptitudes[key]) || 0;
      checks.push({
        label: `${sigla} ${minVal}+`,
        ok: currentVal >= minVal
      });
    }
  }

  if (req.aptidoes && req.aptidoes.length > 0) {
    for (const reqId of req.aptidoes) {
      const targetDef = OFFICIAL_APTITUDE_ABILITIES.find((a) => a.id === reqId);
      const ok = ctx.selectedAptitudes.some((s) => s.aptitudeId === reqId);
      checks.push({
        label: `Aptidão: ${targetDef ? targetDef.nome : reqId}`,
        ok
      });
    }
  }

  if (req.atributos && req.atributos.length > 0) {
    for (const attrReq of req.atributos) {
      const ok = attrReq.opcoes.some((attr) => (ctx.attributes[attr] ?? 10) >= attrReq.minimo);
      const label =
        attrReq.opcoes.map((a) => ATTR_ABBR[a]).join(' ou ') + ` ${attrReq.minimo}+`;
      checks.push({ label, ok });
    }
  }

  if (req.pericias_treinadas && req.pericias_treinadas.length > 0) {
    for (const skReq of req.pericias_treinadas) {
      const ok = skReq.opcoes.some((optName) => {
        const match = ctx.skills.find((s) => s.name.toLowerCase() === optName.toLowerCase());
        return !!match && (match.training === 'treinado' || match.training === 'especialista');
      });
      checks.push({
        label: `Treinado em ${skReq.opcoes.join(' ou ')}`,
        ok
      });
    }
  }

  if (req.pericias_mestre && req.pericias_mestre.length > 0) {
    for (const skName of req.pericias_mestre) {
      const match = ctx.skills.find((s) => s.name.toLowerCase() === skName.toLowerCase());
      checks.push({
        label: `Mestre em ${skName}`,
        ok: !!match && match.training === 'especialista'
      });
    }
  }

  if (req.outros && req.outros.length > 0) {
    for (const note of req.outros) {
      checks.push({
        label: note,
        ok: true
      });
    }
  }

  const met = checks.every((c) => c.ok);
  return { met, checks };
}

export interface AptitudeLiveContext {
  level: number;
  trainingBonus: number;
  aptitudes: AptitudeLevels;
  attributes: Record<AttributeName, number>;
  selectedAptitudes: SelectedAptitude[];
  specialization?: string;
}

export function getAptitudeLiveMetrics(
  aptitudeId: string,
  ctx: AptitudeLiveContext
): string | null {
  const AU = Number(ctx.aptitudes.aura) || 0;
  const CL = Number(ctx.aptitudes.controleLeitura) || 0;
  const BAR = Number(ctx.aptitudes.barreira) || 0;
  const DOM = Number(ctx.aptitudes.dominio) || 0;
  const ER = Number(ctx.aptitudes.energiaReversa) || 0;
  const BT = Number(ctx.trainingBonus) || 2;
  const lvl = Math.max(1, Number(ctx.level) || 1);

  const has = (id: string) => ctx.selectedAptitudes.some((a) => a.aptitudeId === id);

  const modCon = calculateModifier(ctx.attributes.constituicao);
  const modInt = calculateModifier(ctx.attributes.inteligencia);
  const modSab = calculateModifier(ctx.attributes.sabedoria);
  const modPre = calculateModifier(ctx.attributes.presenca);
  const modFor = calculateModifier(ctx.attributes.forca);
  const modDes = calculateModifier(ctx.attributes.destreza);
  const maxAttrMod = Math.max(modFor, modDes, modCon, modInt, modSab, modPre);

  const techKeyMod = ctx.specialization?.toLowerCase().includes('suporte')
    ? modSab
    : ctx.specialization?.toLowerCase().includes('controlador')
      ? Math.max(modInt, modPre)
      : Math.max(modInt, modSab, modPre);

  const erMod = Math.max(modPre, modSab);

  switch (aptitudeId) {
    case 'afinidade-ampliada':
      return `Dano elemental extra: +${1 + AU}`;
    case 'aura-anuladora':
      return `${BT} usos / descanso longo`;
    case 'aura-controlada':
      return `Furtividade: +${Math.floor(AU / 2)} passivo (+${AU} com 1 PE)`;
    case 'aura-de-contencao':
      return `Atletismo (Agarrar): +${Math.floor(AU / 2)} · ${Math.max(1, Math.floor(AU / 2))}×/cena (1 PE)`;
    case 'aura-do-bastiao':
      return `Defesa p/ aliados (4,5m): +${AU}`;
    case 'aura-do-comandante':
      return `Aliados (4,5m): +${1 + Math.floor(AU / 2)} dano e perícias (2 PE/turno)`;
    case 'aura-do-comandante-evoluida':
      return `Aliados (4,5m): +${AU} dano/perícias, +2 ataque e TR (4 PE/turno)`;
    case 'aura-drenadora':
      return `PV temp ao abater: ${Math.max(1, AU)}d8 ${modCon >= 0 ? `+ ${modCon}` : `- ${Math.abs(modCon)}`}`;
    case 'aura-elemental': {
      const die = AU >= 5 ? '1d10' : AU >= 3 ? '1d8' : AU >= 2 ? '1d6' : '1d4';
      return `Dano elemental extra: +${die}`;
    }
    case 'aura-elemental-reforcada':
      return `RD Elemental: ${2 * AU + AU} (Reforçada ${2 * AU} + AU ${AU})`;
    case 'absorcao-elemental': {
      const die = AU >= 5 ? 'd10' : AU >= 3 ? 'd8' : 'd6';
      return `Próximo ataque: +${Math.max(1, AU)}${die} elemental`;
    }
    case 'casulo-de-energia':
      return `6 PE · RD adicional contra técnicas: +${2 * AU}`;
    case 'aura-excessiva':
      return `2 PE/rodada · RD geral (exceto alma): ${2 * AU}`;
    case 'concentrar-aura':
      return `Desabilita até ${1 + AU} passivas (+1d8 cada por golpe)`;
    case 'golpe-com-aura':
      return `1 PE · CD da aura imbuída: +${AU}`;
    case 'aura-lacerante': {
      const die = AU >= 5 ? 'd10' : AU >= 3 ? 'd8' : 'd6';
      return `Dano (3m): ${Math.max(1, AU)}${die} ${techKeyMod >= 0 ? `+ ${techKeyMod}` : `- ${Math.abs(techKeyMod)}`}`;
    }
    case 'aura-macabra':
      return `Raio 1,5m (4,5m por 1 PE) · Efeito: ${AU >= 3 ? 'Amedrontado' : 'Abalado'}`;
    case 'aura-macica':
      return `Bônus na sua Defesa: +${AU}`;
    case 'aura-movedica': {
      const r = AU >= 5 ? '6m' : AU >= 4 ? '4,5m' : AU >= 2 ? '3m' : '1,5m';
      return `Terreno difícil em raio de ${r}`;
    }
    case 'aura-redirecionadora':
      return `2 PE · Novo ataque (6m) com +${1 + Math.floor(AU / 2)}`;
    case 'aura-reforcada':
      return `RD Física (Corte/Perf/Imp): ${2 * AU}`;
    case 'canalizar-em-golpe':
    case 'canalizacao-avancada':
    case 'canalizacao-maxima': {
      const maxPts = CL + (has('canalizacao-maxima') ? 1 : 0);
      const die = has('canalizacao-maxima') ? 'd10' : has('canalizacao-avancada') ? 'd8' : 'd6';
      const extraAu = has('canalizacao-maxima') ? ` + ${AU}` : '';
      return `Máx ${maxPts} PE → até ${maxPts}${die}${extraAu} de dano`;
    }
    case 'cobrir-se':
    case 'cobertura-avancada': {
      const cost = 2 + 2 * CL;
      const perPt = has('cobertura-avancada') ? 8 : 4;
      return `Custo: ${cost} PE → +${cost * perPt} PV temporários`;
    }
    case 'estimulo-muscular':
    case 'estimulo-muscular-avancado': {
      const adv = has('estimulo-muscular-avancado');
      return `Teste: até ${CL} PE (+${adv ? 2 : 1}/PE) · Empurrão: +${(CL * (adv ? 3 : 1.5)).toString().replace('.', ',')}m`;
    }
    case 'leitura-rapida-de-energia':
      return `Bônus em Percepção: +${CL}`;
    case 'projetar-energia':
    case 'projecao-avancada':
    case 'projecao-maxima': {
      const pts = 1 + CL;
      const rangeM = (9 + 1.5 * BT).toString().replace('.', ',');
      const isMax = has('projecao-maxima');
      const isAdv = isMax || has('projecao-avancada');
      const dicePerPt = isMax ? 3 : isAdv ? 2 : 1;
      const dieSides = isAdv ? 'd8' : 'd10';
      const totalMod = isAdv ? maxAttrMod * 2 : maxAttrMod;
      const atkExtra = isMax ? ' (+6 atk / +4 CD)' : isAdv ? ' (+2 atk / +2 CD)' : '';
      return `Máx ${pts} PE (${pts * dicePerPt}${dieSides} + ${totalMod}) · ${rangeM}m${atkExtra}`;
    }
    case 'emocao-da-petala-decadente':
      return `Ofensiva: 5 PE · Defesa: PE = DOM inimigo`;
    case 'revestimento-de-dominio':
      return `5 PE · Reduz dano de técnica em ${lvl} · Anula Nv. ≤ ${Math.ceil(DOM / 2)}`;
    case 'anular-tecnica':
      return `${DOM} usos / descanso longo`;
    case 'expansao-de-dominio-incompleta':
      return `15 PE · Área ${(4.5 * BT).toString().replace('.', ',')}m · ${1 + DOM} rodadas`;
    case 'expansao-de-dominio-completa':
      return `20 PE · Esfera 9m · ${3 + DOM} rodadas`;
    case 'tecnicas-de-barreira':
    case 'paredes-resistentes': {
      const wallHp = has('paredes-resistentes')
        ? 10 + BAR * lvl
        : 5 + BAR * Math.floor(lvl / 2);
      return `PV por parede (1,5m): ${wallHp} PV · Domo (2×6): ${wallHp * 12} PV`;
    }
    case 'cesta-oca-de-vime':
      return `3 PE · Durabilidade: ${BAR + 1}`;
    case 'energia-reversa':
    case 'cura-amplificada': {
      const isAmp = has('cura-amplificada');
      const maxPer = isAmp ? 1 + ER : 1 + Math.floor(ER / 2);
      const diceBase = 2 + (lvl >= 10 ? 1 : 0) + (lvl >= 15 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
      const die = isAmp ? 'd8' : 'd6';
      const modTotal = isAmp ? erMod * 2 : erMod;
      return `Máx ${maxPer} PER (${maxPer * 2} PE) · ${diceBase}${die}/PER + ${modTotal}`;
    }
    case 'canalizar-energia-reversa':
      return `Máx ${BT} PER (${BT * 2} PE) · 2d6/PER contra maldições`;
    case 'raio-negro':
      return `+${lvl} PE Máx · Consciência: até ${Math.floor(CL / 2)} reduções`;
    case 'abencoado-pelas-faiscas-negras': {
      const totalApt = AU + CL + BAR + DOM + ER;
      return `Kokusen 19–20 · Pós-kokusen: +${Math.floor(CL / 2)} atk / +${totalApt} dano`;
    }
    case 'dominio-simples':
      return `5 PE · Raio ${(1.5 + DOM * 1.5).toString().replace('.', ',')}m · Durabilidade ${BAR + 1}`;
    case 'tecnica-maxima':
      return `25 PE · Recarga: ${Math.max(1, 6 - Math.floor(BT / 2))} rodadas`;
    default:
      return null;
  }
}

export interface AptitudeExecutableAction {
  buttonLabel: string;
  peCost: number;
  rollFormula?: string;
  rollCategory?: 'ataque' | 'dano' | 'personalizado';
  effectText: string;
  healsSelf?: boolean;
}

export function getAptitudeExecutableAction(
  aptitudeId: string,
  ctx: AptitudeLiveContext
): AptitudeExecutableAction | null {
  const AU = Number(ctx.aptitudes.aura) || 0;
  const CL = Number(ctx.aptitudes.controleLeitura) || 0;
  const BAR = Number(ctx.aptitudes.barreira) || 0;
  const DOM = Number(ctx.aptitudes.dominio) || 0;
  const lvl = Math.max(1, Number(ctx.level) || 1);
  const has = (id: string) => ctx.selectedAptitudes.some((a) => a.aptitudeId === id);

  const modCon = calculateModifier(ctx.attributes.constituicao);
  const modInt = calculateModifier(ctx.attributes.inteligencia);
  const modSab = calculateModifier(ctx.attributes.sabedoria);
  const modPre = calculateModifier(ctx.attributes.presenca);
  const modFor = calculateModifier(ctx.attributes.forca);
  const modDes = calculateModifier(ctx.attributes.destreza);
  const maxAttrMod = Math.max(modFor, modDes, modCon, modInt, modSab, modPre);
  const techKeyMod = ctx.specialization?.toLowerCase().includes('suporte')
    ? modSab
    : ctx.specialization?.toLowerCase().includes('controlador')
      ? Math.max(modInt, modPre)
      : Math.max(modInt, modSab, modPre);
  const erMod = Math.max(modPre, modSab);

  switch (aptitudeId) {
    case 'concentrar-aura':
      return {
        buttonLabel: `Rolar Dano (1d8)`,
        peCost: 0,
        rollFormula: '1d8',
        rollCategory: 'dano',
        effectText: `Concentrar Aura (até ${1 + AU} auras desabilitadas = 1d8 energético cada)`
      };
    case 'aura-lacerante': {
      const die = AU >= 5 ? 'd10' : AU >= 3 ? 'd8' : 'd6';
      const count = Math.max(1, AU);
      return {
        buttonLabel: `Rolar Aura Lacerante (${count}${die}${techKeyMod >= 0 ? `+${techKeyMod}` : techKeyMod})`,
        peCost: 0,
        rollFormula: `${count}${die}${techKeyMod >= 0 ? `+${techKeyMod}` : techKeyMod}`,
        rollCategory: 'dano',
        effectText: 'Aura Lacerante ativada (TR Fortitude em 3m)'
      };
    }
    case 'aura-drenadora': {
      const count = Math.max(1, AU);
      return {
        buttonLabel: `Rolar PV Temp (${count}d8${modCon >= 0 ? `+${modCon}` : modCon})`,
        peCost: 0,
        rollFormula: `${count}d8${modCon >= 0 ? `+${modCon}` : modCon}`,
        rollCategory: 'personalizado',
        effectText: 'PV Temporários de Aura Drenadora'
      };
    }
    case 'aura-embacada':
      return {
        buttonLabel: 'Ativar & Rolar 1d10 (-2 PE)',
        peCost: 2,
        rollFormula: '1d10',
        rollCategory: 'personalizado',
        effectText: 'Aura Embaçada (falha em 1 ou 2 no 1d10)'
      };
    case 'casulo-de-energia':
      return {
        buttonLabel: 'Formar Casulo (-6 PE)',
        peCost: 6,
        effectText: `Casulo de Energia (Imune físico mundano, +${2 * AU} RD vs técnicas)`
      };
    case 'aura-excessiva':
      return {
        buttonLabel: 'Ativar Aura Excessiva (-2 PE)',
        peCost: 2,
        effectText: `Aura Excessiva (RD ${2 * AU} contra tudo exceto alma)`
      };
    case 'aura-impenetravel':
      return {
        buttonLabel: 'Ativar Impenetrável (-3 PE)',
        peCost: 3,
        effectText: 'Aura Impenetrável (Resistência a Corte/Perfuração/Impacto por 1 rodada)'
      };
    case 'canalizar-em-golpe':
    case 'canalizacao-avancada':
    case 'canalizacao-maxima': {
      const pe = Math.max(1, CL);
      const die = has('canalizacao-maxima') ? 'd10' : has('canalizacao-avancada') ? 'd8' : 'd6';
      const extra = has('canalizacao-maxima') && AU > 0 ? `+${AU}` : '';
      return {
        buttonLabel: `Canalizar ${pe} PE (${pe}${die}${extra})`,
        peCost: pe,
        rollFormula: `${pe}${die}${extra}`,
        rollCategory: 'dano',
        effectText: `Canalizar em Golpe com ${pe} PE`
      };
    }
    case 'cobrir-se':
    case 'cobertura-avancada': {
      const cost = 2 + 2 * CL;
      const pv = cost * (has('cobertura-avancada') ? 8 : 4);
      return {
        buttonLabel: `Cobrir-se (-${cost} PE → +${pv} PV temp)`,
        peCost: cost,
        effectText: `Cobrir-se ativado (+${pv} PV temporários até o fim do turno atacante)`
      };
    }
    case 'projetar-energia':
    case 'projecao-avancada':
    case 'projecao-maxima': {
      const pts = Math.max(1, 1 + CL);
      const isMax = has('projecao-maxima');
      const isAdv = isMax || has('projecao-avancada');
      const diceCount = pts * (isMax ? 3 : isAdv ? 2 : 1);
      const dieSides = isAdv ? 'd8' : 'd10';
      const mod = isAdv ? maxAttrMod * 2 : maxAttrMod;
      const formula = `${diceCount}${dieSides}${mod >= 0 ? `+${mod}` : mod}`;
      return {
        buttonLabel: `Disparar (-${pts} PE · ${formula})`,
        peCost: pts,
        rollFormula: formula,
        rollCategory: 'dano',
        effectText: 'Projetar Energia disparado'
      };
    }
    case 'energia-reversa':
    case 'cura-amplificada': {
      const isAmp = has('cura-amplificada');
      const diceBase = 2 + (lvl >= 10 ? 1 : 0) + (lvl >= 15 ? 1 : 0) + (lvl >= 20 ? 1 : 0);
      const die = isAmp ? 'd8' : 'd6';
      const mod = isAmp ? erMod * 2 : erMod;
      const formula = `${diceBase}${die}${mod >= 0 ? `+${mod}` : mod}`;
      return {
        buttonLabel: `Curar 1 PER (-2 PE · ${formula})`,
        peCost: 2,
        rollFormula: formula,
        rollCategory: 'personalizado',
        healsSelf: true,
        effectText: 'Cura com Energia Reversa (1 PER = 2 PE)'
      };
    }
    case 'canalizar-energia-reversa':
      return {
        buttonLabel: 'Canalizar 1 PER (-2 PE · 2d6)',
        peCost: 2,
        rollFormula: '2d6',
        rollCategory: 'dano',
        effectText: 'Canalizar Energia Reversa (1 PER = 2 PE vs Maldição)'
      };
    case 'dominio-simples':
      return {
        buttonLabel: 'Erguer Domínio Simples (-5 PE)',
        peCost: 5,
        effectText: `Domínio Simples (Raio ${(1.5 + DOM * 1.5).toString().replace('.', ',')}m · Durabilidade ${BAR + 1})`
      };
    case 'cesta-oca-de-vime':
      return {
        buttonLabel: 'Ativar Cesta Oca (-3 PE)',
        peCost: 3,
        effectText: `Cesta Oca de Vime (Durabilidade ${BAR + 1})`
      };
    case 'tecnicas-de-barreira':
      return {
        buttonLabel: 'Erguer 1 Parede (-1 PE)',
        peCost: 1,
        effectText: `Parede de 1,5m erguida`
      };
    case 'revestimento-de-dominio':
      return {
        buttonLabel: 'Ativar Revestimento (-5 PE)',
        peCost: 5,
        effectText: `Revestimento de Domínio (-${lvl} dano de técnica; anula Nv. ≤ ${Math.ceil(DOM / 2)})`
      };
    default:
      return null;
  }
}

export interface CombatBonusChip {
  aptitudeId: string;
  label: string;
}

export interface ResolvedWeaponAttack {
  attackBonusDelta: number;
  extraDice: string[];
  flatDamageDelta: number;
  effectiveDamageType: string;
  damageTypeNote: string;
  kokusenMargin: number | null;
  imbuedCdBonus: number;
  activeChips: CombatBonusChip[];
  consumesCanalizar: boolean;
  consumesCanalizarEr: boolean;
  consumesAbsorcao: boolean;
  consumesGolpeComAura: boolean;
}

export interface ResolvedTechniqueAttack {
  attackBonusDelta: number;
  flatDamageDelta: number;
  effectiveDamageType: string;
  activeChips: CombatBonusChip[];
}

export interface ResolvedDefenseSummary {
  physicalRd: number;
  elementalRd: number;
  elementalRdType: string | null;
  generalRdBonus: number;
  techniqueRd: number;
  techniqueNullifyMaxLevel: number;
  notes: string[];
}

export function resolveDefensiveAptitudes(
  ctx: AptitudeLiveContext,
  runtime: AptitudeRuntimeState = {},
  isRestricted: boolean = false
): ResolvedDefenseSummary {
  if (isRestricted) {
    return {
      physicalRd: 0,
      elementalRd: 0,
      elementalRdType: null,
      generalRdBonus: 0,
      techniqueRd: 0,
      techniqueNullifyMaxLevel: 0,
      notes: []
    };
  }

  const AU = Number(ctx.aptitudes.aura) || 0;
  const DOM = Number(ctx.aptitudes.dominio) || 0;
  const lvl = Math.max(1, Number(ctx.level) || 1);
  const selected = ctx.selectedAptitudes;
  const has = (id: string) => selected.some((a) => a.aptitudeId === id);
  const notes: string[] = [];

  const auraReforcadaRd = has('aura-reforcada') ? 2 * AU : 0;
  if (auraReforcadaRd > 0) {
    notes.push(`Aura Reforçada: RD Física ${auraReforcadaRd}`);
  }

  const auraElemOpt = selected.find((a) => a.aptitudeId === 'aura-elemental')?.selectedOption || null;
  const elementalRd = has('aura-elemental-reforcada') ? auraReforcadaRd + AU : 0;
  if (elementalRd > 0 && auraElemOpt) {
    notes.push(`Aura Elemental Reforçada: RD ${elementalRd} (${auraElemOpt})`);
  }

  const generalRdBonus = has('aura-excessiva') && runtime.auraExcessivaActive ? auraReforcadaRd : 0;
  if (generalRdBonus > 0) {
    notes.push(`Aura Excessiva: RD Geral ${generalRdBonus} (exceto alma)`);
  }

  let techniqueRd = 0;
  let techniqueNullifyMaxLevel = 0;
  if (has('casulo-de-energia') && runtime.casuloDeEnergiaActive) {
    techniqueRd += 2 * AU;
    notes.push(`Casulo de Energia: Imune físico mundano · +${2 * AU} RD vs Técnicas`);
  }
  if (has('revestimento-de-dominio') && runtime.revestimentoDeDominioActive) {
    techniqueRd += lvl;
    techniqueNullifyMaxLevel = Math.ceil(DOM / 2);
    notes.push(`Revestimento de Domínio: -${lvl} dano de técnicas · Anula Nv. ≤ ${techniqueNullifyMaxLevel}`);
  }
  if (has('aura-impenetravel') && runtime.auraImpenetravelActive) {
    notes.push('Aura Impenetrável: Resistência a Corte/Perfuração/Impacto');
  }
  if (has('aura-embacada') && runtime.auraEmbacadaActive) {
    notes.push('Aura Embaçada: 20% falha em ataques (1–2 em 1d10)');
  }

  return {
    physicalRd: auraReforcadaRd,
    elementalRd,
    elementalRdType: auraElemOpt,
    generalRdBonus,
    techniqueRd,
    techniqueNullifyMaxLevel,
    notes
  };
}

export function resolveWeaponCombatProfile(
  weapon: Pick<Weapon, 'category' | 'damageType' | 'range'>,
  ctx: AptitudeLiveContext,
  runtime: AptitudeRuntimeState = {},
  isRestricted: boolean = false
): ResolvedWeaponAttack {
  const baseType = weapon.damageType || 'Impacto';
  if (isRestricted) {
    return {
      attackBonusDelta: 0,
      extraDice: [],
      flatDamageDelta: 0,
      effectiveDamageType: baseType,
      damageTypeNote: baseType,
      kokusenMargin: null,
      imbuedCdBonus: 0,
      activeChips: [],
      consumesCanalizar: false,
      consumesCanalizarEr: false,
      consumesAbsorcao: false,
      consumesGolpeComAura: false
    };
  }

  const AU = Number(ctx.aptitudes.aura) || 0;
  const CL = Number(ctx.aptitudes.controleLeitura) || 0;
  const BAR = Number(ctx.aptitudes.barreira) || 0;
  const DOM = Number(ctx.aptitudes.dominio) || 0;
  const ER = Number(ctx.aptitudes.energiaReversa) || 0;
  const selected = ctx.selectedAptitudes;
  const has = (id: string) => selected.some((a) => a.aptitudeId === id);
  const findOpt = (id: string) => selected.find((a) => a.aptitudeId === id)?.selectedOption;

  let attackBonusDelta = 0;
  let flatDamageDelta = 0;
  const extraDice: string[] = [];
  const activeChips: CombatBonusChip[] = [];
  const extraDamageTypes: string[] = [];

  // 1. Aura Elemental (converts non-cursed weapon attacks + adds 1d4..1d10)
  let effectiveDamageType = baseType;
  const isNonCursedWeapon = weapon.category !== 'Amaldiçoada';
  const auraElementalOpt = findOpt('aura-elemental') || ELEMENTAL_DAMAGE_TYPES[0];
  if (has('aura-elemental') && isNonCursedWeapon && runtime.auraElementalActive !== false) {
    effectiveDamageType = auraElementalOpt;
    const die = AU >= 5 ? '1d10' : AU >= 3 ? '1d8' : AU >= 2 ? '1d6' : '1d4';
    extraDice.push(die);
    activeChips.push({
      aptitudeId: 'aura-elemental',
      label: `Aura Elemental (+${die} ${auraElementalOpt})`
    });
  }

  // 2. Absorção Elemental (armed elemental dice on next attack)
  let consumesAbsorcao = false;
  const absorbedEl = runtime.absorcaoElementalElement;
  if (has('absorcao-elemental') && absorbedEl) {
    const die = AU >= 5 ? 'd10' : AU >= 3 ? 'd8' : 'd6';
    const diceStr = `${Math.max(1, AU)}${die}`;
    extraDice.push(diceStr);
    extraDamageTypes.push(absorbedEl);
    consumesAbsorcao = true;
    activeChips.push({
      aptitudeId: 'absorcao-elemental',
      label: `Absorção Elemental (+${diceStr} ${absorbedEl})`
    });
  }

  // 3. Afinidade Ampliada (+1 + AU whenever dealing chosen elemental damage)
  const affinityOpt = findOpt('afinidade-ampliada');
  if (
    has('afinidade-ampliada') &&
    affinityOpt &&
    (elementsMatch(effectiveDamageType, affinityOpt) ||
      (absorbedEl ? elementsMatch(absorbedEl, affinityOpt) : false))
  ) {
    const bonus = 1 + AU;
    flatDamageDelta += bonus;
    activeChips.push({
      aptitudeId: 'afinidade-ampliada',
      label: `Afinidade Ampliada (+${bonus})`
    });
  }

  // 4. Concentrar Aura (disabled passive aura aptitudes -> +1d8 each)
  const concCount = Math.max(0, Math.min(1 + AU, Number(runtime.concentrarAuraCount) || 0));
  if (has('concentrar-aura') && concCount > 0) {
    const diceStr = `${concCount}d8`;
    extraDice.push(diceStr);
    extraDamageTypes.push('Energético');
    activeChips.push({
      aptitudeId: 'concentrar-aura',
      label: `Concentrar Aura (+${diceStr} Energético)`
    });
  }

  // 5. Canalizar em Golpe / Avançada / Máxima (mutually exclusive with Canalizar ER)
  let consumesCanalizar = false;
  const maxCanPe = CL + (has('canalizacao-maxima') ? 1 : 0);
  const canPe = Math.max(0, Math.min(maxCanPe, Number(runtime.canalizarPeSpent) || 0));
  if (has('canalizar-em-golpe') && canPe > 0) {
    const die = has('canalizacao-maxima') ? 'd10' : has('canalizacao-avancada') ? 'd8' : 'd6';
    const diceStr = `${canPe}${die}`;
    extraDice.push(diceStr);
    const maxAuBonus = has('canalizacao-maxima') ? AU : 0;
    if (maxAuBonus > 0) flatDamageDelta += maxAuBonus;
    consumesCanalizar = true;
    activeChips.push({
      aptitudeId: 'canalizar-em-golpe',
      label: `Canalizar em Golpe (+${diceStr}${maxAuBonus > 0 ? `+${maxAuBonus}` : ''})`
    });
  }

  // 6. Canalizar Energia Reversa (armed PER vs Maldição)
  let consumesCanalizarEr = false;
  const bt = Number(ctx.trainingBonus) || 2;
  const erPer = !consumesCanalizar
    ? Math.max(0, Math.min(bt, Number(runtime.canalizarEnergiaReversaPerSpent) || 0))
    : 0;
  if (has('canalizar-energia-reversa') && erPer > 0) {
    const diceStr = `${erPer * 2}d6`;
    extraDice.push(diceStr);
    extraDamageTypes.push('Energia Reversa');
    consumesCanalizarEr = true;
    activeChips.push({
      aptitudeId: 'canalizar-energia-reversa',
      label: `Canalizar ER (+${diceStr} Energia Reversa)`
    });
  }

  // 7. Abençoado pelas Faíscas Negras (Pós-Kokusen scene buff)
  if (has('abencoado-pelas-faiscas-negras') && runtime.posKokusenCenaActive) {
    const atkBonus = Math.floor(CL / 2);
    const totalApt = AU + CL + BAR + DOM + ER;
    attackBonusDelta += atkBonus;
    flatDamageDelta += totalApt;
    activeChips.push({
      aptitudeId: 'abencoado-pelas-faiscas-negras',
      label: `Pós-Kokusen (+${atkBonus} atk / +${totalApt} dano)`
    });
  }

  // 8. Golpe com Aura (+AU CD on next hit)
  const imbuedCdBonus = has('golpe-com-aura') && runtime.golpeComAuraArmed ? AU : 0;
  const consumesGolpeComAura = imbuedCdBonus > 0;
  if (consumesGolpeComAura) {
    activeChips.push({
      aptitudeId: 'golpe-com-aura',
      label: `Golpe com Aura (+${imbuedCdBonus} CD)`
    });
  }

  // 9. Kokusen Margin (melee weapons/unarmed only)
  const rangeStr = (weapon.range || '').toLowerCase();
  const isMelee =
    weapon.category !== 'Fogo' &&
    !rangeStr.includes('distância') &&
    !rangeStr.includes('distancia');
  let kokusenMargin: number | null = null;
  if (isMelee && (has('raio-negro') || has('abencoado-pelas-faiscas-negras'))) {
    const baseMargin = has('abencoado-pelas-faiscas-negras') ? 19 : 20;
    const maxStacks = Math.floor(CL / 2) + (has('abencoado-pelas-faiscas-negras') ? 1 : 0);
    const stacks = Math.max(0, Math.min(maxStacks, Number(runtime.conscienciaAbsolutaStacks) || 0));
    kokusenMargin = Math.max(2, baseMargin - stacks);
  }

  const uniqueTypes = Array.from(new Set([effectiveDamageType, ...extraDamageTypes].filter(Boolean)));
  const damageTypeNote = uniqueTypes.join(' + ');

  return {
    attackBonusDelta,
    extraDice,
    flatDamageDelta,
    effectiveDamageType,
    damageTypeNote,
    kokusenMargin,
    imbuedCdBonus,
    activeChips,
    consumesCanalizar,
    consumesCanalizarEr,
    consumesAbsorcao,
    consumesGolpeComAura
  };
}

export function resolveTechniqueCombatProfile(
  tech: Pick<Technique, 'damageDice' | 'damageType'>,
  ctx: AptitudeLiveContext,
  runtime: AptitudeRuntimeState = {},
  isRestricted: boolean = false
): ResolvedTechniqueAttack {
  const effectiveDamageType = tech.damageType || 'Energético';
  if (isRestricted) {
    return {
      attackBonusDelta: 0,
      flatDamageDelta: 0,
      effectiveDamageType,
      activeChips: []
    };
  }

  const AU = Number(ctx.aptitudes.aura) || 0;
  const CL = Number(ctx.aptitudes.controleLeitura) || 0;
  const BAR = Number(ctx.aptitudes.barreira) || 0;
  const DOM = Number(ctx.aptitudes.dominio) || 0;
  const ER = Number(ctx.aptitudes.energiaReversa) || 0;
  const selected = ctx.selectedAptitudes;
  const has = (id: string) => selected.some((a) => a.aptitudeId === id);

  let attackBonusDelta = 0;
  let flatDamageDelta = 0;
  const activeChips: CombatBonusChip[] = [];

  const affinityOpt = selected.find((a) => a.aptitudeId === 'afinidade-ampliada')?.selectedOption;
  if (has('afinidade-ampliada') && affinityOpt && tech.damageDice && elementsMatch(effectiveDamageType, affinityOpt)) {
    const bonus = 1 + AU;
    flatDamageDelta += bonus;
    activeChips.push({
      aptitudeId: 'afinidade-ampliada',
      label: `Afinidade Ampliada (+${bonus})`
    });
  }

  if (has('abencoado-pelas-faiscas-negras') && runtime.posKokusenCenaActive) {
    const atkBonus = Math.floor(CL / 2);
    const totalApt = AU + CL + BAR + DOM + ER;
    attackBonusDelta += atkBonus;
    if (tech.damageDice) flatDamageDelta += totalApt;
    activeChips.push({
      aptitudeId: 'abencoado-pelas-faiscas-negras',
      label: `Pós-Kokusen (+${atkBonus} atk / +${totalApt} dano)`
    });
  }

  return {
    attackBonusDelta,
    flatDamageDelta,
    effectiveDamageType,
    activeChips
  };
}

