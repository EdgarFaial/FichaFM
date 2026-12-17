<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue';
import '../assets/print-sheet.css';
import type {
  AptitudeLevels,
  AttributeName,
  BindingVow,
  CharacterSheet,
  InventoryItem,
  SelectedAptitude,
  SelectedSpecializationAbility,
  SelectedTalent,
  SkillTraining
} from '../types/character';
import { OFFICIAL_APTITUDES } from '../types/character';
import { APTITUDE_CATEGORY_LABELS } from '../data/aptitudes';
import { INVENTORY_CATEGORY_LABELS } from '../data/equipment';
import {
  calculateModifier,
  formatXp,
  type ExperienceProgress
} from '../utils/characterCalculations';

export interface PrintSavingThrowRow {
  attr: AttributeName;
  abbr: string;
  label: string;
  trained: boolean;
  bonus: number;
}

export interface PrintSkillRow {
  id: string;
  name: string;
  attrAbbr: string;
  training: SkillTraining;
  bonus: number;
}

export interface PrintAttackRow {
  id: string;
  name: string;
  category: string;
  attackBonus: number;
  damageFormula: string;
  damageType: string;
  critical: string;
  range: string;
  properties?: string;
  equipped?: boolean;
}

export interface PrintTechniqueRow {
  id: string;
  name: string;
  actionType: string;
  peCost: number;
  range: string;
  spellLevel?: number;
  damageText?: string;
  dcDelta: number;
  description: string;
}

export interface PrintSheetSummary {
  currentHp: number;
  tempHp: number;
  currentPe: number;
  xpProgress: ExperienceProgress;
  effectiveAttributes: Record<AttributeName, number>;
  defense: number;
  movement: number;
  attention: number;
  initiative: number;
  damageReduction: number;
  spellSaveDC: number;
  rdNotes: string[];
  savingThrows: PrintSavingThrowRow[];
  skills: PrintSkillRow[];
  attacks: PrintAttackRow[];
  aptitudes: AptitudeLevels;
  selectedAptitudes: SelectedAptitude[];
  specializationAbilities: SelectedSpecializationAbility[];
  talents: SelectedTalent[];
  techniques: PrintTechniqueRow[];
  bindingVows: BindingVow[];
  inventory: InventoryItem[];
  usedSpaces: number;
  carryLimit: number;
  overloadLabel: string;
}

const props = defineProps<{
  sheet: CharacterSheet;
  summary: PrintSheetSummary;
  printBlockedHint?: boolean;
}>();

const emit = defineEmits<{
  (e: 'print'): void;
  (e: 'close'): void;
}>();

const ATTRIBUTE_ORDER: { key: AttributeName; abbr: string }[] = [
  { key: 'forca', abbr: 'FOR' },
  { key: 'destreza', abbr: 'DES' },
  { key: 'constituicao', abbr: 'CON' },
  { key: 'inteligencia', abbr: 'INT' },
  { key: 'sabedoria', abbr: 'SAB' },
  { key: 'presenca', abbr: 'PRE' }
];

const ACTION_TYPE_LABELS: Record<string, string> = {
  Padrao: 'Ação Padrão',
  Bonus: 'Ação Bônus',
  Reacao: 'Reação',
  Ritual: 'Ritual',
  Passiva: 'Passiva'
};

const safeAvatarUrl = computed(() => {
  const url = (props.sheet.personal.avatarUrl || '').trim();
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(url)) {
    return url;
  }
  return '';
});

const printedAt = computed(() =>
  new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
);

const formatSigned = (value: number) => (value >= 0 ? `+${value}` : `${value}`);

const trainingSymbol = (training: SkillTraining) => {
  if (training === 'especialista') return '◆';
  if (training === 'treinado') return '●';
  return '○';
};

const formatPips = (lvl: number, max: number) => {
  const clamped = Math.max(0, Math.min(max, Math.floor(Number(lvl) || 0)));
  return '●'.repeat(clamped) + '○'.repeat(max - clamped);
};

const hasPersonalDetails = computed(() => {
  const p = props.sheet.personal;
  return Boolean(
    p.age || p.gender || p.height || p.weight || p.occupation ||
    p.appearance || p.personality || p.history || p.allies
  );
});

const hasPersonalNarrative = computed(() => {
  const p = props.sheet.personal;
  return Boolean(p.appearance || p.personality || p.history || p.allies);
});

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    emit('close');
  }
};

onMounted(() => window.addEventListener('keydown', handleKeydown));
onUnmounted(() => window.removeEventListener('keydown', handleKeydown));
</script>

<template>
  <Teleport to="body">
    <div class="print-sheet-root" role="region" aria-label="Visualização de impressão da ficha">
      <!-- Barra de ações visível somente na tela -->
      <div class="print-toolbar">
        <div class="print-toolbar-info">
          <span class="print-toolbar-title">
            Visualização de Impressão · {{ sheet.personal.name }}
          </span>
          <span v-if="printBlockedHint" class="print-toolbar-hint">
            Se a janela de impressão do sistema não abriu automaticamente, pressione Ctrl+P (⌘+P no Mac) ou clique em Imprimir novamente.
          </span>
        </div>
        <div class="print-toolbar-actions">
          <button type="button" class="print-tb-btn print-tb-btn-primary" @click="emit('print')">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            Imprimir / Salvar PDF
          </button>
          <button type="button" class="print-tb-btn" @click="emit('close')">
            Voltar para a ficha
          </button>
        </div>
      </div>

      <!-- Folha A4 formatada -->
      <div class="print-sheet-wrapper">
        <article class="print-sheet-page">
          <!-- Cabeçalho -->
          <header class="ps-header">
            <div class="ps-header-left">
              <div class="ps-avatar">
                <img
                  v-if="safeAvatarUrl"
                  :src="safeAvatarUrl"
                  :alt="sheet.personal.name"
                  referrerpolicy="no-referrer"
                />
                <span v-else>{{ sheet.personal.name.slice(0, 2).toUpperCase() }}</span>
              </div>
              <div class="ps-identity">
                <div class="ps-system-kicker">Ficha FM · Feiticeiros &amp; Maldições RPG</div>
                <h1 class="ps-char-name">{{ sheet.personal.name }}</h1>
                <div class="ps-char-sub">
                  <span><strong>Origem:</strong> {{ sheet.build.origin }}</span>
                  <span><strong>Especialização:</strong> {{ sheet.build.specialization }}</span>
                  <span v-if="sheet.personal.occupation">
                    <strong>Ocupação:</strong> {{ sheet.personal.occupation }}
                  </span>
                </div>
              </div>
            </div>

            <div class="ps-header-right">
              <div class="ps-level-box">
                <span class="ps-level-label">{{ sheet.progression.grade }}</span>
                <span class="ps-level-value">Nível {{ sheet.progression.level }}</span>
              </div>
              <div class="ps-xp-meta">
                <strong>XP:</strong> {{ formatXp(summary.xpProgress.currentXp) }}
                <template v-if="!summary.xpProgress.isMaxLevel">
                  / {{ formatXp(summary.xpProgress.nextLevelXp) }}
                </template>
                <template v-else>(Máximo)</template>
                <span v-if="summary.xpProgress.canLevelUp">
                  · Pronto p/ Nv. {{ summary.xpProgress.eligibleLevel }}
                </span>
              </div>
            </div>
          </header>

          <!-- Vitais e Status de Combate -->
          <section class="ps-vitals-grid" aria-label="Vitais e combate">
            <div class="ps-vital-box is-hp">
              <span class="ps-vital-label">Pontos de Vida (PV)</span>
              <span class="ps-vital-val">{{ summary.currentHp }} / {{ sheet.status.maxHp }}</span>
              <span class="ps-vital-sub">
                Temp: {{ summary.tempHp }} · Alma: {{ sheet.status.soulIntegrity ?? sheet.status.maxHp }}
              </span>
            </div>
            <div class="ps-vital-box is-pe">
              <span class="ps-vital-label">
                {{ sheet.build.isRestricted ? 'Estamina' : 'Energia Amaldiçoada (PE)' }}
              </span>
              <span class="ps-vital-val">{{ summary.currentPe }} / {{ sheet.status.maxPe }}</span>
              <span class="ps-vital-sub">
                {{ sheet.build.isRestricted ? 'Restrição Celestial' : 'Reserva de Energia' }}
              </span>
            </div>
            <div class="ps-vital-box">
              <span class="ps-vital-label">Defesa</span>
              <span class="ps-vital-val">{{ summary.defense }}</span>
              <span class="ps-vital-sub">RD {{ summary.damageReduction }}</span>
            </div>
            <div class="ps-vital-box">
              <span class="ps-vital-label">Treinamento</span>
              <span class="ps-vital-val">+{{ sheet.progression.trainingBonus }}</span>
              <span class="ps-vital-sub">BT</span>
            </div>
            <div class="ps-vital-box">
              <span class="ps-vital-label">CD Técnicas</span>
              <span class="ps-vital-val">{{ summary.spellSaveDC }}</span>
              <span class="ps-vital-sub">Resistência</span>
            </div>
            <div class="ps-vital-box">
              <span class="ps-vital-label">Iniciativa</span>
              <span class="ps-vital-val">{{ formatSigned(summary.initiative) }}</span>
              <span class="ps-vital-sub">Turno</span>
            </div>
            <div class="ps-vital-box">
              <span class="ps-vital-label">Atenção</span>
              <span class="ps-vital-val">{{ summary.attention }}</span>
              <span class="ps-vital-sub">Passiva</span>
            </div>
            <div class="ps-vital-box">
              <span class="ps-vital-label">Desloc.</span>
              <span class="ps-vital-val">{{ summary.movement }}m</span>
              <span class="ps-vital-sub">Movimento</span>
            </div>
          </section>

          <div v-if="summary.rdNotes.length > 0" class="ps-rd-bar">
            <strong>Defesas &amp; Reduções de Dano:</strong> {{ summary.rdNotes.join(' · ') }}
          </div>

          <!-- Atributos -->
          <section class="ps-attrs-grid" aria-label="Atributos">
            <div v-for="attr in ATTRIBUTE_ORDER" :key="attr.key" class="ps-attr-box">
              <span class="ps-attr-abbr">{{ attr.abbr }}</span>
              <span class="ps-attr-mod">
                {{ formatSigned(calculateModifier(summary.effectiveAttributes[attr.key])) }}
              </span>
              <span class="ps-attr-raw">{{ summary.effectiveAttributes[attr.key] }}</span>
            </div>
          </section>

          <!-- Salvaguardas -->
          <div class="ps-saves-caption">Salvaguardas · ○ Destreinada · ● Treinada</div>
          <section class="ps-saves-row" aria-label="Testes de resistência">
            <div
              v-for="sv in summary.savingThrows"
              :key="sv.attr"
              class="ps-save-cell"
              :class="{ 'is-trained': sv.trained }"
            >
              <span class="ps-save-name">
                <span>{{ sv.trained ? '●' : '○' }}</span>
                <span>{{ sv.label }}</span>
              </span>
              <span class="ps-save-val">{{ formatSigned(sv.bonus) }}</span>
            </div>
          </section>

          <!-- Perícias -->
          <section class="ps-section">
            <h2 class="ps-section-title">
              <span>Perícias</span>
              <span class="ps-section-legend">○ Destreinado · ● Treinado · ◆ Especialista</span>
            </h2>
            <div class="ps-skills-grid">
              <div
                v-for="sk in summary.skills"
                :key="sk.id"
                class="ps-skill-row"
                :class="`is-${sk.training}`"
              >
                <span class="ps-skill-left">
                  <span class="ps-skill-dot">{{ trainingSymbol(sk.training) }}</span>
                  <span class="ps-skill-name">{{ sk.name }}</span>
                  <span class="ps-skill-attr">({{ sk.attrAbbr }})</span>
                </span>
                <span class="ps-skill-bonus">{{ formatSigned(sk.bonus) }}</span>
              </div>
            </div>
          </section>

          <!-- Traços de Origem e Especialização -->
          <section class="ps-section">
            <h2 class="ps-section-title"><span>Traços de Origem &amp; Especialização</span></h2>
            <div class="ps-traits-grid">
              <div class="ps-trait-box">
                <strong>Origem · {{ sheet.build.origin }}</strong>
                <span>{{ sheet.build.originTrait || '—' }}</span>
              </div>
              <div class="ps-trait-box">
                <strong>Especialização · {{ sheet.build.specialization }}</strong>
                <span>{{ sheet.build.specializationTrait || '—' }}</span>
              </div>
            </div>
          </section>

          <!-- Ataques & Armas -->
          <section class="ps-section">
            <h2 class="ps-section-title"><span>Ataques &amp; Armas</span></h2>
            <table class="ps-table">
              <thead>
                <tr>
                  <th>Arma / Ataque</th>
                  <th>Categoria</th>
                  <th class="col-center">Ataque</th>
                  <th>Dano</th>
                  <th class="col-center">Crítico</th>
                  <th>Alcance</th>
                  <th>Propriedades</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="atk in summary.attacks" :key="atk.id">
                  <td class="col-bold">
                    {{ atk.name }}
                    <span v-if="atk.equipped === false" class="ps-cell-sub">Guardada</span>
                  </td>
                  <td>{{ atk.category }}</td>
                  <td class="col-center col-bold">{{ formatSigned(atk.attackBonus) }}</td>
                  <td>{{ atk.damageFormula }} <span class="ps-cell-sub">{{ atk.damageType }}</span></td>
                  <td class="col-center">{{ atk.critical }}</td>
                  <td>{{ atk.range }}</td>
                  <td>{{ atk.properties || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <!-- Técnicas & Feitiços -->
          <section v-if="summary.techniques.length > 0" class="ps-section">
            <h2 class="ps-section-title"><span>Técnicas &amp; Feitiços</span></h2>
            <div class="ps-cards-list">
              <div v-for="tech in summary.techniques" :key="tech.id" class="ps-item-card">
                <div class="ps-item-head">
                  <span class="ps-item-name">{{ tech.name }}</span>
                  <span class="ps-item-meta">
                    {{ ACTION_TYPE_LABELS[tech.actionType] || tech.actionType }}
                    · {{ tech.peCost }} {{ sheet.build.isRestricted ? 'Est.' : 'PE' }}
                  </span>
                </div>
                <div class="ps-item-stats">
                  <span v-if="tech.spellLevel">
                    <strong>Grau:</strong> {{ tech.spellLevel === 6 ? 'Técnica Máxima' : `Nível ${tech.spellLevel}` }}
                  </span>
                  <span v-if="tech.range"><strong>Alcance:</strong> {{ tech.range }}</span>
                  <span v-if="tech.damageText"><strong>Dano:</strong> {{ tech.damageText }}</span>
                  <span v-if="tech.dcDelta > 0"><strong>CD:</strong> +{{ tech.dcDelta }}</span>
                </div>
                <p class="ps-item-desc">{{ tech.description }}</p>
              </div>
            </div>
          </section>

          <!-- Aptidões Amaldiçoadas -->
          <section v-if="!sheet.build.isRestricted" class="ps-section">
            <h2 class="ps-section-title"><span>Aptidões Amaldiçoadas</span></h2>
            <div class="ps-apt-levels">
              <div v-for="apt in OFFICIAL_APTITUDES" :key="apt.key" class="ps-apt-box">
                <span class="ps-apt-name">{{ apt.name }}</span>
                <span class="ps-apt-pips">
                  {{ formatPips(summary.aptitudes[apt.key] || 0, apt.maxLevel) }}
                </span>
              </div>
            </div>
            <div v-if="summary.selectedAptitudes.length > 0" class="ps-cards-list">
              <div v-for="sa in summary.selectedAptitudes" :key="sa.instanceId" class="ps-item-card">
                <div class="ps-item-head">
                  <span class="ps-item-name">{{ sa.name }}</span>
                  <span class="ps-item-meta">
                    {{ APTITUDE_CATEGORY_LABELS[sa.category] || sa.category }}
                  </span>
                </div>
                <p class="ps-item-desc">{{ sa.summary }}</p>
                <p v-if="sa.selectedOption" class="ps-item-note">Opção: {{ sa.selectedOption }}</p>
                <p v-if="sa.notes" class="ps-item-note">Obs.: {{ sa.notes }}</p>
              </div>
            </div>
          </section>

          <!-- Habilidades de Especialização -->
          <section v-if="summary.specializationAbilities.length > 0" class="ps-section">
            <h2 class="ps-section-title"><span>Habilidades de Especialização</span></h2>
            <div class="ps-cards-list">
              <div v-for="ab in summary.specializationAbilities" :key="ab.instanceId" class="ps-item-card">
                <div class="ps-item-head">
                  <span class="ps-item-name">{{ ab.name }}</span>
                  <span class="ps-item-meta">Nível {{ ab.minLevel }}</span>
                </div>
                <p class="ps-item-desc">{{ ab.description }}</p>
                <p v-if="ab.selectedOption" class="ps-item-note">Escolha: {{ ab.selectedOption }}</p>
                <p v-if="ab.notes" class="ps-item-note">Obs.: {{ ab.notes }}</p>
              </div>
            </div>
          </section>

          <!-- Talentos -->
          <section v-if="summary.talents.length > 0" class="ps-section">
            <h2 class="ps-section-title"><span>Talentos</span></h2>
            <div class="ps-cards-list">
              <div v-for="tal in summary.talents" :key="tal.instanceId" class="ps-item-card">
                <div class="ps-item-head">
                  <span class="ps-item-name">{{ tal.name }}</span>
                  <span class="ps-item-meta">
                    {{ tal.category === 'origem' ? 'Origem' : 'Geral' }}
                  </span>
                </div>
                <p class="ps-item-desc">{{ tal.summary }}</p>
                <p v-if="tal.selectedOption" class="ps-item-note">Escolha: {{ tal.selectedOption }}</p>
                <p v-if="tal.notes" class="ps-item-note">Obs.: {{ tal.notes }}</p>
              </div>
            </div>
          </section>

          <!-- Votos Vinculativos -->
          <section v-if="summary.bindingVows.length > 0" class="ps-section">
            <h2 class="ps-section-title"><span>Votos Vinculativos</span></h2>
            <div class="ps-cards-list">
              <div v-for="vow in summary.bindingVows" :key="vow.id" class="ps-item-card">
                <div class="ps-item-head">
                  <span class="ps-item-name">{{ vow.name }}</span>
                  <span class="ps-item-meta">Pacto</span>
                </div>
                <p class="ps-item-desc"><strong>Restrição:</strong> {{ vow.restriction }}</p>
                <p class="ps-item-desc"><strong>Benefício:</strong> {{ vow.benefit }}</p>
              </div>
            </div>
          </section>

          <!-- Inventário & Equipamentos -->
          <section class="ps-section">
            <h2 class="ps-section-title">
              <span>Inventário &amp; Equipamentos</span>
              <span class="ps-section-legend">
                Carga: {{ summary.usedSpaces }} / {{ summary.carryLimit }} espaços ({{ summary.overloadLabel }})
              </span>
            </h2>
            <table v-if="summary.inventory.length > 0" class="ps-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Categoria</th>
                  <th class="col-center">Qtd</th>
                  <th class="col-center">Espaços</th>
                  <th class="col-center">Custo</th>
                  <th class="col-center">Equip.</th>
                  <th>Resumo / Notas</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in summary.inventory" :key="item.id">
                  <td class="col-bold">{{ item.name }}</td>
                  <td>{{ INVENTORY_CATEGORY_LABELS[item.category] || item.category }}</td>
                  <td class="col-center">{{ item.quantity }}</td>
                  <td class="col-center">{{ item.spaces }}</td>
                  <td class="col-center">{{ item.cost }}</td>
                  <td class="col-center">{{ item.equipped ? 'Sim' : '—' }}</td>
                  <td>
                    {{ item.summary || '—' }}
                    <span v-if="item.notes" class="ps-cell-sub">{{ item.notes }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <p v-else class="ps-empty">Nenhum item registrado no inventário.</p>
          </section>

          <!-- Aspectos Pessoais -->
          <section v-if="hasPersonalDetails" class="ps-section">
            <h2 class="ps-section-title"><span>Aspectos Pessoais</span></h2>
            <div
              v-if="sheet.personal.age || sheet.personal.gender || sheet.personal.height || sheet.personal.weight || sheet.personal.occupation"
              class="ps-personal-meta"
            >
              <span v-if="sheet.personal.age"><strong>Idade:</strong> {{ sheet.personal.age }}</span>
              <span v-if="sheet.personal.gender"><strong>Gênero:</strong> {{ sheet.personal.gender }}</span>
              <span v-if="sheet.personal.height"><strong>Altura:</strong> {{ sheet.personal.height }}</span>
              <span v-if="sheet.personal.weight"><strong>Peso:</strong> {{ sheet.personal.weight }}</span>
              <span v-if="sheet.personal.occupation"><strong>Ocupação:</strong> {{ sheet.personal.occupation }}</span>
            </div>
            <div v-if="hasPersonalNarrative" class="ps-personal-grid">
              <div v-if="sheet.personal.appearance" class="ps-personal-box">
                <strong>Aparência</strong>
                {{ sheet.personal.appearance }}
              </div>
              <div v-if="sheet.personal.personality" class="ps-personal-box">
                <strong>Personalidade</strong>
                {{ sheet.personal.personality }}
              </div>
              <div v-if="sheet.personal.history" class="ps-personal-box">
                <strong>História</strong>
                {{ sheet.personal.history }}
              </div>
              <div v-if="sheet.personal.allies" class="ps-personal-box">
                <strong>Aliados &amp; Contatos</strong>
                {{ sheet.personal.allies }}
              </div>
            </div>
          </section>

          <!-- Espaço para anotações -->
          <section class="ps-section">
            <h2 class="ps-section-title"><span>Anotações de Sessão</span></h2>
            <div class="ps-notes-lines">
              <span class="ps-note-line"></span>
              <span class="ps-note-line"></span>
              <span class="ps-note-line"></span>
              <span class="ps-note-line"></span>
            </div>
          </section>

          <footer class="ps-footer">
            <span>Ficha FM · Sistema Feiticeiros &amp; Maldições RPG</span>
            <span>Impresso em {{ printedAt }}</span>
          </footer>
        </article>
      </div>
    </div>
  </Teleport>
</template>
