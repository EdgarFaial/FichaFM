import type {
  AttributeName,
  SavingThrowsMap,
  SelectedAptitude,
  SelectedSpecializationAbility,
  Skill,
  SpecializationId
} from '../types/character';

export interface SpecializationAbilityDefinition {
  id: string;
  name: string;
  specializationId: SpecializationId;
  minLevel: number;
  page: number;
  actionType: string;
  costLabel?: string;
  prerequisitesText?: string;
  repeatable?: boolean;
  description: string;
}

export interface SpecializationBaseFeature {
  name: string;
  minLevel: number;
  page: number;
  description: string;
  subOptions?: Array<{ name: string; description: string }>;
}

export interface SpecializationBlockInfo {
  id: SpecializationId;
  blockTitle: string;
  name: string;
  pages: string;
  focus: string;
  examples: string;
  resourceName: 'PE' | 'Estamina';
  keyAttributes: AttributeName[];
  keyAttributesLabel: string;
  characteristics: {
    hpLevel1: string;
    hpPerLevel: string;
    trainings: string;
    energyPerLevel: string;
    multiclassReq: string;
  };
  baseFeatures: SpecializationBaseFeature[];
  progressionNote: string;
  choiceGroups: Array<{
    title: string;
    page: number;
    items: Array<{ name: string; description: string }>;
  }>;
}

export const SPECIALIZATION_BLOCKS: SpecializationBlockInfo[] = [
  {
    id: 'lutador',
    blockTitle: 'Habilidades de Lutador',
    name: 'Lutador',
    pages: '49–62',
    focus: 'Combate físico, corpo como arma, Empolgação, manobras e aprimoramentos marciais.',
    examples: 'Yuuji Itadori, Kinji Hakari e Hajime Kashimo',
    resourceName: 'PE',
    keyAttributes: ['forca', 'destreza'],
    keyAttributesLabel: 'Força ou Destreza',
    characteristics: {
      hpLevel1: '12 + Modificador de Constituição',
      hpPerLevel: '1d10 (ou 6) + Modificador de Constituição',
      trainings: 'Armas Simples, Armas Marciais e Escudo Leve; Fortitude ou Reflexos; 1 entre Ofício/Atletismo/Acrobacia + 3 perícias quaisquer.',
      energyPerLevel: '4 PE por nível',
      multiclassReq: 'Força ou Destreza 16'
    },
    baseFeatures: [
      {
        name: 'Corpo Treinado',
        minLevel: 1,
        page: 49,
        description: 'Ao realizar ataque desarmado ou com arma marcial, realiza 1 ataque desarmado como Ação Bônus. Dano desarmado torna-se 1d8 (sobe para 1d10 no 5º, 1d12 no 9º, 2d8 no 13º e 2d12 no 17º). Pode usar Força ou Destreza em ataques desarmados e armas marciais.'
      },
      {
        name: 'Empolgação',
        minLevel: 1,
        page: 50,
        description: 'Começa o combate no Nível 1 e sobe +1 por turno ao acertar ataque/manobra (máx. 5; cai 1 se errar/não atacar). Dados: Nv2=1d4, Nv3=1d6, Nv4=2d4, Nv5=2d6. Aprende 2 manobras no 1º nível e +1 nos níveis 6, 12 e 18.',
        subOptions: [
          { name: 'Ajuste', description: 'Uma vez por rodada, adiciona o dado de empolgação no acerto e no dano do ataque.' },
          { name: 'Comando', description: 'Ao atacar, comanda aliado a até 1,5m para atacar o mesmo alvo como reação (custa 1 PE, sem Ataque Extra).' },
          { name: 'Desarme', description: 'Ao acertar, soma dado de empolgação ao dano e força disputa de ataque para o alvo largar um item.' },
          { name: 'Esquiva', description: 'Reação ao sofrer golpe corpo a corpo: reduz o dano em Dado de Empolgação + Mod. Destreza.' },
          { name: 'Trabalho de Pés', description: 'Ação Bônus: aumenta a Defesa pelo Dado de Empolgação até o início do próximo turno.' }
        ]
      },
      { name: 'Reflexo Evasivo', minLevel: 2, page: 50, description: 'RD contra todo dano (exceto alma) igual à metade do nível de Lutador.' },
      { name: 'Implemento Marcial', minLevel: 4, page: 51, description: '+2 na CD de Especialização, Feitiços e Aptidões (+1 nos níveis 8º e 16º).' },
      { name: 'Gosto pela Luta', minLevel: 5, page: 51, description: '+2 em ataque desarmado/marcial (+1 nos níveis 8, 12, 16, 20) e +1 em Fortitude e dano (+1 nos níveis 9, 13, 17).' },
      { name: 'Teste de Resistência Mestre', minLevel: 9, page: 51, description: 'Treinado em um 2º TR e Mestre no TR concedido pela especialização.' },
      { name: 'Empolgação Máxima', minLevel: 11, page: 51, description: 'Dados de empolgação evoluem para 2d4, 2d6, 2d8 e 3d6.' },
      { name: 'Lutador Superior', minLevel: 20, page: 51, description: 'Ataques desarmados causam +1 dado de dano; 1x/rodada faz ataque desarmado como Ação Livre (2 PE); inicia combate com +1 Empolgação.' }
    ],
    progressionNote: 'Recebe 1 Habilidade de Lutador por nível a partir do 2º (ou pode substituir por um Talento). Recebe 1 Aptidão Amaldiçoada ao subir de nível.',
    choiceGroups: [
      {
        title: 'Manobras Finalizadoras (Nv 6 · Empolgação 5, retorna ao Nv 1)',
        page: 62,
        items: [
          { name: 'Ataque Circular', description: 'Alcance +3m; ataca todos os inimigos ao redor causando +5 de dano por alvo.' },
          { name: 'Golpe Certeiro', description: 'Declarar antes de rolar: o resultado da próxima jogada de ataque conta como +10 acima do dado.' },
          { name: 'Quebra Crânio', description: '+2d10 de dano; alvo faz TR Fortitude com CD +5 ou fica Atordoado por 1 rodada.' }
        ]
      }
    ]
  },
  {
    id: 'especialista_combate',
    blockTitle: 'Habilidades de Especialista em Combate',
    name: 'Especialista em Combate',
    pages: '63–77',
    focus: 'Uso especializado de armas, posturas, arsenal, precisão e artes do combate.',
    examples: 'Kento Nanami, Yuta Okkotsu e Atsuya Kusakabe',
    resourceName: 'PE',
    keyAttributes: ['forca', 'destreza', 'sabedoria'],
    keyAttributesLabel: 'Força, Destreza ou Sabedoria',
    characteristics: {
      hpLevel1: '12 + Modificador de Constituição',
      hpPerLevel: '1d10 (ou 6) + Modificador de Constituição',
      trainings: 'Todas as armas e escudos; Fortitude ou Reflexos; 2 entre Ofício/Atletismo/Acrobacia + 3 perícias quaisquer.',
      energyPerLevel: '4 PE por nível',
      multiclassReq: 'Força ou Destreza 16'
    },
    baseFeatures: [
      {
        name: 'Repertório do Especialista',
        minLevel: 1,
        page: 63,
        description: 'Escolhe 1 Estilo de Combate no 1º nível, +1 no 6º e +1 no 12º.',
        subOptions: [
          { name: 'Estilo Defensivo', description: '+2 na Defesa (+1 nos níveis 4, 8, 12 e 16).' },
          { name: 'Estilo do Arremessador', description: 'Saca arma de arremesso como parte do ataque e +2 de dano (+1 nos níveis 4, 8, 12 e 16).' },
          { name: 'Estilo do Duelista', description: 'Arma em uma mão + outra livre: +1 acerto (sobe nos Nv 8/16) e +2 dano (+1 nos níveis 4, 8, 12 e 16).' },
          { name: 'Estilo do Interceptador', description: 'Reação: reduz dano em aliado no alcance em 1d10 + FOR/DES/SAB (+1d10 nos níveis 4, 8, 12 e 16).' },
          { name: 'Estilo do Protetor', description: 'Reação impõe desvantagem contra aliado a até 1,5m ou concede vantagem em TR dele.' },
          { name: 'Estilo Distante', description: 'Armas à distância: +1 acerto (sobe nos Nv 8/16) e +2 dano (+1 nos níveis 4, 8, 12 e 16).' },
          { name: 'Estilo Duplo', description: 'Duas armas: soma atributo no dano da 2ª arma e +1 dano (+1 nos níveis 4, 8, 12 e 16).' },
          { name: 'Estilo Massivo', description: 'Arma de duas mãos ou pesada: rerrola 1 ou 2 nos dados de dano e +1 dano (+1 nos níveis 4, 8, 12 e 16).' }
        ]
      },
      {
        name: 'Artes do Combate',
        minLevel: 1,
        page: 64,
        description: 'Pontos de Preparo = Nível + Mod. Sabedoria (recupera 1 ao abater, 2 com Ação Comum Analisar, metade em descanso curto, total em longo).',
        subOptions: [
          { name: 'Arremesso Ágil', description: '1 Preparo: após ataque corpo a corpo, faz ataque de arremesso como Ação Livre em outro alvo.' },
          { name: 'Distração Letal', description: '1 Preparo: se acertar, reduz Defesa do alvo em metade de SAB por 1 rodada.' },
          { name: 'Execução Silenciosa', description: '1 Preparo: +1d6 de dano contra alvo desprevenido (+1d6 a cada +2 SAB).' },
          { name: 'Golpe Descendente', description: '1 Preparo: ao acertar, ganha +metade de SAB na Defesa por 1 rodada.' },
          { name: 'Investida Imediata', description: '2 Preparo: aproxima Mod. SAB × 1,5m sem ataque de oportunidade e ataca.' }
        ]
      },
      { name: 'Golpe Especial', minLevel: 4, page: 65, description: 'Monta golpes modulares com custo mínimo de 1 PE (Amplo +2, Atroz +1, Impactante +1, Letal +2, Longo +1, Penetrante +2, Preciso +1/+2, Sanguinário +2; redutores Lento -2, Sacrifício -1, Desfocado -1).' },
      { name: 'Implemento Marcial', minLevel: 4, page: 65, description: '+2 na CD de Especialização, Feitiços e Aptidões (+1 nos níveis 8º e 16º).' },
      { name: 'Renovação pelo Sangue', minLevel: 6, page: 65, description: 'Recupera 1 PE ao acertar crítico ou reduzir inimigo a 0 PV.' },
      { name: 'Teste de Resistência Mestre', minLevel: 9, page: 65, description: 'Treinado em um 2º TR e Mestre no TR concedido pela especialização.' },
      { name: 'Autossuficiente', minLevel: 20, page: 65, description: 'Recebe 3 PE temporários ao usar Golpe Especial (6 PE 1x/cena); todos os ataques causam +1 dado de dano.' }
    ],
    progressionNote: 'Recebe 1 Habilidade de Especialista em Combate por nível a partir do 2º (ou Talento). Recebe 1 Aptidão Amaldiçoada ao subir de nível.',
    choiceGroups: [
      {
        title: 'Posturas de Combate (Assumir Postura · Ação Bônus · 1 min)',
        page: 76,
        items: [
          { name: 'Postura do Sol', description: '+2 acerto e +1 dado de dano; -4 na Defesa.' },
          { name: 'Postura da Lua', description: '+3 Defesa, Andar/Desengajar livre, Reação reduz dano em Nível; -4 acerto e sem atributo no dano.' },
          { name: 'Postura da Terra', description: 'Imune a movimento forçado, soma BT em Fortitude e ganha Nível de PV temp por turno.' },
          { name: 'Postura do Dragão', description: 'Ao atacar, inimigos a 1,5m do alvo fazem TR Fortitude ou sofrem metade do dano.' },
          { name: 'Postura da Fortuna', description: 'Rerrola resultados no d20 ≤ BT (até metade do BT vezes/rodada).' },
          { name: 'Postura da Devastação (Nv 6)', description: '+1 acerto e ignora 2 RD cumulativo por golpe no mesmo alvo.' },
          { name: 'Postura da Tempestade (Nv 10)', description: 'Ao acertar, TR Fortitude ou derruba alvo (já caído fica imóvel).' },
          { name: 'Postura do Céu (Nv 12)', description: 'Dobra alcance de ataques, +2 Preparo temp/turno e +2 em todas as perícias.' }
        ]
      },
      {
        title: 'Artes Avançadas (Avanço, Força e Saque)',
        page: 77,
        items: [
          { name: 'Avanço Bumerangue (Avanço)', description: '3 Preparo: salta até 6m e retorna sem oportunidade (+1 Preparo para tiro no retorno).' },
          { name: 'Sombra Descendente (Avanço)', description: '3 Preparo: ataca inimigo em 6m, salta dele e ataca outro em 6m.' },
          { name: 'Nuvens Espirais (Força)', description: 'Ação Completa, 2 Preparo/ataque (até 3): empurra 3m e +2d6 Energético por golpe.' },
          { name: 'Onda do Dragão (Força)', description: '5 Preparo: vantagem no ataque, empurra 6m, +3d12 Energético e ignora metade da RD.' },
          { name: 'Saque Devastador (Saque)', description: '2 Preparo prepara; Reação 4 Preparo apara ataque inimigo e causa +4d10 ignorando RD.' },
          { name: 'Saque Trovão (Saque)', description: '6 Preparo (Ação Completa): move todo deslocamento sem oportunidade atacando todos em 3m.' }
        ]
      }
    ]
  },
  {
    id: 'especialista_tecnica',
    blockTitle: 'Habilidades de Especialista em Técnica',
    name: 'Especialista em Técnica',
    pages: '78–89',
    focus: 'Aprimoramento de técnicas, feitiços, energia amaldiçoada e aptidões.',
    examples: 'Satoru Gojo e Ryomen Sukuna',
    resourceName: 'PE',
    keyAttributes: ['inteligencia', 'sabedoria'],
    keyAttributesLabel: 'Inteligência ou Sabedoria',
    characteristics: {
      hpLevel1: '10 + Modificador de Constituição',
      hpPerLevel: '1d8 (ou 5) + Modificador de Constituição',
      trainings: 'Armas Simples e Armas à Distância; Astúcia ou Vontade; 2 entre Ofício/Feitiçaria/Ocultismo + 2 perícias quaisquer.',
      energyPerLevel: '6 PE por nível + Mod. Atributo de Técnica no máximo',
      multiclassReq: 'Inteligência ou Sabedoria 16'
    },
    baseFeatures: [
      {
        name: 'Domínio dos Fundamentos',
        minLevel: 1,
        page: 78,
        description: 'Aprende 2 Mudanças de Fundamento no 1º nível e +1 no 12º.',
        subOptions: [
          { name: 'Feitiço Cruel', description: '+1 PE para +2 na CD do TR, ou +2 PE para +4 na CD.' },
          { name: 'Feitiço Distante', description: '+2 PE dobra o alcance (ou torna Toque em 9m).' },
          { name: 'Feitiço Duplicado', description: '1x/rodada, gasta 2 × Nível do Feitiço PE para adicionar um 2º alvo.' },
          { name: 'Feitiço Expansivo', description: '+3 PE aumenta a área do Feitiço para 1,5×.' },
          { name: 'Feitiço Potente', description: '+2 PE rerrola até Mod. INT/SAB dados de dano mantendo os melhores.' },
          { name: 'Feitiço Preciso', description: '+1 PE para +2 acerto ou +2 PE para +4 acerto.' },
          { name: 'Feitiço Rápido (Nv 6)', description: '1x/rodada, gasta 2 × Nível PE para reduzir Ação Completa→Comum ou Comum→Bônus.' }
        ]
      },
      { name: 'Conjuração Aprimorada', minLevel: 1, page: 79, description: 'Recebe novos Feitiços em todo nível. Bônus de dano por nível do Feitiço: Nv1/2=+Mod; Nv3=+2×Mod; Nv4=+2×Mod+Nível; Nv5=+2×Mod+2×Nível; Técnica Máxima=+3×Mod+3×Nível.' },
      { name: 'Adiantar a Evolução', minLevel: 4, page: 79, description: 'Libera Feitiços Nv2 no 4º, Nv3 no 7º, Nv4 no 11º e Nv5 no 15º.' },
      { name: 'Teste de Resistência Mestre', minLevel: 9, page: 79, description: 'Treinado em um 2º TR e Mestre no TR concedido pela especialização.' },
      {
        name: 'Foco Amaldiçoado',
        minLevel: 10,
        page: 80,
        description: 'Escolhe 1 foco: Destruição (+1 dano/dado e +BT no dano), Economia (-2 custo de Feitiços, +BT PE máx) ou Refino (+1 Aptidão/Feitiço e +metade BT em CDs e ataques).'
      },
      { name: 'O Honrado', minLevel: 20, page: 80, description: 'Feitiços Nv 1–3 custam metade; +5 na CD e +5 em ataques de Feitiços e Aptidões.' }
    ],
    progressionNote: 'Recebe 1 Habilidade de Especialista em Técnica por nível a partir do 2º (ou Talento). Recebe 1 Aptidão Amaldiçoada ao subir de nível.',
    choiceGroups: []
  },
  {
    id: 'controlador',
    blockTitle: 'Habilidades de Controlador',
    name: 'Controlador',
    pages: '90–101',
    focus: 'Invocações, controle de shikigamis/corpos amaldiçoados e coordenação tática.',
    examples: 'Megumi Fushiguro, Kokichi Muta e Suguru Geto',
    resourceName: 'PE',
    keyAttributes: ['presenca', 'sabedoria'],
    keyAttributesLabel: 'Presença ou Sabedoria',
    characteristics: {
      hpLevel1: '10 + Modificador de Constituição',
      hpPerLevel: '1d8 (ou 5) + Modificador de Constituição',
      trainings: 'Armas Simples e Armas à Distância; Astúcia ou Vontade; 1 entre Ofício/Percepção/Persuasão + 2 perícias quaisquer.',
      energyPerLevel: '5 PE por nível + Mod. Atributo de Técnica no máximo',
      multiclassReq: 'Presença ou Sabedoria 16'
    },
    baseFeatures: [
      { name: 'Treinamento em Controle', minLevel: 1, page: 90, description: 'Inicia com 2 Invocações (+1 nos níveis 3, 6, 9, 10, 12, 15 e 18); +1 invocação ativa simultânea; +1 comando por ação nos níveis 6, 12 e 18.' },
      { name: 'Controle Aprimorado', minLevel: 4, page: 91, description: 'Invocações recebem +2 em testes (+1 por grau acima do 4º) e podem aplicar Aptidões de Controle e Leitura.' },
      {
        name: 'Apogeu',
        minLevel: 6,
        page: 91,
        description: 'Escolhe o estilo de controle: Controle Concentrado (invoca 1 como Ação Livre), Controle Disperso (+1 invocação ativa/ativada e Criar Horda; +1 no 12º) ou Controle Sintonizado (2 PE ação livre para atacar junto, +1 acerto/dano por invocação).'
      },
      { name: 'Teste de Resistência Mestre', minLevel: 9, page: 91, description: 'Treinado em um 2º TR e Mestre no TR concedido pela especialização.' },
      { name: 'Reserva para Invocação', minLevel: 10, page: 91, description: '1x/descanso curto: invoca 2 pela metade do custo ou 1 sem custo (ou Criar Horda pela metade).' },
      { name: 'Ápice do Controle', minLevel: 20, page: 91, description: 'Invocações ganham +2 ações/características sem custo extra; invocar vira Ação Livre (-2 PE se já for); invocações inimigas têm desvantagem contra você.' }
    ],
    progressionNote: 'Recebe 1 Habilidade de Controlador por nível a partir do 2º (ou Talento). Recebe 1 Aptidão Amaldiçoada ao subir de nível.',
    choiceGroups: [
      {
        title: 'Melhorias de Controlador (Pág. 100)',
        page: 100,
        items: [
          { name: 'Agressividade', description: '+1d6 dano (Nv4: +3 dano; Nv8: 1d8; Nv12: +6; Nv16: 1d10; Nv18: 1d12).' },
          { name: 'Resistência', description: '+2 Defesa (Nv4: 2 RD; Nv8: +1 Def; Nv12: +3 RD; Nv16: +1 Def; Nv18: +2 Def).' },
          { name: 'Mobilidade', description: '+1,5m de Deslocamento (+1,5m nos níveis 4, 8, 12, 16 e 18).' },
          { name: 'Precisão', description: '+2 Acerto/CD (Nv4: +2; Nv8: +1 e 1 reroll/cena; Nv12: 1 reroll/rodada; Nv16: +2; Nv18: +2).' }
        ]
      },
      {
        title: 'Invocação Às & Concentrar Poder (Pág. 100–101)',
        page: 100,
        items: [
          { name: 'Invocação Às: Curar', description: 'Ação Livre 1x/descanso: cura 2d10 + PRE/SAB (+1d10 nos níveis 5, 9, 13, 17).' },
          { name: 'Invocação Às: Dano', description: 'Ação Livre 1x/descanso (6m): 2d8 + PRE/SAB (escala até 8d10 no 17º).' },
          { name: 'Invocação Às: Cegar', description: 'Ação Livre 1x/descanso (9m): TR Fortitude ou cegos por 2 turnos (+3m nos níveis 5, 9, 13, 17).' },
          { name: 'Concentrar Poder', description: 'Com apenas 1 invocação marcada ativa: evolui níveis de dano/cura, PV e Defesa/TR nos níveis 6, 12 e 18.' }
        ]
      }
    ]
  },
  {
    id: 'suporte',
    blockTitle: 'Habilidades de Suporte',
    name: 'Suporte',
    pages: '102–113',
    focus: 'Apoio a aliados, análise, proteção, cura com Energia Reversa e sustentação.',
    examples: 'Shoko Ieiri, Hana Kurusu e Kirara Hoshi',
    resourceName: 'PE',
    keyAttributes: ['presenca', 'sabedoria'],
    keyAttributesLabel: 'Presença ou Sabedoria',
    characteristics: {
      hpLevel1: '10 + Modificador de Constituição',
      hpPerLevel: '1d8 (ou 5) + Modificador de Constituição',
      trainings: 'Armas Simples e Escudos; Astúcia ou Vontade; 2 entre Ofício/Medicina/Prestidigitação + 3 perícias quaisquer.',
      energyPerLevel: '5 PE por nível + Mod. Atributo de Técnica no máximo',
      multiclassReq: 'Presença ou Sabedoria 16'
    },
    baseFeatures: [
      { name: 'Suporte em Combate', minLevel: 1, page: 102, description: 'Usa Apoiar como Ação Bônus. Ação Bônus (toque): cura 2d6 + PRE/SAB (2d12 no 4º, 3d12 no 8º, 6d8 no 12º, 6d10 no 16º), usos = Mod. PRE/SAB por descanso.' },
      { name: 'Presença Inspiradora', minLevel: 3, page: 102, description: '2 PE (cena, 9m): aliados ganham +1 em perícias (pode gastar até metade Mod. PRE extra para +1 por PE).' },
      { name: 'Versatilidade', minLevel: 5, page: 103, description: '1 PE para contar como treinado em perícia não treinada (usos = Mod. SAB por descanso).' },
      { name: 'Energia Reversa & Liberação', minLevel: 6, page: 103, description: 'Recebe a aptidão Energia Reversa no 6º nível e Liberação de Energia Reversa no 8º nível.' },
      { name: 'Teste de Resistência Mestre', minLevel: 9, page: 103, description: 'Treinado em um 2º TR e Mestre no TR concedido pela especialização.' },
      { name: 'Medicina Infalível', minLevel: 10, page: 103, description: 'Soma BT em toda cura realizada; metade Nível + BT vezes/descanso pode maximizar dados de cura.' },
      { name: 'Suporte Absoluto', minLevel: 20, page: 103, description: '1x/rodada usa Apoiar como Ação Livre; dobra usos de Suporte em Combate e soma atributo-chave em toda cura.' }
    ],
    progressionNote: 'Recebe 1 Habilidade de Suporte por nível a partir do 2º (ou Talento). Recebe 1 Aptidão Amaldiçoada ao subir de nível.',
    choiceGroups: [
      {
        title: 'Apoios Avançados (Apoio Avançado · +1 nos níveis 6 e 12)',
        page: 113,
        items: [
          { name: 'Apoio Curativo', description: 'Ao apoiar, gasta carga de Suporte em Combate para curar o aliado junto.' },
          { name: 'Apoio Defensivo', description: 'Aumenta a Defesa do aliado apoiado em metade do seu BT por 1 turno.' },
          { name: 'Apoio Focado', description: 'Concede vantagem e +metade do Mod. PRE/SAB no teste do aliado.' },
          { name: 'Apoio Ofensivo', description: 'Gasta 2 PE para realizar um ataque como parte da ação de apoiar.' },
          { name: 'Apoio Estratégico (Nv 6)', description: 'Aumenta a CD do próximo TR forçado pelo aliado em metade do seu BT.' }
        ]
      }
    ]
  },
  {
    id: 'restringido',
    blockTitle: 'Habilidades de Restringido',
    name: 'Restringido',
    pages: '114–126',
    focus: 'Restrição Celestial, combate sem energia, Estilo Marcial, Arsenal Amaldiçoado e Dádivas do Céu.',
    examples: 'Toji Fushiguro e Maki Zenin',
    resourceName: 'Estamina',
    keyAttributes: ['forca', 'destreza', 'constituicao', 'inteligencia', 'sabedoria', 'presenca'],
    keyAttributesLabel: 'Qualquer atributo à escolha',
    characteristics: {
      hpLevel1: '16 + Modificador de Constituição',
      hpPerLevel: '1d12 (ou 7) + Modificador de Constituição',
      trainings: 'Todas as armas e escudos; Fortitude e Reflexos; 1 perícia de Ofício + 4 quaisquer (exceto Feitiçaria).',
      energyPerLevel: '4 Pontos de Estamina iniciais + 4 por nível (0 PE)',
      multiclassReq: 'Exclusiva da origem Restringido; não realiza Multiclasse'
    },
    baseFeatures: [
      { name: 'Restrito pelos Céus', minLevel: 1, page: 114, description: 'Soma FOR ou CON na Defesa (limitado ao nível); começa com 1 ferramenta grau 4 + óculos/lente e 2 Técnicas Marciais (Estilo Marcial, Nv 1–4 nos níveis 1/5/9/15; custam 2/5/8/12 Estamina). Arsenal Amaldiçoado no 2º e Dádivas do Céu nos níveis 4, 8, 12, 16, 20.' },
      { name: 'Ataque Furtivo', minLevel: 2, page: 115, description: '1x/turno contra surpreso/desprevenido ou flanqueado: +1d8 dano (2d8 Nv3, 3d8 Nv6, 4d8 Nv9, 5d8 Nv12, 6d8 Nv15).' },
      { name: 'Versatilidade', minLevel: 2, page: 115, description: '+1 em todas as perícias (+2 no 10º nível).' },
      { name: 'Esquiva Sobre-humana', minLevel: 3, page: 115, description: '+1 em Defesa e Reflexos (+1 nos níveis 9 e 16); a partir do 10º reduz margem de crítico em Reflexos.' },
      { name: 'Implemento Celeste', minLevel: 4, page: 115, description: '+2 na CD de habilidades de restringido e técnicas marciais (+1 nos níveis 8 e 16).' },
      { name: 'Teste de Resistência Mestre', minLevel: 9, page: 115, description: 'Mestre em Fortitude e Reflexos.' },
      { name: 'Restrição Definitiva', minLevel: 10, page: 115, description: 'Vantagem em Furtividade vs usuários de PE; vê traçado da alma; armas sobem 1 nível de dano e +3m deslocamento; Mestre em FOR/DES/CON soma BT inteiro; imune a Expansões de Domínio.' },
      { name: 'Libertação do Destino', minLevel: 20, page: 115, description: 'Resistência a dano físico +1 tipo; +5 em ataques e soma metade do nível ao dano.' }
    ],
    progressionNote: 'Recebe 1 Habilidade de Restringido por nível a partir do 2º (ou Talento) e Dádivas do Céu nos níveis 4, 8, 12, 16 e 20.',
    choiceGroups: [
      {
        title: 'Arsenal Amaldiçoado por Bônus de Treinamento',
        page: 125,
        items: [
          { name: 'BT +2', description: '1 ferramenta de 3º grau e 2 de 4º grau (custo 1–2 inicial; custo 3+ no Nv 5+).' },
          { name: 'BT +3', description: '1 ferramenta de 2º grau e 3 de 3º grau.' },
          { name: 'BT +4', description: '2 ferramentas de 1º grau e 2 de 2º grau.' },
          { name: 'BT +5', description: '1 ferramenta de Grau Especial e 3 de 1º grau.' },
          { name: 'BT +6', description: '2 ferramentas de Grau Especial e 2 de 1º grau.' }
        ]
      },
      {
        title: 'Dádivas do Céu (Níveis 4, 8, 12, 16, 20)',
        page: 126,
        items: [
          { name: 'Agilidade Exímia', description: '+2 em perícias/TR de DES, +3m de movimento e ignora terreno difícil.' },
          { name: 'Físico Robusto', description: 'RD geral igual a metade do nível e +2 em perícias/TR de CON.' },
          { name: 'Força Devastadora', description: '+3m salto, +4,5m em Empurrar e +2 em perícias de FOR.' },
          { name: 'Indulgente a Feitiçaria', description: 'RD vs técnicas igual a metade do nível e +1 Vontade (+1 no Nv10; também Fort/Ref no Nv15).' },
          { name: 'Mente Afiada', description: 'Treinado em +2 perícias, Mestre em 1 perícia e +2 em perícias/TR de INT.' },
          { name: 'Percepção Aguçada', description: '+metade do nível em Atenção, +3 Percepção e +2 em perícias/TR de SAB.' },
          { name: 'Reposição Sanguinária', description: 'Recupera 3 Pontos de Estamina ao matar inimigo que sofreu seu dano.' },
          { name: 'Semblante Cativante', description: 'Mínimo metade de PRE em testes de PRE; Mestre em 1 perícia de PRE e +2 em perícias de PRE.' },
          { name: 'Vigor Infindável', description: '+Nível em PV máximos e +1 Estamina máx a cada 2 níveis.' }
        ]
      }
    ]
  }
];

export const SPECIALIZATION_ABILITY_CHOICES: Record<string, string[]> = {
  'lutador-aptidoes-de-luta': ['Aura (+1)', 'Controle e Leitura (+1)'],
  'lutador-dedicacao-em-arma': ['Katana', 'Espada Curta', 'Clava / Bastão', 'Lança', 'Adaga', 'Outra Arma'],
  'especialista_combate-aptidoes-de-combate': ['Aura (+1)', 'Controle e Leitura (+1)'],
  'especialista_combate-assumir-postura': [
    'Postura do Sol',
    'Postura da Lua',
    'Postura da Terra',
    'Postura do Dragão',
    'Postura da Fortuna',
    'Postura da Devastação (Nv 6)',
    'Postura da Tempestade (Nv 10)',
    'Postura do Céu (Nv 12)'
  ],
  'especialista_combate-aprender-postura': [
    'Postura do Sol',
    'Postura da Lua',
    'Postura da Terra',
    'Postura do Dragão',
    'Postura da Fortuna',
    'Postura da Devastação (Nv 6)',
    'Postura da Tempestade (Nv 10)',
    'Postura do Céu (Nv 12)'
  ],
  'especialista_combate-armas-escolhidas': ['Espadas', 'Hastes', 'Machados', 'Martelos', 'Facas/Adagas', 'Bastões', 'Arcos/Bestas', 'Armas de Fogo', 'Arremesso'],
  'especialista_combate-grupo-favorito': ['Espadas', 'Hastes', 'Machados', 'Martelos', 'Facas/Adagas', 'Bastões', 'Arcos/Bestas', 'Armas de Fogo'],
  'especialista_tecnica-elevar-aptidao': ['Aura (+1)', 'Controle e Leitura (+1)', 'Barreira (+1)', 'Domínio (+1)', 'Energia Reversa (+1)'],
  'controlador-aptidoes-de-controle': ['Aura (+1)', 'Controle e Leitura (+1)', 'Barreira (+1)'],
  'controlador-melhoria-de-controlador': ['Agressividade', 'Resistência', 'Mobilidade', 'Precisão'],
  'suporte-aptidoes-de-suporte': ['Aura (+1)', 'Controle e Leitura (+1)', 'Energia Reversa (+1)'],
  'suporte-apoio-avancado': ['Apoio Curativo', 'Apoio Defensivo', 'Apoio Focado', 'Apoio Ofensivo', 'Apoio Estratégico (Nv 6)'],
  'suporte-apoios-versateis': ['Apoio Curativo', 'Apoio Defensivo', 'Apoio Focado', 'Apoio Ofensivo', 'Apoio Estratégico (Nv 6)'],
  'restringido-respeito-celeste': [
    'Agilidade Exímia',
    'Físico Robusto',
    'Força Devastadora',
    'Indulgente a Feitiçaria',
    'Mente Afiada',
    'Percepção Aguçada',
    'Reposição Sanguinária',
    'Semblante Cativante',
    'Vigor Infindável'
  ]
};

export const OFFICIAL_SPECIALIZATION_ABILITIES: SpecializationAbilityDefinition[] = [
  {
    "id": "lutador-aparar-ataque",
    "name": "Aparar Ataque",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Reação",
    "costLabel": "1 PE",
    "description": "Você rebate um ataque com outro ataque, assim conseguindo aparar um golpe. Quando for alvo de um ataque corpo a corpo, você pode gastar 1 PE e sua reação para realizar uma jogada de ataque contra o atacante. Caso seu teste supere o do inimigo, você evita o ataque."
  },
  {
    "id": "lutador-aparar-projeteis",
    "name": "Aparar Projéteis",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Reação",
    "costLabel": "1 PE",
    "description": "Utilizando de sua agilidade e reflexos, você consegue tentar aparar projéteis em sua direção, reduzindo o dano deles. Quando receber um ataque à distância, você pode gastar 1 PE e sua reação para tentar aparar o projétil, reduzindo o dano recebido em 2d6 + modificador de atributo-chave + bônus de treinamento."
  },
  {
    "id": "lutador-ataque-inconsequente",
    "name": "Ataque Inconsequente",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Parte de Ataque",
    "description": "Você baixa a guarda para atacar de maneira inconsequente, aumentando seu potencial de dano. Uma vez por rodada, ao realizar um ataque, você pode escolher receber vantagem na jogada de ataque e +5 na rolagem de dano dele. Porém, ao realizar um ataque inconsequente, você fica Desprevenido por 1 rodada."
  },
  {
    "id": "lutador-caminho-da-mao-vazia",
    "name": "Caminho da Mão Vazia",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Passiva / Condicional",
    "description": "Mesmo diante a possibilidade de brandir armas marciais, você decide se ater as mãos vazias e se aperfeiçoar nesse caminho. Todo ataque desarmado que você realizar causa dano adicional igual ao seu bônus de treinamento e você soma metade do seu bônus de treinamento em jogadas de ataque desarmados."
  },
  {
    "id": "lutador-complementacao-marcial",
    "name": "Complementação Marcial",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Passiva / Condicional",
    "description": "Suas habilidades marciais complementam certas manobras, deixando-as mais eficientes. Enquanto estiver desarmado ou empunhando uma arma marcial, você recebe um bônus de +2 em testes para Desarmar, Derrubar ou Empurrar, assim como para resistir a esses efeitos."
  },
  {
    "id": "lutador-deboche-desconcertante",
    "name": "Deboche Desconcertante",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Ação Bônus",
    "prerequisitesText": "Treinado em Intimidação",
    "description": "Cheio de si, você consegue debochar de um inimigo de uma maneira que o desconcerta. Como uma Ação Bônus, escolha uma criatura que possa te ver ou ouvir: realize um teste de Intimidação contra um teste de Vontade dela, no qual você recebe um bônus de +2. Caso você suceda, a criatura recebe uma penalidade igual ao seu bônus de treinamento em todos os testes que ela realizar até o começo do seu próximo turno. [Pré-Requisito: Treinado em Intimidação]"
  },
  {
    "id": "lutador-dedicacao-em-arma",
    "name": "Dedicação em Arma",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Passiva / Condicional",
    "description": "Ao invés de contar apenas com seus punhos, você se dedica a certas armas. Escolha três armas para serem suas Armas Dedicadas, as quais não podem possuir as propriedades Duas Mãos ou Pesada, exceto caso já possuam a propriedade Marcial. Suas armas escolhidas passam a ser contadas como marciais, se não forem, e enquanto empunhar uma Arma Dedicada, o dano dela aumenta em 1 nível."
  },
  {
    "id": "lutador-esquiva-rapida",
    "name": "Esquiva Rápida",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Ação Bônus",
    "description": "Com agilidade, você se prepara para esquivar de ataques. Como uma Ação Bônus, realize um teste de Acrobacia contra a Atenção de um inimigo dentro do seu alcance corpo a corpo. Caso suceda no teste, o alvo recebe metade do seu modificador de Destreza como penalidade em jogadas de ataque feitas contra você até o começo do seu próximo turno."
  },
  {
    "id": "lutador-finta-melhorada",
    "name": "Finta Melhorada",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 53,
    "actionType": "Passiva / Condicional",
    "description": "Você desenvolva sua finta para que se torne mais eficiente e se adaptar ao seu corpo. Você pode optar por utilizar Destreza ao invés de Presença em testes de Enganação para fintar. Além disso, acertar um inimigo desprevenido pela sua finta causa um dado de dano adicional."
  },
  {
    "id": "lutador-impacto-misto",
    "name": "Impacto Misto",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 54,
    "actionType": "Passiva / Condicional",
    "description": "Você consegue misturar o uso de armas adequadas com seus ataques desarmados. Quando acertar uma criatura com um ataque com arma marcial, você recebe +2 em jogadas de ataque e dano desarmados até o começo do seu próximo turno. Nos níveis 5, 10, 15 e 20, o bônus em dano aumenta em +1, enquanto nos níveis 6, 12 e 18 o bônus em jogadas de ataque aumenta em +1."
  },
  {
    "id": "lutador-kiai-intimidador",
    "name": "Kiai Intimidador",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 54,
    "actionType": "Ação Livre",
    "description": "Sendo a exteriorização da energia e força corporal, um kiai é liberado diante um bom golpe, intimidando com um grito. Uma vez por rodada, quando conseguir um crítico em um ataque corpo a corpo você pode, como uma ação livre, realizar um teste de Intimidação contra Vontade do alvo e, caso suceda, ela fica Abalada por uma rodada. Se aplicar esta habilidade em uma criatura que já está Abalada, ela fica Amedrontada."
  },
  {
    "id": "lutador-maos-amaldicoadas",
    "name": "Mãos Amaldiçoadas",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 54,
    "actionType": "Passiva / Condicional",
    "description": "Como um feiticeiro, você consegue incorporar o jujutsu em seu combate a curta distância. Quando utilizar um Feitiço ofensivo com alcance de Toque, você pode substituir a jogada de ataque de técnica por uma jogada de ataque corpo a corpo e, também, somar seu modificador de Força ou Destreza no total."
  },
  {
    "id": "lutador-puxar-um-ar",
    "name": "Puxar um Ar",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 54,
    "actionType": "Ação Bônus",
    "description": "Você consegue respirar fundo e puxar as forças guardadas em seu interior para continuar lutando. Você pode, como uma Ação Bônus, realizar uma rolagem do seu dano desarmado e se curar nesse valor. Esta habilidade pode ser usada uma quantidade de vezes igual ao seu bônus de treinamento, por descanso curto ou longo."
  },
  {
    "id": "lutador-quebrando-tudo",
    "name": "Quebrando Tudo",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 54,
    "actionType": "Parte de Ataque",
    "description": "O cenário e ambiente ao seu redor conta com várias armas e, lutando para quebrar tudo, você aprimora seu uso de armas improvisadas. Como parte de um ataque, você pode agarrar um objeto pequeno ou menor adjacente a você. Objetos usados de arma improvisada (Página 326) recebem +1d no dano e são considerados armas marciais."
  },
  {
    "id": "lutador-resistir",
    "name": "Resistir",
    "specializationId": "lutador",
    "minLevel": 2,
    "page": 54,
    "actionType": "Passiva / Condicional",
    "costLabel": "2PE",
    "description": "Você pode utilizar da energia para fortalecer seu corpo e resistir com mais eficiência. Quando realizar um teste de resistência de Fortitude ou Reflexos, você pode gastar até 2PE para receber um bônus de +2 para cada PE gasto."
  },
  {
    "id": "lutador-acao-agil",
    "name": "Ação Ágil",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Passiva / Condicional",
    "costLabel": "2PE",
    "description": "Você otimiza o seu tempo de ação. Uma vez por rodada, você pode gastar 2PE para receber uma Ação Ágil, a qual pode ser utilizada para Andar, Desengajar ou Esconder."
  },
  {
    "id": "lutador-acrobata",
    "name": "Acrobata",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Passiva / Condicional",
    "description": "Ao invés da força, você usa a agilidade para poder saltar. Você passa a utilizar Destreza como atributo para calcular sua distância de pulo, assim como pode utilizar Acrobacia no lugar de Atletismo em testes para aumentar a sua distância de salto."
  },
  {
    "id": "lutador-atacar-e-recuar",
    "name": "Atacar e Recuar",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "prerequisitesText": "Esquiva Rápida",
    "description": "Você consegue atacar e aproveitar a brecha do golpe para se afastar do inimigo. Uma vez por turno, quando acertar uma criatura com um ataque, você pode gastar 1 PE para se mover até 4,5 metros para longe da criatura acertada. Este movimento não causa ataques de oportunidade. [Pré-Requisito: Esquiva Rápida]"
  },
  {
    "id": "lutador-brutalidade",
    "name": "Brutalidade",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Ação Livre",
    "costLabel": "2PE",
    "description": "Existe uma brutalidade guardada no seu interior, a qual pode ser canalizada como uma fúria para combate. Como uma Ação Livre, você pode gastar 2PE para adentrar no estado de Brutalidade: enquanto nesse estado, você recebe +2 em jogadas de ataque corpo a corpo e dano. Entretanto, enquanto estiver em Brutalidade, você não pode manter a concentração nem utilizar Feitiços ou Técnicas de Estilo. Caso já estivesse se concentrando em algo, a concentração quebra. A Brutalidade se encerra no final do seu turno caso você não tenha atacado ninguém nele ou caso você a encerre como uma Ação Livre. Nos níveis 8, 12, 16 e 20 você pode gastar 2 PE a mais para aumentar o bônus em jogadas de ataque e dano em +1."
  },
  {
    "id": "lutador-defesa-marcial",
    "name": "Defesa Marcial",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Complementação Marcial",
    "description": "Você é capaz de incorporar a leveza de seus movimentos em sua defesa. Enquanto estiver desarmado ou empunhando uma arma marcial, você soma 1 + metade do seu Bônus de Treinamento à sua Defesa. [Pré-Requisito: Complementação Marcial]"
  },
  {
    "id": "lutador-devolver-projeteis",
    "name": "Devolver Projéteis",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Reação",
    "prerequisitesText": "Aparar Projéteis",
    "description": "Sua capacidade de aparar é aprimorada, abrindo também oportunidades para os devolver. O dado de Aparar Projéteis se torna 3d10 e soma também o seu Nível de Lutador. Caso você use Aparar Projéteis e o dano se torne nulo ou negativo, você pode devolver o projétil como parte da reação, causando no atacante o dano que você receberia. [Pré-Requisito: Aparar Projéteis]"
  },
  {
    "id": "lutador-fluxo",
    "name": "Fluxo",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Passiva / Condicional",
    "description": "Conforme se empolga, você cada vez mais se aproxima de entrar “na zona”, um estado de completo foco e imersão na luta. A cada nível de empolgação que você subir, você recebe +1 em rolagens de dano e, no começo de toda rodada, recebe 4 pontos de vida temporários para cada nível de empolgação acima do primeiro."
  },
  {
    "id": "lutador-furia-da-vinganca",
    "name": "Fúria da Vingança",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Passiva / Condicional",
    "description": "Seus aliados são importantes, e você irá vingá-los caso necessário. Ao ver um personagem aliado (Invocações não são consideradas) chegar a 0 pontos de vida e cair, você recebe os seguintes benefícios durante uma rodada: seus ataques causam 4 de dano adicional; sua Defesa aumenta em 2; você recebe +2 em TRs de Fortitude e Vontade. Os benefícios são aplicados apenas contra o inimigo alvo da vingança e outras criaturas que tentarem o impedir de alcançá-lo."
  },
  {
    "id": "lutador-imprudencia-motivadora",
    "name": "Imprudência Motivadora",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 55,
    "actionType": "Passiva / Condicional",
    "description": "Em certos momentos, ser imprudente e se desafiar o motiva a triunfar. Ao iniciar uma cena de combate, você pode escolher lutar com uma restrição auto imposta, escolha um dos seus sensos ou membros (como não usar a visão ou não usar uma das pernas), até o final da cena, recebe as mesmas penalidades de perder um membro (Veja Ferimentos Complexos, página 315). Se vencer o combate com a restrição, você recupera uma quantidade de PE igual ao seu nível de personagem; recebe +2 em rolagens de ataque e tem sua margem de crítico reduzida em 1 até o fim da missão atual."
  },
  {
    "id": "lutador-musculos-desenvolvidos",
    "name": "Músculos Desenvolvidos",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 56,
    "actionType": "Passiva / Condicional",
    "description": "Sua força o fez ter músculos desenvolvidos, os quais por consequência acabaram ficando mais preparados para receber golpes, sendo mais difícil o acertar de maneira efetiva. Ao obter esta habilidade, você pode optar por somar seu Modificador de Força ao invés de Destreza em sua Defesa, modificando o cálculo padrão."
  },
  {
    "id": "lutador-redirecionar-forca",
    "name": "Redirecionar Força",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 56,
    "actionType": "Reação",
    "costLabel": "2PE",
    "description": "Você consegue redirecionar um golpe direcionado a você, mudando o alvo. Quando um inimigo errar um ataque corpo a corpo contra você, você pode gastar 2PE e sua reação para tentar redirecionar o ataque: escolha outra criatura dentro do alcance do golpe e, caso o resultado da jogada de ataque dela seja superior à Defesa do novo alvo, ele recebe o ataque."
  },
  {
    "id": "lutador-segura-pra-mim",
    "name": "Segura Pra Mim",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 56,
    "actionType": "Passiva / Condicional",
    "costLabel": "3 PE",
    "description": "Uma criatura agarrada pode ser utilizada como escudo. Quando for alvo de um ataque corpo a corpo ou uma habilidade com alvo único, você pode gastar 3 PE para tentar colocar uma criatura que esteja agarrando na frente, faça um teste de Atletismo contra o Atletismo ou Acrobacia da criatura agarrada. Se for bem sucedido, a criatura recebe os efeitos do ataque ou habilidade no seu lugar e você imediatamente para de agarrar ela."
  },
  {
    "id": "lutador-sobrevivente",
    "name": "Sobrevivente",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 56,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Constituição 16",
    "description": "Como um lutador, você deve sobreviver, recuperando-se quando sente a vitalidade esvaindo. Enquanto estiver com menos da metade dos seus pontos de vida máximos, sempre que começar seu turno, você recupera 1d6 + seu modificador de Constituição em pontos de vida. Esta habilidade não funciona caso esteja Inconsciente ou nos portões da morte. Nos níveis 8, 12, 16 e 20, a cura aumenta em 1d6. [Pré-Requisito: Constituição 16]"
  },
  {
    "id": "lutador-voadora",
    "name": "Voadora",
    "specializationId": "lutador",
    "minLevel": 4,
    "page": 56,
    "actionType": "Passiva / Condicional",
    "costLabel": "3PE",
    "description": "Você consegue investir em uma voadora, acumulando potência conforme a distância aumenta. Quando realizar uma Investida, e estiver desarmado, você pode gastar 3PE para realizar uma Voadora. Caso o faça, você causa 1d8 de dano adicional para cada 3 metros que se deslocar até o alvo, limitado pelo seu modificador de Força ou Destreza."
  },
  {
    "id": "lutador-aprimoramento-marcial",
    "name": "Aprimoramento Marcial",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Passiva / Condicional",
    "description": "Você aprimora suas habilidades marciais para deixar mais difícil resistir as suas técnicas de Lutador. Você passa a somar metade do seu Bônus de Treinamento em sua CD de Especialização."
  },
  {
    "id": "lutador-ataque-extra",
    "name": "Ataque Extra",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Parte de Ataque",
    "costLabel": "2 PE",
    "description": "Você consegue atacar mais rápido, otimizando seus golpes. Ao realizar a ação Atacar, você pode gastar 2 PE para atacar duas vezes ao invés de uma."
  },
  {
    "id": "lutador-brutalidade-sanguinaria",
    "name": "Brutalidade Sanguinária",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Brutalidade",
    "description": "Em meio a brutalidade, o sangue pode o renovar. Enquanto no estado de Brutalidade, sempre que tiver um acerto crítico ou reduzir a vida de uma criatura a 0 ou menos, você aumenta o nível de dano dos seus ataques corpo a corpo em 1, acumulando até um limite igual ao seu bônus de treinamento. Esse aumento dura enquanto permanecer com o estado de Brutalidade ativo. [Pré-Requisito: Brutalidade]"
  },
  {
    "id": "lutador-corpo-calejado",
    "name": "Corpo Calejado",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Passiva / Condicional",
    "description": "De tanto combater e receber golpes, todo seu corpo já está calejado e mais resistente. Você passa a adicionar metade do seu Modificador de Constituição na sua Defesa e recebe pontos de vida adicionais igual ao seu nível de Lutador."
  },
  {
    "id": "lutador-eliminar-e-continuar",
    "name": "Eliminar e Continuar",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Passiva / Condicional",
    "description": "Eliminar um inimigo e o ver cair serve apenas como um incentivo para continuar. Sempre que um inimigo ao qual você causou dano cair ou morrer dentro de 9 metros, você recebe 2d6 + nível de personagem + modificador de atributo-chave em PV temporários, os quais acumulam. No nível 8, o valor aumenta para 3d6, no nível 12 aumenta para 4d6, no nível 16 aumenta para 4d8 e no nível 20 aumenta para 4d12."
  },
  {
    "id": "lutador-foguete-sem-re",
    "name": "Foguete Sem Ré",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Ação Completa",
    "costLabel": "6 PE",
    "description": "Se dedicando a avançar sem olhar para trás, você consegue usar da sua energia para o impulsionar em uma investida direta. Como uma ação completa, você gasta 6 PE para se mover até uma distância igual ao dobro do seu deslocamento; sempre que passar por uma criatura durante essa investida, ela deve realizar um teste de resistência de Reflexos, sofrendo Xd10 + modificador de Força ou Destreza (onde X é o seu bônus de treinamento) de dano de Impacto e não podendo realizar Ataques de Oportunidade contra você em uma falha. Ao terminar seu movimento adjacente a uma criatura, você pode realizar um ataque contra ela."
  },
  {
    "id": "lutador-golpe-da-mao-aberta",
    "name": "Golpe da Mão Aberta",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Ação Comum",
    "costLabel": "4 PE",
    "description": "Você é capaz de realizar um ataque potente, utilizando a palma da mão. Como uma ação comum, você pode gastar 4 PE para realizar um golpe de mão aberta. Você realiza um ataque desarmado contra um alvo dentro do seu alcance corpo a corpo e, em um acerto, ele deve realizar um teste de resistência de Fortitude e, em um fracasso, ele fica Desorientado, Enjoado e Exposto até o início do seu próximo turno. O Golpe da Mão Aberta conta como um ataque desarmado para propósitos de habilidades que apenas funcionam com ataques e você não pode usar ataque extra com esse golpe."
  },
  {
    "id": "lutador-ignorar-dor",
    "name": "Ignorar Dor",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Passiva / Condicional",
    "description": "Seu desejo por uma boa luta é constante, permitindo-o até mesmo ignorar parte da dor que seja infligida em você. Você recebe redução de danos contra todos os tipos, menos alma, igual ao seu nível de empolgação atual. Contra danos físicos, a redução de dano é dobrada."
  },
  {
    "id": "lutador-manobras-finalizadoras",
    "name": "Manobras Finalizadoras",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 57,
    "actionType": "Parte de Ataque",
    "description": "Após toda uma sequência empolgante, você sabe exatamente como finalizar o seu combo com uma manobra ainda mais impactante. Você libera acesso a novas manobras, listadas no final da especialização. Ao realizar um ataque, você pode realizar uma Manobra Finalizadora."
  },
  {
    "id": "lutador-poder-corporal",
    "name": "Poder Corporal",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 58,
    "actionType": "Parte de Ataque",
    "prerequisitesText": "Caminho da Mão Vazia",
    "description": "Cultivando e priorizando seu próprio corpo, você expande o poder dele. O dano de seus ataques desarmados aumenta em 2 níveis e, uma vez por rodada, ao realizar um ataque desarmado, você pode escolher realizar uma Manobra como parte do ataque, aplicando seu efeito juntamente do dano. [Pré-Requisito: Caminho da Mão Vazia]"
  },
  {
    "id": "lutador-potencia-superior",
    "name": "Potência Superior",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 58,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Complementação Marcial",
    "description": "A potência que você consegue colocar em suas manobras se torna superior. Quando Derrubar um inimigo com sucesso, ele também recebe 2d6 + seu modificador de Força de dano de impacto; quando Empurrar um inimigo, a distância padrão se torna 4,5 metros ao invés de 1,5 metros. [Pré-Requisito: Complementação Marcial]"
  },
  {
    "id": "lutador-sequencia-inconsequente",
    "name": "Sequência Inconsequente",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 58,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Ataque Inconsequente",
    "description": "Não se limitando a apenas um ataque, você assume uma postura inconsequente durante todo seu período de atacar. Quando utilizar Ataque Inconsequente, você passa a receber o dano adicional em todos seus ataques realizados durante o turno. [Pré-Requisito: Ataque Inconsequente]"
  },
  {
    "id": "lutador-um-com-a-arma",
    "name": "Um com a Arma",
    "specializationId": "lutador",
    "minLevel": 6,
    "page": 58,
    "actionType": "Reação",
    "prerequisitesText": "Dedicação em Arma",
    "description": "Você começa a se tornar apenas um com as armas para as quais se dedicou. Uma quantidade de vezes igual a metade do seu nível de Lutador, por descanso curto, suas armas dedicadas conseguem superar resistência ao tipo de dano delas em um ataque. Caso erre o ataque, o uso não é consumido. Uma vez por rodada, ao ser desarmado de uma das suas armas dedicadas, você pode utilizar sua reação para evitar, mantendo-se em posse da arma. [Pré-Requisito: Dedicação em Arma]"
  },
  {
    "id": "lutador-aptidoes-de-luta",
    "name": "Aptidões de Luta",
    "specializationId": "lutador",
    "minLevel": 8,
    "page": 59,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Você aprimora suas aptidões de energia necessárias para a luta. Ao obter esta habilidade, você pode aumentar o seu nível de aptidão em Aura ou Controle e Leitura em 1. Você pode pegar esta habilidade duas vezes, uma para cada aptidão."
  },
  {
    "id": "lutador-ataques-ressoantes",
    "name": "Ataques Ressoantes",
    "specializationId": "lutador",
    "minLevel": 8,
    "page": 59,
    "actionType": "Parte de Ataque",
    "costLabel": "2 PE",
    "description": "O impacto dos seus ataques ressoa e atinge outros inimigos próximos do seu alvo. Ao realizar um ataque contra um inimigo, você pode gastar 2 pontos de energia amaldiçoada para que todos os inimigos adjacentes ao alvo, com a Defesa inferior ao resultado do seu ataque, recebam dano igual a metade do dano causado no alvo."
  },
  {
    "id": "lutador-brutalidade-aprimorada",
    "name": "Brutalidade Aprimorada",
    "specializationId": "lutador",
    "minLevel": 8,
    "page": 59,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Brutalidade",
    "description": "Aprimorando no fluxo que você impõe no seu corpo, ele te deixa ainda mais resistente. Ao entrar no estado de brutalidade, você recebe uma quantidade de pontos de vida temporários igual ao seu nível + modificador do atributo para CD de Especialização. O bônus inicial em dano se torna +4 e o aumento no dano por ponto de energia adicional gasto se torna +2. [Pré-Requisito: Brutalidade]"
  },
  {
    "id": "lutador-feitico-e-punho",
    "name": "Feitiço e Punho",
    "specializationId": "lutador",
    "minLevel": 8,
    "page": 59,
    "actionType": "Passiva / Condicional",
    "costLabel": "2PE",
    "prerequisitesText": "Mãos Amaldiçoadas",
    "description": "Com precisão, você consegue agir rapidamente para utilizar do jujutsu e complementar com seu corpo. Uma vez por rodada, quando utilizar um Feitiço de dano com alvo único, você pode gastar 2PE para realizar um ataque corpo a corpo contra o mesmo alvo, desde que ele esteja dentro do seu alcance. [Pré-Requisito: Mãos Amaldiçoadas]"
  },
  {
    "id": "lutador-golpear-brecha",
    "name": "Golpear Brecha",
    "specializationId": "lutador",
    "minLevel": 8,
    "page": 59,
    "actionType": "Reação",
    "costLabel": "2PE",
    "prerequisitesText": "Aparar Ataque",
    "description": "Você consegue aproveitar de um golpe aparado para atacar a brecha que se abre na defesa do inimigo. Quando utilizar Aparar Ataque e conseguir aparar com sucesso, você pode gastar 2PE adicionais para realizar um ataque contra o inimigo como parte da reação. [Pré-Requisito: Aparar Ataque]"
  },
  {
    "id": "lutador-oportunista",
    "name": "Oportunista",
    "specializationId": "lutador",
    "minLevel": 8,
    "page": 59,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Você sabe aproveitar bem brechas na defesa dos inimigos. Uma vez por rodada, quando um inimigo dentro do seu alcance corpo a corpo é atingido por um ataque de uma criatura o flanqueando, você pode gastar 2 PE para fazer um ataque corpo a corpo contra a criatura."
  },
  {
    "id": "lutador-pancada-desnorteante",
    "name": "Pancada Desnorteante",
    "specializationId": "lutador",
    "minLevel": 8,
    "page": 59,
    "actionType": "Passiva / Condicional",
    "description": "Uma boa pancada deixa qualquer um despreparado para o que vem a seguir. Quando conseguir um acerto crítico em um ataque corpo a corpo, você pode fazer com que o alvo do ataque receba desvantagem contra um TR à sua escolha, até o início do seu próximo turno."
  },
  {
    "id": "lutador-punhos-letais",
    "name": "Punhos Letais",
    "specializationId": "lutador",
    "minLevel": 8,
    "page": 59,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Poder Corporal",
    "description": "Não há necessidade de armas se o seu corpo já é a mais letal entre elas. Enquanto estiver desarmado, sua margem de crítico diminui em 1 e seus ataques ignoram RD igual ao seu bônus de treinamento. [Pré-Requisito: Poder Corporal]"
  },
  {
    "id": "lutador-alma-quieta",
    "name": "Alma Quieta",
    "specializationId": "lutador",
    "minLevel": 10,
    "page": 60,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Vontade",
    "description": "Sua alma é imperturbável durante uma boa luta. Você recebe vantagem para resistir às seguintes condições: Condenado, Enfeitiçado e Fragilizado. [Pré-Requisito: Treinado em Vontade]"
  },
  {
    "id": "lutador-corpo-sincronizado",
    "name": "Corpo Sincronizado",
    "specializationId": "lutador",
    "minLevel": 10,
    "page": 60,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Fortitude",
    "description": "Seu corpo está sempre em sincronia. Você recebe vantagem para resistir às seguintes condições: Caído e Exposto. [Pré-Requisito: Treinado em Fortitude]"
  },
  {
    "id": "lutador-empolgar-se",
    "name": "Empolgar-Se",
    "specializationId": "lutador",
    "minLevel": 10,
    "page": 60,
    "actionType": "Passiva / Condicional",
    "description": "Em certos momentos, a própria antecipação que você guarda para uma luta pode se transformar na empolgação necessária. Uma quantidade de vezes igual ao seu Bônus de treinamento, por descanso longo, você pode escolher subir dois níveis de empolgação, ao invés de um, no começo de um turno em que ele aumentaria."
  },
  {
    "id": "lutador-impacto-demolidor",
    "name": "Impacto Demolidor",
    "specializationId": "lutador",
    "minLevel": 10,
    "page": 60,
    "actionType": "Ação Comum",
    "prerequisitesText": "Potência Superior",
    "description": "Você consegue colocar tanta força em um golpe que o alvo se torna uma bola de demolição. Como uma Ação Comum, realize uma jogada de ataque corpo a corpo contra um alvo dentro do seu alcance corpo a corpo e, caso acerte, você causa o dano do ataque e realiza a ação Empurrar como parte dele: a distância total que o alvo será empurrado é dobrada e ele quebra todo objeto ou obstáculos em sua parede, como paredes ou contêiners, recebendo o Dano de Fontes Externas (p.327). Não é possível utilizar Ataque Extra nesta ação. [Pré-Requisito: Potência Superior]"
  },
  {
    "id": "lutador-insistencia",
    "name": "Insistência",
    "specializationId": "lutador",
    "minLevel": 10,
    "page": 60,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Ignorar Dor",
    "description": "Deixando o seu desejo se ampliar ainda mais, você se torna um lutador insistente e difícil de derrubar. Uma vez por cena, caso você fosse ter os seus pontos de vida reduzidos a 0, você pode escolher retornar ao nível de empolgação 1 para continuar de pé, curando-se em um valor igual a uma rolagem de dano do seu ataque desarmado. Após usar essa habilidade, até que realize um descanso longo, o seu nível máximo de empolgação abaixa em 1. [Pré-Requisito: Ignorar Dor]"
  },
  {
    "id": "lutador-mente-em-paz",
    "name": "Mente em Paz",
    "specializationId": "lutador",
    "minLevel": 10,
    "page": 60,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Astúcia",
    "description": "Sua mente continua em paz mesmo durante o combate. Você recebe vantagem para resistir às seguintes condições Amedrontado, Atordoado e Confuso. [Pré-Requisito: Treinado em Astúcia]"
  },
  {
    "id": "lutador-armas-absolutas",
    "name": "Armas Absolutas",
    "specializationId": "lutador",
    "minLevel": 12,
    "page": 61,
    "actionType": "Passiva / Condicional",
    "costLabel": "2PE",
    "prerequisitesText": "Um Com a Arma",
    "description": "Sua dominância com as Armas Dedicadas chega ao ápice, tornando-as uma parte íntegra de si mesmo. Enquanto estiver empunhando uma Arma Dedicada, você pode gastar 2PE para receber os seguintes bônus por uma rodada: você escolhe aumentar sua Defesa em 3 ou receber +3 em Jogadas de Ataque e, uma vez por ataque, ao errar com uma arma dedicada, você pode rolar novamente o ataque, ficando com o melhor resultado. Para cada rodada após a primeira, você deve gastar mais 2PE para manter, ou os bônus se encerram. [Pré-Requisito: Um Com a Arma]"
  },
  {
    "id": "lutador-corpo-arsenal",
    "name": "Corpo Arsenal",
    "specializationId": "lutador",
    "minLevel": 12,
    "page": 61,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Punhos Letais",
    "description": "Você se torna plenamente consciente do complexo arsenal que o seu corpo é, podendo o utilizar ofensivamente de diferentes maneiras. Quando realizar um acerto crítico com um ataque desarmado, você pode optar por infligir o efeito de um grupo adicional entre Bastão, Haste ou Martelo. [Pré-Requisito: Punhos Letais]"
  },
  {
    "id": "lutador-seja-agua",
    "name": "Seja Água",
    "specializationId": "lutador",
    "minLevel": 12,
    "page": 61,
    "actionType": "Passiva / Condicional",
    "description": "Não se colocando dentro de uma única forma, você aprende a se mover como a água, adaptando-se e não se prendendo. Seu Deslocamento aumenta em 3 metros, você ignora terreno difícil por fontes físicas (como detritos ou solo destruído) e, uma vez por rodada, pode evitar ser agarrado sem a necessidade de teste."
  },
  {
    "id": "lutador-tempestade-sufocante",
    "name": "Tempestade Sufocante",
    "specializationId": "lutador",
    "minLevel": 12,
    "page": 61,
    "actionType": "Passiva / Condicional",
    "description": "Seus golpes marciais são tão rápidos e potentes que se tornam uma tempestade que sufoca e destrói a guarda dos inimigos. Para cada ataque corpo a corpo desarmado ou com arma marcial que você acertar em um mesmo alvo, ele recebe -1 na Defesa e em Testes de Resistência realizados contra você, acumulando até um máximo igual ao seu bônus de treinamento. O prejuízo dura até o começo do próximo turno da criatura afetada."
  },
  {
    "id": "lutador-corpo-supremo",
    "name": "Corpo Supremo",
    "specializationId": "lutador",
    "minLevel": 16,
    "page": 61,
    "actionType": "Passiva / Condicional",
    "description": "Você alcançou um alto nível como lutador e levou seu corpo ao limite. Você recebe mais 3 metros de movimento adicionais, +4 na sua Defesa e redução de dano igual a metade do seu nível de personagem contra dano cortante, perfurante e de impacto, além de mais um tipo à sua escolha, exceto alma. Contra os outros tipos de dano não escolhidos, a redução de dano é igual a 1/4 do seu nível."
  },
  {
    "id": "lutador-duro-na-queda",
    "name": "Duro na Queda",
    "specializationId": "lutador",
    "minLevel": 16,
    "page": 61,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Vontade",
    "description": "Quando estiver nas portas da morte, você pode escolher receber uma falha garantida para fazer um teste de Vontade contra a CD X, sendo X igual a 15 + 1 para cada 3 pontos de vida negativos. Se passar, você levanta com 1 de vida e recebe 1 ponto de exaustão. [Pré-Requisito: Treinado em Vontade]"
  },
  {
    "id": "especialista_combate-arremessos-potentes",
    "name": "Arremessos Potentes",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 67,
    "actionType": "Passiva / Condicional",
    "costLabel": "1PE",
    "description": "Você se torna capaz de arremessar armas com mais potência. Seus ataques com armas de arremesso contam como um nível de dano acima. Além disso, no começo do seu turno, você pode gastar 1PE para fazer com que seus ataques com armas de arremesso ignorem RD igual ao seu bônus de treinamento."
  },
  {
    "id": "especialista_combate-arsenal-ciclico",
    "name": "Arsenal Cíclico",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 67,
    "actionType": "Ação Livre",
    "description": "Ao invés de se limitar a uma única arma, você mantém uma ciclagem do seu arsenal para golpear com eficiência. Uma vez por rodada, você pode sacar ou trocar um item com uma ação livre. Ao realizar um golpe com um grupo de armas e trocar para outra arma de outro grupo na mesma rodada ou na próxima, você recebe +1d até o fim do seu próximo turno com a arma trocada."
  },
  {
    "id": "especialista_combate-assumir-postura",
    "name": "Assumir Postura",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 67,
    "actionType": "Passiva / Condicional",
    "description": "A postura que uma pessoa mantém em combate molda suas capacidades, fornecendo grandes benefícios. Ao obter esta habilidade, você recebe acesso às posturas, explicadas e listadas no final da especialização."
  },
  {
    "id": "especialista_combate-disparos-sincronizados",
    "name": "Disparos Sincronizados",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 67,
    "actionType": "Passiva / Condicional",
    "description": "Você consegue sincronizar seus disparos e tiros, fazendo-os parecer um só. Caso esteja manejando duas armas a distância ou de fogo, você pode usar suas ações de ataque juntas para tentar sincronizar os dois tiros. Realize os dois ataques e, caso ambos acertem, você combina o dano em uma única instância, depois adicionando efeitos aplicáveis para ambas as armas, além de aplicar resistências ou fraquezas apenas uma vez."
  },
  {
    "id": "especialista_combate-escudeiro-agressivo",
    "name": "Escudeiro Agressivo",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 67,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "Seu uso do escudo é não só defensivo, mas também agressivo. Uma vez por rodada, ao realizar uma ação de ataque e estiver empunhando um escudo, você pode gastar 1 ponto de energia amaldiçoada para fazer um ataque adicional com o escudo."
  },
  {
    "id": "especialista_combate-extensao-do-corpo",
    "name": "Extensão do Corpo",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 67,
    "actionType": "Passiva / Condicional",
    "description": "Suas armas são praticamente extensões do seu próprio corpo. Seu alcance em ataques com armas corpo a corpo aumenta em 1,5 metros e você recebe um bônus de +2 em jogadas de ataque e em testes para evitar ser desarmado."
  },
  {
    "id": "especialista_combate-flanqueador-superior",
    "name": "Flanqueador Superior",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 67,
    "actionType": "Passiva / Condicional",
    "description": "Você sabe perfeitamente como manter um flanco perigoso. Enquanto estiver flanqueando uma criatura, a criatura flanqueada recebe -2 em testes de resistência."
  },
  {
    "id": "especialista_combate-golpe-falso",
    "name": "Golpe Falso",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 67,
    "actionType": "Reação",
    "description": "Você é capaz de fingir desferir um golpe, distraindo seus inimigos para auxiliar aliados. Como reação a um aliado atacando um inimigo dentro do seu alcance de ataque, você realiza o golpe falso. O inimigo deve realizar um TR de Astúcia e, caso falhe, o seu aliado recebe vantagem no teste de ataque."
  },
  {
    "id": "especialista_combate-golpes-potentes",
    "name": "Golpes Potentes",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Passiva / Condicional",
    "description": "Seus golpes se tornam inatamente mais potentes, sendo capaz de manejar armas extraindo seu máximo. Sempre que você estiver usando uma arma com a qual você seja treinado o dano dela aumenta em um nível e suas rolagens de dano recebem um bônus de +2."
  },
  {
    "id": "especialista_combate-indomavel",
    "name": "Indomável",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "Em combate, você não se deixa render, resistindo ao que vier. Uma quantidade de vezes por descanso curto ou longo igual a metade do seu nível de personagem, você pode gastar 1 ponto de energia amaldiçoada para rolar novamente um teste de resistência em que você falhar, ficando com o melhor resultado."
  },
  {
    "id": "especialista_combate-pistoleiro-iniciado",
    "name": "Pistoleiro Iniciado",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Passiva / Condicional",
    "description": "Atirando com volatilidade, você consegue impor mais poder nas suas armas em troca de um risco maior. Quando for realizar um ataque com uma arma de fogo, antes da jogada de ataque, você pode escolher aumentar a margem de Emperrar em 2 e, em troca, você causa 1 dado de dano adicional caso acerte."
  },
  {
    "id": "especialista_combate-posicionamento-ameacador",
    "name": "Posicionamento Ameaçador",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Passiva / Condicional",
    "description": "Você sabe se posicionar de maneira estratégica, fazendo com que um inimigo que possa o ver te reconheça como uma constante ameaça, mesmo distante. A menos que esteja furtivo, você pode conceder os benefícios de Flanco para aliados, mesmo utilizando armas a distância ou de fogo, desde que o alvo do flanco esteja dentro do primeiro alcance da sua arma."
  },
  {
    "id": "especialista_combate-precisao-definitiva",
    "name": "Precisão Definitiva",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "Você se torna capaz de canalizar a energia amaldiçoada na sua arma de maneira a alcançar uma precisão definitiva, seja para acertar ou para destruir. Quando faz um ataque, você pode gastar 1 ponto de energia amaldiçoada para receber +2 na rolagem para acertar. A cada quatro níveis, você pode gastar 1 ponto a mais para aumentar o bônus em +2. Você também pode optar por adicionar esse bônus na rolagem de dano ao invés da de acerto, com um bônus de +4 ao invés de +2 para esse uso."
  },
  {
    "id": "especialista_combate-presenca-suprimida",
    "name": "Presença Suprimida",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Passiva / Condicional",
    "description": "A furtividade e discrição podem ser essenciais em um combate, para se mover de maneira apropriada. Você recebe um bônus de +2 em rolagens de Furtividade. Sua penalidade em furtividade por atacar e fazer outras ações chamativas é reduzida para -5."
  },
  {
    "id": "especialista_combate-revigorar",
    "name": "Revigorar",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Ação Bônus",
    "description": "Diante o quão extenso e cansativo um combate pode ser, você é capaz de focar e recuperar seu vigor. Uma quantidade de vezes igual ao seu bônus de treinamento você pode usar sua ação bônus para se curar em um valor igual a 1d10 + o dobro do seu modificador de Constituição + bônus de treinamento, aumentando em um dado a cada 4 níveis. Você recupera todos os usos em um descanso longo ou metade em um descanso curto."
  },
  {
    "id": "especialista_combate-tiro-falso",
    "name": "Tiro Falso",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Reação",
    "description": "Você consegue fingir falsos disparos, distraindo um inimigo. Como reação a um aliado atacando um inimigo dentro do seu alcance de ataque, caso esteja manejando uma arma a distância ou de fogo, você realiza um tiro falso, fingindo que dispararia. O inimigo deve realizar um TR de Astúcia e, caso falhe, o seu aliado recebe vantagem no teste de ataque."
  },
  {
    "id": "especialista_combate-zona-de-risco",
    "name": "Zona de Risco",
    "specializationId": "especialista_combate",
    "minLevel": 2,
    "page": 68,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Ter uma arma com o alcance maior o permite criar uma efetiva zona de risco. Uma vez por rodada, se estiver empunhando uma arma corpo-a-corpo com a propriedade Estendida e um inimigo entrar no seu alcance de ataque, você pode gastar 2 pontos de energia amaldiçoada para realizar um ataque contra ele."
  },
  {
    "id": "especialista_combate-aprender-postura",
    "name": "Aprender Postura",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Assumir Postura",
    "description": "Você continua seu estudo sobre as posturas utilizadas em combate, expandindo seu repertório. Você aprende uma postura adicional à sua escolha. No 10° nível você aprende outra postura. [Pré-Requisito: Assumir Postura]"
  },
  {
    "id": "especialista_combate-armas-escolhidas",
    "name": "Armas Escolhidas",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Passiva / Condicional",
    "description": "Um tipo de arma ressoa de maneira única com você, e ela foi escolhida como seu caminho. Escolha um grupo de arma: seus ataques com armas dele tem o nível de dano aumentado em 3."
  },
  {
    "id": "especialista_combate-arremesso-rapido",
    "name": "Arremesso Rápido",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Parte de Ataque",
    "costLabel": "1PE",
    "description": "Utilizando de armas leves e menores, você consegue as arremessar com velocidade. Uma vez por rodada, ao realizar um ataque com uma arma de arremesso, você pode gastar 1PE para realizar um ataque com arma de arremesso contra outro alvo. Você arremessa outra arma ou a mesma arma utilizada antes, desde que ela possua a propriedade Retorno."
  },
  {
    "id": "especialista_combate-tecnicas-de-avanco",
    "name": "Técnicas de Avanço",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Passiva / Condicional",
    "description": "As técnicas de avanço envolvem a mistura do deslocamento com os golpes. Ao obter esta habilidade, você aprende duas artes de combate de avanço, listadas no final da especialização."
  },
  {
    "id": "especialista_combate-buscar-oportunidade",
    "name": "Buscar Oportunidade",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Ação Livre",
    "description": "Você sabe como encontrar a oportunidade certa para fazer o que é necessário. Como uma Ação Livre, realize um teste de Percepção com CD16 + 2 para cada inimigo em campo. Caso suceda no teste, você pode utilizar Andar, Desengajar ou Esconder como Ação Livre."
  },
  {
    "id": "especialista_combate-compensar-erro",
    "name": "Compensar Erro",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Passiva / Condicional",
    "description": "Você se torna habilidoso o suficiente para compensar erros com a liberação bruta de energia. Uma vez por rodada, quando errar um ataque com uma arma corpo a corpo, você pode gastar até uma quantidade de PE igual ao seu bônus de treinamento para causar dano no alvo do ataque. Para cada ponto gasto, o alvo recebe 1d10 de dano Energético com o seu modificador de força, destreza ou sabedoria sendo somado ao total."
  },
  {
    "id": "especialista_combate-especialista-em-escudo",
    "name": "Especialista em Escudo",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Passiva / Condicional",
    "description": "Você se especializa completamente na defesa e no uso de escudos. Você passa a somar o aumento base em RD do seu escudo em testes de resistência de Reflexos e Fortitude."
  },
  {
    "id": "especialista_combate-espirito-de-luta",
    "name": "Espírito de Luta",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Ação Livre",
    "costLabel": "1PE",
    "description": "O combate é um caminho, no qual você nutre um espírito intenso para lutar. Como uma Ação Livre, você pode gastar 1PE para receber um bônus de +2 em jogadas de ataque até o fim da cena. Além disso, ao utilizar esta habilidade, você ganha PV temporários igual ao seu nível de personagem."
  },
  {
    "id": "especialista_combate-grupo-favorito",
    "name": "Grupo Favorito",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Passiva / Condicional",
    "description": "Você descobre como utilizar melhor um certo tipo de armas. Escolha um grupo de armas: você recebe acesso ao efeito de crítico do grupo enquanto manejando uma arma que pertença a ele."
  },
  {
    "id": "especialista_combate-guarda-estudada",
    "name": "Guarda Estudada",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Passiva / Condicional",
    "description": "Sua guarda surge a partir do estudo e da reflexão. Você passa a somar metade do seu modificador de Sabedoria na sua Defesa, limitado pelo seu nível. Além disso, você pode escolher um Teste de Resistência para receber um bônus de +2."
  },
  {
    "id": "especialista_combate-mente-oculta",
    "name": "Mente Oculta",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 69,
    "actionType": "Passiva / Condicional",
    "description": "Você treinou sua mente para se ocultar, aguçando-a para encontrar os lugares certos. Você passa a adicionar também o seu bônus de sabedoria em rolagens de Furtividade."
  },
  {
    "id": "especialista_combate-preparo-imediato",
    "name": "Preparo Imediato",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 70,
    "actionType": "Ação Bônus",
    "costLabel": "3 Preparo",
    "description": "Utilizando do seu preparo, você consegue rapidamente se colocar pronto para agir. Durante uma rolagem de iniciativa, você pode gastar 3 pontos de preparo para utilizar Preparar, mas apenas para uma ação bônus. A partir do 10° nível, você pode optar por gastar 7 pontos de preparo para preparar uma ação comum."
  },
  {
    "id": "especialista_combate-recarga-rapida",
    "name": "Recarga Rápida",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 70,
    "actionType": "Ação Livre",
    "description": "Você se treinou e preparou para conseguir recarregar rapidamente. O custo em ações para recarregar armas a distância que você empunhar diminui em um nível; custo de ação comum se torna ação bônus e ação bônus se torna ação livre."
  },
  {
    "id": "especialista_combate-uso-rapido",
    "name": "Uso Rápido",
    "specializationId": "especialista_combate",
    "minLevel": 4,
    "page": 70,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "Para ter mais versatilidade e acessibilidade ao seu inventário de ferramentas, você agiliza o uso delas. Ao utilizar uma ação para usar um item, você pode pagar 1 ponto de energia para usar um item adicional."
  },
  {
    "id": "especialista_combate-acervo-amplo",
    "name": "Acervo Amplo",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Passiva / Condicional",
    "description": "Seu acervo para o combate é amplo, conseguindo internalizar e manifestar qualquer estilo que desejar. Ao obter esta habilidade, você aprende mais um Estilo de Combate. Após meditar por 1 hora, você pode trocar quais estilos de combate você possui."
  },
  {
    "id": "especialista_combate-aprimoramento-especializado",
    "name": "Aprimoramento Especializado",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Passiva / Condicional",
    "description": "Você aprimora suas habilidades de combate para deixar mais difícil resistir as suas técnicas de Especialista em Combate. Você passa a somar metade do modificador do seu atributo chave em sua CD de Especialização."
  },
  {
    "id": "especialista_combate-ataque-extra",
    "name": "Ataque Extra",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Parte de Ataque",
    "costLabel": "2 PE",
    "description": "Você consegue atacar mais rápido, otimizando seus golpes. Ao realizar a ação Atacar, você pode gastar 2 PE para atacar duas vezes ao invés de uma."
  },
  {
    "id": "especialista_combate-critico-melhorado",
    "name": "Crítico Melhorado",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Passiva / Condicional",
    "description": "Você aguça o seu olhar para tornar mais fácil encaixar um golpe certeiro. A margem do seu acerto crítico reduz em um número."
  },
  {
    "id": "especialista_combate-critico-potente",
    "name": "Crítico Potente",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Passiva / Condicional",
    "description": "Acertar um golpe certeiro é realmente devastador para você. Ao acertar um ataque crítico, ele causa 1 dado de dano adicional."
  },
  {
    "id": "especialista_combate-feiticaria-implementada",
    "name": "Feitiçaria Implementada",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Ação Livre",
    "costLabel": "2PE",
    "prerequisitesText": "Treinado em Feitiçaria",
    "description": "O jujutsu é um recurso indispensável, o qual você implementa no seu combate. Uma vez por rodada, quando utilizar um Feitiço de dano, você pode gastar 2PE para realizar um ataque contra uma criatura que tenha sido afetada por ela, como Ação Livre. [Pré-Requisito: Treinado em Feitiçaria]"
  },
  {
    "id": "especialista_combate-fluxo-perfeito",
    "name": "Fluxo Perfeito",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "Em certos momentos, o fluxo do combate é perfeito em sua mente. Caso você acerte todos os seus ataques no turno, no seu próximo turno você ganha 1 ponto de energia amaldiçoada temporária. No 12° nível, esse valor se torna 2."
  },
  {
    "id": "especialista_combate-olhos-de-aguia",
    "name": "Olhos de Águia",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Ação Livre",
    "costLabel": "1 PE",
    "description": "Seu olhar é afiado e preciso como o de uma águia, permitindo-o mirar mais rapidamente. Você pode gastar 1 PE para usar Mirar como uma ação livre."
  },
  {
    "id": "especialista_combate-manejo-especial",
    "name": "Manejo Especial",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Passiva / Condicional",
    "description": "A maneira a qual você maneja suas armas é única, feita com maestria inerente ao portador. Você pode escolher uma propriedade de ferramenta amaldiçoada para ser aplicada em toda arma que você estiver manejando, se possível."
  },
  {
    "id": "especialista_combate-marcar-inimigo",
    "name": "Marcar Inimigo",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 71,
    "actionType": "Ação Bônus",
    "costLabel": "1PE",
    "description": "Após um golpe, você marca um inimigo como seu no campo de batalha, impedindo-o de atacar e retaliando tentativas de o ignorar. Quando acertar uma criatura com um ataque corpo a corpo, você pode escolher marcá-la até o final do seu próximo turno: enquanto a criatura marcada estiver dentro de 4,5 metros de você, ela recebe -4 em jogadas de ataque e, adicionalmente, caso a criatura marcada cause dano em alguém além de você, você pode gastar 1PE para realizar um ataque como Ação Bônus contra ela no seu próximo turno. Você pode realizar este ataque uma quantidade de vezes igual ao seu modificador de Força, Destreza ou Sabedoria por descanso curto. Caso seja incapacitado, desmaiado ou morto, o efeito da habilidade é cancelado."
  },
  {
    "id": "especialista_combate-mira-destrutiva",
    "name": "Mira Destrutiva",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 72,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Percepção",
    "description": "Ao invés de apenas acertar, você é capaz de mirar para destruir completamente, em um disparo difícil, mas recompensador. Quando utilizar a ação Mirar, você optar por deixar de receber vantagem para mirar em uma parte específica do corpo: escolha entre Olho, Braço, Perna ou Ferida Interna e, no seu próximo ataque, você recebe -15 na jogada de ataque, mas, caso acerte, o alvo recebe a consequência do membro de acordo com a tabela de Ferimentos Complexos durante uma rodada. [Pré-Requisito: Treinado em Percepção]"
  },
  {
    "id": "especialista_combate-preparacao-rapida",
    "name": "Preparação Rápida",
    "specializationId": "especialista_combate",
    "minLevel": 6,
    "page": 72,
    "actionType": "Ação Livre",
    "prerequisitesText": "Assumir Postura",
    "description": "A arte das posturas já está encravada em sua mente, tornando-se algo rápido e imediato. Entrar em uma postura se torna uma Ação Livre e elas não são canceladas caso você seja empurrado. [Pré-Requisito: Assumir Postura]"
  },
  {
    "id": "especialista_combate-aptidoes-de-combate",
    "name": "Aptidões de Combate",
    "specializationId": "especialista_combate",
    "minLevel": 8,
    "page": 73,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Você aprimora suas aptidões de energia necessárias para dominar o combate. Ao obter esta habilidade, você pode aumentar o seu nível de aptidão em Aura ou Controle e Leitura em 1. Você pode pegar esta habilidade duas vezes, uma para cada aptidão."
  },
  {
    "id": "especialista_combate-tecnicas-da-forca",
    "name": "Técnicas da Força",
    "specializationId": "especialista_combate",
    "minLevel": 8,
    "page": 73,
    "actionType": "Passiva / Condicional",
    "description": "As técnicas da força permitem uma concentração ainda maior da sua potência e poder. Ao obter esta habilidade, você aprende duas artes de combate da força, listadas no final da especialização."
  },
  {
    "id": "especialista_combate-destruicao-dupla",
    "name": "Destruição Dupla",
    "specializationId": "especialista_combate",
    "minLevel": 8,
    "page": 73,
    "actionType": "Passiva / Condicional",
    "costLabel": "1PE",
    "description": "Duas armas em mãos, o dobro de destruição para seus inimigos. Enquanto estiver lutando com duas armas de grupos diferentes, seu ataque com a segunda arma causa 1 dado de dano adicional e, caso consiga um acerto crítico, você pode gastar 1PE para aplicar o Efeito Crítico do grupo das duas armas que você maneja ao mesmo tempo, caso sejam de grupos diferentes."
  },
  {
    "id": "especialista_combate-espirito-incansavel",
    "name": "Espírito Incansável",
    "specializationId": "especialista_combate",
    "minLevel": 8,
    "page": 73,
    "actionType": "Passiva / Condicional",
    "costLabel": "2PE",
    "prerequisitesText": "Espírito de Luta",
    "description": "Nada pode abalar o seu espírito para lutar, o qual se torna ainda mais persistente. Quando utilizar Espírito de Luta, você pode optar por gastar 2PE ao invés de 1, aumentando o bônus em ataques para +5 e fazendo com que os pontos de vida temporários ganhos se tornam o seu bônus de ataque, ao invés do Nível do Personagem, já considerando o bônus da habilidade. [Pré-Requisito: Espírito de Luta]"
  },
  {
    "id": "especialista_combate-pistoleiro-avancado",
    "name": "Pistoleiro Avançado",
    "specializationId": "especialista_combate",
    "minLevel": 8,
    "page": 73,
    "actionType": "Reação",
    "prerequisitesText": "Pistoleiro Iniciado",
    "description": "Suas técnicas como pistoleiro se tornam ainda mais afiadas, conseguindo tomar riscos maiores e encontrar novas oportunidades com as armas. Você pode optar por aumentar o Emperrar em até 6, ao invés de 2, causando 1 dado de dano adicional para cada outros 2 que aumentar. Além disso, caso uma criatura dentro do primeiro alcance da sua arma de fogo tente se mover, você pode gastar sua Reação para realizar um ataque contra ela e, se acertar, ela recebe dano e ela perde 4,5 metros de movimento até o final do turno dela. [Pré-Requisito: Pistoleiro Iniciado]"
  },
  {
    "id": "especialista_combate-ricochete-constante",
    "name": "Ricochete Constante",
    "specializationId": "especialista_combate",
    "minLevel": 8,
    "page": 73,
    "actionType": "Passiva / Condicional",
    "costLabel": "5PE",
    "description": "Imbuídas com energia, suas armas de arremesso colidem e explodem em energia, ricocheteando para um próximo alvo. Quando for ativar Arremessos Potentes, você pode pagar 5PE ao invés de 1 para que, até o final do turno, seus ataques com armas de arremesso possam acertar uma criatura à sua escolha dentro de 4,5 metros do alvo do ataque, caso sua jogada de ataque supere a Defesa da outra criatura."
  },
  {
    "id": "especialista_combate-sombra-viva",
    "name": "Sombra Viva",
    "specializationId": "especialista_combate",
    "minLevel": 8,
    "page": 73,
    "actionType": "Reação",
    "prerequisitesText": "Treinado em Furtividade",
    "description": "Você é como uma sombra, movendo-se rapidamente e de maneira imperceptível. Uma vez por rodada, você pode utilizar Esgueirar e se mover todo o seu movimento, ao invés de apenas metade. Além disso, uma vez por rodada, caso fosse ser encontrado por uma criatura o procurando, você pode utilizar sua Reação para realizar outro teste de Furtividade e, caso o resultado do novo teste supere a Percepção do inimigo o procurando, você continua escondido. [Pré-Requisito: Treinado em Furtividade]"
  },
  {
    "id": "especialista_combate-surto-de-acao",
    "name": "Surto de Ação",
    "specializationId": "especialista_combate",
    "minLevel": 8,
    "page": 73,
    "actionType": "Ação Comum",
    "costLabel": "5 PE",
    "description": "Em momentos cruciais, você consegue se forçar a agir mais, excedendo suas capacidades normais. Uma quantidade de vezes igual a metade do seu bônus de treinamento, por descanso longo, você pode, uma vez por rodada, gastar 5 pontos de energia amaldiçoada para realizar uma ação comum a mais no seu turno."
  },
  {
    "id": "especialista_combate-analise-acelerada",
    "name": "Análise Acelerada",
    "specializationId": "especialista_combate",
    "minLevel": 10,
    "page": 74,
    "actionType": "Ação Bônus",
    "description": "Você já se acostumou a analisar o campo de batalha como um reflexo ou instinto. Utilizar a ação de Análise se torna uma ação bônus."
  },
  {
    "id": "especialista_combate-armas-perfeitas",
    "name": "Armas Perfeitas",
    "specializationId": "especialista_combate",
    "minLevel": 10,
    "page": 74,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Armas Escolhidas",
    "description": "Suas armas escolhidas se tornaram perfeitas, sabendo como contornar fraquezas e defesas. Seus ataques com uma arma do grupo escolhido em Armas Escolhidas ignoram 10 de RD ao tipo de dano dela. [Pré-Requisito: Armas Escolhidas]"
  },
  {
    "id": "especialista_combate-assassinar",
    "name": "Assassinar",
    "specializationId": "especialista_combate",
    "minLevel": 10,
    "page": 74,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Mestre em Furtividade",
    "description": "Durante o primeiro momento, você é capaz de extrair letalidade absoluta, golpeando um inimigo desprevenido com um bote poderoso. Durante a primeira rodada de um combate, ao atacar uma criatura desprevenida a partir da furtividade ou surpresa, seu primeiro ataque é um crítico garantido. [Pré-Requisito: Mestre em Furtividade]"
  },
  {
    "id": "especialista_combate-ataque-concentrado",
    "name": "Ataque Concentrado",
    "specializationId": "especialista_combate",
    "minLevel": 10,
    "page": 74,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Ataque Extra",
    "description": "Ao invés de desferir vários golpes, você concentra tudo em um único brandir. Ao utilizar a ação Atacar, você pode gastar PE equivalentes a metade do custo de Ataque Extra e/ou Surto de Ação, até um limite igual ao máximo de vezes que poderia usá-los dentro do seu turno. Para cada vez que o fizer, você adiciona metade dos dados de dano de um ataque (mínimo 1 dado) à rolagem de dano do seu próximo ataque. Ao utilizar esta habilidade, considera-se que ataque extra e/ou Surto de Ação foram utilizados, não podendo os realizar novamente no mesmo turno. [Pré-Requisito: Ataque Extra]"
  },
  {
    "id": "especialista_combate-chuva-de-arremessos",
    "name": "Chuva de Arremessos",
    "specializationId": "especialista_combate",
    "minLevel": 10,
    "page": 74,
    "actionType": "Ação Completa",
    "costLabel": "1 PE",
    "prerequisitesText": "Arremessos Potentes e Arremesso Rápido",
    "description": "Você consegue extrair rapidez dos seus arremessos, realizando-os em um ritmo absurdo e influenciado pela energia. Como uma ação completa você pode escolher realizar uma quantidade de ataques com armas de arremesso igual ao seu bônus de treinamento. Para cada ataque após o primeiro, você gasta 1 ponto de energia amaldiçoada e você só pode continuar realizando ataques enquanto ainda tenha armas de arremesso em sua posse. [Pré-Requisito: Arremessos Potentes e Arremesso Rápido]"
  },
  {
    "id": "especialista_combate-potencia-antes-de-cair",
    "name": "Potência Antes de Cair",
    "specializationId": "especialista_combate",
    "minLevel": 10,
    "page": 74,
    "actionType": "Passiva / Condicional",
    "description": "Ao reconhecer que em breve você irá cair, você consegue impactar grandemente o combate antes dessa queda. Se você for cair para 0 de vida, você pode realizar um turno impedindo o turno atual. Ao ter 0 de vida neste turno, tomar dano resulta em falhas no teste de morte. Quando o turno acaba, você fica inconsciente e recebe um nível de exaustão. Pode ser usada uma vez por descanso longo."
  },
  {
    "id": "especialista_combate-tecnicas-de-saque",
    "name": "Técnicas de Saque",
    "specializationId": "especialista_combate",
    "minLevel": 12,
    "page": 75,
    "actionType": "Passiva / Condicional",
    "description": "As técnicas de saque permitem que o próprio ato de sacar uma arma se torna destrutivo. Ao obter esta habilidade, você aprende duas artes de combate de saque, listadas no final da especialização."
  },
  {
    "id": "especialista_combate-ciclagem-absoluta",
    "name": "Ciclagem Absoluta",
    "specializationId": "especialista_combate",
    "minLevel": 12,
    "page": 75,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Arsenal Cíclico",
    "description": "O ciclo mantido entre seu arsenal é absoluto, conectando armas diferentes com facilidade. Você passa a poder, durante o seu turno, trocar a arma que esteja manejando toda vez que atacar. Além disso, sempre que trocar para outra arma de outro grupo durante seu turno, você recebe um bônus de +2 na próxima jogada de ataque que realizar. [Pré-Requisito: Arsenal Cíclico]"
  },
  {
    "id": "especialista_combate-manejo-unico",
    "name": "Manejo Único",
    "specializationId": "especialista_combate",
    "minLevel": 12,
    "page": 75,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "prerequisitesText": "Manejo Especial",
    "description": "Desenvolvendo ainda mais no seu próprio manejo de armas, você alcança um nível especial. Você escolhe mais uma propriedade para ser aplicada em toda arma que estiver manejando e, no começo de uma cena de combate, pode pagar 2 pontos de energia para receber uma propriedade única durante o resto da cena. Essa propriedade pode tanto ser criada pelo jogador, quanto ser uma das já existentes. [Pré-Requisito: Manejo Especial]"
  },
  {
    "id": "especialista_combate-mestre-pistoleiro",
    "name": "Mestre Pistoleiro",
    "specializationId": "especialista_combate",
    "minLevel": 12,
    "page": 75,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Pistoleiro Avançado",
    "description": "Em suas mãos, as armas podem extrair todo o seu potencial, agora sendo as ferramentas de um mestre. Fazer uma arma emperrada funcionar novamente se torna uma ação de movimento e sua margem de crítico com armas de fogo aumenta em 1. [Pré-Requisito: Pistoleiro Avançado]"
  },
  {
    "id": "especialista_combate-sincronia-perfeita",
    "name": "Sincronia Perfeita",
    "specializationId": "especialista_combate",
    "minLevel": 12,
    "page": 75,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Extensão do Corpo",
    "description": "Você está em perfeita sincronia com suas armas, as quais se tornam uma parte do seu corpo, deixando-o ainda mais livre. O alcance adicional concedido por Extensão do Corpo aumenta para 3 metros e recebe vantagem em testes para evitar ser desarmado. [Pré-Requisito: Extensão do Corpo]"
  },
  {
    "id": "especialista_combate-critico-aperfeicoado",
    "name": "Crítico Aperfeiçoado",
    "specializationId": "especialista_combate",
    "minLevel": 16,
    "page": 75,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Crítico Melhorado",
    "description": "Seu senso de combate se torna ainda mais afiado e letal, encaixando críticos com maior facilidade. A margem do seu acerto crítico reduz em dois números, ao invés de um. [Pré-Requisito: Crítico Melhorado]"
  },
  {
    "id": "especialista_combate-mestre-da-postura",
    "name": "Mestre da Postura",
    "specializationId": "especialista_combate",
    "minLevel": 16,
    "page": 75,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Assumir Postura",
    "description": "Você se torna um mestre completo das posturas, dominando-as de uma maneira que poucos são capazes, até mesmo as mesclando. Quando entrar em postura, você pode assumir duas posturas ao mesmo tempo, recebendo os benefícios de ambas. [Pré-Requisito: Assumir Postura]"
  },
  {
    "id": "especialista_tecnica-abastecido-pelo-sangue",
    "name": "Abastecido pelo Sangue",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 82,
    "actionType": "Reação",
    "description": "O sangue de seus inimigos também é capaz de o abastecer, trazendo mais energia amaldiçoada. Quando um inimigo morre dentro de 12 metros de você, você pode usar sua reação para recuperar uma quantidade de energia amaldiçoada igual ao seu modificador de Inteligência ou Sabedoria, ao absorver os vestígios de sua energia. Você pode realizar essa ação uma vez por descanso longo. No nível 8 aumenta para duas vezes e no nível 16 para três vezes."
  },
  {
    "id": "especialista_tecnica-conhecimento-aplicado",
    "name": "Conhecimento Aplicado",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 82,
    "actionType": "Passiva / Condicional",
    "description": "Sendo um especialista em técnicas, você as conhece muito bem e consegue aplicar esse conhecimento de maneira defensiva contra outros usuários de técnica. Sempre que for realizar um teste de resistência contra o efeito de um Feitiço, você pode gastar pontos de energia amaldiçoada igual a metade do seu bônus de treinamento para receber um bônus: para cada ponto gasto, você adiciona +2 no teste de resistência."
  },
  {
    "id": "especialista_tecnica-conjuracao-defensiva",
    "name": "Conjuração Defensiva",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 82,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Após uma conjuração, você mantém parte da energia amaldiçoada como um revestimento em seu corpo. Ao usar um Feitiço, você pode gastar 2 PE para, até o começo do seu próximo turno, receber um bônus em Defesa e um valor em RD igual ao nível do Feitiço usado."
  },
  {
    "id": "especialista_tecnica-economia-de-energia",
    "name": "Economia de Energia",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 82,
    "actionType": "Ação Comum",
    "description": "Enquanto descansando você armazena parte de sua energia em uma economia reserva. Após um descanso curto, sua reserva é igual a 1d4, após um descanso longo esse valor é 1d6, aumentando em um dado a cada 5 níveis. Como uma ação comum, você pode adicionar a energia da reserva no seu valor atual. A economia não acumula."
  },
  {
    "id": "especialista_tecnica-explosao-encadeada",
    "name": "Explosão Encadeada",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 82,
    "actionType": "Passiva / Condicional",
    "description": "Um bom desempenho em uma conjuração o permite aumentar o poder destrutivo, encadeando a força. Ao rolar o dano máximo em um dado de dano de um Feitiço de dano, você rola mais um dado de dano de mesmo valor, adicionando o resultado ao total de dano. Tal habilidade funciona apenas uma vez por dado do Feitiço: caso role-se um dado adicional por causa de Explosão Encadeada, e tal seja dano máximo, não se ativa novamente."
  },
  {
    "id": "especialista_tecnica-finta-amaldicoada",
    "name": "Finta Amaldiçoada",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 82,
    "actionType": "Passiva / Condicional",
    "description": "Você é capaz de enganar com falsas conjurações de técnica. Você pode utilizar Fintar com seu atributo-chave ao invés de Presença e os efeitos de Desprevenido por fintar são aplicados na sua próxima conjuração de Feitiço."
  },
  {
    "id": "especialista_tecnica-mente-placida",
    "name": "Mente Plácida",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 82,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "Sua mente é sempre plácida, dificultando que sua concentração seja quebrada. Quando realizar um teste para manter concentração, você pode gastar 1 ponto de energia para receber um bônus de +3 ou 2 pontos de energia para receber +5, e a Classe de Dificuldade sempre será reduzida em um valor igual ao seu modificador de Inteligência ou sabedoria."
  },
  {
    "id": "especialista_tecnica-nova-habilidade",
    "name": "Nova Habilidade",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 82,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Uma nova ideia surge em sua mente, a qual você transforma em uma habilidade inédita. Ao obter esta habilidade, você pode imediatamente criar dois novos Feitiços ou três variações de liberação. Você pode pegar essa habilidade repetidas vezes."
  },
  {
    "id": "especialista_tecnica-perturbacao-amaldicoada",
    "name": "Perturbação Amaldiçoada",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 83,
    "actionType": "Ação Comum",
    "costLabel": "2 PE",
    "description": "Energia amaldiçoada é energia negativa, e você consegue extrair essa negatividade e a impor em um inimigo, prejudicando o seu desempenho. Como uma ação comum, você pode gastar 2 pontos de energia amaldiçoada para perturbar uma criatura dentro de 9 metros, a qual deve realizar um TR de Vontade. Caso a criatura falhe, ela receberá um prejuízo em rolagens igual ao seu modificador de Inteligência ou Sabedoria; caso a criatura suceda, esse prejuízo é apenas metade do bônus escolhido. A perturbação dura por uma quantidade de rolagens igual ao seu bônus de treinamento."
  },
  {
    "id": "especialista_tecnica-reacao-rapida",
    "name": "Reação Rápida",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 83,
    "actionType": "Passiva / Condicional",
    "description": "Você sempre reage rápido quando uma situação de combate começa. Você passa a adicionar seu modificador de Inteligência ou Sabedoria no seu bônus de iniciativa."
  },
  {
    "id": "especialista_tecnica-reforco-amaldicoado",
    "name": "Reforço Amaldiçoado",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 83,
    "actionType": "Passiva / Condicional",
    "description": "Você reforça as suas habilidades, tornando mais difícil resistir a elas. Sua CD de Especialização e Amaldiçoada aumenta em +2. No nível 10, esse aumento se torna +3 e no nível 20, se torna +4."
  },
  {
    "id": "especialista_tecnica-sobrecarregar",
    "name": "Sobrecarregar",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 83,
    "actionType": "Passiva / Condicional",
    "description": "Focando em sobrecarregar as suas habilidades, você pode consumir energia para a deixar quase impossível de resistir. Quando usar um Feitiço que força um teste de resistência você pode gastar pontos de energia amaldiçoada igual ao seu bônus de treinamento para aumentar a dificuldade do teste. Para cada ponto gasto, a dificuldade aumenta em 1."
  },
  {
    "id": "especialista_tecnica-tecnicas-de-combate",
    "name": "Técnicas de Combate",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 83,
    "actionType": "Passiva / Condicional",
    "description": "Você decide se versar em técnicas essenciais de combate, em busca de conseguir se defender em casos extremos. Você pode escolher duas armas quaisquer para se tornar treinado, caso não tenha, e para poder utilizar Inteligência ou Sabedoria nas jogadas de ataque e dano enquanto as manejando."
  },
  {
    "id": "especialista_tecnica-zelo-recompensador",
    "name": "Zelo Recompensador",
    "specializationId": "especialista_tecnica",
    "minLevel": 2,
    "page": 83,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "O seu zelo diante si mesmo é recompensador: sempre que você suceder em um teste de resistência para evitar o efeito de um Feitiço, você recebe 1 ponto de energia amaldiçoada temporário. A partir do nível 14 você passa a receber 2 pontos temporários, ao invés de 1."
  },
  {
    "id": "especialista_tecnica-ate-a-ultima-gota",
    "name": "Até a Última Gota",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Ação Comum",
    "description": "Você vai sempre utilizar até a última gota de energia amaldiçoada que houver em seu corpo. Uma vez por descanso longo, caso esteja com menos da metade do seu máximo de energia amaldiçoada, você pode usar uma ação comum para recuperar 1d4 + seu modificador de Int/ Sab em pontos de energia, aumentando em um dado a cada 5 níveis. Entretanto, é um processo exaustivo, e você recebe um ponto de exaustão após usar essa habilidade."
  },
  {
    "id": "especialista_tecnica-ciclagem-maldita",
    "name": "Ciclagem Maldita",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "description": "Alternar entre suas habilidades permite que você encaixe cada uma de maneira diferente, beneficiando a ciclagem. Quando utilizar um Feitiço de dano diferente do último Feitiço que você utilizou anteriormente, ele causa uma quantidade de dados de dano adicionais igual a metade do seu bônus de treinamento."
  },
  {
    "id": "especialista_tecnica-determinacao-energizada",
    "name": "Determinação Energizada",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "A partir da energia, você consegue criar uma determinação superior para a sua mente, acelerando-a ou reforçando-a. Quando fizer um teste de resistência de Astúcia ou de Vontade, você pode pagar 1 ponto de energia amaldiçoada para receber vantagem no teste, aumentando em +1PE para cada teste após o primeiro, na mesma rodada."
  },
  {
    "id": "especialista_tecnica-energia-focalizada",
    "name": "Energia Focalizada",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "description": "Você foca a sua energia em algum aspecto do seu corpo, assim potencializando alguma resistência sua. Você escolhe uma perícia de Teste de Resistência (Fortitude, Reflexos, Astúcia e Vontade) para ter metade do seu modificador de Sabedoria ou Inteligência somado a rolagens dela."
  },
  {
    "id": "especialista_tecnica-energia-inacabavel",
    "name": "Energia Inacabável",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "description": "Você aumenta ainda mais a quantidade de energia amaldiçoada que você possui. Seu máximo de energia amaldiçoada aumenta em um valor igual a metade do seu nível de Especialista em Técnicas."
  },
  {
    "id": "especialista_tecnica-epifania-amaldicoada",
    "name": "Epifania Amaldiçoada",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "description": "Ao desvendar mais da energia amaldiçoada, você obtém uma nova capacidade envolvendo-a. Ao obter essa habilidade, você aprende uma Aptidão Amaldiçoada. No nível 12 você recebe outra aptidão amaldiçoada."
  },
  {
    "id": "especialista_tecnica-explosao-defensiva",
    "name": "Explosão Defensiva",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Reação",
    "prerequisitesText": "Aptidão Cobrir-se",
    "description": "Reagindo a um ataque com uma grande explosão de energia amaldiçoada, você consegue reduzir os danos dele. Como uma Reação, quando for atingido por um ataque corpo a corpo, você pode gastar até uma quantidade de PE igual ao seu bônus de treinamento: para cada PE gasto, você reduz o dano em 5 e empurra o atacante em 3 metros para longe de si. [Pré-Requisito: Aptidão Cobrir-se]"
  },
  {
    "id": "especialista_tecnica-feitico-favorito",
    "name": "Feitiço Favorito",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "description": "Um dos seus Feitiços é o seu favorito, sendo levado para um nível superior de maneira natural. Ao obter esta habilidade, escolha um Feitiço: ele recebe uma Melhoria de Ritual permanente, a qual não pode ser alterada após escolhida. A Melhoria concedida por esta habilidade contabiliza como um efeito já aplicado ao realizar um ritual."
  },
  {
    "id": "especialista_tecnica-feiticos-refinados",
    "name": "Feitiços Refinados",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "description": "Seus Feitiços como um todo são refinados pelo seu controle de energia, sendo mais difícil resistir a eles. Você passa a somar metade do seu bônus de treinamento no cálculo de CD dos seus Feitiços e Aptidões Amaldiçoadas."
  },
  {
    "id": "especialista_tecnica-movimentos-imprevisiveis",
    "name": "Movimentos Imprevisíveis",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "description": "Você aprende a se mover de maneira imprevisível, dificultando tentativas de ataque contra você. Você pode adicionar seu modificador de Inteligência ou de Sabedoria na sua Defesa, limitado pelo seu nível."
  },
  {
    "id": "especialista_tecnica-naturalidade-com-rituais",
    "name": "Naturalidade com Rituais",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 84,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Prestidigitação",
    "description": "Realizar rituais se torna algo mais natural para sua mente, permitindo-o colocar o raciocínio acima da agilidade. Você pode utilizar Inteligência no lugar de Destreza em testes de Prestidigitação para realizar rituais. [Pré-Requisito: Treinado em Prestidigitação]"
  },
  {
    "id": "especialista_tecnica-preparacao-de-tecnicas",
    "name": "Preparação de Técnicas",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 85,
    "actionType": "Passiva / Condicional",
    "description": "Você consegue preparar habilidades para assim economizar energia ao usá-las. Você pode preparar dois Feitiços por descanso longo, para conjurar com custo reduzido pela metade, na primeira vez que as usar. O nível do Feitiço deve ser um; no nível 5, você pode preparar Feitiços de nível dois; no nível 12 você pode preparar Feitiços de nível três; no nível 16 você pode preparar Feitiços de nível quatro e no nível 20 você pode preparar Feitiços de nível cinco."
  },
  {
    "id": "especialista_tecnica-olhar-preciso",
    "name": "Olhar Preciso",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 85,
    "actionType": "Passiva / Condicional",
    "description": "Sua visão é precisa e, consequentemente, sua mira também. Você recebe um bônus de +2 em rolagens de ataque para Feitiços e aptidões amaldiçoadas. A cada 4 níveis, esse bônus aumenta em +1."
  },
  {
    "id": "especialista_tecnica-sacrificio-pela-energia",
    "name": "Sacrifício pela Energia",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 85,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Você é capaz de até mesmo sacrificar a sua própria vida para conseguir mais energia amaldiçoada, em casos de urgência. Você pode se infligir dano para recuperar energia amaldiçoada. Para cada 6 de dano que você causar a si mesmo, você recupera 2 pontos de energia amaldiçoada. Os pontos de vida perdidos por meio desta habilidade não podem ser restaurados até o final do próximo descanso, e qualquer cura que fosse restaurar vida além desse novo limite, é reduzida pela metade e transformada em pontos de vida temporários. Caso cause dano a si mesmo igual ou superior a metade da sua vida máxima, você recebe 1 ponto de exaustão."
  },
  {
    "id": "especialista_tecnica-versatilidade-em-fundamentos",
    "name": "Versatilidade em Fundamentos",
    "specializationId": "especialista_tecnica",
    "minLevel": 4,
    "page": 85,
    "actionType": "Passiva / Condicional",
    "description": "Além de dominar, você também é versátil no que se diz os fundamentos das técnicas. Durante um descanso curto, você pode alterar quais Mudanças de Fundamentos você possui, até um limite de trocas igual a metade do seu bônus de treinamento. Em um descanso longo, este limite de trocas se torna seu bônus de treinamento."
  },
  {
    "id": "especialista_tecnica-bastiao-interior",
    "name": "Bastião Interior",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Vontade",
    "description": "Com uma mente convicta e resistente, você transforma seu interior em um bastião. Você recebe vantagem para resistir às condições amedrontado, desorientado e enfeitiçado. [Pré-Requisito: Treinado em Vontade]"
  },
  {
    "id": "especialista_tecnica-combate-amaldicoado",
    "name": "Combate Amaldiçoado",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "prerequisitesText": "Técnicas de Combate",
    "description": "Ampliando no uso de armas corpo-a-corpo, você assume um estilo de combate amaldiçoado que a incorpora no uso da sua energia. Todo ataque feito com uma arma com a qual você se tornou treinado graças a Técnicas de Combate causa dano adicional igual ao seu bônus de treinamento. Você pode também pode gastar 2 pontos de energia amaldiçoada para que a arma em sua posse cause dano como se fosse um nível de dano acima durante todo o combate. [Pré-Requisito: Técnicas de Combate]"
  },
  {
    "id": "especialista_tecnica-correcao",
    "name": "Correção",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "description": "Você consegue se corrigir caso esteja para perder o foco. Uma vez por rodada, quando você for perder a concentração em um Feitiço, você pode gastar pontos de energia amaldiçoada igual ao nível do Feitiço para evitar perder a concentração nele."
  },
  {
    "id": "especialista_tecnica-dominancia-em-feitico",
    "name": "Dominância em Feitiço",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "description": "Você usa tanto um Feitiço da sua técnica que você passa a dominar ele completamente e otimizar seu uso ao máximo. O custo de um Feitiço a sua escolha diminui em um valor igual a metade do nível dele, arredondado para cima."
  },
  {
    "id": "especialista_tecnica-elevar-aptidao",
    "name": "Elevar Aptidão",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Como um mestre em técnicas jujutsu no geral, você eleva seu nível em uma das aptidões. Ao obter esta habilidade, você aumenta um dos seus Níveis de Aptidão em 1. Você pode pegar esta habilidade uma quantidade de vezes igual ao seu bônus de treinamento."
  },
  {
    "id": "especialista_tecnica-especializacao",
    "name": "Especialização",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "costLabel": "3 PE",
    "description": "Você aprimora seus conhecimentos, tornando-se exímio em certas perícias. Ao obter esta habilidade, você se torna mestre em 3 perícias nas quais você seja treinado, a sua escolha."
  },
  {
    "id": "especialista_tecnica-incapaz-de-falhar",
    "name": "Incapaz de Falhar",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Sua maestria sobre as aptidões torna mais difícil falhar. Ao realizar uma rolagem de aptidão amaldiçoada, exceto com Aptidões de Domínio, você pode gastar 2 pontos de energia amaldiçoada para adicionar um valor igual ao seu modificador de Inteligência ou Sabedoria no resultado. Você só pode utilizar esta habilidade uma vez por Aptidão usada na rodada."
  },
  {
    "id": "especialista_tecnica-mente-repartida",
    "name": "Mente Repartida",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "description": "Você é capaz de repartir sua mente em duas seções. Você pode se manter concentrando em duas fontes diferentes simultaneamente."
  },
  {
    "id": "especialista_tecnica-nivel-perfeito",
    "name": "Nível Perfeito",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "description": "Você escolhe um nicho de feitiços para ser aprimorada. Todos os seus Feitiços de um nível a sua escolha têm a CD de resistência aumentada em 2. Nos níveis 12 e 18 você pode escolher outro nível de Feitiço para ter a CD aumentada em 2."
  },
  {
    "id": "especialista_tecnica-passo-rapido",
    "name": "Passo Rápido",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Reação",
    "description": "Você se move agilmente, preparado para se afastar caso necessário. Quando um inimigo se aproxima de você e você entra no alcance corpo a corpo dele, você pode, como uma reação, afastar-se em uma distância igual a metade do seu movimento. Tal movimento não permite um ataque de oportunidade."
  },
  {
    "id": "especialista_tecnica-potencia-concentrada",
    "name": "Potência Concentrada",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "description": "Quando for disparar uma manifestação de sua técnica, você é capaz de se preparar e concentrar para aumentar o poder. Uma vez por rodada, você pode gastar uma Ação de Movimento para fazer com que seu próximo Feitiço de dano com alvo único cause dano adicional igual a 5 multiplicado pelo nível do Feitiço."
  },
  {
    "id": "especialista_tecnica-ritualista",
    "name": "Ritualista",
    "specializationId": "especialista_tecnica",
    "minLevel": 6,
    "page": 86,
    "actionType": "Passiva / Condicional",
    "description": "Você é familiar com a aplicação de rituais em suas conjurações, conseguindo ampliar a capacidade deles. Você recebe um bônus de +2 em testes para realizar Conjuração em Ritual e, uma quantidade de vezes igual a metade do seu bônus de treinamento, por Descanso Longo, você pode optar por colocar 1 melhoria adicional nela."
  },
  {
    "id": "especialista_tecnica-expansao-dos-fundamentos",
    "name": "Expansão dos Fundamentos",
    "specializationId": "especialista_tecnica",
    "minLevel": 8,
    "page": 87,
    "actionType": "Passiva / Condicional",
    "description": "Você expande seu domínio sobre os fundamentos, versando-se em novas maneiras de modificar as técnicas. Ao obter esta habilidade, você aprende mais uma Mudança de Fundamento. No nível 12, você aprende outro adicional."
  },
  {
    "id": "especialista_tecnica-fisico-amaldicoado-defensivo",
    "name": "Físico Amaldiçoado Defensivo",
    "specializationId": "especialista_tecnica",
    "minLevel": 8,
    "page": 87,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Aptidão Cobrir-se",
    "description": "Reconhecendo o potencial da energia amaldiçoada para o proteger, você foca nessas aplicações, tornando-se mais capaz de resistir. A quantidade de PEs que você pode gastar com a aptidão Cobrir-se aumenta em 2. Caso possua Cobertura Avançada, aumenta em +1. [Pré-Requisito: Aptidão Cobrir-se]"
  },
  {
    "id": "especialista_tecnica-imbuir-com-tecnica",
    "name": "Imbuir com Técnica",
    "specializationId": "especialista_tecnica",
    "minLevel": 8,
    "page": 87,
    "actionType": "Ação Bônus",
    "costLabel": "2 PE",
    "prerequisitesText": "Combate Amaldiçoado",
    "description": "Você se torna capaz de imbuir armas com a sua própria técnica, potencializando-as grandemente. Quando for utilizar um Feitiço de dano, que não seja de um tipo especial ou em área, você pode, como uma Ação Bônus, gastar 2 PE adicionais para a imbuir em uma arma que esteja manejando, desde que seja treinado com a arma e o Feitiço seja uma Ação Comum ou inferior. Se acertar o ataque, além de causar dano, você causa o efeito do Feitiço, como após ataque. Caso o Feitiço seja de TR, não será necessário um teste para efeito, aplicando-o diretamente, com exceção de Condições, que ainda irão exigir um TR. [Pré-Requisito: Combate Amaldiçoado]"
  },
  {
    "id": "especialista_tecnica-liberacoes-expandidas",
    "name": "Liberações Expandidas",
    "specializationId": "especialista_tecnica",
    "minLevel": 8,
    "page": 87,
    "actionType": "Passiva / Condicional",
    "description": "Você encontra maneiras de ter um repertório de liberações máximas maior. Ao obter esta habilidade, você recebe uma Liberação Máxima adicional. Nos níveis 12 e 16 você recebe mais uma liberação máxima."
  },
  {
    "id": "especialista_tecnica-mira-aperfeicoada",
    "name": "Mira Aperfeiçoada",
    "specializationId": "especialista_tecnica",
    "minLevel": 8,
    "page": 87,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Olhar Preciso",
    "description": "Sua mira para feitiços é mais afiada, permitindo-o acertar com maior precisão diante preparo. Você pode utilizar Mirar para jogadas de ataque amaldiçoado e recebe a Mudança de Fundamento Técnica Precisa. Caso já possua Técnica Precisa, o bônus conferido por ela aumenta em +1. [Pré-Requisito: Olhar Preciso]"
  },
  {
    "id": "especialista_tecnica-primeiro-disparo",
    "name": "Primeiro Disparo",
    "specializationId": "especialista_tecnica",
    "minLevel": 8,
    "page": 87,
    "actionType": "Ação Livre",
    "prerequisitesText": "Treinado em Reflexos",
    "description": "Quando um combate se inicia, você é o primeiro a disparar. Durante a rolagem da iniciativa, você pode usar uma habilidade cujo custo de tempo seja Ação Bônus ou Ação Livre. [Pré-Requisito: Treinado em Reflexos]"
  },
  {
    "id": "especialista_tecnica-revestimento-constante",
    "name": "Revestimento Constante",
    "specializationId": "especialista_tecnica",
    "minLevel": 8,
    "page": 87,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Aptidão Cobrir-se",
    "description": "Seu corpo está constantemente revestido com a sua energia amaldiçoada. Você recebe redução de dano contra todos os tipos, exceto na alma, igual ao seu bônus de treinamento. [Pré-Requisito: Aptidão Cobrir-se]"
  },
  {
    "id": "especialista_tecnica-sustentacao-avancada",
    "name": "Sustentação Avançada",
    "specializationId": "especialista_tecnica",
    "minLevel": 8,
    "page": 87,
    "actionType": "Ação Livre",
    "description": "Seu corpo agora é capaz de dividir a liberação de energia entre dois feitiços diferentes. Você pode manter um feitiço sustentado adicional e, no começo do combate, pode ativar um feitiço sustentado à sua escolha como Ação Livre, desde que ele possua um custo de Ação Bônus ou inferior."
  },
  {
    "id": "especialista_tecnica-destruicao-ampla",
    "name": "Destruição Ampla",
    "specializationId": "especialista_tecnica",
    "minLevel": 10,
    "page": 88,
    "actionType": "Passiva / Condicional",
    "description": "Quanto mais você conseguir abranger em sua conjuração, mais você é capaz de destruir. Quando utilizar um Feitiço em área, ela causa 5 de dano adicional para cada criatura além da primeira que estiver sendo afetada por ela."
  },
  {
    "id": "especialista_tecnica-destruicao-focada",
    "name": "Destruição Focada",
    "specializationId": "especialista_tecnica",
    "minLevel": 10,
    "page": 88,
    "actionType": "Passiva / Condicional",
    "description": "Ao invés de espalhar a destruição, você a foca em um único ponto ou criatura. Quando utilizar um Feitiço de dano de alvo único, ela ignora RD igual ao seu Modificador de Inteligência ou Sabedoria e tem seu dano aumentado em uma quantidade de dados igual a metade do seu bônus de treinamento."
  },
  {
    "id": "especialista_tecnica-economia-de-energia-avancada",
    "name": "Economia de Energia Avançada",
    "specializationId": "especialista_tecnica",
    "minLevel": 10,
    "page": 88,
    "actionType": "Ação Bônus",
    "prerequisitesText": "Economia de Energia",
    "description": "Sua economia reserva se torna ainda maior, expandindo seu estoque. Os dados da energia colocada na economia aumentam para d6 em um descanso curto e d8 em um descanso longo. Colocar energia da economia no estoque atual agora é uma ação bônus. [Pré-Requisito: Economia de Energia]"
  },
  {
    "id": "especialista_tecnica-sentidos-agucados",
    "name": "Sentidos Aguçados",
    "specializationId": "especialista_tecnica",
    "minLevel": 10,
    "page": 88,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "prerequisitesText": "Mestre em Percepção",
    "description": "O domínio sobre a energia aguça seus sentidos ao limite, transformando-o em alguém que não deixa nenhum detalhe escapar, nem mesmo nos mínimos movimentos e mudanças. Sua atenção aumenta em um valor igual a metade do seu bônus de Inteligência ou Sabedoria, e você adiciona o mesmo bônus a rolagens de Percepção. Além disso, você pode gastar 2 pontos de energia para, ao estar no ar, se manter estável nele, de pé, usando dos seus sentidos para perceber o ar como uma plataforma. [Pré-Requisito: Mestre em Percepção]"
  },
  {
    "id": "especialista_tecnica-esgrimista-jujutsu",
    "name": "Esgrimista Jujutsu",
    "specializationId": "especialista_tecnica",
    "minLevel": 12,
    "page": 88,
    "actionType": "Ação Bônus",
    "prerequisitesText": "Combate Amaldiçoado",
    "description": "Mesclando técnicas de combate e feitiçaria ao máximo, você se torna digno de ser visto como um esgrimista jujutsu. Quando utilizar Combate Amaldiçoado, você pode também utilizar um Feitiço Auxiliar tendo você mesmo como alvo, desde que seu custo padrão seja uma Ação Bônus. [Pré-Requisito: Combate Amaldiçoado]"
  },
  {
    "id": "especialista_tecnica-expansao-maestral",
    "name": "Expansão Maestral",
    "specializationId": "especialista_tecnica",
    "minLevel": 12,
    "page": 88,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Aptidão Expansão de Domínio Completa",
    "description": "Você pode utilizar expansões de domínio possuindo apenas uma mão livre e ataques a distância não causam ataques de oportunidade contra você enquanto expandindo. [Pré-Requisito: Aptidão Expansão de Domínio Completa]"
  },
  {
    "id": "especialista_tecnica-explosao-maxima",
    "name": "Explosão Máxima",
    "specializationId": "especialista_tecnica",
    "minLevel": 12,
    "page": 88,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Explosão Encadeada",
    "description": "O potencial de aumento para o poder destrutivo de suas técnicas é ainda maior, levando-o ao máximo. Para cada resultado máximo que conseguir, além de rolar um dado adicional, você soma +4 ao total de dano. [Pré-Requisito: Explosão Encadeada]"
  },
  {
    "id": "especialista_tecnica-mestre-das-aptidoes",
    "name": "Mestre das Aptidões",
    "specializationId": "especialista_tecnica",
    "minLevel": 12,
    "page": 88,
    "actionType": "Passiva / Condicional",
    "description": "Você é um mestre no uso das aptidões amaldiçoadas, conseguindo reservar um pouco do seu potencial para elas. No começo de toda rodada, você recebe PE temporários igual a metade do seu Bônus de Treinamento, os quais podem ser utilizados exclusivamente no uso de Aptidões Amaldiçoadas. Estes pontos não podem acumular, mas são contabilizados separadamente de outros PEs temporários."
  },
  {
    "id": "especialista_tecnica-versatilidade-ampliada",
    "name": "Versatilidade Ampliada",
    "specializationId": "especialista_tecnica",
    "minLevel": 12,
    "page": 88,
    "actionType": "Passiva / Condicional",
    "description": "Ser versátil no uso dos próprios feitiços é uma grande vantagem, e você decide investir nela. Todos seus Feitiços recebem 1 variação de liberação e você pode escolher um deles para ter uma variação de cada nível que você possua acesso."
  },
  {
    "id": "especialista_tecnica-manipulacao-perfeita",
    "name": "Manipulação Perfeita",
    "specializationId": "especialista_tecnica",
    "minLevel": 16,
    "page": 89,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Dominância em Habilidade",
    "description": "Seu conhecimento sobre a manipulação de energia é melhorado, permitindo que você escolha uma quantidade de Feitiços igual ao seu bônus de treinamento para terem seu custo reduzido em um valor igual a metade dele. [Pré-Requisito: Dominância em Habilidade]"
  },
  {
    "id": "especialista_tecnica-sustentacao-mestre",
    "name": "Sustentação Mestre",
    "specializationId": "especialista_tecnica",
    "minLevel": 16,
    "page": 89,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Sustentação Avançada",
    "description": "Com o passar do tempo, você descobriu novas formas de como dispersar energia pelo seu corpo, conseguindo sustentar mais feitiços e com maior eficiência. Você pode manter três feitiços sustentados ao invés de dois. Além disso, seu custo para sustentar feitiços é diminuído em 1, com um mínimo de 1. [Pré-Requisito: Sustentação Avançada]"
  },
  {
    "id": "controlador-aceleracao",
    "name": "Aceleração",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Passiva / Condicional",
    "description": "Estimulando-as com seus comandos, você é capaz de forçar uma aceleração maior em invocações. Uma vez por rodada, você pode fazer com que uma Invocação se mova duas vezes ao invés de uma."
  },
  {
    "id": "controlador-camuflagem-aprimorada",
    "name": "Camuflagem Aprimorada",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Ação Comum",
    "description": "Você consegue se mesclar no meio das suas invocações, camuflando-se. Você pode, como uma Ação Comum, camuflar-se em meio as suas invocações adjacentes a você: para cada Invocação, todo ataque feito contra você tem 10% de chance de errar (1 em 1d10). Essa camuflagem dura até que não haja mais invocações adjacentes, e a chance de erro é diminuída conforme as invocações deixam de estar adjacentes."
  },
  {
    "id": "controlador-chamado-destruidor",
    "name": "Chamado Destruidor",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Ação Livre",
    "costLabel": "2 PE",
    "description": "Um acerto preciso de uma invocação incentiva as outras a acompanhar, como um chamado destrutivo. Quando uma das suas invocações conseguir um acerto crítico em uma ação de ataque você pode, como uma Ação Livre, pagar 2 PE para fazer com que uma das suas invocações adjacentes ataque o mesmo alvo que recebeu o crítico."
  },
  {
    "id": "controlador-companheiro-amaldicoado",
    "name": "Companheiro Amaldiçoado",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Ação Livre",
    "description": "Uma das suas invocações se torna seu companheiro, tornando-se mais capaz de ajudar. Escolha uma invocação sua: ela se torna o seu companheiro amaldiçoado. Uma vez por rodada, a invocação escolhida pode utilizar Apoiar como Ação Livre. Durante um descanso ou interlúdio, você pode alternar a invocação que é seu companheiro amaldiçoado, caso a invocação escolhida anteriormente tenha sido exorcizada."
  },
  {
    "id": "controlador-dor-partilhada",
    "name": "Dor Partilhada",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Passiva / Condicional",
    "description": "Você e uma invocação conseguem criar um laço para partilhar dor, e isso pode acabar amenizando-a. Quando utilizar a ação Invocar, você pode escolher formar um laço com uma delas: caso você e a invocação escolhida com o laço fossem receber quantidades diferentes de dano de uma mesma habilidade em área, ambos recebem o menor entre os dois valores de dano."
  },
  {
    "id": "controlador-frenesi-da-invocacao",
    "name": "Frenesi da Invocação",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Passiva / Condicional",
    "description": "Você consegue fazer com que suas invocações se rendam a um frenesi brutal, mas arriscado. Uma vez por rodada, quando uma invocação realizar uma ação de ataque, você pode fazer com que ela realize essa ação duas vezes, ao invés de uma; com exceção de Ações com Custo. Mas, por uma rodada, ataques contra ela terão vantagem e ela terá a sua Defesa reduzida em 5 e -5 em testes de resistência."
  },
  {
    "id": "controlador-guarda-viva",
    "name": "Guarda Viva",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Passiva / Condicional",
    "description": "Suas invocações atuam como uma guarda viva para você, auxiliando em sua defesa. Para cada Invocação que estiver dentro de 3 metros de você, sua Defesa aumenta em 1."
  },
  {
    "id": "controlador-invocacoes-moveis",
    "name": "Invocações Móveis",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Passiva / Condicional",
    "description": "Você prepara suas invocações para se moverem com mais velocidade. O Deslocamento de todas suas Invocações aumenta em 1,5 metros. Nos níveis 6, 12 e 18 elas recebem +1,5 metros."
  },
  {
    "id": "controlador-invocacoes-resistentes",
    "name": "Invocações Resistentes",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 93,
    "actionType": "Passiva / Condicional",
    "description": "Você torna suas invocações mais resistentes, amplificando a vitalidade delas. Os Pontos de Vida Máximos de todas suas Invocações aumentam em um valor igual ao seu Bônus de Treinamento multiplicado por cinco."
  },
  {
    "id": "controlador-invocacoes-treinadas",
    "name": "Invocações Treinadas",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 94,
    "actionType": "Passiva / Condicional",
    "description": "Você faz com que suas invocações sejam mais aptas em habilidades. Todas suas Invocações se tornam treinadas em uma quantidade de Perícias adicional igual a metade do seu bônus de treinamento."
  },
  {
    "id": "controlador-melhoria-de-controlador",
    "name": "Melhoria de Controlador",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 94,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Estudando novas táticas e especializando-se em aspectos específicos, você aplica certas melhorias em todas suas invocações. Ao obter esta habilidade, escolha uma das quatro melhorias especificadas no final da especialização. Você pode pegar essa habilidade quatro vezes, uma para cada melhoria."
  },
  {
    "id": "controlador-otimizacao-de-energia",
    "name": "Otimização de Energia",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 94,
    "actionType": "Passiva / Condicional",
    "costLabel": "1PE",
    "description": "Você consegue otimizar o gasto de energia das habilidades mais exaustivas das suas invocações. Ao adquirir essa habilidade e em um descanso curto ou longo, você pode escolher uma habilidade com custo de cada invocação para ter esse custo reduzido em 1PE."
  },
  {
    "id": "controlador-proteger-invocacao",
    "name": "Proteger Invocação",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 94,
    "actionType": "Reação",
    "description": "Você sabe do valor das suas invocações, podendo até mesmo utilizar delas para sacrifícios em prol de si mesmas. Caso uma invocação sobre seu controle, dentro de um alcance igual a metade do Deslocamento de outra Invocação, vá receber dano suficiente para ser dissipada ou exorcizada, você pode gastar sua reação para fazer com que ela se mova até ficar adjacente a ela e receber esse dano por ela. Além disso, caso você esteja no alcance de ataque de uma invocação que foi atacada, você pode gastar sua reação também para reduzir o dano que ela receberá em um valor igual a Xd6 + seu modificador de Presença ou Sabedoria. X é igual ao seu bônus de treinamento."
  },
  {
    "id": "controlador-rede-de-deteccao",
    "name": "Rede de Detecção",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 94,
    "actionType": "Passiva / Condicional",
    "description": "Juntamente das suas invocações, você se atenta e é auxiliado por elas para não perder nenhum detalhe. Para cada invocação dentro de 3 metros de você, você recebe +2 em rolagens de Percepção e seu valor de atenção aumenta em 2."
  },
  {
    "id": "controlador-tecnicas-de-combate",
    "name": "Técnicas de Combate",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 94,
    "actionType": "Passiva / Condicional",
    "description": "Você decide se versar em técnicas essenciais de combate, em busca de conseguir se defender em casos extremos. Você pode escolher duas armas quaisquer para se tornar treinado, caso não seja, e para poder utilizar Presença ou Sabedoria nas jogadas de ataque e dano enquanto as manejando."
  },
  {
    "id": "controlador-visionario",
    "name": "Visionário",
    "specializationId": "controlador",
    "minLevel": 2,
    "page": 94,
    "actionType": "Passiva / Condicional",
    "description": "Você expande sua visão para a criação de invocações, conseguindo as conferir mais aspectos únicos. Sempre que for criar uma invocação, a quantidade de ações e/ ou características que ela pode receber aumenta em um valor igual a metade do seu bônus de treinamento. Colocar ações e/ou características adicionais através desta habilidade ainda aumenta o custo da invocação normalmente."
  },
  {
    "id": "controlador-acao-corretiva",
    "name": "Ação Corretiva",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 95,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Sempre atento ao campo de batalha, você consegue corrigir falhas de suas invocações. Quando uma invocação dentro de 9 metros de você realizar uma rolagem de perícia e obter um valor menor do que 10 no dado, você pode gastar 2 pontos de energia amaldiçoada para transformar o resultado em um 10."
  },
  {
    "id": "controlador-acompanhamento-amaldicoado",
    "name": "Acompanhamento Amaldiçoado",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 95,
    "actionType": "Reação",
    "description": "Uma das suas invocações pode ser colocada para o acompanhar de perto, reagindo aos seus golpes. Quando utilizar Invocar, você pode escolher uma das invocações para o acompanhar. Quando realizar um ataque contra uma criatura que esteja dentro do seu alcance e do alcance da Invocação, ela pode gastar uma Reação para utilizar uma ação de ataque ou auxílio, tendo como alvo você ou a criatura atacada."
  },
  {
    "id": "controlador-ataque-em-conjunto",
    "name": "Ataque em Conjunto",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 95,
    "actionType": "Ação Comum",
    "costLabel": "2PE",
    "description": "Você consegue unificar seus comandos para fazer com que suas invocações ataquem em conjunto. Uma vez por rodada, como uma Ação Comum, você pode fazer com que todas as suas invocações ativas utilizem uma ação de ataque contra um mesmo alvo, pagando 2PE para cada invocação além da primeira. Para cada invocação participando do ataque em conjunto, todas recebem um bônus de +1 na jogada de ataque. Você pode, também, optar por participar do Ataque em Conjunto caso o alvo esteja no seu alcance. Você pode usar essa habilidade uma quantidade de vezes igual ao seu modificador de Sabedoria ou Presença por descanso longo."
  },
  {
    "id": "controlador-autonomia",
    "name": "Autonomia",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 95,
    "actionType": "Passiva / Condicional",
    "description": "Assumindo uma abordagem diferente, você traz uma invocação a campo com autonomia, deixando-a agir de maneira independente enquanto foca em seu objetivo. Ao ativar uma invocação, você pode pagar uma quantidade adicional de PE igual a 2 para cada grau dela (2 para quarto grau, 10 para grau especial). Caso o faça, aquela invocação recebe um turno próprio dentro de combate, no qual ela pode realizar uma ação por turno, além de se mover, sem a necessidade de comandos. A invocação irá seguir o que você desejar que ela faça, além de ainda contar para o seu número de invocações ativas e poder realizar outros comandos feitos durante o seu turno."
  },
  {
    "id": "controlador-companheiro-avancado",
    "name": "Companheiro Avançado",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 95,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Companheiro Amaldiçoado",
    "description": "O seu companheiro amaldiçoado se torna ainda mais avançado, conseguindo se versar em mais uma função, que é a de um aliado. Ao obter essa habilidade, o seu companheiro amaldiçoado se torna também um aliado de um tipo a sua escolha. Ele começa como um aliado iniciante. Os efeitos do companheiro como Aliado são aplicados a você ou ao aliado mais próximo da invocação, dentro de um alcance igual a metade do movimento dela. No nível 6 se torna um veterano e no nível 12 se torna um mestre. Pré-Requisito: Companheiro Amaldiçoado."
  },
  {
    "id": "controlador-critico-brutal",
    "name": "Crítico Brutal",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 96,
    "actionType": "Passiva / Condicional",
    "description": "A brutalidade de um golpe bem encaixado por uma invocação é ampliada. Os acertos críticos da sua invocação causam 1 dado de dano adicional e, quando causar um crítico em uma criatura, você pode escolher diminuir o Deslocamento dela em um valor igual a 1,5 metros multiplicado pelo seu Bônus de Treinamento ou diminuir a Defesa dela em um valor igual a metade do seu Bônus de Treinamento. Qualquer um dos prejuízos dura até o começo do seu próximo turno."
  },
  {
    "id": "controlador-domador-de-maldicoes",
    "name": "Domador de Maldições",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 96,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Companheiro Amaldiçoado",
    "description": "Você se prepara para ser capaz de domar maldições com efetividade superior. Sempre que estiver no processo de domar uma maldição, você possui vantagem em todas as rolagens envolvidas no processo, além de poder anular sua primeira falha, tendo outra chance. INVOCAÇÃO ÀS Seu companheiro amaldiçoado se torna também a sua invocação às, capaz de o ajudar grandemente. Quando obter esta habilidade, a Invocação escolhida como companheiro amaldiçoado recebe os benefícios detalhados no final da especialização. Pré-Requisito: Companheiro Amaldiçoado."
  },
  {
    "id": "controlador-invocacao-parcial",
    "name": "Invocação Parcial",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 96,
    "actionType": "Ação Bônus",
    "description": "Nem sempre é necessário trazer uma invocação por completo para se beneficiar de suas capacidades. Você pode utilizar de suas ações para realizar a ação de uma invocação que não esteja ativa; como uma ação comum, você utiliza uma ação complexa ou, como uma ação bônus, uma ação simples, de uma invocação a sua escolha."
  },
  {
    "id": "controlador-potencial-superior",
    "name": "Potencial Superior",
    "specializationId": "controlador",
    "minLevel": 4,
    "page": 96,
    "actionType": "Passiva / Condicional",
    "description": "Suas invocações possuem um potencial superior para desenvolver seus atributos. Todas suas invocações recebem 2 pontos de atributo adicionais por grau (2 para quatro grau, 10 para grau especial)."
  },
  {
    "id": "controlador-combate-em-alcateia",
    "name": "Combate em Alcateia",
    "specializationId": "controlador",
    "minLevel": 6,
    "page": 97,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Técnicas de Combate e Apogeu - Controle Sintonizado",
    "description": "Você se torna parte da própria alcateia das suas invocações, golpeando com mais poder enquanto cercado delas. Enquanto manejando uma arma escolhida em Técnicas de Combate, você tem seu dano com ela aumentado em 1 nível para cada Invocação que esteja com a criatura no alcance de ataque dela. [Pré-Requisito: Técnicas de Combate e Apogeu - Controle Sintonizado.]"
  },
  {
    "id": "controlador-concentrar-poder",
    "name": "Concentrar Poder",
    "specializationId": "controlador",
    "minLevel": 6,
    "page": 97,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Apogeu -Controle Concentrado",
    "description": "Priorizando qualidade acima de quantidade, você consegue concentrar o poder em uma única invocação. Enquanto estiver com apenas uma invocação em campo, você recebe benefícios de acordo com o seu nível de personagem, indicando o quanto a quantidade reduzida a aprimora. Você pode encontrar os benefícios e detalhes no final da especialização. [Pré-Requisito: Apogeu -Controle Concentrado]"
  },
  {
    "id": "controlador-hoste-amaldicoada",
    "name": "Hoste Amaldiçoada",
    "specializationId": "controlador",
    "minLevel": 6,
    "page": 97,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Apogeu - Controle Disperso",
    "description": "Você se foca em formar um exército de baixo nível. Ao utilizar Criar Horda, durante o processo de criação você pode escolher por reduzir o limite de grau do Líder em 1 para criar duas hordas ao invés de uma. As hordas criadas desta maneira contam como apenas uma para o seu limite de hordas em campo. [Pré-Requisito: Apogeu - Controle Disperso]"
  },
  {
    "id": "controlador-invocacoes-economicas",
    "name": "Invocações Econômicas",
    "specializationId": "controlador",
    "minLevel": 6,
    "page": 97,
    "actionType": "Passiva / Condicional",
    "description": "Trazer algumas das suas invocações para o combate se torna mais econômico, permitindo-o trazê-las mais frequentemente quando retiradas. Você pode escolher duas invocações para terem o seu custo da invocação ou ativação reduzido em 2. No nível 12 você pode escolher mais uma, assim como no nível 18."
  },
  {
    "id": "controlador-protecao-avancada-de-invocacao",
    "name": "Proteção Avançada de Invocação",
    "specializationId": "controlador",
    "minLevel": 6,
    "page": 97,
    "actionType": "Ação Livre",
    "costLabel": "2 PE",
    "prerequisitesText": "Proteger Invocação",
    "description": "Aprofundando-se ainda mais em técnicas defensivas para suas invocações, você se torna mais capaz. Quando usar sua reação para receber dano por sua invocação, você receberá apenas metade do dano total. Além disso, a reação para reduzir dano normal tem seu valor aumentado para Xd8. Caso esteja adjacente a invocação você pode, ao invés do padrão, gastar 2 PE para utilizar o efeito como Ação Livre. Pré-Requisito: Proteger Invocação."
  },
  {
    "id": "controlador-taticas-de-alcateia",
    "name": "Táticas de Alcateia",
    "specializationId": "controlador",
    "minLevel": 6,
    "page": 97,
    "actionType": "Passiva / Condicional",
    "description": "Caso tenha uma criatura agressiva sendo flanqueada por uma das suas invocações, a Defesa dela diminui em um valor igual a metade seu bônus de treinamento, e ele recebe uma penalidade em todos os testes de resistência com o mesmo valor."
  },
  {
    "id": "controlador-aptidoes-de-controle",
    "name": "Aptidões de Controle",
    "specializationId": "controlador",
    "minLevel": 8,
    "page": 98,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Você aprimora suas aptidões de energia necessárias para ser um mestre controlador. Ao obter esta habilidade, você pode aumentar o seu nível de aptidão em Aura, Controle e Leitura ou Barreira em 1. Você pode pegar esta habilidade três vezes, uma para cada aptidão."
  },
  {
    "id": "controlador-atacar-e-invocar",
    "name": "Atacar e Invocar",
    "specializationId": "controlador",
    "minLevel": 8,
    "page": 98,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Priorizando um combate próximo e em meio as suas invocações, você consegue trazê-las junto de um golpe. Quando você utilizar a ação Atacar, você pode gastar 2 PE para trazer uma invocação ao campo, considerando como se ela já estivesse presente para efeitos e uso de habilidades, como Acompanhamento Amaldiçoado."
  },
  {
    "id": "controlador-golpes-ageis",
    "name": "Golpes Ágeis",
    "specializationId": "controlador",
    "minLevel": 8,
    "page": 98,
    "actionType": "Passiva / Condicional",
    "costLabel": "2PE",
    "prerequisitesText": "Acompanhento Amaldiçoado",
    "description": "Seus ataques se tornam mais ágeis, visando permitir comandar as invocações e ainda assim atacar por si só. Uma vez por rodada, quando uma Invocação sua utilizar o efeito de Acompanhamento Amaldiçoado, você pode gastar 2PE para realizar um ataque armado ou desarmado adicional. [Pré-Requisito: Acompanhento Amaldiçoado]"
  },
  {
    "id": "controlador-tecnicas-de-oportunidade",
    "name": "Técnicas de Oportunidade",
    "specializationId": "controlador",
    "minLevel": 8,
    "page": 98,
    "actionType": "Reação",
    "description": "Suas invocações se tornam aptas a novas técnicas de combate, encontrando boas oportunidades. Após obter essa habilidade, suas invocações passam a poder usar Ações de Ataque como uma reação, seguindo o mesmo gatilho de um ataque de oportunidade. Não é possível utilizar Ações com Custo como oportunidade."
  },
  {
    "id": "controlador-buchas-de-canhao",
    "name": "Buchas de Canhão",
    "specializationId": "controlador",
    "minLevel": 10,
    "page": 98,
    "actionType": "Passiva / Condicional",
    "description": "Invocações de menor grau não possuem muito valor sozinhas, mas são ótimas para compor uma horda. Você não precisa mais pagar PEs adicionais para colocar invocações de quarto grau como membros de uma horda ou invocá-la."
  },
  {
    "id": "controlador-critico-aprimorado",
    "name": "Crítico Aprimorado",
    "specializationId": "controlador",
    "minLevel": 10,
    "page": 98,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Crítico Brutal",
    "description": "Um 19 se torna crítico também para suas invocações. Ao conseguir um crítico você pode, também, escolher entre os seguintes efeitos: diminuir o acerto do inimigo em um valor igual a metade do seu bônus de treinamento ou diminuir todas as RDs dele em um valor igual ao seu bônus de treinamento. Além disso, você escolhe dois efeitos ao invés de apenas um. Pré-Requisito: Crítico Brutal."
  },
  {
    "id": "controlador-flanco-avancado",
    "name": "Flanco Avançado",
    "specializationId": "controlador",
    "minLevel": 10,
    "page": 98,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Táticas de Alcateia",
    "description": "Você aprimora as técnicas de flanco das suas invocações, transformando-as em obstáculos ainda maiores para os inimigos. Caso tenha uma criatura agressiva dentro do alcance de ação de pelo menos duas de suas invocações, além de receber os efeitos da habilidade Táticas de Alcateia, sempre que essa criatura recebe um ataque, ela recebe 1d8 de dano adicional, aumentando em +1d8 para cada invocação além das duas primeiras. Pré-Requisito: Táticas de Alcateia."
  },
  {
    "id": "controlador-resistencia-sobrecarregada",
    "name": "Resistência Sobrecarregada",
    "specializationId": "controlador",
    "minLevel": 10,
    "page": 98,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Invocações Resistentes",
    "description": "Você pode sobrecarregar a resistência das suas invocações a partir da sua própria energia amaldiçoada. Ao ativar ou invocar uma invocação, você pode gastar uma quantidade de PE igual a metade do seu bônus de treinamento e, para cada ponto gasto, a invocação tem seus pontos de vida aumentados em 10. Pré-Requisito: Invocações Resistentes."
  },
  {
    "id": "controlador-fantoche-supremo",
    "name": "Fantoche Supremo",
    "specializationId": "controlador",
    "minLevel": 16,
    "page": 99,
    "actionType": "Passiva / Condicional",
    "description": "Durante um descanso, você é capaz de reforçar o poderio de uma invocação que pareça que será essencial. Você pode, durante um descanso longo, escolher uma Invocação para ser o seu Fantoche Supremo, o qual recebe os seguintes benefícios: os pontos de vida da invocação aumentam em um valor igual ao seu bônus de treinamento multiplicado por cinco; a Defesa da invocação aumenta em um valor igual ao dobro do seu bônus de treinamento; o movimento da invocação aumenta em 4,5 metros e ela pode realizar uma ação complexa adicional todo turno. Porém, você só pode Invocar o seu fantoche supremo uma vez por descanso longo."
  },
  {
    "id": "controlador-mestre-do-controle",
    "name": "Mestre do Controle",
    "specializationId": "controlador",
    "minLevel": 16,
    "page": 99,
    "actionType": "Ação Livre",
    "costLabel": "2PE",
    "description": "Você se torna um mestre do controle, levando suas técnicas ao limite. Uma vez por rodada você pode, como uma ação livre, gastar 2PE para fazer com que uma invocação sua se mova e realize uma ação complexa adicional."
  },
  {
    "id": "suporte-amizade-inquebravel",
    "name": "Amizade Inquebrável",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 105,
    "actionType": "Ação Livre",
    "description": "Escolha um Aliado Jogador. Este aliado é considerado permanentemente seu “Amigo”. Ao terminar seu turno ao lado de seu Amigo, você pode como ação livre realizar a Ação “Apoiar” no mesmo. Caso o Amigo morra, você só pode escolher outro amigo no próximo interlúdio."
  },
  {
    "id": "suporte-analise-profunda",
    "name": "Análise Profunda",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 105,
    "actionType": "Ação Comum",
    "costLabel": "1 PE",
    "description": "Você consegue analisar profundamente um inimigo, deduzindo aspectos dele. Você pode gastar 1 ponto de energia amaldiçoada para, como uma ação comum, analisar uma criatura, realizando uma rolagem de Percepção com CD igual a 15 + ND da criatura. Caso você suceda, você descobre uma característica dela (pontos de vida, bônus em perícia ou ataque, por exemplo). Para cada 5 pontos excedentes no resultado do teste, você descobre uma característica adicional. Você só pode usar essa habilidade uma vez em cada criatura, por cena."
  },
  {
    "id": "suporte-apoio-avancado",
    "name": "Apoio Avançado",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 105,
    "actionType": "Passiva / Condicional",
    "description": "Ao utilizar a ação de Apoiar, você pode fortalecer seu apoio com um efeito à sua escolha, com as possibilidades listadas no final da especialização."
  },
  {
    "id": "suporte-conceder-outra-chance",
    "name": "Conceder Outra Chance",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 105,
    "actionType": "Passiva / Condicional",
    "costLabel": "3 PE",
    "description": "Você pode conceder a um aliado outra chance em um teste no qual ele falhou. Ao ver um aliado dentro de 6 metros falhar em um teste, você pode gastar 3 pontos de energia amaldiçoada para fazer com que ele role novamente, ficando com o melhor resultado. Você pode utilizar essa habilidade uma quantidade de vezes igual ao seu bônus de treinamento, por descanso longo; em um descanso curto, você recupera metade dos usos."
  },
  {
    "id": "suporte-comando-motivador",
    "name": "Comando Motivador",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 105,
    "actionType": "Ação Livre",
    "costLabel": "2 PE",
    "description": "Sua presença é motivadora, e o mesmo vale para um comando dado por você. Como uma ação livre, você pode falar um comando para um aliado e gastar 2 pontos de energia amaldiçoada para que, quando o aliado realize a ação comandada, ele receba um bônus igual ao seu bônus de treinamento na rolagem usada na ação."
  },
  {
    "id": "suporte-desvendar-terreno",
    "name": "Desvendar Terreno",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 105,
    "actionType": "Passiva / Condicional",
    "description": "Você consegue compreender e destrinchar o ambiente ao seu redor, encontrando pontos de vantagem no terreno. Como uma Ação de Movimento, realize um teste de Percepção com CD definida pelo Narrador e, caso suceda, você percebe pontos estratégicos sobre ele (como coberturas, terrenos difíceis e outros) e, até o final da cena, recebe um bônus igual ao seu bônus de treinamento em testes de Percepção que envolvam procurar e encontrar coisas ou pessoas no terreno analisado."
  },
  {
    "id": "suporte-expandir-repertorio",
    "name": "Expandir Repertório",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 105,
    "actionType": "Passiva / Condicional",
    "description": "Estudando para se tornar mais versátil, você consegue dominar outros campos de estudos. Você se torna treinado em uma quantidade de perícias igual a metade do seu bônus de treinamento. Você recebe também um bônus de +2 em uma perícia qualquer."
  },
  {
    "id": "suporte-mobilidade-avancada",
    "name": "Mobilidade Avançada",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 105,
    "actionType": "Reação",
    "description": "Em prol de alcançar mais rapidamente o lugar onde seu suporte é requisitado você recebe um bônus de +3 metros em seu movimento. Além disso, caso um aliado caia nas portas da morte, você pode, como uma reação, mover-se metade do seu movimento na direção dele."
  },
  {
    "id": "suporte-otimizacao-de-espaco",
    "name": "Otimização de Espaço",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 106,
    "actionType": "Passiva / Condicional",
    "description": "Você organiza melhor o seu inventário e o seu espaço. Você recebe espaços de item adicionais no seu inventário, em um valor igual ao seu bônus de treinamento."
  },
  {
    "id": "suporte-pronto-para-agir",
    "name": "Pronto para Agir",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 106,
    "actionType": "Passiva / Condicional",
    "description": "Você adiciona seu modificador de Presença a Iniciativa. Além disso, seus aliados recebem um bônus igual a metade do modificador."
  },
  {
    "id": "suporte-protetor",
    "name": "Protetor",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 106,
    "actionType": "Ação Livre",
    "costLabel": "1 PE",
    "description": "Quando um aliado dentro de 1,5m de você é atacado, você pode gastar 1 PE para, como uma Ação Livre, diminuir o dano causado no ataque feito contra ele em Xd10 + seu modificador de Presença ou sabedoria, onde X é igual ao seu bônus de treinamento. É necessário estar com um escudo equipado para utilizar esta habilidade."
  },
  {
    "id": "suporte-tecnicas-de-combate",
    "name": "Técnicas de Combate",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 106,
    "actionType": "Passiva / Condicional",
    "description": "Você decide se versar em técnicas essenciais de combate, em busca de conseguir se defender em casos extremos. Você pode escolher duas armas quaisquer para se tornar treinado, caso não seja, e para poder utilizar Presença ou Sabedoria nas jogadas de ataque e dano enquanto as manejando."
  },
  {
    "id": "suporte-transmitir-conhecimento",
    "name": "Transmitir Conhecimento",
    "specializationId": "suporte",
    "minLevel": 2,
    "page": 106,
    "actionType": "Passiva / Condicional",
    "description": "Durante um descanso, você pode transmitir conhecimento para seus aliados, preparando-os. Durante um descanso curto, você pode conceder treinamento temporário em perícias com as quais você seja treinado para seus aliados, com um limite igual a metade do seu bônus de treinamento. Durante um descanso longo, essa quantidade é igual a bônus de treinamento."
  },
  {
    "id": "suporte-apoios-versateis",
    "name": "Apoios Versáteis",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Passiva / Condicional",
    "description": "Ao obter esta habilidade, você aprende um apoio avançado adicional. No 10° nível você recebe outro apoio avançado."
  },
  {
    "id": "suporte-guarda-sincronizada",
    "name": "Guarda Sincronizada",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Ação Bônus",
    "description": "Um cuida do outro e, mantendo essa mentalidade, você consegue estabelecer uma guarda em sintonia com seus aliados próximos. Você pode utilizar uma Ação Bônus para sintonizar a guarda de todos seus aliados dentro de 7,5 metros que possam te ver ou ouvir: para cada aliado dentro do alcance, todos os outros recebem +1 na Defesa."
  },
  {
    "id": "suporte-inspirar-aliados",
    "name": "Inspirar Aliados",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Ação Bônus",
    "costLabel": "1 PE",
    "description": "Você sabe como dar a inspiração necessária para os seus aliados. Uma vez por cena, você pode gastar 1 ponto de energia amaldiçoada e usar sua ação bônus para inspirar uma quantidade de aliados igual a metade do seu bônus de treinamento. Uma quantidade de vezes igual ao seu modificador de presença ou sabedoria, dentro de 10 minutos, esses aliados podem escolher adicionar 2d3 em uma jogada de ataque, teste de habilidade ou teste de resistência, mas apenas uma vez por teste."
  },
  {
    "id": "suporte-intervencao",
    "name": "Intervenção",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Ação Comum",
    "costLabel": "3 PE",
    "description": "Intervindo rapidamente para impedir uma aflição pior, você é capaz de remover condições antes que elas se acentuem. Como uma Ação Comum, você pode gastar 3 PE para encerrar uma condição fraca afetando um aliado dentro de alcance de toque. Nos níveis 6, 12 e 18 você se torna capaz de encerrar condições médias, fortes e extremas respectivamente, com o custo em PE aumentando em 3 para cada nível superior a fraca."
  },
  {
    "id": "suporte-negacao-critica",
    "name": "Negação Crítica",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Passiva / Condicional",
    "costLabel": "3 PE",
    "description": "Você é capaz de negar uma falha crítica dos seus aliados, impedindo o pior de acontecer. Uma quantidade de vezes igual a 1 + metade do seu bônus de treinamento, por cena, você pode pagar 3 PE para negar uma falha crítica que você possa ver dentro de 12 metros."
  },
  {
    "id": "suporte-no-ultimo-segundo",
    "name": "No Último Segundo",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Passiva / Condicional",
    "description": "Ao iniciar uma rodada com um ou mais aliados com 2 fracassos nos testes da porta da morte, aumente sua iniciativa atual em combate em +5. Caso você aja primeiro que um dos seus aliados nas portas da morte por causa deste bônus de iniciativa, você anula terreno difícil, tem seu movimento aumentado em 4,5m e recebe +5 de Defesa contra Ataques de Oportunidade durante a rodada."
  },
  {
    "id": "suporte-pre-analise",
    "name": "Pré-Análise",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Percepção",
    "description": "Você inconscientemente analisa o território a sua volta, sendo assim você não pode ser surpreendido e seu valor de atenção recebe um bônus de +5. Você pode escolher um aliado para não ser surpreendido. [Pré-Requisito: Treinado em Percepção]"
  },
  {
    "id": "suporte-recompensa-pelo-sucesso",
    "name": "Recompensa pelo Sucesso",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "prerequisitesText": "Comando Motivador",
    "description": "Você recompensa aqueles que você comanda, com um sucesso mais difícil sendo extremamente gratificante. Ao utilizar Comando Motivador, você pode escolher reduzir o bônus fornecido por ela pela metade e, caso o aliado motivado ainda assim consiga suceder, ele ganha 2 PE. [Pré-Requisito: Comando Motivador]"
  },
  {
    "id": "suporte-sintonizacao-vital",
    "name": "Sintonização Vital",
    "specializationId": "suporte",
    "minLevel": 4,
    "page": 107,
    "actionType": "Passiva / Condicional",
    "costLabel": "3 PE",
    "description": "Quando curar um aliado, você pode gastar 3 pontos de energia amaldiçoada para que outra criatura dentro de 3 metros (incluindo você) recupere uma quantidade de pontos de vida igual a metade da cura original."
  },
  {
    "id": "suporte-contra-ataque",
    "name": "Contra-Ataque",
    "specializationId": "suporte",
    "minLevel": 6,
    "page": 108,
    "actionType": "Reação",
    "costLabel": "1 PE",
    "description": "Uma quantidade de vezes igual ao dobro do seu modificador de Presença ou Sabedoria, por descanso curto ou longo, você pode, como uma reação, gastar 1 ponto de energia amaldiçoada para aumentar a Defesa de um aliado em um valor igual ao seu bônus de treinamento e, se você fizer com que um ataque que iria acertar se torne um erro, você ou o aliado protegido podem pagar 1 ponto de energia amaldiçoada para realizar um ataque contra o inimigo."
  },
  {
    "id": "suporte-cura-avancada-em-grupo",
    "name": "Cura Avançada em Grupo",
    "specializationId": "suporte",
    "minLevel": 6,
    "page": 108,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Você pode usar sua habilidade de cura em grupo: quando a utilizar em um alvo, você pode pagar 2 pontos de energia amaldiçoada para curar mais um alvo, com um limite igual ao seu bônus de treinamento."
  },
  {
    "id": "suporte-devolver-na-mesma-moeda",
    "name": "Devolver na Mesma Moeda",
    "specializationId": "suporte",
    "minLevel": 6,
    "page": 108,
    "actionType": "Ação Livre",
    "costLabel": "2 PE",
    "description": "Quando um aliado que você possa ver é afetado por uma condição, você pode gastar 2 PE para, como uma Ação Livre, fazer com que o próximo teste de resistência realizado por um inimigo para evitar uma condição do aliado possua desvantagem."
  },
  {
    "id": "suporte-disseminar-cura",
    "name": "Disseminar Cura",
    "specializationId": "suporte",
    "minLevel": 6,
    "page": 108,
    "actionType": "Passiva / Condicional",
    "description": "Ao utilizar um Feitiço de cura, você pode escolher um alvo adicional, gastando uma quantidade de PE igual ao nível da técnica adicional."
  },
  {
    "id": "suporte-incitar-vigor",
    "name": "Incitar Vigor",
    "specializationId": "suporte",
    "minLevel": 6,
    "page": 108,
    "actionType": "Ação Bônus",
    "costLabel": "3 PE",
    "description": "Você é capaz de utilizar de processos para incitar o vigor em uma criatura, puxando de seu potencial latente. Como uma ação bônus, você pode gastar 3 pontos de energia para fazer com que uma criatura a alcance de toque possa gastar seus dados de vida para se curar."
  },
  {
    "id": "suporte-inimigo-comum",
    "name": "Inimigo Comum",
    "specializationId": "suporte",
    "minLevel": 6,
    "page": 108,
    "actionType": "Ação Bônus",
    "costLabel": "2 PE",
    "description": "Você pode gastar 2 pontos de energia amaldiçoada para, como uma ação bônus, escolher um inimigo comum entre uma quantidade de pessoas igual ao seu modificador de Presença ou sabedoria. Sempre que uma pessoa atacar o inimigo em comum, adiciona-se metade do seu bônus de Presença ou sabedoria na rolagem de acerto e o modificador inteiro nas rolagens de dano. Caso uma das pessoas escolhida ataque uma criatura que não for o inimigo comum, e o inimigo comum estiver vivo, ela para de receber os bônus."
  },
  {
    "id": "suporte-posicionamento-estrategico",
    "name": "Posicionamento Estratégico",
    "specializationId": "suporte",
    "minLevel": 6,
    "page": 108,
    "actionType": "Ação Livre",
    "description": "Em certos momentos, você não precisa se mover, mas outros se beneficiariam de um melhor posicionamento. Durante o seu turno, você pode deixar de se mover (reduzir seu movimento a 0), para permitir que um dos seus aliados se mova, como Ação Livre."
  },
  {
    "id": "suporte-aptidoes-de-suporte",
    "name": "Aptidões de Suporte",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Você aprimora suas aptidões de energia necessárias para ser um grande suporte. Ao obter esta habilidade, você pode aumentar o seu nível de aptidão em Aura, Controle e Leitura ou Energia Reversa em 1. Você pode pegar esta habilidade três vezes, uma para cada aptidão."
  },
  {
    "id": "suporte-contaminar-com-determinacao",
    "name": "Contaminar com Determinação",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Ação Comum",
    "costLabel": "4 PE",
    "description": "Uma vez por cena, você pode gastar 4 pontos de energia amaldiçoada para, como uma ação comum, fazer com que você e dois aliados recebam vantagem em todo teste de resistência por duas rodadas. Você pode fazer com que mais aliados recebam vantagem, mas para cada aliado a mais, o custo da habilidade aumenta em 2 pontos de energia."
  },
  {
    "id": "suporte-criar-medicina",
    "name": "Criar Medicina",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Ação Comum",
    "costLabel": "2 PE",
    "prerequisitesText": "Treinado em Ferramentas de Médico",
    "description": "Nem sempre é possível estar próximo aos seus aliados, então você desenvolve uma técnica para criar remédios portáteis. Durante um descanso curto, você pode escolher recuperar 2 pontos de energia a menos para criar uma quantidade de remédios igual a metade do seu bônus de treinamento; em um descanso longo, a quantidade é igual ao seu bônus de treinamento e você recupera 4 pontos de energia a menos. Um remédio cura em um valor igual a sua cura da habilidade Suporte em Combate, dura 1 dia e consome uma ação comum para ser usado. [Pré-Requisito: Treinado em Ferramentas de Médico]"
  },
  {
    "id": "suporte-cura-aperfeicoada",
    "name": "Cura Aperfeiçoada",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Passiva / Condicional",
    "description": "Sua cura é quase perfeita em sua consistência. Caso você tire 1 ou 2 em um dado de cura, você pode escolher rolar novamente o dado, ficando com o melhor resultado."
  },
  {
    "id": "suporte-elevar-sucesso",
    "name": "Elevar Sucesso",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Reação",
    "costLabel": "2PE",
    "description": "Como um suporte, você consegue elevar a tentativa de resistência de um aliado. Quando um aliado dentro de 4,5 metros suceder em um teste de resistência você pode, como uma reação, gastar 2PE para somar +5 ao resultado do teste dele, com a possibilidade de se tornar um sucesso crítico."
  },
  {
    "id": "suporte-fisico-controlado",
    "name": "Físico Controlado",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Fortitude",
    "description": "Você controla o seu físico a partir dos conhecimentos médicos e da energia amaldiçoada. Você passa a somar seu modificador de presença ou de sabedoria, ao invés de constituição, nos pontos de vida, mas com um limite de +4. Ao adquirir essa habilidade, você calcula novamente a sua vida, levando em conta a alteração do atributo usado. [Pré-Requisito: Treinado em Fortitude]"
  },
  {
    "id": "suporte-motivacao-pelo-triunfo",
    "name": "Motivação pelo Triunfo",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Passiva / Condicional",
    "description": "Neutralizar um dos inimigos incentiva você e seus aliados a continuarem lutando, independente de quem o tenha eliminado. Quando um inimigo tem seus pontos de vida reduzidos a 0 ou é morto por você ou um dos aliados presentes na cena, você pode conceder uma quantidade de pontos de vida temporários igual ao dobro do seu nível de Suporte para todos os aliados que tenham causado dano nesse inimigo. Caso o inimigo seja um Lacaio, essa quantidade é reduzida pela metade."
  },
  {
    "id": "suporte-pressao-do-medico",
    "name": "Pressão do Médico",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Mestre em Medicina",
    "description": "Ao entrar nas portas da morte, você não fica inconsciente. Ao invés de não agir, você pode tentar se estabilizar sozinho com CD aumentada em +10, porém ao fazer isso, você recebe uma falha nos testes de morte. [Pré-Requisito: Mestre em Medicina]"
  },
  {
    "id": "suporte-sustentacao-avancada",
    "name": "Sustentação Avançada",
    "specializationId": "suporte",
    "minLevel": 8,
    "page": 109,
    "actionType": "Ação Livre",
    "description": "Seu corpo agora é capaz de dividir a liberação de energia entre dois feitiços diferentes. Você pode manter um feitiço sustentado adicional e, no começo do combate, pode ativar um feitiço sustentado à sua escolha como Ação Livre, desde que ele possua um custo de Ação Bônus ou inferior."
  },
  {
    "id": "suporte-descarga-reanimadora",
    "name": "Descarga Reanimadora",
    "specializationId": "suporte",
    "minLevel": 10,
    "page": 110,
    "actionType": "Ação Completa",
    "costLabel": "10 PE",
    "prerequisitesText": "Aptidão Cura Amplificada",
    "description": "Você descobriu uma técnica para descarregar energia reversa de maneira a reanimar imediatamente alguém caído. Caso haja um aliado nas portas da morte, dentro do seu alcance de toque, você pode usar uma Ação Completa e gastar 10 pontos de energia amaldiçoada para o estabilizar imediatamente, independente de quanta vida negativa ele tenha, e recupere pontos de vida igual a uma rolagem da sua cura de Suporte em Combate. Se o turno dele já tiver passado e ele não ter agido por estar nas portas da morte, ele pode realizar o turno imediatamente após o seu. [Pré-Requisito: Aptidão Cura Amplificada]"
  },
  {
    "id": "suporte-necessidade-de-continuar",
    "name": "Necessidade de Continuar",
    "specializationId": "suporte",
    "minLevel": 10,
    "page": 110,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Vontade",
    "description": "Para você, continuar presente no campo de batalha é mais do que uma necessidade, pois você é o suporte necessário. Quatro vezes por cena, se você estiver com menos da metade da sua vida máxima, você recebe um valor de pontos de vida temporários igual ao seu bônus da perícia Medicina + seu modificador de Presença ou Sabedoria, no começo do seu turno. [Pré-Requisito: Treinado em Vontade]"
  },
  {
    "id": "suporte-olhar-agucado",
    "name": "Olhar Aguçado",
    "specializationId": "suporte",
    "minLevel": 10,
    "page": 110,
    "actionType": "Ação Bônus",
    "costLabel": "2 PE",
    "prerequisitesText": "Treinado em Percepção",
    "description": "Seus olhos são treinados para encontrar os pontos fracos dos inimigos: você pode gastar 2 pontos de energia amaldiçoada e usar sua ação bônus para analisar um inimigo, descobrindo onde é melhor o acertar, fazendo com que o primeiro ataque de todo aliado cause dano adicional igual ao seu bônus de treinamento multiplicado por 5. Você só pode usar essa habilidade duas vezes por criatura. [Pré-Requisito: Treinado em Percepção]"
  },
  {
    "id": "suporte-taticas-defensivas",
    "name": "Táticas Defensivas",
    "specializationId": "suporte",
    "minLevel": 10,
    "page": 110,
    "actionType": "Passiva / Condicional",
    "description": "Você pode escolher um tipo de dano Elemental para que você e dois aliados sejam resistentes. Em um descanso longo, você pode trocar esses tipos de dano e os aliados recebendo o benefício."
  },
  {
    "id": "suporte-ajustes-em-equipamento",
    "name": "Ajustes em Equipamento",
    "specializationId": "suporte",
    "minLevel": 12,
    "page": 111,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Treinado em Ferramentas de Ferreiro",
    "description": "Você se torna capaz de fazer ajustes nos equipamentos dos seus aliados, durante um tempo de descanso. Durante um descanso curto, você pode escolher uma quantidade de equipamentos igual ao seu Bônus de Treinamento, os quais recebem o efeito de um Encantamento que não possuam e atendam aos requisitos. Durante um Descanso Longo, essa quantidade se torna o dobro do seu Bônus de Treinamento. O efeito dos Encantamentos fica ativo até o próximo descanso. [Pré-Requisito: Treinado em Ferramentas de Ferreiro]"
  },
  {
    "id": "suporte-interferencia",
    "name": "Interferência",
    "specializationId": "suporte",
    "minLevel": 12,
    "page": 111,
    "actionType": "Reação",
    "costLabel": "2 PE",
    "description": "Você se torna capaz de interferir nas ações dos inimigos. Como uma reação, você pode gastar 2 pontos de energia amaldiçoada para forçar um inimigo dentro de 9 metros a rolar novamente um teste, ficando com o menor resultado. Além disso, após usar essa habilidade você pode conceder a um aliado dentro de 4,5 metros vantagem na próxima rolagem dele."
  },
  {
    "id": "suporte-nao-desista",
    "name": "Não Desista!",
    "specializationId": "suporte",
    "minLevel": 12,
    "page": 111,
    "actionType": "Passiva / Condicional",
    "description": "Ao ver um aliado atingir 0 ou menos de vida ao receber dano, você pode, gastando 3 de PE, fazer um teste de Persuasão contra a CD de estabilização. Caso você passe, o aliado continua de pé e não entra nas portas da morte, ficando com 0 de vida ao invés do normal, durante uma rodada. Enquanto essa rodada durar, a vida necessária para ele cair nas portas da morte se torna -100 ou a vida máxima negativa, o que for menor. Se a rodada acabar e ele ainda estiver com 0 de vida ou menos, ele caíra nas portas da morte, recebendo 1 falha. Caso o aliado possua uma habilidade que permita o mesmo continuar agindo mesmo depois de bater 0, como “Mesmo Morto” ou “Potência Antes de Cair”, ao invés disso, você anula o efeito negativo das habilidades (No caso de mesmo morto, seria receber uma falha, no caso de potência antes de cair, seria a exaustão). Esta habilidade pode ser utilizada para negar efeitos negativos de habilidades apenas uma quantidade de vezes igual a metade do seu bônus de treinamento."
  },
  {
    "id": "suporte-sobrecura",
    "name": "Sobrecura",
    "specializationId": "suporte",
    "minLevel": 12,
    "page": 111,
    "actionType": "Passiva / Condicional",
    "description": "Ao curar um aliado você pode fazer com que essa cura supere o máximo de vida dele: caso ele fique com o máximo de vida por meio da sua cura, ele recebe o dobro do excedente como vida temporária, com um limite igual ao dobro do seu nível de suporte. Você pode, também, escolher conceder 5 multiplicado por seu modificador de Presença ou Sabedoria de Vida Temporária a alguém que já esteja com a vida completa com um uso da sua cura."
  },
  {
    "id": "suporte-reacao-necessaria",
    "name": "Reação Necessária",
    "specializationId": "suporte",
    "minLevel": 12,
    "page": 111,
    "actionType": "Reação",
    "costLabel": "3 PE",
    "description": "Você sabe que, em certos momentos, sua reação é necessária, mesmo que isso signifique ir além do esperado. Uma vez por rodada, caso não possua uma reação, você pode gastar 3 pontos de energia amaldiçoada para realizar uma reação adicional."
  },
  {
    "id": "suporte-apoio-abrangente",
    "name": "Apoio Abrangente",
    "specializationId": "suporte",
    "minLevel": 14,
    "page": 112,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Apoio Avançado",
    "description": "Você é capaz de apoiar e melhorar isso de maneira mais abrangente. Quando utilizar Apoio Avançado, você pode colocar dois efeitos ao invés de um só. [Pré-Requisito: Apoio Avançado]"
  },
  {
    "id": "suporte-purificacao-da-alma",
    "name": "Purificação da Alma",
    "specializationId": "suporte",
    "minLevel": 16,
    "page": 112,
    "actionType": "Passiva / Condicional",
    "description": "Suas capacidades se tornaram tão grandes que você inconscientemente se tornou ciente do traçado de uma alma, assim podendo curar diretamente as almas das pessoas. Uma quantidade de vezes igual ao seu modificador de presença você pode restaurar a integridade de alguém em 50%. E, além disso, você domina ainda mais as técnicas de cura: o seu Bônus de Treinamento é adicionado ao número de usos da sua cura."
  },
  {
    "id": "suporte-sustentacao-mestre",
    "name": "Sustentação Mestre",
    "specializationId": "suporte",
    "minLevel": 16,
    "page": 112,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Sustentação Avançada",
    "description": "Com o passar do tempo, você descobriu novas formas de como dispersar energia pelo seu corpo, conseguindo sustentar mais feitiços e com maior eficiência. Você pode manter três feitiços sustentados ao invés de dois. Além disso, seu custo para sustentar feitiços é diminuído em 1, com um mínimo de 1. [Pré-Requisito: Sustentação Avançada]"
  },
  {
    "id": "restringido-ataque-inconsequente",
    "name": "Ataque Inconsequente",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 117,
    "actionType": "Parte de Ataque",
    "description": "Uma vez por rodada, ao realizar um ataque, você pode escolher atacar inconsequentemente: Você recebe vantagem na jogada de ataque e +5 na rolagem de dano dele. Porém, ao realizar um golpe inconsequente você fica Desprevenido por 1 rodada."
  },
  {
    "id": "restringido-apropriar-se",
    "name": "Apropriar-Se",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 117,
    "actionType": "Passiva / Condicional",
    "description": "Você recebe um bônus de +3 em testes para Desarmar ou evitar ser desarmado."
  },
  {
    "id": "restringido-aproximacao-instintiva",
    "name": "Aproximação Instintiva",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 117,
    "actionType": "Ação Livre",
    "costLabel": "2 Estamina",
    "description": "Quando um inimigo termina o turno dentro de uma distância igual a metade do seu deslocamento você pode, como uma ação livre, se mover até metade do seu movimento para um espaço mais próximo do inimigo. Essa movimentação não causa ataques de oportunidade e ignora terreno difícil. Caso, com essa movimentação, a criatura acabe em seu alcance de ataque, você pode gastar 2 pontos de estamina para realizar uma manobra contra ela."
  },
  {
    "id": "restringido-existencia-imperceptivel",
    "name": "Existência Imperceptível",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 117,
    "actionType": "Passiva / Condicional",
    "description": "Com níveis mínimos de energia, você sabe como se esconder e tornar sua existência em algo imperceptível. Você recebe um bônus de +2 em rolagens de Furtividade. Além disso, sua penalidade em Furtividade por atacar e fazer outras ações chamativas é reduzida para -4."
  },
  {
    "id": "restringido-finta-melhorada",
    "name": "Finta Melhorada",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 117,
    "actionType": "Passiva / Condicional",
    "description": "Você encontra uma maneira de desenvolver a finta, sendo mais difícil prever seu próximo movimento. Você passa a poder somar o seu Modificador de Destreza, ao invés de Presença, em rolagens de Enganação para fintar. Além disso, acertar um inimigo desprevenido pela sua finta causa um dado de dano adicional."
  },
  {
    "id": "restringido-golpe-impactante",
    "name": "Golpe Impactante",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 117,
    "actionType": "Parte de Ataque",
    "description": "Seu primeiro golpe encaixado é acompanhado de um grande impacto. Uma vez por rodada, ao realizar um ataque corpo a corpo contra um alvo, você pode também, como parte do mesmo ataque, realizar a ação de Empurrar contra o mesmo alvo. Caso tenha sucesso em empurrar, ele recebe Xd6 de dano adicional, onde X é igual a metade do seu modificador de Força."
  },
  {
    "id": "restringido-imitacao",
    "name": "Imitação",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 117,
    "actionType": "Ação Bônus",
    "description": "Você consegue imitar técnicas e estilos de combate de outras pessoas, desde que tal não dependa da energia amaldiçoada. Ao ver uma habilidade ativa de especialização marcial, manobra ou postura, você pode escolher a copiar como uma reação, e deve a usar no seu próximo turno, ou perderá a cópia. Você só pode manter uma coisa copiada por vez, e só usa uma vez cada uma delas. Porém, quando copiar algo, você pode tentar aprender aquilo, realizando um teste de percepção com CD35, a qual diminui em 2 para cada vez que você copiar a mesma habilidade e tentar a aprender. Se suceder em aprender, você não precisa ver alguém a usando para poder copiar, necessitando de uma ação bônus, e a quantidade de usos se torna a quantidade padrão da habilidade, ao invés de uma só. Você pode aprender uma habilidade ativa e uma postura ou manobra; durante um interlúdio você pode escolher trocar uma habilidade aprendida por outra que possa ver durante o interlúdio, tentando a copiar com o teste de percepção, o qual é feito com vantagem. Caso o que for copiado gaste energia amaldiçoada, você paga o custo em pontos de estamina."
  },
  {
    "id": "restringido-manejo-superior",
    "name": "Manejo Superior",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 118,
    "actionType": "Passiva / Condicional",
    "description": "Você sabe manejar armas como ninguém, extraindo seu máximo. O dano de toda arma que você manejar conta como um nível acima e suas rolagens de dano recebem um bônus igual ao seu bônus de treinamento."
  },
  {
    "id": "restringido-roubo-de-habilidade",
    "name": "Roubo de Habilidade",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 118,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Em busca de se adaptar, você consegue até mesmo roubar as habilidades dos outros. Ao obter essa habilidade, você pode aprender uma habilidade de Especialista em Combate ou Lutador, desde que tal não dependa do uso de energia amaldiçoada. Você usa seus níveis de Restringido para os requisitos. Você pode pegar essa habilidade uma quantidade de vezes igual ao seu bônus de treinamento, roubando habilidades diferentes. Você não pode roubar habilidades base das outras especializações, exceto Golpe Especial."
  },
  {
    "id": "restringido-surto-de-adrenalina",
    "name": "Surto de Adrenalina",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 118,
    "actionType": "Ação Livre",
    "costLabel": "3 Estamina",
    "description": "Como uma ação livre, você pode gastar 3 pontos de estamina para entrar em um estado onde seu corpo está no limite. Enquanto em um surto de adrenalina, você recebe os seguintes benefícios: você recebe redução de dano a todos os tipos de dano igual a metade do seu nível de personagem, você recebe um bônus igual a 1 + metade do seu bônus de treinamento em testes de resistência de fortitude e reflexos, e você recebe um bônus em percepção igual ao seu bônus de treinamento. Um surto dura uma rodada, e você pode gastar 1 ponto de estamina adicional para cada rodada após a primeira que deseje o manter ativo."
  },
  {
    "id": "restringido-valorizar-invocacao",
    "name": "Valorizar Invocação",
    "specializationId": "restringido",
    "minLevel": 2,
    "page": 118,
    "actionType": "Reação",
    "costLabel": "1 Estamina",
    "description": "Tendo domado maldições, elas se tornam invocações úteis dentro de combate, e você passa a valorizar elas quando necessário. Caso uma das suas invocações dentro de 3 metros vá ser exorcizada, você pode gastar 1 ponto de estamina e usar sua reação para se colocar a frente dela, recebendo o golpe letal em troca de manter a invocação viva. Caso vá defender uma invocação, você recebe pontos de vida temporários igual ao seu nível de personagem."
  },
  {
    "id": "restringido-acao-agil",
    "name": "Ação Ágil",
    "specializationId": "restringido",
    "minLevel": 4,
    "page": 119,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 PE",
    "description": "Você otimiza o seu tempo de ação. Uma vez por turno você pode gastar 2 PE para receber uma Ação Ágil, a qual pode ser utilizada para: Andar, Desengajar ou Esconder."
  },
  {
    "id": "restringido-adrenalina-intensificadora",
    "name": "Adrenalina Intensificadora",
    "specializationId": "restringido",
    "minLevel": 4,
    "page": 119,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 Estamina",
    "description": "Sua adrenalina também intensifica o seu corpo e as suas capacidades. Ao entrar em um surto de adrenalina, você pode escolher pagar 2 pontos de estamina adicionais para poder distribuir um bônus de +4 entre as perícias de Atletismo e Acrobacia, da maneira que desejar (+3 em uma e +1 em outra, por exemplo), além de poder pagar 1 ponto de estamina para se conceder vantagem em uma rolagem de Atletismo e Acrobacia, uma vez por cena cada. Ao obter a Restrição Definitiva, o bônus de +4 se torna +8."
  },
  {
    "id": "restringido-cacador-de-feiticeiros",
    "name": "Caçador de Feiticeiros",
    "specializationId": "restringido",
    "minLevel": 4,
    "page": 119,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 Estamina",
    "description": "Sua especialização é conseguir lidar com feiticeiros, preparando-se para os caçar, tanto resistindo melhor quanto destruindo melhor. No começo de uma cena você pode gastar 2 pontos de estamina para receber 2 de RD, +1 em testes de resistência e ataques, além de causar +1d6 de dano contra todos os feiticeiros presentes na cena. A cada 5 níveis você pode gastar mais 2 pontos para aumentar os bônus; +2 de RD, +1 de bônus e +1d6 de dano para cada 2 pontos adicionais."
  },
  {
    "id": "restringido-desenvolver-ideias",
    "name": "Desenvolver Ideias",
    "specializationId": "restringido",
    "minLevel": 4,
    "page": 119,
    "actionType": "Passiva / Condicional",
    "description": "Você tem uma percepção de como desenvolver as suas ideias de técnicas marciais e manobras, expandindo o seu repertório. Você recebe duas técnicas marciais adicionais ao obter essa habilidade."
  },
  {
    "id": "restringido-foco-no-inimigo",
    "name": "Foco no Inimigo",
    "specializationId": "restringido",
    "minLevel": 4,
    "page": 119,
    "actionType": "Reação",
    "costLabel": "2 Estamina",
    "description": "Ao iniciar um combate, você pode gastar 2 pontos de estamina e escolher um inimigo para ser seu foco. Ao atacar o inimigo que é seu foco você recebe um bônus de +2 para acertar e causa 1d6 de dano a mais, que aumenta para 1d8 no nível 6, 1d10 no nível 12 e 1d12 no nível 16, além de receber +5 em testes de Percepção para procurar o inimigo e em sua Atenção contra ele. Ao matar o inimigo em que você possui foco, você pode usar sua reação para passar o foco para outro inimigo dentro de 9 metros de você. Caso ataque outra criatura que não seja seu foco, a habilidade se encerra."
  },
  {
    "id": "restringido-ponto-cego",
    "name": "Ponto Cego",
    "specializationId": "restringido",
    "minLevel": 4,
    "page": 119,
    "actionType": "Passiva / Condicional",
    "description": "Você consegue sempre perceber um ponto cego na guarda do inimigo, se posicionando em tal. Se mover pelo espaço de um inimigo não conta como terreno difícil, e sempre que você estiver no espaço de um inimigo, você recebe camuflagem leve, fazendo com que ataques contra você tenham 20% de chance de falhar (1 ou 2 em 1d10). A partir do 10° nível, você pode realizar uma rolagem de furtividade contra um alvo o qual esteja dentro do espaço dele; caso seu resultado seja superior ao valor de atenção dele, você passa a receber uma camuflagem total, fazendo com seus ataques tenham 40% de chance de falhar (1 a 4 em 1d10)."
  },
  {
    "id": "restringido-resiliencia-pela-adrenalina",
    "name": "Resiliência pela Adrenalina",
    "specializationId": "restringido",
    "minLevel": 4,
    "page": 119,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 Estamina",
    "prerequisitesText": "Surto de Adrenalina",
    "description": "A adrenalina pulsando no seu corpo o deixa mais resiliente e resistente. Sempre que você realizar um teste de resistência durante um Surto de Adrenalina, você pode pagar 1 ponto de estamina para adicionar 2d3 ao resultado. Caso seja um teste em que você não seja treinado, e se você falhar, você pode rolar novamente. [Pré-Requisito: Surto de Adrenalina]"
  },
  {
    "id": "restringido-tecnicas-de-memorizacao",
    "name": "Técnicas de Memorização",
    "specializationId": "restringido",
    "minLevel": 4,
    "page": 119,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Imitação",
    "description": "Você estuda e se versa em uma maneira de conseguir memorizar uma quantidade maior de fatores. Ao obter essa habilidade, você pode aprender uma habilidade adicional a partir da Imitação. Caso tenha a habilidade Imitação Perfeita, você pode aprender mais uma habilidade adicional. [Pré-Requisito: Imitação]"
  },
  {
    "id": "restringido-aprimoramento-celeste",
    "name": "Aprimoramento Celeste",
    "specializationId": "restringido",
    "minLevel": 6,
    "page": 120,
    "actionType": "Passiva / Condicional",
    "description": "Você passa a somar metade do modificador do seu atributo chave em sua CD de Especialização."
  },
  {
    "id": "restringido-ataque-extra",
    "name": "Ataque Extra",
    "specializationId": "restringido",
    "minLevel": 6,
    "page": 120,
    "actionType": "Parte de Ataque",
    "costLabel": "2 Estamina",
    "description": "Você consegue atacar mais rápido, otimizando seus golpes. Ao realizar a ação Atacar, você pode gastar 2 pontos de estamina para atacar duas vezes ao invés de uma."
  },
  {
    "id": "restringido-ataque-inconsequente-aprimorado",
    "name": "Ataque Inconsequente Aprimorado",
    "specializationId": "restringido",
    "minLevel": 6,
    "page": 120,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Ataque Inconsequente",
    "description": "O bônus em dano ao usar o ataque inconsequente aumenta para +10 e, ao utilizar a habilidade, você recebe 2d6+4 pontos de vida temporária. [Pré-Requisito: Ataque Inconsequente]"
  },
  {
    "id": "restringido-corpo-de-aco",
    "name": "Corpo de Aço",
    "specializationId": "restringido",
    "minLevel": 6,
    "page": 120,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 Estamina",
    "description": "Seu corpo é tão duro quanto o aço e não se curva, mantendo sua integridade. Seus pontos de vida máximos aumentam em um valor igual ao seu valor de Constituição, e você pode pagar 2 pontos de estamina para, durante uma cena, se curar em um valor igual a 2d8 + seu modificador de constituição no começo de todo turno seu. No nível 10, você pode pagar 1 ponto de estamina adicional para aumentar a cura em 1d8, assim como pode pagar mais 1 ponto no nível 15 para aumentar novamente."
  },
  {
    "id": "restringido-corredor-fantasma",
    "name": "Corredor Fantasma",
    "specializationId": "restringido",
    "minLevel": 6,
    "page": 120,
    "actionType": "Passiva / Condicional",
    "description": "Ao se mover, você pode utilizar o movimento para andar em paredes, no entanto, não pode terminar seu turno em uma. Caso termine, você cai, respeitando as regras de queda. Você recebe um bônus de +2 em testes para reduzir dano de queda. Caso possua a dádiva Agilidade Exímia, você pode correr em tetos."
  },
  {
    "id": "restringido-disparada-trovejante",
    "name": "Disparada Trovejante",
    "specializationId": "restringido",
    "minLevel": 6,
    "page": 120,
    "actionType": "Reação",
    "costLabel": "3 Estamina",
    "description": "Você consegue usar da sua agilidade para disparar como um trovão em reação a um golpe. Ao receber um ataque corpo-a-corpo, você pode gastar 3 pontos de estamina para reduzir o dano a metade e se mover até 4,5 metros para longe do atacante."
  },
  {
    "id": "restringido-frenesi",
    "name": "Frenesi",
    "specializationId": "restringido",
    "minLevel": 6,
    "page": 120,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Surto de Adrenalina",
    "description": "Durante o Surto de Adrenalina, você assume um frenesi intenso que aumenta o potencial ofensivo dos seus golpes: sempre que realizar um ataque, ele causa +4 de dano adicional. No 12° nível, esse bônus se torna +8, no 16° nível ele se torna +12. [Pré-Requisito: Surto de Adrenalina]"
  },
  {
    "id": "restringido-movimento-reativo",
    "name": "Movimento Reativo",
    "specializationId": "restringido",
    "minLevel": 6,
    "page": 120,
    "actionType": "Ação Livre",
    "costLabel": "2 Estamina",
    "description": "Uma vez por rodada, quando um oponente dentro de um alcance igual ao seu movimento iniciar a realização de uma ação que permitiria o uso de um ataque de oportunidade, você pode gastar 2 pontos de estamina para se locomover até ele com uma ação livre, e então gastar sua reação para executar o ataque de oportunidade."
  },
  {
    "id": "restringido-ainda-de-pe",
    "name": "Ainda de Pé",
    "specializationId": "restringido",
    "minLevel": 8,
    "page": 121,
    "actionType": "Passiva / Condicional",
    "description": "Uma vez por descanso curto ou longo, quando você for chegar a 0 pontos de vida e cair você pode escolher se manter de pé e curar em 3d10 + nível de personagem, aumentando em +1d10 nos níveis 12, 16 e 20. Caso o dano fosse suficiente para ser uma morte instantânea, você apenas resiste e fica com 1 de vida, caindo com uma falha no próximo dano que receber. Se você morrer, você morre de pé."
  },
  {
    "id": "restringido-arremetida-encoberta",
    "name": "Arremetida Encoberta",
    "specializationId": "restringido",
    "minLevel": 8,
    "page": 121,
    "actionType": "Passiva / Condicional",
    "description": "Ao realizar o Ataque Furtivo da rodada, você recebe vantagem no golpe. Caso o acerto dele já tenha sido garantido por qualquer motivo, você recebe +1d no dano do Ataque Furtivo."
  },
  {
    "id": "restringido-barreira-inamovivel",
    "name": "Barreira Inamovível",
    "specializationId": "restringido",
    "minLevel": 8,
    "page": 121,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 Estamina",
    "description": "Sempre que você fizer um teste de resistência de Fortitude e o resultado natural do dado for menor do que seu modificador de Constituição, você pode gastar 2 pontos de estamina para transformar o resultado natural do dado no seu modificador de Constituição. Você não pode ser movido a força e tem vantagem para resistir a ser agarrado."
  },
  {
    "id": "restringido-forca-imparavel",
    "name": "Força Imparável",
    "specializationId": "restringido",
    "minLevel": 8,
    "page": 121,
    "actionType": "Passiva / Condicional",
    "costLabel": "2 Estamina",
    "description": "Sempre que você fizer um TR de Reflexos e o resultado natural do dado for menor do que seu modificador de Destreza, você pode gastar 2 pontos de estamina para transformar o resultado natural do dado no seu modificador de Destreza. Você se torna treinado em um teste de resistência à sua escolha e mestre em outro TR no qual já seja treinado."
  },
  {
    "id": "restringido-imitacao-perfeita",
    "name": "Imitação Perfeita",
    "specializationId": "restringido",
    "minLevel": 8,
    "page": 121,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Imitação",
    "description": "Você desenvolve a habilidade de imitação. Você se torna capaz de copiar habilidades passivas de especializações marciais e estilos de combate. Ao copiá-las, o efeito dura até o final do seu próximo turno. Você passa a poder aprender também uma habilidade passiva e um estilo de combate, mas é mais difícil, por ser algo sutil; a CD é igual a 40, e continua diminuindo em 2 por tentativa na mesma habilidade. [Pré-Requisito: Imitação]"
  },
  {
    "id": "restringido-presenca-ameacadora",
    "name": "Presença Ameaçadora",
    "specializationId": "restringido",
    "minLevel": 8,
    "page": 121,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 Estamina",
    "description": "Sua mera presença é ameaçadora, de tão poderoso você se mostra, mesmo sem energia amaldiçoada. Você pode gastar 1 ponto de estamina para demarcar a sua presença, fazendo com que toda criatura que consiga o ver realize um teste de resistência de vontade. Em uma falha, a criatura fica amedrontada por 2 rodadas, em um sucesso, fica abalada. Você só pode usar essa habilidade uma vez por cena em cada criatura."
  },
  {
    "id": "restringido-reacao-rapida",
    "name": "Reação Rápida",
    "specializationId": "restringido",
    "minLevel": 8,
    "page": 121,
    "actionType": "Reação",
    "costLabel": "2 Estamina",
    "description": "Com um tempo de reação grandemente desenvolvido, você consegue incitar o seu corpo a reagir com uma rapidez extrema. Caso já tenha gasto a sua reação, você pode pagar 2 pontos de estamina para realizar uma reação adicional, uma vez por rodada."
  },
  {
    "id": "restringido-respeito-celeste",
    "name": "Respeito Celeste",
    "specializationId": "restringido",
    "minLevel": 8,
    "page": 121,
    "actionType": "Passiva / Condicional",
    "repeatable": true,
    "description": "Seu poder e desenvolvimento te garantem o respeito dos céus, que concedem a sua benção para si. Ao obter essa habilidade, você recebe uma dádiva do céu adicional. A partir do nível 12, você pode pegar esta habilidade outra vez."
  },
  {
    "id": "restringido-assassinar",
    "name": "Assassinar",
    "specializationId": "restringido",
    "minLevel": 10,
    "page": 122,
    "actionType": "Passiva / Condicional",
    "description": "Durante o primeiro momento, você é capaz de extrair letalidade absoluta, golpeando um inimigo desprevenido com um bote poderoso. Durante a primeira rodada de um combate, ao atacar uma criatura desprevenida a partir da furtividade ou surpresa, seu primeiro ataque é um crítico garantido."
  },
  {
    "id": "restringido-mente-limpa",
    "name": "Mente Limpa",
    "specializationId": "restringido",
    "minLevel": 10,
    "page": 122,
    "actionType": "Passiva / Condicional",
    "description": "Você recebe vantagem para resistir às seguintes condições: Amedrontado, Cego, Enfeitiçado e Surdo."
  },
  {
    "id": "restringido-perceber-o-ar",
    "name": "Perceber o Ar",
    "specializationId": "restringido",
    "minLevel": 10,
    "page": 122,
    "actionType": "Reação",
    "costLabel": "2 Estamina",
    "description": "Sua visão se torna tão apurada que você consegue perceber o próprio ar, usando-o como uma plataforma para se mover e apoiar. Você é imune a danos de queda, conseguindo se apoiar no ar, desde que a altura não seja superior ao dobro do seu movimento. Ao pular você pode realizar outro pulo em seguida, no nível 13 você pode dar dois pulos em seguida, e no nível 17 pode dar três pulos em seguida. Quando for alvo de um ataque, você pode gastar 2 pontos de estamina e sua reação para realizar um teste de acrobacia contra um teste de reflexos do atacante e, caso o resultado do seu teste supere o do atacante, você desvia do ataque."
  },
  {
    "id": "restringido-precisao-forcada",
    "name": "Precisão Forçada",
    "specializationId": "restringido",
    "minLevel": 10,
    "page": 122,
    "actionType": "Passiva / Condicional",
    "costLabel": "3 Estamina",
    "description": "Você consegue usar do seu físico impecável para forçar precisão absoluta em um golpe. Uma vez por rodada, quando você faz um ataque corpo-a-corpo, você pode pagar 3 pontos de estamina. Se acertar o ataque, causa dano máximo, sem necessidade de rolar danos."
  },
  {
    "id": "restringido-retaliacao",
    "name": "Retaliação",
    "specializationId": "restringido",
    "minLevel": 10,
    "page": 122,
    "actionType": "Reação",
    "costLabel": "2 Estamina",
    "description": "Se você receber dano de um inimigo que esteja dentro de seu alcance, você pode gastar 2 pontos de estamina e usar sua reação para realizar um ataque contra ele."
  },
  {
    "id": "restringido-adrenalina-absoluta",
    "name": "Adrenalina Absoluta",
    "specializationId": "restringido",
    "minLevel": 12,
    "page": 123,
    "actionType": "Passiva / Condicional",
    "costLabel": "1 PE",
    "description": "Enquanto está em um surto de adrenalina, você se torna absoluto, extraindo ao máximo o seu potencial. Ao iniciar um surto de adrenalina, você pode escolher pagar 4 pontos para ativar e 2 por rodada para manter e, caso o faça, você recebe os seguintes benefícios: enquanto estiver em um surto de adrenalina, o seu ataque extra passa a custar 1 PE, você recebe +3 metros de Deslocamento e a sua DEF aumenta em 2."
  },
  {
    "id": "restringido-pinaculo-fisico",
    "name": "Pináculo Físico",
    "specializationId": "restringido",
    "minLevel": 12,
    "page": 123,
    "actionType": "Passiva / Condicional",
    "costLabel": "4 Estamina",
    "description": "Você recebe +4 pontos de estamina máximos e pode escolher aumentar o valor de dois atributos entre Força, Destreza e Constituição em 2. No nível 16, o valor de ambos os atributos escolhidos aumentam novamente em 2."
  },
  {
    "id": "restringido-rejeitar-a-morte",
    "name": "Rejeitar a Morte",
    "specializationId": "restringido",
    "minLevel": 12,
    "page": 123,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Ainda de Pé",
    "description": "Quando estiver nas portas da morte, você pode escolher receber uma falha garantida para fazer um teste de Fortitude contra a CD X, sendo X igual a 15 + 1 para cada 3 pontos de vida negativos. Se passar, você fica com 1 de vida e recebe 1 ponto de exaustão. [Pré-Requisito: Ainda de Pé]"
  },
  {
    "id": "restringido-entre-as-sombras",
    "name": "Entre as Sombras",
    "specializationId": "restringido",
    "minLevel": 16,
    "page": 123,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Arremetida Encoberta",
    "description": "Agora o Ataque Furtivo aplica quando você está em camuflagem ou cobertura. Além disso, quando for realizar um Ataque Furtivo, você pode ignorar parcialmente as regras de vantagem e acumular até uma vantagem adicional (totalizando 3d20). Caso ele seja um acerto garantido, além do efeito normal, a sua margem de crítico é reduzida em 2. Pré-Requisito: Arremetida Encoberta."
  },
  {
    "id": "restringido-instintos-agucados",
    "name": "Instintos Aguçados",
    "specializationId": "restringido",
    "minLevel": 16,
    "page": 123,
    "actionType": "Reação",
    "prerequisitesText": "Reação Rápida",
    "description": "Enquanto seus pontos de estamina e de vida excederem metade do máximo deles, você recebe uma reação adicional por rodada. Pré-Requisito: Reação Rápida."
  },
  {
    "id": "restringido-mesmo-morto",
    "name": "Mesmo Morto",
    "specializationId": "restringido",
    "minLevel": 16,
    "page": 123,
    "actionType": "Passiva / Condicional",
    "prerequisitesText": "Rejeitar a Morte",
    "description": "Mesmo se você não tiver mais força vital, é necessário continuar lutando até o limite. Ao cair para 0 de vida, sem possuir um uso de Ainda de Pé, ao invés de ir para as Portas da Morte você continua de pé e realizando seus turnos normalmente; porém, no final de todo turno, você deve realizar um teste de resistência de Fortitude com CD25 + 1 para cada 5 pontos de vida negativos que possuir. Caso falhe no teste, você cai imediatamente, com 1 falha nos testes de morte. [Pré-Requisito: Rejeitar a Morte]"
  }
];

export interface SpecAbilityPrereqCheck {
  label: string;
  ok: boolean;
}

export interface SpecAbilityPrereqContext {
  level: number;
  activeSpecId: SpecializationId;
  attributes: Record<AttributeName, number>;
  skills: Skill[];
  savingThrows?: SavingThrowsMap;
  selectedAptitudes: SelectedAptitude[];
  selectedAbilities: SelectedSpecializationAbility[];
  apogeuChoice?: string;
}

function normalizeStr(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const SAVE_ATTR_BY_NAME: Record<string, AttributeName> = {
  fortitude: 'constituicao',
  reflexos: 'destreza',
  astucia: 'inteligencia',
  vontade: 'sabedoria'
};

export function evaluateSpecAbilityPrerequisites(
  ability: SpecializationAbilityDefinition,
  ctx: SpecAbilityPrereqContext
): { met: boolean; checks: SpecAbilityPrereqCheck[] } {
  const checks: SpecAbilityPrereqCheck[] = [];

  checks.push({
    label: `Nível ${ability.minLevel}+`,
    ok: ctx.level >= ability.minLevel
  });

  if (ctx.activeSpecId !== ability.specializationId) {
    const canSteal =
      ctx.activeSpecId === 'restringido' &&
      (ability.specializationId === 'lutador' || ability.specializationId === 'especialista_combate') &&
      ctx.selectedAbilities.some((a) => a.abilityId === 'restringido-roubo-de-habilidade');
    const specBlock = SPECIALIZATION_BLOCKS.find((b) => b.id === ability.specializationId);
    checks.push({
      label: canSteal
        ? `Roubo de Habilidade (${specBlock?.name})`
        : `Especialização: ${specBlock?.name || ability.specializationId}`,
      ok: canSteal
    });
  }

  if (ability.prerequisitesText) {
    const rawParts = ability.prerequisitesText
      .split(/\s+e\s+|,\s*/i)
      .map((p) => p.trim())
      .filter(Boolean);

    for (const part of rawParts) {
      const norm = normalizeStr(part);

      // Nivel override inside prereq (rare)
      const lvlM = norm.match(/^nivel\s+(\d+)$/);
      if (lvlM) {
        const reqLvl = Number(lvlM[1]);
        checks.push({ label: `Nível ${reqLvl}+`, ok: ctx.level >= reqLvl });
        continue;
      }

      // Attribute requirement e.g. Constituicao 16
      const attrM = norm.match(/^(forca|destreza|constituicao|inteligencia|sabedoria|presenca)\s+(\d+)$/);
      if (attrM) {
        const attrKey = attrM[1] as AttributeName;
        const minVal = Number(attrM[2]);
        checks.push({
          label: part,
          ok: (ctx.attributes[attrKey] ?? 10) >= minVal
        });
        continue;
      }

      // Treinado / Mestre em Skill or Saving Throw
      const skillM = norm.match(/^(treinado|mestre)\s+em\s+(.+)$/);
      if (skillM) {
        const rank = skillM[1];
        const target = skillM[2].trim();

        if (SAVE_ATTR_BY_NAME[target]) {
          const attr = SAVE_ATTR_BY_NAME[target];
          const isTrained = !!ctx.savingThrows?.[attr]?.trained;
          const ok = rank === 'mestre' ? isTrained && ctx.level >= 9 : isTrained;
          checks.push({ label: part, ok });
          continue;
        }

        if (target.includes('ferreiro')) {
          const match = ctx.skills.find((s) => normalizeStr(s.name).includes('ferreiro'));
          const ok = !!match && (match.training === 'treinado' || match.training === 'especialista');
          checks.push({ label: part, ok });
          continue;
        }

        if (target.includes('medico')) {
          const match = ctx.skills.find(
            (s) =>
              normalizeStr(s.name) === 'medicina' ||
              normalizeStr(s.name).includes('medico') ||
              normalizeStr(s.name).includes('alquimista')
          );
          const ok = !!match && (match.training === 'treinado' || match.training === 'especialista');
          checks.push({ label: part, ok });
          continue;
        }

        const match = ctx.skills.find((s) => normalizeStr(s.name) === target);
        const ok =
          !!match &&
          (rank === 'mestre'
            ? match.training === 'especialista'
            : match.training === 'treinado' || match.training === 'especialista');
        checks.push({ label: part, ok });
        continue;
      }

      // Aptidao requirement
      const aptM = norm.match(/^aptidao\s+(.+)$/);
      if (aptM) {
        const targetApt = aptM[1].trim();
        const ok = ctx.selectedAptitudes.some((a) => normalizeStr(a.name) === targetApt);
        checks.push({ label: part, ok });
        continue;
      }

      // Apogeu sub-option requirement (Controlador Nv 6 base feature)
      if (norm.startsWith('apogeu')) {
        const hasApogeuLevel = ctx.activeSpecId === 'controlador' && ctx.level >= 6;
        const ok =
          hasApogeuLevel &&
          (!ctx.apogeuChoice || norm.includes(normalizeStr(ctx.apogeuChoice)));
        checks.push({ label: part, ok });
        continue;
      }

      // Required ability (including book typo aliases)
      const aliasMap: Record<string, string> = {
        'acompanhento amaldicoado': 'acompanhamento amaldicoado',
        'dominancia em habilidade': 'dominancia em feitico'
      };
      const normalizedAbilityTarget = aliasMap[norm] || norm;
      const ok = ctx.selectedAbilities.some(
        (a) => normalizeStr(a.name) === normalizedAbilityTarget
      );
      checks.push({ label: `Habilidade: ${part}`, ok });
    }
  }

  return {
    met: checks.every((c) => c.ok),
    checks
  };
}
