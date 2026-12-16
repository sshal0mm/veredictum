<script setup lang="ts">
import { RefreshCw, Search } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import type { CategoryFilter } from '../../server/utils/types';
import { useVeredictum } from '../composables/useVeredictum';
import MIcon from './ui/MIcon.vue';
import VeredictumWordmark from './VeredictumWordmark.vue';

const route = useRoute();
const { loading, activeCategory, searchOpen, categoryCounts, fetchBoard } = useVeredictum();

const onHome = computed(() => route.path === '/');

const SECTION_TABS: Array<{ key: CategoryFilter; label: string; icon: string; live?: boolean }> = [
  { key: 'trending', label: 'Trending', icon: 'local_fire_department' },
  { key: 'big_clash', label: 'Big Clashes', icon: '', live: true },
];

const CATEGORY_TABS: Array<{ key: CategoryFilter; label: string }> = [
  { key: 'crypto', label: 'Crypto' },
  { key: 'stocks', label: 'Stocks' },
  { key: 'macro', label: 'Macro' },
  { key: 'commodities', label: 'Commodities' },
  { key: 'all', label: 'All Theses' },
];

function pick(cat: CategoryFilter) {
  activeCategory.value = cat;
  if (!onHome.value) {
    void navigateTo('/');
  } else if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
</script>

<template>
  <header class="top-nav">
    <div class="nav-row container">
      <NuxtLink to="/" class="brand" aria-label="Veredictum home" @click="activeCategory = 'trending'">
        <VeredictumWordmark :height="30" />
      </NuxtLink>

      <nav class="nav-links" aria-label="Primary">
        <button
          type="button"
          class="nav-link"
          :class="{ active: onHome && activeCategory !== 'all' }"
          @click="pick('trending')"
        >
          Clashes
        </button>
        <button
          type="button"
          class="nav-link"
          :class="{ active: onHome && activeCategory === 'all' }"
          @click="pick('all')"
        >
          All Theses
        </button>
      </nav>

      <button type="button" class="nav-search" aria-label="Search tickers or theses" @click="searchOpen = true">
        <Search :size="16" />
        <span class="nav-search-text">Search tickers, theses, odds</span>
        <kbd>/</kbd>
      </button>

      <div class="nav-right">
        <button
          type="button"
          class="refresh-btn"
          :disabled="loading"
          aria-label="Refresh live data"
          title="Refresh live Centaur, Polymarket, and Kalshi feeds"
          @click="fetchBoard(true)"
        >
          <RefreshCw :size="15" :class="{ 'vd-spin': loading }" />
          <span class="refresh-txt">Refresh</span>
        </button>
      </div>
    </div>

    <div v-if="onHome" class="sub-row container">
      <nav class="cats" aria-label="Categories">
        <button
          v-for="t in SECTION_TABS"
          :key="t.key"
          type="button"
          :class="{ active: activeCategory === t.key, live: t.live }"
          @click="pick(t.key)"
        >
          <i v-if="t.live" class="pulse" />
          <MIcon v-else :name="t.icon" :size="18" :fill="activeCategory === t.key" />
          <span>{{ t.label }}</span>
          <span v-if="t.live && categoryCounts.big_clash" class="count">{{ categoryCounts.big_clash }}</span>
        </button>
        <span class="sep" aria-hidden="true" />
        <button
          v-for="c in CATEGORY_TABS"
          :key="c.key"
          type="button"
          :class="{ active: activeCategory === c.key }"
          @click="pick(c.key)"
        >
          {{ c.label }}
        </button>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.top-nav {
  position: sticky;
  top: 0;
  z-index: 40;
  background: rgb(0 0 0 / 0.72);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}
.container {
  max-width: var(--vd-page-max);
  margin: 0 auto;
  padding: 0 var(--vd-page-pad);
}
.nav-row {
  height: 64px;
  display: flex;
  align-items: center;
  gap: 28px;
}
.brand {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}
.nav-links {
  display: flex;
  gap: 22px;
}
.nav-link {
  border: 0;
  background: none;
  padding: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--vd-text-muted);
  transition: color 120ms ease;
}
.nav-link:hover,
.nav-link.active {
  background: none;
  color: var(--vd-text);
}
.nav-search {
  flex: 1;
  min-width: 0;
  max-width: 440px;
  height: 40px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  border: 0;
  border-radius: 12px;
  background: rgb(255 255 255 / 0.05);
  color: var(--vd-text-subtle);
  cursor: text;
  overflow: hidden;
  transition: background-color 120ms ease;
}
.nav-search:hover {
  background: rgb(139 92 246 / 0.09);
}
.nav-search-text {
  flex: 1;
  text-align: left;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nav-search kbd {
  font-family: var(--vd-font-mono);
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgb(255 255 255 / 0.06);
}
.nav-right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
}
.refresh-btn {
  height: 38px;
  padding: 0 14px;
  border: 0;
  border-radius: 12px;
  background: rgb(255 255 255 / 0.05);
  color: var(--vd-text-muted);
  font-size: 14px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.refresh-btn:hover:not(:disabled) {
  background: rgb(139 92 246 / 0.14);
  color: var(--vd-text);
}
.sub-row {
  position: relative;
}
.sub-row::after {
  content: '';
  position: absolute;
  left: var(--vd-page-pad);
  right: var(--vd-page-pad);
  bottom: 0;
  height: 1px;
  background: rgb(255 255 255 / 0.06);
}
.cats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  height: 48px;
  overflow-x: auto;
  scrollbar-width: none;
}
.cats::-webkit-scrollbar {
  display: none;
}
.cats button {
  position: relative;
  height: 100%;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: none;
  color: var(--vd-text-muted);
  font-size: 15px;
  font-weight: 500;
  white-space: nowrap;
}
.cats button:hover:not(:disabled) {
  background: none;
  color: var(--vd-text);
}
.cats button.active {
  color: var(--vd-text);
  font-weight: 700;
}
.cats button.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  border-radius: 2px;
  background: #a78bfa;
  z-index: 1;
}
.cats .live .pulse {
  position: relative;
  width: 8px;
  height: 8px;
  margin: 0 3px;
  border-radius: 50%;
  background: #fb7185;
}
.cats .live .pulse::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: #fb7185;
  animation: live-ping 1.6s ease-out infinite;
}
@keyframes live-ping {
  0% {
    transform: scale(1);
    opacity: 0.7;
  }
  100% {
    transform: scale(2.6);
    opacity: 0;
  }
}
.cats .m-icon {
  color: var(--vd-text-subtle);
}
.cats button.active .m-icon {
  color: #a78bfa;
}
.cats .count {
  font-size: 11px;
  color: var(--vd-text-subtle);
  font-variant-numeric: tabular-nums;
}
.cats .sep {
  width: 1px;
  height: 14px;
  background: rgb(255 255 255 / 0.12);
  flex-shrink: 0;
}
@media (max-width: 900px) {
  .nav-links {
    display: none;
  }
  .nav-row {
    gap: 14px;
  }
}
@media (max-width: 720px) {
  .nav-row {
    height: 56px;
    gap: 10px;
  }
  .brand :deep(.vd-wordmark) {
    font-size: 22px !important;
  }
  .nav-search {
    max-width: none;
    height: 36px;
    padding: 0 10px;
    gap: 7px;
  }
  .nav-search-text {
    font-size: 13px;
  }
  .nav-search kbd,
  .refresh-txt {
    display: none;
  }
  .refresh-btn {
    height: 36px;
    padding: 0 10px;
    flex-shrink: 0;
  }
}
</style>
