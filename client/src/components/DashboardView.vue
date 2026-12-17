<script setup lang="ts">
import { ref } from 'vue';
import type { CharacterSheet } from '../types/character';
import {
  calculateModifier,
  formatXp,
  getExperienceProgress,
  getXpForLevel
} from '../utils/characterCalculations';

defineProps<{
  userEmail: string;
  characters: CharacterSheet[];
  loading?: boolean;        // ← NOVO
  error?: string | null;    // ← NOVO
}>();

const emit = defineEmits<{
  (e: 'new-character'): void;
  (e: 'open-character', sheet: CharacterSheet): void;
  (e: 'edit-character', sheet: CharacterSheet): void;
  (e: 'delete-character', id: string): void;
  (e: 'refresh'): void;     // ← NOVO
}>();

const confirmingDeleteId = ref<string | null>(null);

const handleDelete = (id: string) => {
  if (confirmingDeleteId.value === id) {
    confirmingDeleteId.value = null;
    emit('delete-character', id);
  } else {
    confirmingDeleteId.value = id;
  }
};
</script>

<template>
  <main class="dashboard-container">
    <div class="dash-header">
      <div>
        <div class="user-greeting">Sessão · {{ userEmail }}</div>
        <h1 class="dash-title">Fichas de Personagem</h1>
      </div>
      <div class="dash-actions">
        <button
          type="button"
          class="btn-refresh"
          :disabled="loading"
          @click="emit('refresh')"
          title="Recarregar fichas do servidor"
        >
          {{ loading ? '⟳ Carregando…' : '↻ Atualizar' }}
        </button>
        <button
          type="button"
          class="btn-create"
          :disabled="loading"
          @click="emit('new-character')"
        >
          + Criar Nova Ficha
        </button>
      </div>
    </div>

    <div v-if="error" class="error-banner">
      <strong>Erro:</strong> {{ error }}
      <button type="button" class="btn-error-close" @click="emit('refresh')">Tentar novamente</button>
    </div>

    <!-- Empty state when no characters exist -->
    <div v-if="loading && characters.length === 0" class="empty-state">
      <div class="empty-crest">✦</div>
      <h2 class="empty-title">Carregando fichas…</h2>
    </div>

    <div v-else-if="characters.length === 0" class="empty-state">
      <!-- conteúdo original do empty-state -->
    </div>

    <!-- Character Cards Grid -->
    <div v-else class="characters-grid">
      <article v-for="char in characters" :key="char.id" class="char-card">
        <div class="char-card-header">
          <div class="char-avatar-mini">
            <img 
              v-if="char.personal.avatarUrl" 
              :src="char.personal.avatarUrl" 
              :alt="char.personal.name"
              class="avatar-mini-img"
              referrerpolicy="no-referrer"
            />
            <span v-else>{{ char.personal.name.slice(0, 2).toUpperCase() }}</span>
          </div>

          <div class="char-heading">
            <h2 class="char-name">{{ char.personal.name }}</h2>
            <div class="char-meta">
              <span class="meta-grade">{{ char.progression.grade }}</span>
              <span>·</span>
              <span>Nível {{ char.progression.level }}</span>
              <span>·</span>
              <span>{{ char.build.origin }}</span>
            </div>
          </div>
        </div>

        <div class="char-spec-line">
          <strong>Especialização:</strong> {{ char.build.specialization }}
        </div>

        <div class="char-xp-line">
          <div class="char-xp-header">
            <span class="char-xp-text">
              <strong>XP:</strong>
              {{ formatXp(getExperienceProgress(char.progression.level, char.progression.experience ?? getXpForLevel(char.progression.level)).currentXp) }}
              <template v-if="!getExperienceProgress(char.progression.level, char.progression.experience ?? getXpForLevel(char.progression.level)).isMaxLevel">
                / {{ formatXp(getExperienceProgress(char.progression.level, char.progression.experience ?? getXpForLevel(char.progression.level)).nextLevelXp) }}
              </template>
              <template v-else>· Máx</template>
            </span>
            <span
              v-if="getExperienceProgress(char.progression.level, char.progression.experience ?? getXpForLevel(char.progression.level)).canLevelUp"
              class="char-xp-ready"
            >
              ↑ Subir para Nível {{ getExperienceProgress(char.progression.level, char.progression.experience ?? getXpForLevel(char.progression.level)).eligibleLevel }}
            </span>
          </div>
          <div class="char-xp-track">
            <div
              class="char-xp-fill"
              :class="{ 'is-ready': getExperienceProgress(char.progression.level, char.progression.experience ?? getXpForLevel(char.progression.level)).canLevelUp }"
              :style="{ width: `${getExperienceProgress(char.progression.level, char.progression.experience ?? getXpForLevel(char.progression.level)).progressPercent}%` }"
            ></div>
          </div>
        </div>

        <!-- Quick Status KPIs -->
        <div class="char-kpis-grid">
          <div class="kpi-pill">
            <span class="kpi-title">PV Máx</span>
            <span class="kpi-number text-red">{{ char.status.maxHp }}</span>
          </div>
          <div class="kpi-pill">
            <span class="kpi-title">{{ char.build.isRestricted ? 'Estamina' : 'PE Máx' }}</span>
            <span class="kpi-number text-blue">
              {{ char.status.maxPe }}
            </span>
          </div>
          <div class="kpi-pill">
            <span class="kpi-title">Defesa</span>
            <span class="kpi-number">{{ char.status.defense }}</span>
          </div>
          <div class="kpi-pill">
            <span class="kpi-title">Treinamento</span>
            <span class="kpi-number">+{{ char.progression.trainingBonus }}</span>
          </div>
        </div>

        <!-- 6 Attributes preview -->
        <div class="attrs-row">
          <div class="attr-chip">FOR: {{ calculateModifier(char.attributes.forca) >= 0 ? `+${calculateModifier(char.attributes.forca)}` : calculateModifier(char.attributes.forca) }}</div>
          <div class="attr-chip">DES: {{ calculateModifier(char.attributes.destreza) >= 0 ? `+${calculateModifier(char.attributes.destreza)}` : calculateModifier(char.attributes.destreza) }}</div>
          <div class="attr-chip">CON: {{ calculateModifier(char.attributes.constituicao) >= 0 ? `+${calculateModifier(char.attributes.constituicao)}` : calculateModifier(char.attributes.constituicao) }}</div>
          <div class="attr-chip">INT: {{ calculateModifier(char.attributes.inteligencia) >= 0 ? `+${calculateModifier(char.attributes.inteligencia)}` : calculateModifier(char.attributes.inteligencia) }}</div>
          <div class="attr-chip">SAB: {{ calculateModifier(char.attributes.sabedoria ?? 10) >= 0 ? `+${calculateModifier(char.attributes.sabedoria ?? 10)}` : calculateModifier(char.attributes.sabedoria ?? 10) }}</div>
          <div class="attr-chip">PRE: {{ calculateModifier(char.attributes.presenca) >= 0 ? `+${calculateModifier(char.attributes.presenca)}` : calculateModifier(char.attributes.presenca) }}</div>
        </div>

        <!-- Card Actions -->
        <div class="char-card-actions">
          <template v-if="confirmingDeleteId === char.id">
            <button type="button" class="btn-del-sheet" :disabled="loading" @click="handleDelete(char.id)">Confirmar exclusão</button>
            <button type="button" class="btn-edit-sheet" :disabled="loading" @click="confirmingDeleteId = null">Cancelar</button>
          </template>
          <template v-else>
            <button type="button" class="btn-open-sheet" :disabled="loading" @click="emit('open-character', char)">Abrir Ficha</button>
            <button type="button" class="btn-edit-sheet" :disabled="loading" @click="emit('edit-character', char)">Editar</button>
            <button type="button" class="btn-del-sheet" :disabled="loading" @click="handleDelete(char.id)" title="Excluir ficha">Excluir</button>
          </template>
        </div>
      </article>
    </div>
  </main>
</template>

<style scoped>
.dashboard-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 5rem;
  width: 100%;
}

.dash-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 2.5rem;
  gap: 1.5rem;
  flex-wrap: wrap;
}

.user-greeting {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin-bottom: 0.25rem;
}

.dash-title {
  font-size: 1.85rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--color-text-main);
}

.btn-create {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 0.65rem 1.25rem;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-create:hover {
  background-color: var(--color-accent-hover);
}

/* Empty state */
.empty-state {
  text-align: center;
  padding: 5rem 1.5rem;
  background-color: var(--color-bg-surface);
  border: 1px dashed var(--color-border);
  border-radius: 12px;
  max-width: 600px;
  margin: 0 auto;
}

.empty-crest {
  font-size: 2.5rem;
  color: var(--color-accent);
  margin-bottom: 1rem;
}

.empty-title {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin-bottom: 0.5rem;
}

.empty-desc {
  font-size: 0.95rem;
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: 2rem;
}

.btn-create-large {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 0.85rem 1.75rem;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-create-large:hover {
  background-color: var(--color-accent-hover);
}

/* Grid */
.characters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 1.5rem;
}

.char-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  transition: border-color 0.15s ease;
}

.char-card:hover {
  border-color: var(--color-border-hover);
}

.char-card-header {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.char-avatar-mini {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  color: var(--color-accent);
  overflow: hidden;
  flex-shrink: 0;
}

.avatar-mini-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.char-heading {
  flex: 1;
}

.char-name {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text-main);
  line-height: 1.2;
}

.char-meta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
}

.meta-grade {
  color: #38bdf8;
  font-weight: 600;
}

.char-spec-line {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  background-color: var(--color-bg-base);
  border-radius: 6px;
  padding: 0.4rem 0.65rem;
}

.char-kpis-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
}

.kpi-pill {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.4rem 0.2rem;
  text-align: center;
}

.kpi-title {
  display: block;
  font-size: 0.675rem;
  color: var(--color-text-subtle);
  font-weight: 600;
}

.kpi-number {
  display: block;
  font-size: 1.1rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--color-text-main);
}

.text-red {
  color: #ef4444;
}

.text-blue {
  color: #3b82f6;
}

.attrs-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.25rem;
}

.attr-chip {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
  background-color: var(--color-bg-base);
  border-radius: 4px;
  padding: 0.2rem 0.25rem;
  text-align: center;
}

.char-card-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: auto;
  padding-top: 0.75rem;
  border-top: 1px solid var(--color-border);
}

.btn-open-sheet {
  flex: 1;
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-open-sheet:hover {
  background-color: var(--color-accent-hover);
}

.btn-edit-sheet {
  background-color: transparent;
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 6px;
  padding: 0.5rem 0.75rem;
  font-size: 0.85rem;
  cursor: pointer;
}

.btn-edit-sheet:hover {
  border-color: var(--color-border-hover);
}

.btn-del-sheet {
  background: none;
  border: 1px solid var(--color-border);
  color: var(--color-text-subtle);
  border-radius: 6px;
  padding: 0.5rem 0.65rem;
  font-size: 0.85rem;
  cursor: pointer;
}

.btn-del-sheet:hover {
  border-color: #ef4444;
  color: #ef4444;
}
.dash-actions { display: flex; gap: 0.6rem; }

.btn-refresh {
  background-color: transparent;
  border: 1px solid var(--color-border);
  color: var(--color-text-main);
  border-radius: 8px;
  padding: 0.65rem 1rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-refresh:hover:not(:disabled) { border-color: var(--color-border-hover); }
.btn-refresh:disabled { opacity: 0.5; cursor: not-allowed; }

.error-banner {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background-color: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #fca5a5;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  margin-bottom: 1.5rem;
  font-size: 0.875rem;
}
.btn-error-close {
  margin-left: auto;
  background: none;
  border: 1px solid currentColor;
  color: inherit;
  border-radius: 6px;
  padding: 0.3rem 0.65rem;
  font-size: 0.8rem;
  cursor: pointer;
}

button:disabled { opacity: 0.5; cursor: not-allowed; }

.char-xp-line {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.char-xp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.char-xp-ready {
  color: #fbbf24;
  font-weight: 700;
  font-size: 0.74rem;
}

.char-xp-track {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  overflow: hidden;
}

.char-xp-fill {
  height: 100%;
  background: linear-gradient(90deg, #9333ea, #e11d48);
}

.char-xp-fill.is-ready {
  background: linear-gradient(90deg, #d97706, #fbbf24);
}
</style>
