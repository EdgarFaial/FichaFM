import { OFFICIAL_SKILLS, type AttributeName, type Skill, type SelectedTalent } from '../types/character';

export interface TalentAttributeReq {
  opcoes: AttributeName[];
  minimo: number;
}

export interface TalentSkillReq {
  opcoes: string[];
}

export interface TalentPrerequisites {
  nivel_minimo?: number;
  origem?: string;
  atributos?: TalentAttributeReq[];
  pericias_treinadas?: TalentSkillReq[];
  pericias_mestre?: string[];
  talentos?: string[];
  outros?: string[];
}

export interface TalentDefinition {
  id: string;
  nome: string;
  categoria: 'geral' | 'origem';
  limite_adepto?: boolean;
  prerequisitos: TalentPrerequisites;
  repetivel: { permitido: boolean; regra: string } | null;
  resumo: string;
  bonus?: Array<Record<string, unknown>>;
  recursos?: Array<Record<string, unknown>>;
  tabela_por_grau?: Record<string, Array<{ qtd: number; custo: number }>>;
  escolhas?: string[];
  formula?: string;
  opcoes?: string[];
}

export type TalentAutomationStatus = 'auto' | 'partial' | 'manual';

export interface TalentAutomationMeta {
  status: TalentAutomationStatus;
  label: string;
  detail: string;
}

export const TALENT_AUTOMATION_META: Record<string, TalentAutomationMeta> = {
  'afinidade-com-tecnica': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Soma automaticamente +1 Feitiço adicional ao obter e nos níveis 5, 10, 15 e 20.'
  },
  'alma-inquebravel': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Marca treinamento em Integridade e calcula RD contra Dano na Alma (1/4 do nível).'
  },
  'aptidao-desenvolvida': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Soma +1 automaticamente no nível da Aptidão Amaldiçoada escolhida.'
  },
  'artesao-amaldicoado': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Promove automaticamente o Ofício escolhido (Destreinado → Treinado → Mestre).'
  },
  'atencao-infalivel': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Soma +5 automaticamente no valor de Atenção da ficha.'
  },
  'dedicacao-recompensadora': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Adiciona automaticamente os itens extras ao orçamento do Inventário conforme o Grau.'
  },
  'estudo-amaldicoado': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Soma +1 automaticamente nos dois Níveis de Aptidão escolhidos.'
  },
  'incremento-de-atributo': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Aplica +2 no valor e +2 no limite máximo do atributo escolhido.'
  },
  'mestre-defensivo': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Aplica +2 em FOR/CON, treinamento em Escudos e +50% da RD do escudo equipado.'
  },
  'mestre-do-arremesso': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Aplica +4 acerto, +6 dano, +1 dado e +6 m de alcance em armas de arremesso.'
  },
  'nocao-e-preparacao': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Calcula e exibe o bônus escalável de TR contra Aptidões Amaldiçoadas (+2 a +5).'
  },
  'quebra-de-limites': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Aplica +2 no valor e +2 no limite máximo dos dois atributos escolhidos.'
  },
  'resiliencia-melhorada': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Aplica +1 no atributo e promove a salvaguarda escolhida (Treinado ou Mestre).'
  },
  'robustez-aprimorada': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Soma PV Máx igual ao nível (+1 por nível) e +2 em Fortitude automaticamente.'
  },
  'tecnicas-de-arremesso': {
    status: 'auto',
    label: 'Automatizado',
    detail: 'Aplica +2 acerto e +3 dano automaticamente em armas de arremesso.'
  },

  'adepto-de-briga': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: '+3 acerto e +2 níveis de dano desarmado são automáticos; manobra livre sem dano é situacional.'
  },
  'adepto-de-combate': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Bônus numéricos do estilo escolhido (Defesa, acerto e dano) são automáticos; reações de turno são manuais.'
  },
  'adepto-de-feiticaria': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Exibe a Mudança de Fundamento e usos/cena; a redução de -1 PE é aplicada durante o uso.'
  },
  'adepto-de-medicina': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Calcula a fórmula de cura pelo nível da ficha; o controle dos usos reduzidos pela metade é manual.'
  },
  'discurso-motivador': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Calcula automaticamente os PV Temporários com Nível e Presença; a concessão em cena é manual.'
  },
  'especialista-em-concussao': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: '+1 FOR/CON e +1 nível de dano em armas de Impacto são automáticos; mover alvo 3 m (1×/turno) é manual.'
  },
  'especialista-em-cortes': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: '+1 FOR/DES e +1 nível de dano em armas de Corte são automáticos; reduzir deslocamento em 4,5 m é manual.'
  },
  'especialista-em-perfuracao': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: '+1 FOR/DES e +1 nível de dano em armas de Perfuração são automáticos; rerrolar dados (1×/turno) é manual.'
  },
  'expansao-de-reserva': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Calcula os PE temporários adicionais de Energia Antinatural; a recarga por descanso longo é manual.'
  },
  'familiaridade-com-tecnica': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Calcula a quantidade extra de Marcas Registradas e exibe a redução para 2 PE.'
  },
  'favorecido-pela-sorte': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Exibe o rastreador de 3 Pontos de Sorte por descanso longo; rerrolagens de d20 são manuais.'
  },
  'fisico-aperfeicoado': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: '+4,5 m de deslocamento ou +2 em Acrobacia/Atletismo são automáticos; empurrão e distância de pulo são situacionais.'
  },
  'guarda-infalivel': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Exibe +3 para resistir a redução de Defesa/TR; imunidade a reação em desastre é regra de turno.'
  },
  'investida-aprimorada': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Calcula +3 m e +BT no acerto de investida; o teste oposto de Atletismo para derrubar ocorre em combate.'
  },
  'mestre-da-criacao': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Soma +2 nos dois Ofícios escolhidos automaticamente; a criação extra ocorre em interlúdio.'
  },
  'mestre-das-armas': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Soma +2 em FOR ou DES automaticamente e registra a escolha (4 armas ou crítico de grupo).'
  },
  'mestre-dos-chicotes': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Aplica +4 dano e +1,5 m alcance automaticamente em chicotes; o puxão (TR de Fortitude) é de combate.'
  },
  'provocacao-desafiadora': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Calcula usos como Ação Livre (1/2 mod. Presença); a obrigação de ataque do alvo ocorre em turno.'
  },
  'reposicao-sanguinea': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Registra +5 na cura do Vigor Maldito; uso como Ação Bônus ou Reação ocorre em combate.'
  },
  'tecnicas-agressivas-de-escudo': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Calcula o dano Xd6 + FOR do empurrão de escudo; a manobra de Ação Bônus ocorre em combate.'
  },
  'tecnicas-de-empunhadura-dupla': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Soma +1 Defesa automaticamente com duas armas equipadas; o saque duplo ocorre em combate.'
  },
  'tecnicas-de-mobilidade': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Soma +3 m no Deslocamento automaticamente; o teste de Reflexos contra oportunidades é de turno.'
  },
  'tecnicas-de-ocultamento': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Soma +BT automaticamente em Furtividade; a extensão de Desprevenida em surpresa é de combate.'
  },
  'tecnicas-de-reacao-rapida': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Soma +5 na Iniciativa automaticamente; a rerrolagem caso não aja primeiro é manual.'
  },
  'tecnicas-defensivas-de-escudo': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Zera penalidade de DES, soma RD do escudo em Reflexos e calcula usos/descanso; a reação é manual.'
  },
  'tempestade-de-ideias': {
    status: 'partial',
    label: 'Parcialmente automatizado',
    detail: 'Soma +1 no atributo, treina a perícia escolhida e calcula usos/descanso curto; ferramenta fica a critério do jogador.'
  },

  'apaziguador-de-tecnica': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Reação condicional de Golpe de Oportunidade e teste de concentração contra conjuração inimiga.'
  },
  'ataque-infalivel': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Rerrolagem condicional de dano 1× por rodada e proteção contra redução de níveis de dano.'
  },
  'determinado-a-viver': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Acionado manualmente 1× por dia ao falhar nos testes de morte e vantagem neles.'
  },
  'manual-de-tecnica': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Regra especial de criação de feitiço de nível superior e redução de recarga da Técnica Máxima.'
  },
  'movimentos-acrobaticos': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Reação condicional ao ser derrubado (teste oposto de Acrobacia e bônus temporário de 1 rodada).'
  },
  'perceber-oportunidade': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Regra de combate por turno (até 2 Golpes de Oportunidade por rodada com vantagem).'
  },
  'saltador-constante': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Movimentação tática de salto consecutivo e bônus situacional ao terminar ao lado do alvo.'
  },
  'tecnicas-do-sentinela': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Controle de oportunidade em combate (zera deslocamento e reação contra ataques a aliados a 1,5 m).'
  },
  'voto-malevolente': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Regra narrativa para negociação de votos emergenciais sem malefício maior que o benefício.'
  },
  'wrestling': {
    status: 'manual',
    label: 'Não automatizado',
    detail: 'Manobras avançadas de agarrão e arremesso de criatura em combate.'
  }
};

export function getTalentAutomationMeta(talentId: string): TalentAutomationMeta {
  return (
    TALENT_AUTOMATION_META[talentId] || {
      status: 'manual',
      label: 'Não automatizado',
      detail: 'Aplicado manualmente pelo jogador durante a sessão.'
    }
  );
}

export const TALENT_CHOICE_OPTIONS: Record<string, string[]> = {
  'artesao-amaldicoado': ['Ofício (Ferreiro)', 'Ofício (Canalisador)'],
  'incremento-de-atributo': ['Força (+2)', 'Destreza (+2)', 'Constituição (+2)', 'Inteligência (+2)', 'Sabedoria (+2)', 'Presença (+2)'],
  'quebra-de-limites': ['Força (+2)', 'Destreza (+2)', 'Constituição (+2)', 'Inteligência (+2)', 'Sabedoria (+2)', 'Presença (+2)'],
  'mestre-das-armas': [
    'Força (+2) · Treinado em 4 armas',
    'Força (+2) · Efeito de crítico de um grupo',
    'Destreza (+2) · Treinado em 4 armas',
    'Destreza (+2) · Efeito de crítico de um grupo'
  ],
  'mestre-defensivo': ['Força (+2)', 'Constituição (+2)'],
  'resiliencia-melhorada': ['Fortitude (+1 CON)', 'Reflexos (+1 DES)', 'Vontade (+1 SAB)', 'Astúcia (+1 INT)'],
  'tempestade-de-ideias': ['+1 Força', '+1 Destreza', '+1 Constituição', '+1 Inteligência', '+1 Sabedoria', '+1 Presença'],
  'aptidao-desenvolvida': ['Aura (+1)', 'Controle e Leitura (+1)', 'Barreira (+1)', 'Domínio (+1)', 'Energia Reversa (+1)'],
  'especialista-em-concussao': ['+1 Força', '+1 Constituição'],
  'especialista-em-cortes': ['+1 Força', '+1 Destreza'],
  'especialista-em-perfuracao': ['+1 Força', '+1 Destreza'],
  'mestre-da-criacao': ['Ofício (Alquimista)', 'Ofício (Artesão)', 'Ofício (Canalisador)', 'Ofício (Ferreiro)'],
  'estudo-amaldicoado': [
    'Aura + Controle e Leitura',
    'Aura + Barreira',
    'Aura + Domínio',
    'Aura + Energia Reversa',
    'Controle e Leitura + Barreira',
    'Controle e Leitura + Domínio',
    'Controle e Leitura + Energia Reversa',
    'Barreira + Domínio',
    'Barreira + Energia Reversa',
    'Domínio + Energia Reversa'
  ],
  'adepto-de-combate': [
    'Estilo Defensivo',
    'Estilo do Arremessador',
    'Estilo do Duelista',
    'Estilo do Interceptador',
    'Estilo do Protetor',
    'Estilo Distante',
    'Estilo Duplo',
    'Estilo Massivo'
  ],
  'adepto-de-feiticaria': [
    'Feitiço Cruel',
    'Feitiço Distante',
    'Feitiço Duplicado',
    'Feitiço Expansivo',
    'Feitiço Potente',
    'Feitiço Preciso'
  ]
};

const ALL_SKILL_NAMES_FOR_TALENTS = OFFICIAL_SKILLS.map(s => s.name);
const OFICIO_SKILL_NAMES = ALL_SKILL_NAMES_FOR_TALENTS.filter(n => n.startsWith('Ofício'));
const WEAPON_GROUP_OPTIONS = [
  'Arco',
  'Bastão',
  'Besta',
  'Chicote',
  'Dardo',
  'Espada',
  'Faca',
  'Haste',
  'Machado',
  'Martelo',
  'Pugilato',
  'Tiro'
];

export const TALENT_SECONDARY_CHOICE_OPTIONS: Record<string, string[]> = {
  'quebra-de-limites': ['Força (+2)', 'Destreza (+2)', 'Constituição (+2)', 'Inteligência (+2)', 'Sabedoria (+2)', 'Presença (+2)'],
  'tempestade-de-ideias': ALL_SKILL_NAMES_FOR_TALENTS,
  'mestre-da-criacao': OFICIO_SKILL_NAMES,
  'mestre-das-armas': WEAPON_GROUP_OPTIONS
};

export function getTalentSecondaryChoiceOptions(talentId: string, primaryOption?: string): string[] {
  if (talentId === 'mestre-das-armas') {
    if (primaryOption && primaryOption.includes('4 armas')) {
      return [];
    }
    return WEAPON_GROUP_OPTIONS;
  }
  if (talentId === 'quebra-de-limites') {
    return TALENT_SECONDARY_CHOICE_OPTIONS['quebra-de-limites'].filter(o => o !== primaryOption);
  }
  if (talentId === 'mestre-da-criacao') {
    return OFICIO_SKILL_NAMES.filter(o => o !== primaryOption);
  }
  return TALENT_SECONDARY_CHOICE_OPTIONS[talentId] || [];
}

export const OFFICIAL_TALENTS: TalentDefinition[] = [
  {
    id: 'afinidade-com-tecnica',
    nome: 'Afinidade com Técnica',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Ao obter, ganha 1 Feitiço adicional; ganha mais 1 Feitiço adicional nos níveis 5, 10, 15 e 20.',
    bonus: [
      { alvo: 'feiticos_adicionais', valor: 1, quando: 'ao obter' },
      { alvo: 'feiticos_adicionais', valor: 1, quando: 'niveis 5, 10, 15 e 20' }
    ]
  },
  {
    id: 'artesao-amaldicoado',
    nome: 'Artesão Amaldiçoado',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Permite criar Ferramentas Amaldiçoadas (guia na p.153). Torna treinado em Ofício (Ferreiro) ou Ofício (Canalizador) caso não seja; se já for treinado em ambos, vira mestre em um deles à escolha.'
  },
  {
    id: 'ataque-infalivel',
    nome: 'Ataque Infalível',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Uma vez por rodada, depois de rolar o dano de um ataque armado ou desarmado, pode rolar de novo e ficar obrigatoriamente com o novo resultado. Os níveis de dano da sua arma não podem ser reduzidos.',
    recursos: [{ uso: '1 por rodada' }]
  },
  {
    id: 'atencao-infalivel',
    nome: 'Atenção Infalível',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: '+5 em Atenção e não pode ser surpreendido enquanto estiver consciente.',
    bonus: [{ alvo: 'pericia:atencao', valor: 5 }]
  },
  {
    id: 'dedicacao-recompensadora',
    nome: 'Dedicação Recompensadora',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Aumenta os itens de recompensa recebidos conforme o grau do feiticeiro. Os aumentos não são cumulativos entre graus.',
    tabela_por_grau: {
      quarto: [{ qtd: 2, custo: 1 }],
      terceiro: [{ qtd: 2, custo: 2 }],
      segundo: [{ qtd: 1, custo: 2 }, { qtd: 2, custo: 3 }],
      primeiro: [{ qtd: 2, custo: 3 }, { qtd: 1, custo: 4 }],
      especial: [{ qtd: 2, custo: 4 }]
    }
  },
  {
    id: 'favorecido-pela-sorte',
    nome: 'Favorecido pela Sorte',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Possui 3 pontos de sorte. Ao fazer qualquer rolagem, gasta 1 ponto para rolar outro d20 e escolher qual resultado usar (pode decidir depois de ver o primeiro resultado, antes das consequências). Recupera 1 ponto quando um inimigo tira 20 em ataque contra você e todos os pontos em descanso longo.',
    recursos: [{ nome: 'pontos de sorte', maximo: 3, recarga: 'descanso longo', recupera_1_quando: 'inimigo tira 20 em ataque contra você' }]
  },
  {
    id: 'guarda-infalivel',
    nome: 'Guarda Infalível',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Em desastre (falha crítica) em teste de ataque, você não sofre ataque como reação. +3 para resistir a efeitos que reduzam sua Defesa ou imponham penalidades em testes de resistência.'
  },
  {
    id: 'incremento-de-atributo',
    nome: 'Incremento de Atributo',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: { permitido: true, regra: 'apenas uma vez para cada atributo' },
    resumo: 'Aumenta em 2 o valor e o limite de um atributo à escolha.',
    bonus: [
      { alvo: 'atributo_escolhido:valor', valor: 2 },
      { alvo: 'atributo_escolhido:limite', valor: 2 }
    ]
  },
  {
    id: 'investida-aprimorada',
    nome: 'Investida Aprimorada',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Durante uma investida, +3 m de movimento; o bônus de acerto da investida (normalmente +2) passa a ser igual ao seu bônus de treinamento. Se acertar, o alvo faz teste de Atletismo contra o seu e é derrubado em caso de falha.'
  },
  {
    id: 'mestre-das-armas',
    nome: 'Mestre das Armas',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: '+2 em Força ou Destreza (à escolha) e uma opção: tornar-se treinado em quatro armas quaisquer ou receber o efeito de crítico de um grupo de armas à escolha.',
    escolhas: ['forca_ou_destreza+2', 'treinado_em_4_armas_ou_efeito_de_critico_de_um_grupo']
  },
  {
    id: 'mestre-defensivo',
    nome: 'Mestre Defensivo',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: '+2 em Força ou Constituição (à escolha) e treinamento em escudos. Se já for treinado, o escudo ganha RD adicional igual à metade da RD base (Escudo Pesado: 6 passa a 9).'
  },
  {
    id: 'perceber-oportunidade',
    nome: 'Perceber Oportunidade',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Pode fazer Golpes de Oportunidade até duas vezes por rodada em vez do limite comum. Todo golpe de oportunidade seu tem vantagem.'
  },
  {
    id: 'provocacao-desafiadora',
    nome: 'Provocação Desafiadora',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Criatura afetada pela sua ação Provocar, além da desvantagem para atacar outros, deve atacar você ao menos uma vez. Pode usar Provocar como Ação Livre um número de vezes igual à metade do seu modificador de Presença.',
    recursos: [{ nome: 'Provocar como Ação Livre', usos: 'metade do mod. de Presença' }]
  },
  {
    id: 'resiliencia-melhorada',
    nome: 'Resiliência Melhorada',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Escolha um teste de resistência (exceto Integridade): fica treinado nele ou, se já for, vira mestre. O atributo usado nesse TR aumenta em 1.'
  },
  {
    id: 'saltador-constante',
    nome: 'Saltador Constante',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Ao pular, se estiver ao alcance de toque de uma parede ou objeto no fim do movimento, pode pular de novo como ação livre (com o salto reduzido pela metade). Se terminar o movimento com um alvo ao alcance corpo a corpo e atacá-lo, ganha +2 no ataque e, ao acertar, dano adicional igual ao seu modificador de Força.'
  },
  {
    id: 'tecnicas-agressivas-de-escudo',
    nome: 'Técnicas Agressivas de Escudo',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Ao atacar no seu turno, pode usar a Ação Bônus para Empurrar com o escudo. Se empurrar com sucesso, o alvo sofre Xd6 + mod. de Força de dano de impacto (X = mod. de Força). Pode ainda aumentar a distância do empurrão em 4,5 m ou derrubar o alvo.'
  },
  {
    id: 'tecnicas-de-arremesso',
    nome: 'Técnicas de Arremesso',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Com armas de arremesso: +2 para acertar e +3 no dano.',
    bonus: [
      { alvo: 'ataque_arma_arremesso', valor: 2 },
      { alvo: 'dano_arma_arremesso', valor: 3 }
    ]
  },
  {
    id: 'tecnicas-de-reacao-rapida',
    nome: 'Técnicas de Reação Rápida',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: '+5 de Iniciativa. Depois de rolar a iniciativa, se não for o primeiro, pode rolar de novo e ficar com o melhor resultado.',
    bonus: [{ alvo: 'iniciativa', valor: 5 }]
  },
  {
    id: 'tecnicas-defensivas-de-escudo',
    nome: 'Técnicas Defensivas de Escudo',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: 'Em vez de receber penalidade, soma o bônus padrão do escudo em TRs de Reflexos. Um número de vezes igual ao seu Bônus de Treinamento por descanso longo, pode usar a Reação antes de saber o resultado de um TR de Reflexos para reduzir em 3 o valor necessário ao sucesso crítico.',
    recursos: [{ nome: 'reduzir crítico de Reflexos em 3', usos: 'bonus de treinamento', recarga: 'descanso longo' }]
  },
  {
    id: 'tempestade-de-ideias',
    nome: 'Tempestade de Ideias',
    categoria: 'geral',
    prerequisitos: {},
    repetivel: null,
    resumo: '+1 em um atributo à escolha; treinado em uma perícia e uma ferramenta à escolha. Escolha uma perícia já treinada: um número de vezes igual à metade do bônus de treinamento, por descanso curto, pode ter vantagem em um teste com ela.',
    recursos: [{ nome: 'vantagem em perícia treinada escolhida', usos: 'metade do bonus de treinamento', recarga: 'descanso curto' }]
  },
  {
    id: 'adepto-de-medicina',
    nome: 'Adepto de Medicina',
    categoria: 'geral',
    limite_adepto: true,
    prerequisitos: {
      pericias_mestre: ['Medicina'],
      outros: ["Não possuir mais que dois talentos com o nome 'Adepto'"]
    },
    repetivel: null,
    resumo: 'Concede o segundo efeito da habilidade Suporte em Combate, de Suporte (p.102). O valor da cura é baseado no seu nível de personagem, mas a quantidade de usos é reduzida pela metade.'
  },
  {
    id: 'adepto-de-briga',
    nome: 'Adepto de Briga',
    categoria: 'geral',
    limite_adepto: true,
    prerequisitos: {
      pericias_mestre: ['Atletismo'],
      outros: ["Não possuir mais que dois talentos com o nome 'Adepto'"]
    },
    repetivel: null,
    resumo: 'Sem equipamento do grupo Pugilato: +3 em ataques desarmados e o dano desarmado sobe 2 níveis. Se acertar um ataque desarmado sem causar dano, pode Agarrar, Derrubar ou Empurrar o alvo como Ação Livre, com bônus igual à metade do Bônus de Treinamento no teste.',
    bonus: [{ alvo: 'ataque_desarmado', valor: 3, condicao: 'sem equipamento do grupo Pugilato' }]
  },
  {
    id: 'adepto-de-combate',
    nome: 'Adepto de Combate',
    categoria: 'geral',
    limite_adepto: true,
    prerequisitos: {
      pericias_mestre: ['Intuição'],
      outros: ["Não possuir mais que dois talentos com o nome 'Adepto'"]
    },
    repetivel: null,
    resumo: 'Aprende um dos estilos de combate da especialização Especialista em Combate, usando seu Nível de Personagem para os efeitos.'
  },
  {
    id: 'adepto-de-feiticaria',
    nome: 'Adepto de Feitiçaria',
    categoria: 'geral',
    limite_adepto: true,
    prerequisitos: {
      pericias_mestre: ['Feitiçaria'],
      outros: ['Possuir Feitiços', "Não possuir mais que dois talentos com o nome 'Adepto'"]
    },
    repetivel: null,
    resumo: 'Recebe uma Mudança de Fundamento da habilidade Domínio dos Fundamentos de Especialista em Técnica (p.78), exceto Técnica Rápida. Pode reduzir em 1 o custo da Mudança de Fundamento um número de vezes por cena igual ao bônus de treinamento.'
  },
  {
    id: 'alma-inquebravel',
    nome: 'Alma Inquebrável',
    categoria: 'geral',
    prerequisitos: { atributos: [{ opcoes: ['constituicao'], minimo: 14 }] },
    repetivel: null,
    resumo: 'Treinado em Integridade e RD contra Dano na Alma igual a 1/4 do Nível de Personagem.'
  },
  {
    id: 'apaziguador-de-tecnica',
    nome: 'Apaziguador de Técnica',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 8, pericias_treinadas: [{ opcoes: ['Astúcia'] }] },
    repetivel: null,
    resumo: 'Quando um inimigo no seu alcance corpo a corpo usa técnica com conjuração de Ação Comum ou maior, pode fazer um golpe de oportunidade e forçar teste de concentração. Se falhar: Feitiço de dano perde 5 em acerto/CD; Feitiço auxiliar tem benefícios pela metade; Feitiço especial ou outro é anulado. Se anulado, o alvo recupera a ação, não gasta PE e não pode realizar aquele Feitiço.'
  },
  {
    id: 'aptidao-desenvolvida',
    nome: 'Aptidão Desenvolvida',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 4 },
    repetivel: { permitido: true, regra: 'apenas uma vez para cada Aptidão' },
    resumo: 'Escolhe uma aptidão amaldiçoada e aumenta em 1 o nível de aptidão dela.',
    bonus: [{ alvo: 'nivel_aptidao_escolhida', valor: 1 }]
  },
  {
    id: 'determinado-a-viver',
    nome: 'Determinado a Viver',
    categoria: 'geral',
    prerequisitos: {
      pericias_treinadas: [{ opcoes: ['Vontade'] }],
      atributos: [{ opcoes: ['constituicao'], minimo: 16 }]
    },
    repetivel: null,
    resumo: 'Uma vez por dia, na primeira vez que iria cair nos testes de morte, pode ficar com 1 de vida. Todo teste de morte seguinte tem vantagem.',
    recursos: [{ uso: '1 por dia' }]
  },
  {
    id: 'discurso-motivador',
    nome: 'Discurso Motivador',
    categoria: 'geral',
    prerequisitos: { pericias_treinadas: [{ opcoes: ['qualquer perícia de Presença'] }] },
    repetivel: null,
    resumo: 'Gasta 10 minutos fora de combate ou uma Ação Completa em combate: aliados na cena que possam ouvir recebem HP temporário igual a (2 x seu nível) + (mod. de Presença x metade do bônus de treinamento, arredondado para cima). Cada criatura só recebe uma vez por descanso curto ou longo.',
    formula: 'hp_temp = 2*nivel + mod_presenca * ceil(bonus_treinamento / 2)'
  },
  {
    id: 'especialista-em-concussao',
    nome: 'Especialista em Concussão',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 8 },
    repetivel: null,
    resumo: '+1 em Força ou Constituição. Dano de Impacto corpo a corpo sobe 1 nível. Uma vez por turno, ao acertar e causar dano de impacto, move o alvo até 3 m para um espaço desocupado (alvo não pode ser duas categorias de tamanho acima de você).'
  },
  {
    id: 'especialista-em-cortes',
    nome: 'Especialista em Cortes',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 8 },
    repetivel: null,
    resumo: '+1 em Força ou Destreza. Dano Cortante corpo a corpo sobe 1 nível. Uma vez por turno, ao acertar e causar dano cortante, reduz o movimento do alvo em 4,5 m até o início do seu próximo turno.'
  },
  {
    id: 'especialista-em-perfuracao',
    nome: 'Especialista em Perfuração',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 8 },
    repetivel: null,
    resumo: '+1 em Força ou Destreza. Dano Perfurante corpo a corpo sobe 1 nível. Uma vez por turno, ao acertar e causar dano perfurante, pode rolar os dados de dano de novo e usar o melhor total.'
  },
  {
    id: 'mestre-da-criacao',
    nome: 'Mestre da Criação',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 4, outros: ['Treinado em dois Ofícios'] },
    repetivel: null,
    resumo: 'Ao escolher o foco Criação de Itens em um interlúdio, cria 2 itens adicionais (vale para cada vez que escolher o foco no mesmo interlúdio). +2 em duas perícias de ofício à escolha.'
  },
  {
    id: 'mestre-do-arremesso',
    nome: 'Mestre do Arremesso',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 8, talentos: ['tecnicas-de-arremesso'] },
    repetivel: null,
    resumo: 'Armas de arremesso têm o dano aumentado em um dado. O bônus com elas passa a +4 para acertar e +6 no dano, e o alcance aumenta em 6 m.',
    bonus: [
      { alvo: 'ataque_arma_arremesso', valor: 4, substitui: 'tecnicas-de-arremesso' },
      { alvo: 'dano_arma_arremesso', valor: 6, substitui: 'tecnicas-de-arremesso' },
      { alvo: 'alcance_arma_arremesso_m', valor: 6 }
    ]
  },
  {
    id: 'mestre-dos-chicotes',
    nome: 'Mestre dos Chicotes',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 5 },
    repetivel: null,
    resumo: 'Ataques com chicote causam +4 de dano e têm +1,5 m de alcance. Uma vez por turno, ao acertar com chicote, pode forçar um TR de Fortitude; se falhar, você o puxa até 3 m na sua direção.',
    bonus: [
      { alvo: 'dano_chicote', valor: 4 },
      { alvo: 'alcance_chicote_m', valor: 1.5 }
    ]
  },
  {
    id: 'movimentos-acrobaticos',
    nome: 'Movimentos Acrobáticos',
    categoria: 'geral',
    prerequisitos: { pericias_treinadas: [{ opcoes: ['Acrobacia'] }] },
    repetivel: null,
    resumo: 'Ao ser derrubado ou receber a condição caído, faz teste de Acrobacia contra o Atletismo de quem derrubou (ou a CD, se for técnica). Em sucesso, levanta como ação livre sem gastar a ação de movimento e se move 3 m sem provocar golpes de oportunidade; ganha bônus na Defesa igual à metade do mod. de Destreza por 1 rodada.'
  },
  {
    id: 'robustez-aprimorada',
    nome: 'Robustez Aprimorada',
    categoria: 'geral',
    prerequisitos: { atributos: [{ opcoes: ['constituicao'], minimo: 14 }] },
    repetivel: null,
    resumo: 'Ao obter, PV máximo aumenta em valor igual ao seu nível; a cada nível seguinte, +1 PV máximo. Além disso, +2 em testes de Fortitude.',
    bonus: [
      { alvo: 'pv_maximo', valor: 'nivel_atual', quando: 'ao obter' },
      { alvo: 'pv_maximo', valor: 1, quando: 'a cada nivel apos obter' },
      { alvo: 'teste:fortitude', valor: 2 }
    ]
  },
  {
    id: 'tecnicas-de-empunhadura-dupla',
    nome: 'Técnicas de Empunhadura Dupla',
    categoria: 'geral',
    prerequisitos: { atributos: [{ opcoes: ['forca', 'destreza'], minimo: 14 }] },
    repetivel: null,
    resumo: '+1 na Defesa empunhando uma arma em cada mão. Pode lutar com duas armas mesmo que não sejam leves, desde que não tenham as propriedades pesada ou duas mãos. A ação Sacar saca duas armas gastando só metade do movimento da próxima ação de Andar.',
    bonus: [{ alvo: 'defesa', valor: 1, condicao: 'uma arma em cada mão' }]
  },
  {
    id: 'tecnicas-de-mobilidade',
    nome: 'Técnicas de Mobilidade',
    categoria: 'geral',
    prerequisitos: { atributos: [{ opcoes: ['destreza'], minimo: 14 }] },
    repetivel: null,
    resumo: '+3 m de movimento. Uma vez por rodada, ao atacar uma criatura, faz teste de Reflexos contra o de Reflexos do alvo; em sucesso, o alvo não pode fazer ataques de oportunidade contra você pelo resto do turno.',
    bonus: [{ alvo: 'movimento_m', valor: 3 }]
  },
  {
    id: 'tecnicas-de-ocultamento',
    nome: 'Técnicas de Ocultamento',
    categoria: 'geral',
    prerequisitos: { pericias_treinadas: [{ opcoes: ['Furtividade'] }] },
    repetivel: null,
    resumo: 'Bônus adicional em Furtividade igual ao Bônus de Treinamento. Ao deixar uma criatura Desprevenida por ataque surpresa, o prejuízo vale para todos os testes de resistência, não só Reflexos.',
    bonus: [{ alvo: 'pericia:furtividade', valor: 'bonus_treinamento' }]
  },
  {
    id: 'tecnicas-do-sentinela',
    nome: 'Técnicas do Sentinela',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 5 },
    repetivel: null,
    resumo: 'Ao acertar um ataque de oportunidade, o movimento do alvo é reduzido em 4,5 m até o fim do turno dele. Quando uma criatura a 1,5 m de você ataca um alvo além de você, pode usar Reação para atacá-la.'
  },
  {
    id: 'wrestling',
    nome: 'Wrestling',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 4 },
    repetivel: null,
    resumo: 'Quando alguém tenta escapar do seu agarrão, em vez de teste de perícia normal, faz teste de modificador de Força contra o seu (uma vez por rodada). Em uma jogada de ataque, pode soltar o alvo para causar dano adicional igual à metade da Força e deixá-lo caído sem teste; ou arremessá-lo a 3 m x mod. de Força, sofrendo dano de fonte variável (p.327) de Objeto Pesado ou Extremamente Pesado, a critério do Narrador.'
  },
  {
    id: 'voto-malevolente',
    nome: 'Voto Malevolente',
    categoria: 'geral',
    prerequisitos: { nivel_minimo: 12 },
    repetivel: null,
    resumo: 'Votos emergenciais não precisam ter malefício maior que o benefício.'
  },
  {
    id: 'familiaridade-com-tecnica',
    nome: 'Familiaridade com Técnica',
    categoria: 'origem',
    prerequisitos: { nivel_minimo: 12, origem: 'Inato' },
    repetivel: null,
    resumo: 'O Feitiço escolhido como Marca Registrada tem a redução de custo em PE aumentada de 1 para 2 (ou, se for Sustentada, pode reduzir o custo de sustentar em 1). Além disso, pode escolher uma quantidade de Feitiços adicionais como Marca Registrada igual à metade do bônus de treinamento.'
  },
  {
    id: 'manual-de-tecnica',
    nome: 'Manual de Técnica',
    categoria: 'origem',
    prerequisitos: {
      nivel_minimo: 5,
      origem: 'Herdado',
      pericias_treinadas: [{ opcoes: ['História', 'Ocultismo'] }]
    },
    repetivel: null,
    resumo: 'Cria um Feitiço de um nível acima do maior a que tem acesso, com custo 50% maior. Ao ganhar acesso a esse nível, deve aprender o Feitiço criado quando ganhar um novo Feitiço, e então pode criar outro de nível superior. Se já tiver Feitiços de Nível 5, a recarga da Técnica Máxima cai em 1 rodada.'
  },
  {
    id: 'expansao-de-reserva',
    nome: 'Expansão de Reserva',
    categoria: 'origem',
    prerequisitos: { nivel_minimo: 8, origem: 'Derivado' },
    repetivel: null,
    resumo: 'Na característica energia antinatural, recuperar energia da reserva vira ação livre e concede PE temporários igual à metade do bônus de treinamento. A característica passa a ser usável uma vez por descanso longo em vez de por dia.'
  },
  {
    id: 'quebra-de-limites',
    nome: 'Quebra de Limites',
    categoria: 'origem',
    prerequisitos: { nivel_minimo: 6, origem: 'Derivado' },
    repetivel: null,
    resumo: 'Aumenta em 2 o valor de dois atributos diferentes à escolha (exceto o de maior limite) e também aumenta em 2 o limite desses dois atributos.',
    bonus: [
      { alvo: 'dois_atributos_escolhidos:valor', valor: 2 },
      { alvo: 'dois_atributos_escolhidos:limite', valor: 2 }
    ]
  },
  {
    id: 'fisico-aperfeicoado',
    nome: 'Físico Aperfeiçoado',
    categoria: 'origem',
    prerequisitos: { nivel_minimo: 6, origem: 'Feto Amaldiçoado Híbrido' },
    repetivel: null,
    resumo: 'Escolha um dos efeitos abaixo.',
    opcoes: [
      'Deslocamento +4,5 m',
      '+2 em Acrobacia',
      '+2 em Atletismo',
      'Distância de empurrar criatura ou arremessar objeto (Desarmar ou Empurrar) +3 m',
      'Distância de todo pulo aumenta em metade da distância total'
    ]
  },
  {
    id: 'reposicao-sanguinea',
    nome: 'Reposição Sanguínea',
    categoria: 'origem',
    prerequisitos: { nivel_minimo: 6, origem: 'Feto Amaldiçoado Híbrido' },
    repetivel: null,
    resumo: 'A cura do Vigor Maldito pode ser usada como ação bônus ou como reação ao receber dano, e aumenta em 5.',
    bonus: [{ alvo: 'cura_vigor_maldito', valor: 5 }]
  },
  {
    id: 'estudo-amaldicoado',
    nome: 'Estudo Amaldiçoado',
    categoria: 'origem',
    prerequisitos: { nivel_minimo: 8, origem: 'Sem Técnica' },
    repetivel: null,
    resumo: 'Escolhe dois Níveis de Aptidão diferentes e aumenta cada um em 1.',
    bonus: [{ alvo: 'dois_niveis_aptidao_diferentes', valor: 1 }]
  },
  {
    id: 'nocao-e-preparacao',
    nome: 'Noção e Preparação',
    categoria: 'origem',
    prerequisitos: { nivel_minimo: 4, origem: 'Sem Técnica' },
    repetivel: null,
    resumo: '+2 em testes de resistência contra efeitos de aptidões amaldiçoadas; o bônus sobe em +1 nos níveis 8, 12 e 16.',
    bonus: [
      { alvo: 'tr_contra_aptidoes_amaldicoadas', valor: 2 },
      { alvo: 'tr_contra_aptidoes_amaldicoadas', valor: 1, quando: 'niveis 8, 12 e 16' }
    ]
  }
];

const ATTR_SHORT: Record<AttributeName, string> = {
  forca: 'Força',
  destreza: 'Destreza',
  constituicao: 'Constituição',
  inteligencia: 'Inteligência',
  sabedoria: 'Sabedoria',
  presenca: 'Presença'
};

export interface PrerequisiteCheckItem {
  label: string;
  ok: boolean;
}

export interface CharacterContextForTalents {
  level: number;
  originName: string;
  isRestricted: boolean;
  attributes: Record<AttributeName, number>;
  skills: Skill[];
  savingThrows?: Record<AttributeName, { trained: boolean }>;
  techniquesCount: number;
  selectedTalents: SelectedTalent[];
}

export function countAdeptoTalents(selectedTalents: SelectedTalent[]): number {
  const adeptoIds = new Set(
    OFFICIAL_TALENTS.filter(t => t.limite_adepto).map(t => t.id)
  );
  return selectedTalents.filter(t => adeptoIds.has(t.talentId)).length;
}

export function evaluateTalentPrerequisites(
  talent: TalentDefinition,
  ctx: CharacterContextForTalents
): { met: boolean; checks: PrerequisiteCheckItem[] } {
  const checks: PrerequisiteCheckItem[] = [];
  const req = talent.prerequisitos;

  if (req.nivel_minimo) {
    checks.push({
      label: `Nível ${req.nivel_minimo}+`,
      ok: ctx.level >= req.nivel_minimo
    });
  }

  if (req.origem) {
    checks.push({
      label: `Origem: ${req.origem}`,
      ok: ctx.originName.toLowerCase() === req.origem.toLowerCase()
    });
  }

  if (req.atributos) {
    for (const attrReq of req.atributos) {
      const label = `${attrReq.opcoes.map(a => ATTR_SHORT[a]).join(' ou ')} ${attrReq.minimo}+`;
      const ok = attrReq.opcoes.some(a => (ctx.attributes[a] ?? 10) >= attrReq.minimo);
      checks.push({ label, ok });
    }
  }

  if (req.pericias_mestre) {
    for (const skillName of req.pericias_mestre) {
      const sk = ctx.skills.find(s => s.name.toLowerCase() === skillName.toLowerCase());
      checks.push({
        label: `Mestre em ${skillName}`,
        ok: sk?.training === 'especialista'
      });
    }
  }

  if (req.pericias_treinadas) {
    for (const skReq of req.pericias_treinadas) {
      const label = `Treinado em ${skReq.opcoes.join(' ou ')}`;
      const ok = skReq.opcoes.some(opt => {
        if (opt === 'qualquer perícia de Presença') {
          return ctx.skills.some(s => s.attribute === 'presenca' && s.training !== 'destreinado');
        }
        if (opt === 'Astúcia') {
          return (
            ctx.skills.some(s => s.name.toLowerCase() === 'astúcia' && s.training !== 'destreinado') ||
            !!ctx.savingThrows?.inteligencia?.trained
          );
        }
        if (opt === 'Vontade') {
          return (
            ctx.skills.some(s => s.name.toLowerCase() === 'vontade' && s.training !== 'destreinado') ||
            !!ctx.savingThrows?.sabedoria?.trained
          );
        }
        return ctx.skills.some(s => s.name.toLowerCase() === opt.toLowerCase() && s.training !== 'destreinado');
      });
      checks.push({ label, ok });
    }
  }

  if (req.talentos) {
    for (const reqId of req.talentos) {
      const refTalent = OFFICIAL_TALENTS.find(t => t.id === reqId);
      checks.push({
        label: `Talento: ${refTalent ? refTalent.nome : reqId}`,
        ok: ctx.selectedTalents.some(t => t.talentId === reqId)
      });
    }
  }

  if (talent.limite_adepto) {
    const adeptoCount = countAdeptoTalents(ctx.selectedTalents);
    checks.push({
      label: `Máx. 2 talentos 'Adepto' (${adeptoCount}/2)`,
      ok: adeptoCount < 2
    });
  }

  if (req.outros) {
    for (const other of req.outros) {
      if (other.includes("Adepto")) continue;
      if (other === 'Treinado em dois Ofícios') {
        const craftCount = ctx.skills.filter(
          s => s.name.toLowerCase().startsWith('ofício') && s.training !== 'destreinado'
        ).length;
        checks.push({
          label: `Treinado em 2 Ofícios (${craftCount}/2)`,
          ok: craftCount >= 2
        });
      } else if (other === 'Possuir Feitiços') {
        checks.push({
          label: 'Possuir Feitiços',
          ok: !ctx.isRestricted && ctx.techniquesCount > 0
        });
      } else {
        checks.push({ label: other, ok: true });
      }
    }
  }

  return {
    met: checks.every(c => c.ok),
    checks
  };
}
