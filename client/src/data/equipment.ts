import type {
  AttributeName,
  InventoryItem,
  InventoryItemCategory,
  Weapon
} from '../types/character';
import { calculateModifier } from '../utils/characterCalculations';

export type WeaponKind = 'corpo_a_corpo' | 'distancia' | 'arremesso' | 'desarmado';

export interface WeaponPreset extends Omit<Weapon, 'id'> {
  catalogId: string;
  weaponKind: WeaponKind;
  tier: 'simples' | 'complexa' | 'amaldiçoada' | 'desarmado';
  spaces: number;
  cost: number;
}

export interface UniformDefinition {
  id: string;
  nome: string;
  bonusDefesa: number;
  penalidade: number;
  custo: number;
  espacos: number;
  resumo: string;
}

export interface ShieldDefinition {
  id: string;
  nome: string;
  dano: string;
  rd: number;
  penalidade: number;
  custo: number;
  espacos: number;
  resumo: string;
}

export interface ToolkitDefinition {
  id: string;
  nome: string;
  custo: number;
  espacos: number;
  cria: string[];
  limites: string;
  observacao?: string;
}

export interface SpecialItemDefinition {
  id: string;
  nome: string;
  custo: number;
  categoria: 'acessorio' | 'espiritual' | 'farmaco' | 'mistura' | 'talisma';
  espacos: number;
  efeito: string;
  maxHpBonus?: number;
  cdBonus?: number;
}

export const INVENTORY_RULES = {
  limiteBase: 8,
  regraLimite: '8 + (2 × modificador de Força); cada ponto negativo de Força reduz 2 espaços.',
  sobrecarga: { defesa: -5, deslocamentoM: -4.5 },
  observacoes: [
    'Equipamento empunhado ou vestido continua ocupando espaço no inventário.',
    'Mochilas e recipientes comuns para carregar itens não ocupam espaço; recipientes com benefício próprio ocupam.',
    'Sobrecarga (acima do limite até o dobro) impõe -5 na Defesa e -4,5m no Deslocamento.',
    'O limite máximo absoluto de carga é o dobro do Limite de Espaços.'
  ]
};

export const GRADE_EQUIPMENT_BUDGET: Record<
  string,
  { label: string; resumo: string; slots: { qtd: number | 'ilimitado'; custo: number }[] }
> = {
  'Quarto Grau': {
    label: 'Quarto Grau',
    resumo: '2 itens de Custo 1',
    slots: [{ qtd: 2, custo: 1 }]
  },
  'Terceiro Grau': {
    label: 'Terceiro Grau',
    resumo: '3× Custo 1 · 1× Custo 2',
    slots: [
      { qtd: 3, custo: 1 },
      { qtd: 1, custo: 2 }
    ]
  },
  'Segundo Grau': {
    label: 'Segundo Grau',
    resumo: '3× Custo 1 · 2× Custo 2 · 1× Custo 3',
    slots: [
      { qtd: 3, custo: 1 },
      { qtd: 2, custo: 2 },
      { qtd: 1, custo: 3 }
    ]
  },
  'Primeiro Grau': {
    label: 'Primeiro Grau',
    resumo: '3× Custo 1 · 3× Custo 2 · 2× Custo 3 · 1× Custo 4',
    slots: [
      { qtd: 3, custo: 1 },
      { qtd: 3, custo: 2 },
      { qtd: 2, custo: 3 },
      { qtd: 1, custo: 4 }
    ]
  },
  'Grau Especial': {
    label: 'Grau Especial',
    resumo: 'Ilimitado Custo 1 · 4× Custo 2 · 3× Custo 3 · 2× Custo 4',
    slots: [
      { qtd: 'ilimitado', custo: 1 },
      { qtd: 4, custo: 2 },
      { qtd: 3, custo: 3 },
      { qtd: 2, custo: 4 }
    ]
  }
};

export const WEAPON_PROPERTIES_GUIDE: { nome: string; resumo: string }[] = [
  { nome: 'Ampla', resumo: '1x/rodada, ao atacar, pode escolher outro alvo adjacente; se superar a Defesa dele, sofre metade do dano.' },
  { nome: 'Aparar', resumo: 'Se treinado, gasta ação de movimento para +2 na Defesa até o início do próximo turno.' },
  { nome: 'Apunhaladora', resumo: 'Ao atingir criatura desprevenida, causa dano extra igual ao Bônus de Treinamento.' },
  { nome: 'Arremessável', resumo: 'Pode ser usada em ataques de arremesso no alcance indicado.' },
  { nome: 'Duas Mãos', resumo: 'Só pode ser manejada apropriadamente com as duas mãos.' },
  { nome: 'Dupla', resumo: 'Conta como arma de uma mão mais uma leve para Lutando com Duas Armas / Estilo Duplo.' },
  { nome: 'Emperrar', resumo: 'Em 1 natural no ataque, a arma emperra e exige ação comum para destravar.' },
  { nome: 'Enérgica', resumo: 'Ao atacar mais de 1x no turno, o 2º ataque soma dano igual à qtd de dados da arma (+1 a cada ataque seguinte).' },
  { nome: 'Estendida', resumo: '+1,5 m de alcance corpo a corpo.' },
  { nome: 'Fatal (dX)', resumo: 'Em crítico, o dado de dano sobe para o tamanho indicado (inclusive no dado adicional).' },
  { nome: 'Fineza', resumo: 'Permite usar Destreza em vez de Força nos ataques e no dano.' },
  { nome: 'Leve', resumo: 'Pode ser usada no combate com duas armas.' },
  { nome: 'Marcial', resumo: 'Integrada ao uso do corpo; aproveita habilidades de Lutador.' },
  { nome: 'Modular (Tipo)', resumo: 'Pode causar o tipo de dano indicado além do padrão.' },
  { nome: 'Mortal (dX)', resumo: 'Em crítico, soma um dado adicional do tamanho indicado.' },
  { nome: 'Oscilante', resumo: 'Ao errar um ataque, recebe +2 na próxima rolagem de ataque antes do fim do turno.' },
  { nome: 'Pesada (FOR)', resumo: 'Sem o valor de Força indicado, os ataques com a arma têm desvantagem.' },
  { nome: 'Recarga (N)', resumo: 'Após N ataques, gasta ação bônus para recarregar (ou conforme traço especial).' },
  { nome: 'Versátil', resumo: 'Pode ser usada com uma mão (1º dado) ou duas mãos (2º dado).' }
];

const DAMAGE_TYPE_LABEL: Record<string, string> = {
  Ct: 'Corte',
  Im: 'Impacto',
  Pf: 'Perfuração'
};

const PROP_LABEL: Record<string, string> = {
  ampla: 'Ampla',
  aparar: 'Aparar',
  apunhaladora: 'Apunhaladora',
  arremessavel: 'Arremessável',
  duas_maos: 'Duas Mãos',
  dupla: 'Dupla',
  emperrar: 'Emperrar',
  energica: 'Enérgica',
  especial: 'Especial',
  estendida: 'Estendida',
  fatal: 'Fatal',
  fineza: 'Fineza',
  leve: 'Leve',
  marcial: 'Marcial',
  modular: 'Modular',
  mortal: 'Mortal',
  oscilante: 'Oscilante',
  pesada: 'Pesada',
  recarga: 'Recarga',
  versatil: 'Versátil',
  alcance: 'Alcance'
};

interface RawWeaponSpec {
  id: string;
  nome: string;
  categoria: 'simples' | 'complexa';
  tipo: 'corpo_a_corpo' | 'distancia' | 'arremesso';
  dado: string;
  dadoDuasMaos?: string;
  tipoDano: string;
  critico: number | null;
  propriedades: string[];
  alcanceM?: [number, number];
  modular?: string;
  mortal?: string;
  fatal?: string;
  pesadaFor?: number;
  recarga?: number;
  espacos: number;
  custo: number;
  grupo: string | null;
  especialResumo?: string;
}

const RAW_BOOK_WEAPONS: RawWeaponSpec[] = [
  // Simples - Corpo a corpo (14)
  { id: 'adaga', nome: 'Adaga', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d6', tipoDano: 'Perfuração', critico: 18, propriedades: ['apunhaladora', 'arremessavel', 'fineza', 'leve', 'marcial', 'modular'], alcanceM: [6, 18], modular: 'Ct', espacos: 1, custo: 1, grupo: 'Faca' },
  { id: 'bastao', nome: 'Bastão', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d6', dadoDuasMaos: '1d8', tipoDano: 'Impacto', critico: 19, propriedades: ['ampla', 'dupla', 'marcial', 'versatil'], espacos: 2, custo: 1, grupo: 'Bastão' },
  { id: 'clava', nome: 'Clava', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d8', dadoDuasMaos: '1d10', tipoDano: 'Impacto', critico: 20, propriedades: ['versatil'], espacos: 1, custo: 1, grupo: 'Bastão' },
  { id: 'espada-curta', nome: 'Espada Curta', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d6', tipoDano: 'Corte', critico: 19, propriedades: ['fineza', 'leve', 'marcial', 'modular'], modular: 'Pf', espacos: 1, custo: 1, grupo: 'Espada' },
  { id: 'faixas', nome: 'Faixas', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d4', tipoDano: 'Impacto (Desarmado)', critico: 20, propriedades: ['especial'], espacos: 1, custo: 1, grupo: 'Pugilato', especialResumo: 'Contam como ataque desarmado (mesmo dano e habilidades); o item é um conjunto e pode virar Ferramenta Amaldiçoada.' },
  { id: 'foice', nome: 'Foice', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d6', tipoDano: 'Corte', critico: 19, propriedades: ['fineza', 'leve', 'marcial'], espacos: 1, custo: 1, grupo: 'Haste' },
  { id: 'lanca', nome: 'Lança', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d6', dadoDuasMaos: '1d8', tipoDano: 'Perfuração', critico: 19, propriedades: ['arremessavel', 'estendida', 'versatil'], alcanceM: [6, 18], espacos: 1, custo: 1, grupo: 'Haste' },
  { id: 'leque', nome: 'Leque', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d6', tipoDano: 'Impacto / Corte', critico: 18, propriedades: ['fineza', 'energica', 'leve', 'especial'], espacos: 1, custo: 1, grupo: null, especialResumo: 'Alterna entre fechado (impacto, Bastão) e aberto (cortante, Faca) como ação livre. +2 em Enganação para Fintar.' },
  { id: 'machado', nome: 'Machado', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d8', dadoDuasMaos: '1d10', tipoDano: 'Corte', critico: 20, propriedades: ['versatil'], espacos: 1, custo: 1, grupo: 'Machado' },
  { id: 'mangual', nome: 'Mangual', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d8', tipoDano: 'Impacto', critico: 20, propriedades: ['ampla', 'energica'], espacos: 1, custo: 1, grupo: 'Chicote' },
  { id: 'manoplas', nome: 'Manoplas', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d4', tipoDano: 'Impacto (Desarmado)', critico: 20, propriedades: ['aparar', 'duas_maos', 'dupla', 'especial', 'pesada'], pesadaFor: 16, espacos: 1, custo: 2, grupo: 'Pugilato', especialResumo: 'Ocupam as 2 mãos, usam dano desarmado base e aumentam 1 nível de dano a cada +2 de mod. FOR.' },
  { id: 'martelo', nome: 'Martelo', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d8', dadoDuasMaos: '1d10', tipoDano: 'Impacto', critico: 20, propriedades: ['versatil'], espacos: 1, custo: 1, grupo: 'Martelo' },
  { id: 'soco-ingles', nome: 'Soco Inglês', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d4', tipoDano: 'Impacto (Desarmado)', critico: 20, propriedades: ['energica', 'especial', 'fineza', 'marcial'], espacos: 1, custo: 2, grupo: 'Pugilato', especialResumo: 'Usa o dano desarmado em 1 mão, aplica efeitos críticos de Faca (+1 CD a cada +2 mod FOR/DES).' },
  { id: 'tridente', nome: 'Tridente', categoria: 'simples', tipo: 'corpo_a_corpo', dado: '1d6', dadoDuasMaos: '1d8', tipoDano: 'Perfuração', critico: 19, propriedades: ['arremessavel', 'estendida', 'versatil'], alcanceM: [6, 18], espacos: 1, custo: 1, grupo: 'Haste' },

  // Simples - Distância (3)
  { id: 'arco-curto', nome: 'Arco Curto', categoria: 'simples', tipo: 'distancia', dado: '1d6', tipoDano: 'Perfuração', critico: 19, propriedades: ['duas_maos', 'mortal', 'alcance'], mortal: 'd10', alcanceM: [24, 48], espacos: 2, custo: 1, grupo: 'Arco' },
  { id: 'besta-leve', nome: 'Besta Leve', categoria: 'simples', tipo: 'distancia', dado: '1d8', tipoDano: 'Perfuração', critico: 19, propriedades: ['mortal', 'leve', 'alcance', 'recarga'], mortal: 'd10', alcanceM: [24, 48], recarga: 1, espacos: 1, custo: 1, grupo: 'Arco' },
  { id: 'pistola', nome: 'Pistola', categoria: 'simples', tipo: 'distancia', dado: '1d10', tipoDano: 'Perfuração', critico: 20, propriedades: ['alcance', 'emperrar', 'leve', 'recarga'], alcanceM: [36, 72], recarga: 12, espacos: 1, custo: 2, grupo: 'Tiro' },

  // Simples - Arremesso (3)
  { id: 'azagaia', nome: 'Azagaia', categoria: 'simples', tipo: 'arremesso', dado: '1d6', tipoDano: 'Perfuração', critico: 20, propriedades: ['leve', 'alcance'], alcanceM: [12, 24], espacos: 1, custo: 1, grupo: 'Dardo' },
  { id: 'dardo', nome: 'Dardo', categoria: 'simples', tipo: 'arremesso', dado: '1d4', tipoDano: 'Perfuração', critico: 18, propriedades: ['leve', 'alcance', 'especial'], alcanceM: [12, 24], espacos: 1, custo: 1, grupo: 'Dardo', especialResumo: 'Ao atingir criatura estando coberto de veneno, a CD do veneno sobe +2.' },
  { id: 'faca-de-arremesso', nome: 'Faca de Arremesso', categoria: 'simples', tipo: 'arremesso', dado: '1d6', tipoDano: 'Perfuração', critico: 20, propriedades: ['leve', 'alcance', 'modular'], alcanceM: [12, 24], modular: 'Ct', espacos: 1, custo: 1, grupo: 'Faca' },

  // Complexas - Corpo a corpo (21)
  { id: 'adagas-duplas', nome: 'Adagas Duplas', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '2d4', tipoDano: 'Perfuração', critico: 18, propriedades: ['apunhaladora', 'duas_maos', 'fineza', 'leve', 'marcial', 'modular', 'especial'], modular: 'Ct', espacos: 2, custo: 2, grupo: 'Faca', especialResumo: 'Presas ao portador, não pode ser desarmado; contam como uma única arma de duas mãos.' },
  { id: 'adaga-de-aparar', nome: 'Adaga de Aparar', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d4', tipoDano: 'Perfuração', critico: 18, propriedades: ['aparar', 'apunhaladora', 'fineza', 'leve', 'marcial', 'modular'], modular: 'Ct', espacos: 1, custo: 1, grupo: 'Faca' },
  { id: 'alabarda', nome: 'Alabarda', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d10', tipoDano: 'Corte', critico: 20, propriedades: ['duas_maos', 'estendida', 'modular', 'pesada', 'especial'], modular: 'Pf', pesadaFor: 14, espacos: 2, custo: 2, grupo: 'Haste', especialResumo: '+2 em testes da manobra Derrubar.' },
  { id: 'chicote', nome: 'Chicote', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d4', tipoDano: 'Corte', critico: 19, propriedades: ['estendida', 'fineza', 'leve', 'especial'], espacos: 1, custo: 1, grupo: 'Chicote', especialResumo: 'Pode usar Agarrar com a mão ocupada pelo chicote no alcance dele (+2 nos testes de Agarrar).' },
  { id: 'chicote-de-corrente', nome: 'Chicote de Corrente', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d6', dadoDuasMaos: '1d8', tipoDano: 'Impacto', critico: 19, propriedades: ['estendida', 'pesada', 'versatil', 'especial'], pesadaFor: 14, espacos: 2, custo: 2, grupo: 'Chicote', especialResumo: 'Tem o traço do chicote; como ação bônus enrola em outra arma corpo a corpo (passa a usar alcance e crítico do chicote em 2 mãos).' },
  { id: 'chicote-espinhento', nome: 'Chicote Espinhento', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d6 + 1d6', tipoDano: 'Corte e Perfuração', critico: 19, propriedades: ['estendida', 'fineza', 'leve', 'especial'], espacos: 1, custo: 3, grupo: 'Chicote', especialResumo: 'Causa 1d6 Ct + 1d6 Pf (sobe cada dado ao evoluir dano; só aplica a menor RD). Tem o traço especial do chicote.' },
  { id: 'clava-pesada', nome: 'Clava Pesada', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '2d6', tipoDano: 'Impacto', critico: 20, propriedades: ['duas_maos', 'pesada', 'oscilante'], pesadaFor: 16, espacos: 2, custo: 2, grupo: 'Bastão' },
  { id: 'corrente-de-aco', nome: 'Corrente de Aço', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '2d4', dadoDuasMaos: '2d6', tipoDano: 'Impacto', critico: 20, propriedades: ['estendida', 'energica', 'pesada', 'versatil'], pesadaFor: 14, espacos: 2, custo: 1, grupo: 'Chicote' },
  { id: 'espada-de-gancho', nome: 'Espada de Gancho', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d8', tipoDano: 'Corte', critico: 20, propriedades: ['fineza', 'leve', 'marcial', 'especial'], espacos: 1, custo: 2, grupo: 'Espada', especialResumo: 'Ao acertar, pode puxar o alvo 1,5 m. Com duas equipadas, ambas ganham Estendida.' },
  { id: 'espada-longa', nome: 'Espada Longa', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d8', dadoDuasMaos: '1d10', tipoDano: 'Corte', critico: 20, propriedades: ['modular', 'versatil'], modular: 'Pf', espacos: 1, custo: 1, grupo: 'Espada' },
  { id: 'katana', nome: 'Katana', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d6', dadoDuasMaos: '1d8', tipoDano: 'Corte', critico: 19, propriedades: ['versatil', 'fatal', 'fineza'], fatal: 'd10', espacos: 1, custo: 1, grupo: 'Espada' },
  { id: 'espada-grande', nome: 'Espada Grande', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d12', tipoDano: 'Corte', critico: 20, propriedades: ['ampla', 'duas_maos', 'modular', 'pesada'], modular: 'Pf', pesadaFor: 14, espacos: 2, custo: 2, grupo: 'Espada' },
  { id: 'espada-colossal', nome: 'Espada Colossal', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '2d8', tipoDano: 'Corte', critico: 20, propriedades: ['ampla', 'duas_maos', 'modular', 'pesada', 'especial'], modular: 'Im', pesadaFor: 20, espacos: 4, custo: 3, grupo: 'Espada', especialResumo: 'Como Ampla, mas escolhe também uma terceira criatura adjacente ao alvo do primeiro ataque.' },
  { id: 'foice-grande', nome: 'Foice Grande', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d8', dadoDuasMaos: '1d10', tipoDano: 'Corte', critico: 20, propriedades: ['ampla', 'versatil'], espacos: 2, custo: 2, grupo: 'Haste' },
  { id: 'kusarigama', nome: 'Kusarigama', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d6', tipoDano: 'Corte / Impacto', critico: 19, propriedades: ['duas_maos', 'dupla', 'especial', 'estendida', 'energica'], espacos: 1, custo: 2, grupo: 'Haste', especialResumo: 'Foice (1d6 Ct) e peso (1d6 Im). +2 em testes de manobra; sobe cada dado separadamente.' },
  { id: 'lanca-grande', nome: 'Lança Grande', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d12', tipoDano: 'Perfuração', critico: 20, propriedades: ['duas_maos', 'energica', 'estendida', 'pesada'], pesadaFor: 14, espacos: 2, custo: 1, grupo: 'Haste' },
  { id: 'machado-grande', nome: 'Machado Grande', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d10', tipoDano: 'Corte', critico: 20, propriedades: ['ampla', 'duas_maos', 'pesada'], pesadaFor: 16, espacos: 2, custo: 1, grupo: 'Machado' },
  { id: 'martelo-grande', nome: 'Martelo Grande', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d12', tipoDano: 'Impacto', critico: 20, propriedades: ['duas_maos', 'pesada'], pesadaFor: 16, espacos: 2, custo: 1, grupo: 'Martelo' },
  { id: 'nunchaku', nome: 'Nunchaku', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d8', tipoDano: 'Impacto', critico: 19, propriedades: ['dupla', 'energica', 'fineza', 'marcial'], espacos: 1, custo: 1, grupo: 'Bastão' },
  { id: 'nunchaku-pesado', nome: 'Nunchaku Pesado', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '2d6', tipoDano: 'Impacto', critico: 20, propriedades: ['duas_maos', 'dupla', 'estendida', 'marcial', 'pesada', 'energica'], pesadaFor: 14, espacos: 2, custo: 2, grupo: 'Bastão' },
  { id: 'rapieira', nome: 'Rapieira', categoria: 'complexa', tipo: 'corpo_a_corpo', dado: '1d8', tipoDano: 'Perfuração', critico: 19, propriedades: ['fineza', 'mortal'], mortal: 'd10', espacos: 1, custo: 1, grupo: 'Espada' },

  // Complexas - Distância (7)
  { id: 'arco-longo', nome: 'Arco Longo', categoria: 'complexa', tipo: 'distancia', dado: '1d10', tipoDano: 'Perfuração', critico: 19, propriedades: ['duas_maos', 'mortal', 'alcance'], mortal: 'd12', alcanceM: [30, 60], espacos: 2, custo: 1, grupo: 'Arco' },
  { id: 'bazuca', nome: 'Bazuca', categoria: 'complexa', tipo: 'distancia', dado: '3d12', tipoDano: 'Impacto', critico: 19, propriedades: ['alcance', 'duas_maos', 'emperrar', 'recarga', 'especial', 'pesada'], alcanceM: [9, 18], recarga: 1, pesadaFor: 16, espacos: 4, custo: 4, grupo: 'Tiro', especialResumo: 'Afeta todos os alvos a 7,5 m do alvo original. Recarregar custa Ação Completa. Munições têm Custo 1 e Espaço 1.' },
  { id: 'besta-pesada', nome: 'Besta Pesada', categoria: 'complexa', tipo: 'distancia', dado: '1d12', tipoDano: 'Perfuração', critico: 20, propriedades: ['pesada', 'alcance', 'recarga', 'mortal'], pesadaFor: 14, alcanceM: [45, 90], recarga: 1, mortal: 'd12', espacos: 2, custo: 1, grupo: 'Besta' },
  { id: 'escopeta', nome: 'Escopeta', categoria: 'complexa', tipo: 'distancia', dado: '2d6', tipoDano: 'Perfuração', critico: 20, propriedades: ['alcance', 'duas_maos', 'emperrar', 'especial', 'recarga'], alcanceM: [9, 18], recarga: 2, espacos: 2, custo: 2, grupo: 'Tiro', especialResumo: 'Também afeta criaturas em cone de 3 m à frente (causa os dados de dano em quem acertar). Recarga = ação comum.' },
  { id: 'metralhadora', nome: 'Metralhadora', categoria: 'complexa', tipo: 'distancia', dado: '1d12', tipoDano: 'Perfuração', critico: 19, propriedades: ['alcance', 'duas_maos', 'emperrar', 'especial', 'recarga'], alcanceM: [30, 60], recarga: 30, espacos: 4, custo: 3, grupo: 'Tiro', especialResumo: 'Pode usar ação bônus para ataque adicional (+1 munição). Recarga = ação comum.' },
  { id: 'rifle', nome: 'Rifle', categoria: 'complexa', tipo: 'distancia', dado: '2d8', tipoDano: 'Perfuração', critico: 20, propriedades: ['alcance', 'duas_maos', 'emperrar', 'recarga'], alcanceM: [60, 120], recarga: 20, espacos: 2, custo: 2, grupo: 'Tiro' },
  { id: 'rifle-de-precisao', nome: 'Rifle de Precisão', categoria: 'complexa', tipo: 'distancia', dado: '2d10', tipoDano: 'Perfuração', critico: 19, propriedades: ['alcance', 'duas_maos', 'emperrar', 'recarga'], alcanceM: [120, 240], recarga: 5, espacos: 4, custo: 3, grupo: 'Tiro' },

  // Complexas - Arremesso (4)
  { id: 'chakram', nome: 'Chakram', categoria: 'complexa', tipo: 'arremesso', dado: '2d4', tipoDano: 'Corte', critico: 20, propriedades: ['arremessavel', 'especial', 'leve'], alcanceM: [12, 24], espacos: 1, custo: 1, grupo: 'Faca', especialResumo: 'Retorna à mão do portador após ataque de arremesso.' },
  { id: 'kunai', nome: 'Kunai', categoria: 'complexa', tipo: 'arremesso', dado: '1d6', tipoDano: 'Perfuração', critico: 19, propriedades: ['apunhaladora', 'arremessavel', 'fineza', 'leve'], alcanceM: [9, 18], espacos: 1, custo: 1, grupo: 'Dardo' },
  { id: 'rede', nome: 'Rede', categoria: 'complexa', tipo: 'arremesso', dado: '0', tipoDano: 'Especial', critico: null, propriedades: ['alcance', 'especial'], alcanceM: [9, 27], espacos: 1, custo: 2, grupo: null, especialResumo: 'Não causa dano; aplica Enredado (escapar: Ação Completa Atletismo/Acrobacia CD 20; rede tem 5 PV).' },
  { id: 'shuriken', nome: 'Shuriken', categoria: 'complexa', tipo: 'arremesso', dado: '1d4', tipoDano: 'Corte', critico: 18, propriedades: ['arremessavel', 'mortal', 'leve'], alcanceM: [12, 24], mortal: 'd8', espacos: 1, custo: 1, grupo: 'Dardo' }
];

function formatWeaponProperties(raw: RawWeaponSpec): string {
  const parts: string[] = [];
  for (const prop of raw.propriedades) {
    if (prop === 'alcance') continue;
    const base = PROP_LABEL[prop] || prop;
    if (prop === 'modular' && raw.modular) {
      parts.push(`${base} (${DAMAGE_TYPE_LABEL[raw.modular] || raw.modular})`);
    } else if (prop === 'mortal' && raw.mortal) {
      parts.push(`${base} (${raw.mortal})`);
    } else if (prop === 'fatal' && raw.fatal) {
      parts.push(`${base} (${raw.fatal})`);
    } else if (prop === 'pesada' && raw.pesadaFor) {
      parts.push(`${base} (FOR ${raw.pesadaFor})`);
    } else if (prop === 'recarga' && raw.recarga !== undefined) {
      parts.push(`${base} (${raw.recarga})`);
    } else if (prop === 'versatil' && raw.dadoDuasMaos) {
      parts.push(`${base} (${raw.dadoDuasMaos} duas mãos)`);
    } else if (prop === 'arremessavel' && raw.alcanceM) {
      parts.push(`${base} (${raw.alcanceM[0]}/${raw.alcanceM[1]}m)`);
    } else {
      parts.push(base);
    }
  }
  if (raw.grupo) {
    parts.push(`Grupo: ${raw.grupo}`);
  }
  return parts.join(', ');
}

function formatWeaponRange(raw: RawWeaponSpec): string {
  if (raw.alcanceM) {
    if (raw.tipo === 'corpo_a_corpo') {
      return `Corpo a corpo / Arremesso ${raw.alcanceM[0]}/${raw.alcanceM[1]}m`;
    }
    return `${raw.alcanceM[0]}/${raw.alcanceM[1]}m`;
  }
  if (raw.propriedades.includes('estendida')) {
    return 'Corpo a corpo (3m)';
  }
  return 'Corpo a corpo (1,5m)';
}

function inferWeaponAttributes(raw: RawWeaponSpec): {
  attackAttribute: AttributeName;
  damageAttribute: AttributeName | 'nenhum';
} {
  if (raw.tipo === 'distancia') {
    return {
      attackAttribute: 'destreza',
      damageAttribute: raw.grupo === 'Tiro' ? 'nenhum' : 'destreza'
    };
  }
  if (raw.tipo === 'arremesso') {
    const usesFineza = raw.propriedades.includes('fineza');
    return {
      attackAttribute: 'destreza',
      damageAttribute: usesFineza ? 'destreza' : 'forca'
    };
  }
  const usesFineza = raw.propriedades.includes('fineza');
  return {
    attackAttribute: usesFineza ? 'destreza' : 'forca',
    damageAttribute: usesFineza ? 'destreza' : 'forca'
  };
}

function formatCritical(crit: number | null): string {
  if (!crit) return '—';
  if (crit >= 20) return '20/x2';
  return `${crit}-20/x2`;
}

export const SPECIAL_WEAPON_PRESETS: WeaponPreset[] = [
  {
    catalogId: 'ataque-desarmado',
    name: 'Ataque Desarmado',
    category: 'Desarmado',
    weaponKind: 'desarmado',
    tier: 'desarmado',
    attackAttribute: 'forca',
    isTrained: true,
    damageDice: '1d4',
    damageType: 'Impacto',
    damageAttribute: 'forca',
    critical: '20/x2',
    range: 'Corpo a corpo (1,5m)',
    properties: 'Leve, Condução Básica',
    description: 'Golpes marciais desarmados (socos, chutes e joelhadas) infundidos com energia.',
    spaces: 0,
    cost: 0,
    quantity: 1,
    equipped: true,
    group: 'Pugilato'
  },
  {
    catalogId: 'nunchaku-amaldicoado',
    name: 'Nunchaku Amaldiçoado',
    category: 'Amaldiçoada',
    weaponKind: 'corpo_a_corpo',
    tier: 'amaldiçoada',
    attackAttribute: 'destreza',
    isTrained: true,
    damageDice: '1d6',
    damageType: 'Impacto',
    damageAttribute: 'destreza',
    critical: '20/x2',
    range: 'Corpo a corpo (1,5m)',
    properties: 'Fineza, Dupla, Enérgica, Amaldiçoada Grau 3',
    description: 'Arma articulada que conduz facilmente energia amaldiçoada em impactos sequenciais.',
    spaces: 1,
    cost: 2,
    quantity: 1,
    equipped: true,
    group: 'Bastão'
  },
  {
    catalogId: 'nuvem-flutuante',
    name: 'Nuvem Flutuante (Playful Cloud)',
    category: 'Amaldiçoada',
    weaponKind: 'corpo_a_corpo',
    tier: 'amaldiçoada',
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
    description: 'Ferramenta amaldiçoada de grau especial que multiplica seu poder puramente com base na força física bruta do portador.',
    spaces: 2,
    cost: 4,
    quantity: 1,
    equipped: true,
    group: 'Bastão'
  }
];

export const OFFICIAL_BOOK_WEAPONS: WeaponPreset[] = RAW_BOOK_WEAPONS.map((raw) => {
  const attrs = inferWeaponAttributes(raw);
  const categoryLabel =
    raw.grupo === 'Tiro'
      ? `Fogo (${raw.categoria === 'simples' ? 'Simples' : 'Complexa'})`
      : raw.categoria === 'simples'
        ? 'Simples'
        : 'Complexa';

  return {
    catalogId: raw.id,
    name: raw.nome,
    category: categoryLabel,
    weaponKind: raw.tipo,
    tier: raw.categoria,
    attackAttribute: attrs.attackAttribute,
    isTrained: true,
    damageDice: raw.dado,
    damageType: raw.tipoDano,
    damageAttribute: attrs.damageAttribute,
    critical: formatCritical(raw.critico),
    range: formatWeaponRange(raw),
    properties: formatWeaponProperties(raw),
    description: raw.especialResumo || `Arma ${raw.categoria} (${raw.tipo === 'corpo_a_corpo' ? 'Corpo a Corpo' : raw.tipo === 'distancia' ? 'À Distância' : 'Arremesso'}). Espaços: ${raw.espacos} · Custo: ${raw.custo}.`,
    spaces: raw.espacos,
    cost: raw.custo,
    quantity: 1,
    equipped: true,
    group: raw.grupo || undefined
  };
});

export const ALL_WEAPON_CATALOG: WeaponPreset[] = [
  ...SPECIAL_WEAPON_PRESETS,
  ...OFFICIAL_BOOK_WEAPONS
];

export const UNIFORM_CATALOG: UniformDefinition[] = [
  {
    id: 'uniforme-comum',
    nome: 'Uniforme Comum',
    bonusDefesa: 0,
    penalidade: 0,
    custo: 0,
    espacos: 0,
    resumo: 'Uniforme padrão de feiticeiro jujutsu (equipamento inicial; não ocupa espaço).'
  },
  {
    id: 'revestimento-leve',
    nome: 'Uniforme · Revestimento Leve',
    bonusDefesa: 2,
    penalidade: 0,
    custo: 1,
    espacos: 0,
    resumo: 'Leve reforço defensivo (+2 na Defesa, sem penalidade e 0 espaços).'
  },
  {
    id: 'revestimento-medio',
    nome: 'Uniforme · Revestimento Médio',
    bonusDefesa: 4,
    penalidade: -2,
    custo: 2,
    espacos: 2,
    resumo: 'Placas e camadas adicionais (+4 na Defesa, -2 em perícias de DES, 2 espaços).'
  },
  {
    id: 'revestimento-robusto',
    nome: 'Uniforme · Revestimento Robusto',
    bonusDefesa: 6,
    penalidade: -4,
    custo: 3,
    espacos: 4,
    resumo: 'Placas fortes e proteção pesada (+6 na Defesa, -4 em perícias de DES, 4 espaços).'
  },
  {
    id: 'sob-medida',
    nome: 'Uniforme · Sob Medida',
    bonusDefesa: 1,
    penalidade: 0,
    custo: 2,
    espacos: 0,
    resumo: 'Feito para o corpo do feiticeiro (+1 na Defesa e +2 em Acrobacia e Furtividade).'
  }
];

export const SHIELD_CATALOG: ShieldDefinition[] = [
  {
    id: 'escudo-pequeno',
    nome: 'Escudo Pequeno',
    dano: '1d3',
    rd: 2,
    penalidade: 0,
    custo: 2,
    espacos: 2,
    resumo: 'Preso ao braço, mantém uma mão livre (RD 2, 0 penalidade, ataque 1d3).'
  },
  {
    id: 'escudo-leve',
    nome: 'Escudo Leve',
    dano: '1d4',
    rd: 2,
    penalidade: -1,
    custo: 1,
    espacos: 2,
    resumo: 'Leve, ajuda contra golpes simples (RD 2, -1 em perícias de DES, ataque 1d4).'
  },
  {
    id: 'escudo-medio',
    nome: 'Escudo Médio',
    dano: '1d6',
    rd: 4,
    penalidade: -2,
    custo: 2,
    espacos: 2,
    resumo: 'Equilibra defesa e agilidade (RD 4, -2 em perícias de DES, ataque 1d6).'
  },
  {
    id: 'escudo-pesado',
    nome: 'Escudo Pesado',
    dano: '1d8',
    rd: 6,
    penalidade: -4,
    custo: 3,
    espacos: 2,
    resumo: 'Cobre boa parte do corpo (RD 6, -4 em perícias de DES, ataque 1d8).'
  }
];

export const TOOLKIT_CATALOG: ToolkitDefinition[] = [
  {
    id: 'kit-alfaiate',
    nome: 'Ferramentas de Alfaiate',
    custo: 1,
    espacos: 1,
    cria: ['Acessório', 'Uniforme com Revestimento'],
    limites: 'Acessórios: 1 por interlúdio (nv 1-9) ou 2 (nv 10+). Uniforme: 1 por interlúdio.'
  },
  {
    id: 'kit-alquimia',
    nome: 'Ferramentas de Alquimia',
    custo: 1,
    espacos: 1,
    cria: ['Mistura'],
    limites: 'Sem limite de misturas por interlúdio.'
  },
  {
    id: 'kit-canalizador',
    nome: 'Ferramentas de Canalizador',
    custo: 1,
    espacos: 1,
    cria: ['Item Espiritual'],
    limites: 'Sem limite de itens espirituais por interlúdio.'
  },
  {
    id: 'kit-cozinheiro',
    nome: 'Ferramentas de Cozinheiro',
    custo: 1,
    espacos: 1,
    cria: ['Refeição'],
    limites: 'Beneficia criaturas = Bônus de Treinamento até o próximo descanso longo (CD base 15 + 5 por benefício extra).',
    observacao: 'Benefícios: Energética (+PE temp = BT), Leve (+3m a +15m desl.), Nutritiva (+2 em TRs), Picante (+2 ataque), Reforçada (+2 Defesa), Refrescante (1 vantagem), Revigorante (5 PV temp/grau).'
  },
  {
    id: 'kit-entalhador',
    nome: 'Ferramentas de Entalhador',
    custo: 1,
    espacos: 1,
    cria: ['Talismã'],
    limites: 'Sem limite de talismãs por interlúdio.'
  },
  {
    id: 'kit-ferreiro',
    nome: 'Ferramentas de Ferreiro',
    custo: 1,
    espacos: 1,
    cria: ['Armas e Escudos Comuns', 'Ferramentas Amaldiçoadas'],
    limites: 'Melhoria temporária até o próximo descanso: armas (+2 ataque) ou escudos (+BT/2 de RD).'
  },
  {
    id: 'kit-farmaceutico',
    nome: 'Ferramentas de Farmacêutico',
    custo: 1,
    espacos: 1,
    cria: ['Fármaco'],
    limites: 'Sem limite de fármacos/medicinas por interlúdio.'
  }
];

export const SPECIAL_ITEMS_CATALOG: SpecialItemDefinition[] = [
  // Custo 1
  { id: 'antidoto-simples', nome: 'Antídoto Simples', custo: 1, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação bônus: cura Envenenado e veneno de custo 1 ou de maldição de quarto grau.' },
  { id: 'brinco-da-comunicacao', nome: 'Brinco da Comunicação', custo: 1, categoria: 'acessorio', espacos: 1, efeito: 'Sintoniza até 6 pessoas com brinco para comunicação mental a até 30 m; sintonizar em combate é ação completa.' },
  { id: 'chaveiro-canalizador', nome: 'Chaveiro Canalizador', custo: 1, categoria: 'acessorio', espacos: 1, efeito: '+1 na CD Amaldiçoada.', cdBonus: 1 },
  { id: 'injecao-estimulante', nome: 'Injeção Estimulante', custo: 1, categoria: 'farmaco', espacos: 0.5, efeito: 'Uma carga: +2 em toda rolagem de perícia de um atributo escolhido por 10 minutos; em combate é ação bônus.' },
  { id: 'mix-energetico-pequeno', nome: 'Mix Energético Pequeno', custo: 1, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação bônus: recupera 3 pontos de estamina.' },
  { id: 'oleo-amolador', nome: 'Óleo Amolador', custo: 1, categoria: 'mistura', espacos: 0.5, efeito: 'Aplicável em 2 armas; a arma ganha Mortal d6; dura 1 dia.' },
  { id: 'oleo-flamejante', nome: 'Óleo Flamejante', custo: 1, categoria: 'mistura', espacos: 0.5, efeito: 'Aplicável em 2 armas; a arma ganha Modular Queimante; dura 10 minutos.' },
  { id: 'perola-carregada', nome: 'Pérola Carregada', custo: 1, categoria: 'espiritual', espacos: 0.5, efeito: 'Ação bônus: recupera 3 pontos de energia amaldiçoada.' },
  { id: 'remedio-simples', nome: 'Remédio Simples', custo: 1, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação comum: gasta dados de vida para curar, limite de 4 dados.' },
  { id: 'simbolo-da-vida', nome: 'Símbolo da Vida', custo: 1, categoria: 'talisma', espacos: 0.5, efeito: 'Ação bônus: destruído, cura 10 PV.' },
  { id: 'talisma-de-barreira', nome: 'Talismã de Barreira', custo: 1, categoria: 'talisma', espacos: 0.5, efeito: 'Ação bônus: invoca 4 paredes de 1,5 m, cada uma com 15 PV; o talismã se esvai.' },
  { id: 'veneno-debilitante', nome: 'Veneno Debilitante', custo: 1, categoria: 'mistura', espacos: 0.5, efeito: 'Contato (CD 15): deslocamento do alvo reduzido pela metade.' },
  { id: 'veneno-intenso', nome: 'Veneno Intenso', custo: 1, categoria: 'mistura', espacos: 0.5, efeito: 'Contato (CD 15): alvo fica Envenenado por 1 rodada.' },

  // Custo 2
  { id: 'amuleto-do-vislumbre', nome: 'Amuleto do Vislumbre', custo: 2, categoria: 'acessorio', espacos: 1, efeito: 'Visão no escuro (9 m) e +2 em Percepção; 1x/dia, ação bônus: enxerga de olhos fechados em 9 m de diâmetro por 1 min.' },
  { id: 'antidoto-intermediario', nome: 'Antídoto Intermediário', custo: 2, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação bônus: cura Envenenado e veneno de custo 2 ou de maldição de terceiro grau ou inferior.' },
  { id: 'apanhador-de-saude', nome: 'Apanhador de Saúde', custo: 2, categoria: 'acessorio', espacos: 1, efeito: 'Ao ser curado, +1 de cura por dado, com limite adicional igual à metade do nível.' },
  { id: 'bracelete-do-vigor', nome: 'Bracelete do Vigor', custo: 2, categoria: 'acessorio', espacos: 1, efeito: 'PV máximo +10.', maxHpBonus: 10 },
  { id: 'conjunto-de-perolas-carregadas', nome: 'Conjunto de Pérolas Carregadas', custo: 2, categoria: 'espiritual', espacos: 0.5, efeito: 'Ação bônus: recupera 6 pontos de energia amaldiçoada.' },
  { id: 'faixa-de-foco', nome: 'Faixa de Foco', custo: 2, categoria: 'acessorio', espacos: 1, efeito: '+2 em testes de concentração; 1x/dia pode não perder a concentração em vez de rolar.' },
  { id: 'injecao-de-adrenalina', nome: 'Injeção de Adrenalina', custo: 2, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação bônus: reduz 1 nível de Exaustão até o fim da cena; o nível volta ao fim dela.' },
  { id: 'mix-energetico-medio', nome: 'Mix Energético Médio', custo: 2, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação bônus: recupera 6 pontos de estamina.' },
  { id: 'pulseira-magistral', nome: 'Pulseira Magistral', custo: 2, categoria: 'acessorio', espacos: 1, efeito: 'Enquanto usada, fica treinado em uma perícia à escolha.' },
  { id: 'remedio-intermediario', nome: 'Remédio Intermediário', custo: 2, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação comum: gasta dados de vida para curar, limite de 8 dados.' },
  { id: 'simbolo-de-vida-florescente', nome: 'Símbolo de Vida Florescente', custo: 2, categoria: 'talisma', espacos: 0.5, efeito: 'Ação bônus: destruído, cura 25 PV.' },
  { id: 'talisma-de-barreira-superior', nome: 'Talismã de Barreira Superior', custo: 2, categoria: 'talisma', espacos: 0.5, efeito: 'Ação bônus ou reação: invoca 4 paredes de 1,5 m, cada uma com 25 PV; o talismã se esvai.' },
  { id: 'veneno-desnorteante', nome: 'Veneno Desnorteante', custo: 2, categoria: 'mistura', espacos: 0.5, efeito: 'Contato (CD 25): alvo fica Desprevenido por 1 rodada.' },

  // Custo 3
  { id: 'aneis-do-conhecimento', nome: 'Anéis do Conhecimento', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'Sabedoria +2, podendo passar o limite do atributo, até o máximo de 30.' },
  { id: 'antidoto-superior', nome: 'Antídoto Superior', custo: 3, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação bônus: cura Envenenado e veneno de custo 3 ou de maldição de segundo grau ou inferior.' },
  { id: 'bracelete-da-forca', nome: 'Bracelete da Força', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'Força +2, podendo passar o limite do atributo, até o máximo de 30.' },
  { id: 'chaveiro-absorsor', nome: 'Chaveiro Absorsor', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'Ao eliminar inimigo que tenha energia amaldiçoada ou seja formado por energia, recupera 2 PE.' },
  { id: 'cinturao-do-inabalavel', nome: 'Cinturão do Inabalável', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'Constituição +2, podendo passar o limite do atributo, até o máximo de 30.' },
  { id: 'dominio-simples-contido', nome: 'Domínio Simples Contido', custo: 3, categoria: 'talisma', espacos: 0.5, efeito: 'Ação comum: ergue um domínio simples sem custo de PE por até 2 rodadas, protegendo só o portador; depois fica inútil.' },
  { id: 'faixas-celeres', nome: 'Faixas Céleres', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'Destreza +2, podendo passar o limite do atributo, até o máximo de 30.' },
  { id: 'mistura-profana', nome: 'Mistura Profana', custo: 3, categoria: 'mistura', espacos: 0.5, efeito: 'Ação comum: reduz em 1 o custo de habilidades de energia amaldiçoada durante uma cena; ao fim dela, recebe 1 nível de exaustão.' },
  { id: 'mix-energetico-grande', nome: 'Mix Energético Grande', custo: 3, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação bônus: recupera 10 pontos de estamina.' },
  { id: 'ombreiras-do-vigor-superior', nome: 'Ombreiras do Vigor Superior', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'PV máximo +20; funcionam em conjunto com os Braceletes do Vigor.', maxHpBonus: 20 },
  { id: 'ornamento-fascinante', nome: 'Ornamento Fascinante', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'Presença +2, podendo passar o limite do atributo, até o máximo de 30.' },
  { id: 'pingente-do-intelecto', nome: 'Pingente do Intelecto', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'Inteligência +2, podendo passar o limite do atributo, até o máximo de 30.' },
  { id: 'pulseira-primacial', nome: 'Pulseira Primacial', custo: 3, categoria: 'acessorio', espacos: 1, efeito: 'Enquanto usada, fica mestre em uma perícia à escolha em que já seja treinado.' },
  { id: 'remedio-complexo', nome: 'Remédio Complexo', custo: 3, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação comum: gasta dados de vida para curar, limite de 12 dados.' },
  { id: 'terco-de-perolas-carregadas', nome: 'Terço de Pérolas Carregadas', custo: 3, categoria: 'espiritual', espacos: 0.5, efeito: 'Ação bônus: recupera 10 pontos de energia amaldiçoada.' },
  { id: 'veneno-maldito', nome: 'Veneno Maldito', custo: 3, categoria: 'mistura', espacos: 0.5, efeito: 'Contato (CD 35): alvo fica Exposto (Envenenado) por 3 rodadas.' },

  // Custo 4
  { id: 'antidoto-absoluto', nome: 'Antídoto Absoluto', custo: 4, categoria: 'farmaco', espacos: 0.5, efeito: 'Ação bônus: neutraliza qualquer veneno/toxina; cura Envenenado e veneno de custo 4 ou de maldição de 1º grau ou inferior.' },
  { id: 'elixir-da-vida', nome: 'Elixir da Vida', custo: 4, categoria: 'espiritual', espacos: 0.5, efeito: 'Ação bônus: gasta todos os dados de vida para curar (+2× mod CON em cada); vantagem e +5 em TRs de Fortitude e Integridade na cena.' },
  { id: 'laco-da-vida', nome: 'Laço da Vida', custo: 4, categoria: 'acessorio', espacos: 1, efeito: 'Se o portador fosse morrer, ignora a morte e o laço some; cura metade dos PV e recebe 1 nível de exaustão (não funciona com 5 níveis).' },
  { id: 'lagrima-de-shinigami', nome: 'Lágrima de Shinigami', custo: 4, categoria: 'mistura', espacos: 0.5, efeito: 'Contato (CD 45): alvo perde 2d10 PV, Defesa -4 e +2 PE de custo na cena (2d10 PV + Amedrontado/Exposto por 2 rodadas mesmo se passar).' },
  { id: 'simbolo-de-vida-absoluta', nome: 'Símbolo de Vida Absoluta', custo: 4, categoria: 'talisma', espacos: 0.5, efeito: 'Ação livre: destruído, recupera todos os PV e dá PV temporários iguais a 3× o nível de personagem.' },
  { id: 'talisma-do-apice', nome: 'Talismã do Ápice', custo: 4, categoria: 'talisma', espacos: 0.5, efeito: 'Ao usar, um atributo à escolha vira 30 por 1 minuto (10 rodadas em combate); o talismã quebra.' }
];

export const INVENTORY_CATEGORY_LABELS: Record<InventoryItemCategory | 'arma', string> = {
  arma: 'Arma',
  uniforme: 'Uniforme',
  escudo: 'Escudo',
  kit: 'Kit de Ferramentas',
  acessorio: 'Acessório',
  espiritual: 'Espiritual',
  farmaco: 'Fármaco',
  mistura: 'Mistura',
  talisma: 'Talismã',
  outro: 'Outro'
};

export function isPhysicalWeapon(weapon: Weapon): boolean {
  return weapon.category !== 'Desarmado' && weapon.catalogId !== 'ataque-desarmado';
}

export function getWeaponDefaultSpaces(weapon: Weapon): number {
  if (!isPhysicalWeapon(weapon)) return 0;
  if (typeof weapon.spaces === 'number' && !Number.isNaN(weapon.spaces)) {
    return weapon.spaces;
  }
  const match = ALL_WEAPON_CATALOG.find(
    (w) => w.catalogId === weapon.catalogId || w.name.toLowerCase() === weapon.name.toLowerCase()
  );
  if (match) return match.spaces;
  return 1;
}

export function getWeaponDefaultCost(weapon: Weapon): number {
  if (!isPhysicalWeapon(weapon)) return 0;
  if (typeof weapon.cost === 'number' && !Number.isNaN(weapon.cost)) {
    return weapon.cost;
  }
  const match = ALL_WEAPON_CATALOG.find(
    (w) => w.catalogId === weapon.catalogId || w.name.toLowerCase() === weapon.name.toLowerCase()
  );
  if (match) return match.cost;
  return 1;
}

export function calculateCarryLimit(forcaScore: number, capacityBonus: number = 0): number {
  const modFor = calculateModifier(forcaScore);
  return Math.max(0, 8 + 2 * modFor + (Number(capacityBonus) || 0));
}

export function calculateUsedSpaces(weapons: Weapon[] = [], inventory: InventoryItem[] = []): number {
  const weaponSpaces = weapons
    .filter(isPhysicalWeapon)
    .reduce((sum, w) => {
      const qty = Math.max(0, Number(w.quantity ?? 1));
      const sp = Math.max(0, getWeaponDefaultSpaces(w));
      return sum + qty * sp;
    }, 0);

  const itemSpaces = inventory.reduce((sum, item) => {
    const qty = Math.max(0, Number(item.quantity ?? 1));
    const sp = Math.max(0, Number(item.spaces ?? 0));
    return sum + qty * sp;
  }, 0);

  return Math.round((weaponSpaces + itemSpaces) * 100) / 100;
}

export function getOverloadState(usedSpaces: number, carryLimit: number): {
  status: 'normal' | 'sobrecarga' | 'excedido';
  defensePenalty: number;
  movementPenalty: number;
} {
  if (usedSpaces > carryLimit * 2) {
    return { status: 'excedido', defensePenalty: -5, movementPenalty: -4.5 };
  }
  if (usedSpaces > carryLimit) {
    return { status: 'sobrecarga', defensePenalty: -5, movementPenalty: -4.5 };
  }
  return { status: 'normal', defensePenalty: 0, movementPenalty: 0 };
}

export function calculateEquippedEffects(
  inventory: InventoryItem[] = [],
  options?: { ignoreShieldDexPenalty?: boolean }
): {
  defenseBonus: number;
  rdBonus: number;
  dexPenalty: number;
  maxHpBonus: number;
  cdBonus: number;
  activeDescriptions: string[];
} {
  let defenseBonus = 0;
  let rdBonus = 0;
  let dexPenalty = 0;
  let maxHpBonus = 0;
  let cdBonus = 0;
  const activeDescriptions: string[] = [];

  for (const item of inventory) {
    if (item.equipped === false || (item.quantity ?? 1) <= 0) continue;

    if (item.defenseBonus) {
      defenseBonus += item.defenseBonus;
      activeDescriptions.push(`${item.name}: +${item.defenseBonus} Defesa`);
    }
    if (item.rdBonus) {
      rdBonus += item.rdBonus;
      activeDescriptions.push(`${item.name}: RD ${item.rdBonus}`);
    }
    if (item.dexPenalty && !(options?.ignoreShieldDexPenalty && item.category === 'escudo')) {
      dexPenalty += item.dexPenalty;
    }
    if (item.maxHpBonus) {
      maxHpBonus += item.maxHpBonus;
      activeDescriptions.push(`${item.name}: +${item.maxHpBonus} PV Máx`);
    }
    if (item.cdBonus) {
      cdBonus += item.cdBonus;
      activeDescriptions.push(`${item.name}: +${item.cdBonus} CD`);
    }
  }

  return { defenseBonus, rdBonus, dexPenalty, maxHpBonus, cdBonus, activeDescriptions };
}
