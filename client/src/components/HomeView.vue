<script setup lang="ts">
import { computed } from 'vue';
import type { CharacterSheet } from '../types/character';
import bannerImage from '@/assets/images/feiticeiros_maldicoes_banner_1793369707340.jpg';

const props = defineProps<{
  userEmail: string | null;
  characters: CharacterSheet[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'navigate', view: 'home' | 'login' | 'dashboard'): void;
  (e: 'open-character', sheet: CharacterSheet): void;
  (e: 'new-character'): void;
}>();

const recentCharacters = computed(() => {
  return [...props.characters]
    .sort((a, b) => {
      const dateA = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const dateB = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return dateB - dateA;
    })
    .slice(0, 6);
});

const formatUpdatedAt = (iso?: string) => {
  if (!iso) return 'Recente';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recente';
  return parsed.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};
</script>

<template>
  <main class="home-container">
    <!-- Hero Section -->
    <section class="hero-section">
      <div class="hero-content">
        <div class="system-tag">Feiticeiros & Maldições v2.5.2</div>
        <h1 class="hero-title">Criador e Gerenciador de Fichas de RPG</h1>
        <p class="hero-description">
          Construa, personalize e jogue com seus feiticeiros no sistema de Feiticeiros & Maldições.
          Automação de vida, energia amaldiçoada, técnicas inatas, votos vinculativos e rolagens integradas.
        </p>

        <div class="hero-actions">
          <button 
            type="button" 
            class="cta-primary" 
            @click="emit('navigate', userEmail ? 'dashboard' : 'login')"
          >
            {{ userEmail ? 'Acessar Minhas Fichas' : 'Entrar / Criar Conta' }}
          </button>
          <a href="#fichas-recentes" class="cta-secondary">
            Fichas Recentes
          </a>
        </div>
      </div>

      <div class="hero-media">
        <img 
          :src="bannerImage" 
          alt="Feiticeiros e Maldições RPG" 
          class="banner-img"
          referrerpolicy="no-referrer"
        />
      </div>
    </section>

    <!-- Recent Sheets Section -->
    <section id="fichas-recentes" class="recent-sheets-section">
      <div class="section-header recent-header">
        <div>
          <h2 class="section-title">Fichas Recentes</h2>
          <p class="section-subtitle">
            Retome rapidamente seus últimos personagens atualizados no sistema.
          </p>
        </div>

        <button
          v-if="userEmail && recentCharacters.length > 0"
          type="button"
          class="cta-secondary btn-view-all"
          @click="emit('navigate', 'dashboard')"
        >
          Ver Todas ({{ characters.length }})
        </button>
      </div>

      <div v-if="!userEmail" class="recent-empty-box">
        <p class="recent-empty-title">Entre na sua conta para ver suas fichas recentes</p>
        <p class="recent-empty-text">
          Suas fichas salvas aparecerão aqui automaticamente para acesso rápido.
        </p>
        <button type="button" class="cta-primary" @click="emit('navigate', 'login')">
          Entrar / Criar Conta
        </button>
      </div>

      <div v-else-if="loading && recentCharacters.length === 0" class="recent-empty-box">
        <p class="recent-empty-title">Carregando fichas recentes…</p>
      </div>

      <div v-else-if="recentCharacters.length === 0" class="recent-empty-box">
        <p class="recent-empty-title">Nenhuma ficha criada ainda</p>
        <p class="recent-empty-text">
          Crie seu primeiro feiticeiro para acompanhar e abrir suas fichas por aqui.
        </p>
        <button type="button" class="cta-primary" @click="emit('new-character')">
          + Criar Nova Ficha
        </button>
      </div>

      <div v-else class="recent-grid">
        <article
          v-for="char in recentCharacters"
          :key="char.id"
          class="recent-card"
        >
          <div class="recent-card-top">
            <div class="recent-avatar">
              <img
                v-if="char.personal.avatarUrl"
                :src="char.personal.avatarUrl"
                :alt="char.personal.name"
                class="recent-avatar-img"
                referrerpolicy="no-referrer"
              />
              <span v-else>{{ (char.personal.name || 'FM').slice(0, 2).toUpperCase() }}</span>
            </div>

            <div class="recent-identity">
              <h3 class="recent-name">{{ char.personal.name }}</h3>
              <p class="recent-meta">
                <span class="recent-grade">{{ char.progression.grade }}</span>
                <span>·</span>
                <span>Nível {{ char.progression.level }}</span>
                <span>·</span>
                <span>{{ char.build.origin }}</span>
              </p>
            </div>
          </div>

          <div class="recent-spec">
            <strong>Especialização:</strong> {{ char.build.specialization }}
          </div>

          <div class="recent-stats">
            <div class="recent-stat">
              <span class="stat-label">PV Máx</span>
              <span class="stat-val text-red">{{ char.status.maxHp }}</span>
            </div>
            <div class="recent-stat">
              <span class="stat-label">{{ char.build.isRestricted ? 'Estamina' : 'PE Máx' }}</span>
              <span class="stat-val text-blue">{{ char.status.maxPe }}</span>
            </div>
            <div class="recent-stat">
              <span class="stat-label">Defesa</span>
              <span class="stat-val">{{ char.status.defense }}</span>
            </div>
          </div>

          <div class="recent-card-footer">
            <span class="recent-date">Atualizada em {{ formatUpdatedAt(char.updatedAt || char.createdAt) }}</span>
            <button
              type="button"
              class="btn-open-recent"
              @click="emit('open-character', char)"
            >
              Abrir Ficha
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- Footer -->
    <footer class="home-footer">
      <p class="footer-copy">Ficha FM · Sistema de RPG Feiticeiros e Maldições v2.5.2</p>
    </footer>
  </main>
</template>

<style scoped>
.home-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 3rem 1.5rem 4rem;
  width: 100%;
}

/* Hero Section */
.hero-section {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3.5rem;
  align-items: center;
  margin-bottom: 5rem;
}

.system-tag {
  display: inline-block;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-accent);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 0.75rem;
}

.hero-title {
  font-size: clamp(2rem, 3.5vw, 3rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.03em;
  color: var(--color-text-main);
  margin-bottom: 1.25rem;
  text-wrap: balance;
}

.hero-description {
  font-size: 1.05rem;
  line-height: 1.6;
  color: var(--color-text-muted);
  margin-bottom: 2rem;
  max-width: 540px;
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 2rem;
  flex-wrap: wrap;
}

.cta-primary {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 0.75rem 1.5rem;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.cta-primary:hover {
  background-color: var(--color-accent-hover);
}

.cta-secondary {
  background-color: transparent;
  color: var(--color-text-main);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.75rem 1.5rem;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
  display: inline-block;
}

.cta-secondary:hover {
  border-color: var(--color-border-hover);
  background-color: var(--color-bg-surface);
}

/* Media */
.hero-media {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-surface);
  box-shadow: 0 16px 32px -8px rgba(0, 0, 0, 0.4);
}

.banner-img {
  width: 100%;
  height: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  display: block;
}

/* Recent Sheets Section */
.recent-sheets-section {
  padding-top: 2rem;
  border-top: 1px solid var(--color-border);
  margin-bottom: 4rem;
}

.section-header {
  margin-bottom: 2rem;
}

.recent-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.btn-view-all {
  padding: 0.55rem 1rem;
  font-size: 0.875rem;
}

.section-title {
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-text-main);
  margin-bottom: 0.4rem;
}

.section-subtitle {
  font-size: 0.95rem;
  color: var(--color-text-muted);
}

.recent-empty-box {
  background-color: var(--color-bg-surface);
  border: 1px dashed var(--color-border);
  border-radius: 12px;
  padding: 2.5rem 1.5rem;
  text-align: center;
}

.recent-empty-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--color-text-main);
  margin-bottom: 0.4rem;
}

.recent-empty-text {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  margin-bottom: 1.25rem;
}

.recent-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.25rem;
}

.recent-card {
  background-color: var(--color-bg-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  transition: border-color 0.15s ease;
}

.recent-card:hover {
  border-color: var(--color-border-hover);
}

.recent-card-top {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.recent-avatar {
  width: 46px;
  height: 46px;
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

.recent-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.recent-identity {
  min-width: 0;
  flex: 1;
}

.recent-name {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--color-text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recent-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin-top: 0.15rem;
}

.recent-grade {
  color: #38bdf8;
  font-weight: 600;
}

.recent-spec {
  font-size: 0.84rem;
  color: var(--color-text-muted);
  background-color: var(--color-bg-base);
  border-radius: 6px;
  padding: 0.4rem 0.65rem;
}

.recent-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}

.recent-stat {
  background-color: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 0.4rem 0.3rem;
  text-align: center;
}

.stat-label {
  display: block;
  font-size: 0.68rem;
  color: var(--color-text-subtle);
  font-weight: 600;
}

.stat-val {
  display: block;
  font-size: 1.02rem;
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

.recent-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: auto;
  padding-top: 0.75rem;
  border-top: 1px solid var(--color-border);
}

.recent-date {
  font-size: 0.75rem;
  color: var(--color-text-subtle);
}

.btn-open-recent {
  background-color: var(--color-accent);
  color: #ffffff;
  border: none;
  border-radius: 6px;
  padding: 0.45rem 0.9rem;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-open-recent:hover {
  background-color: var(--color-accent-hover);
}

/* Footer */
.home-footer {
  text-align: center;
  padding-top: 2rem;
  border-top: 1px solid var(--color-border);
}

.footer-copy {
  font-size: 0.825rem;
  color: var(--color-text-subtle);
}

@media (max-width: 900px) {
  .hero-section {
    grid-template-columns: 1fr;
    gap: 2.5rem;
  }
}
</style>
