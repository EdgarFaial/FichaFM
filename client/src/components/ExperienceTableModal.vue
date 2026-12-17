<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue';
import {
  EXPERIENCE_TABLE,
  formatXp,
  getExperienceProgress
} from '../utils/characterCalculations';

const props = defineProps<{
  open: boolean;
  currentLevel: number;
  currentXp: number;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const progress = computed(() => getExperienceProgress(props.currentLevel, props.currentXp));

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && props.open) {
    emit('close');
  }
};

onMounted(() => window.addEventListener('keydown', handleKeydown));
onUnmounted(() => window.removeEventListener('keydown', handleKeydown));
</script>

<template>
  <div
    v-if="open"
    class="xp-modal-overlay"
    role="dialog"
    aria-modal="true"
    aria-labelledby="xp-table-modal-title"
    @click.self="emit('close')"
  >
    <div class="xp-modal-card">
      <header class="xp-modal-header">
        <div>
          <h3 id="xp-table-modal-title" class="xp-modal-title">Tabela de Experiência</h3>
          <p class="xp-modal-subtitle">
            O método padrão para subir de nível é através dos pontos de experiência obtidos ao vencer desafios, acompanhados do aumento do bônus de treinamento.
          </p>
        </div>
        <button type="button" class="xp-modal-close" aria-label="Fechar tabela" @click="emit('close')">
          ✕
        </button>
      </header>

      <div class="xp-modal-summary">
        <div class="xp-summary-item">
          <span class="xp-summary-label">Nível Atual</span>
          <strong class="xp-summary-value">Nível {{ progress.currentLevel }}</strong>
        </div>
        <div class="xp-summary-item">
          <span class="xp-summary-label">XP Acumulado</span>
          <strong class="xp-summary-value">{{ formatXp(progress.currentXp) }} XP</strong>
        </div>
        <div class="xp-summary-item">
          <span class="xp-summary-label">
            {{ progress.isMaxLevel ? 'Progressão' : progress.canLevelUp ? 'Nível Alcançado' : `Próximo (Nível ${progress.nextLevel})` }}
          </span>
          <strong
            class="xp-summary-value"
            :class="{ 'is-ready': progress.canLevelUp }"
          >
            <template v-if="progress.isMaxLevel">Nível Máximo</template>
            <template v-else-if="progress.canLevelUp">Nível {{ progress.eligibleLevel }} disponível</template>
            <template v-else>Faltam {{ formatXp(progress.missingXp) }} XP</template>
          </strong>
        </div>
      </div>

      <div class="xp-table-scroll">
        <table class="xp-table">
          <thead>
            <tr>
              <th>Nível</th>
              <th>Pontos de Experiência</th>
              <th>Bônus de Treinamento</th>
              <th>Grau</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in EXPERIENCE_TABLE"
              :key="row.level"
              :class="{
                'row-current': row.level === progress.currentLevel,
                'row-target': progress.canLevelUp && row.level === progress.eligibleLevel,
                'row-pending': progress.canLevelUp && row.level > progress.currentLevel && row.level < progress.eligibleLevel,
                'row-reached': row.level < progress.currentLevel
              }"
            >
              <td class="col-level">{{ row.level }}</td>
              <td class="col-xp">{{ formatXp(row.requiredXp) }}</td>
              <td class="col-bt">+{{ row.trainingBonus }}</td>
              <td class="col-grade">{{ row.grade }}</td>
              <td class="col-status">
                <span v-if="row.level === progress.currentLevel" class="status-tag tag-current">Atual</span>
                <span v-else-if="progress.canLevelUp && row.level === progress.eligibleLevel" class="status-tag tag-ready">Disponível</span>
                <span v-else-if="progress.canLevelUp && row.level > progress.currentLevel && row.level < progress.eligibleLevel" class="status-tag tag-ready">Desbloqueado</span>
                <span v-else-if="row.level < progress.currentLevel" class="status-tag tag-done">Concluído</span>
                <span v-else class="status-muted">−</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="xp-modal-footer">
        <span class="xp-footnote">
          Os valores de XP são cumulativos (Nível 1 ao 20). Ao subir de nível, o XP é sincronizado automaticamente quando estiver abaixo do mínimo exigido.
        </span>
        <button type="button" class="xp-btn-close" @click="emit('close')">Fechar</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.xp-modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(4, 7, 13, 0.78);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  z-index: 1200;
}

.xp-modal-card {
  width: 100%;
  max-width: 720px;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border-hover);
  border-radius: 12px;
  box-shadow: 0 24px 48px -12px rgba(0, 0, 0, 0.65);
  overflow: hidden;
}

.xp-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.5rem 1rem;
  border-bottom: 1px solid var(--color-border);
  background: linear-gradient(135deg, rgba(122, 18, 52, 0.28), rgba(17, 23, 35, 0.95));
}

.xp-modal-title {
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--color-text-main);
  text-transform: uppercase;
}

.xp-modal-subtitle {
  margin-top: 0.3rem;
  font-size: 0.82rem;
  color: var(--color-text-muted);
  line-height: 1.45;
}

.xp-modal-close {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  width: 32px;
  height: 32px;
  border-radius: 6px;
  cursor: pointer;
  flex-shrink: 0;
  font-size: 0.95rem;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.xp-modal-close:hover {
  color: var(--color-text-main);
  border-color: var(--color-border-hover);
}

.xp-modal-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
  padding: 0.9rem 1.5rem;
  background-color: var(--color-bg-base);
  border-bottom: 1px solid var(--color-border);
}

.xp-summary-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.xp-summary-label {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-text-subtle);
  font-weight: 600;
}

.xp-summary-value {
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--color-text-main);
  font-variant-numeric: tabular-nums;
}

.xp-summary-value.is-ready {
  color: #fbbf24;
}

.xp-table-scroll {
  overflow-y: auto;
  flex: 1;
  padding: 0 1.5rem 1rem;
}

.xp-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 1rem;
  font-size: 0.875rem;
}

.xp-table thead th {
  position: sticky;
  top: 0;
  background-color: #6b1436;
  color: #f9fafb;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.65rem 0.75rem;
  text-align: center;
  border-bottom: 2px solid #9f1239;
  z-index: 1;
}

.xp-table tbody td {
  padding: 0.52rem 0.75rem;
  text-align: center;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text-main);
  font-variant-numeric: tabular-nums;
}

.xp-table tbody tr:nth-child(odd) {
  background-color: rgba(255, 255, 255, 0.025);
}

.xp-table tbody tr.row-reached td {
  color: var(--color-text-muted);
}

.xp-table tbody tr.row-current {
  background-color: rgba(225, 29, 72, 0.16);
  box-shadow: inset 3px 0 0 var(--color-accent);
}

.xp-table tbody tr.row-current td {
  color: #ffffff;
  font-weight: 700;
}

.xp-table tbody tr.row-target {
  background-color: rgba(245, 158, 11, 0.18);
  box-shadow: inset 3px 0 0 #f59e0b;
}

.xp-table tbody tr.row-pending {
  background-color: rgba(245, 158, 11, 0.09);
}

.col-level {
  font-weight: 700;
}

.col-grade {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.status-tag {
  display: inline-block;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.tag-current {
  background-color: rgba(225, 29, 72, 0.25);
  color: #fda4af;
  border: 1px solid rgba(225, 29, 72, 0.5);
}

.tag-ready {
  background-color: rgba(245, 158, 11, 0.22);
  color: #fde68a;
  border: 1px solid rgba(245, 158, 11, 0.55);
}

.tag-done {
  color: #6ee7b7;
  background-color: rgba(16, 185, 129, 0.12);
}

.status-muted {
  color: var(--color-text-subtle);
}

.xp-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1.5rem;
  border-top: 1px solid var(--color-border);
  background-color: var(--color-bg-base);
}

.xp-footnote {
  font-size: 0.76rem;
  color: var(--color-text-subtle);
  line-height: 1.4;
}

.xp-btn-close {
  background-color: var(--color-bg-surface-elevated);
  border: 1px solid var(--color-border-hover);
  color: var(--color-text-main);
  padding: 0.5rem 1.1rem;
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.xp-btn-close:hover {
  border-color: var(--color-accent);
}

@media (max-width: 600px) {
  .xp-modal-summary {
    grid-template-columns: 1fr;
  }

  .xp-modal-footer {
    flex-direction: column;
    align-items: stretch;
  }

  .xp-table {
    font-size: 0.8rem;
  }
}
</style>
