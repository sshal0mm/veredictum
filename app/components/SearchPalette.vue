<script setup lang="ts">
import { CornerDownLeft, Search, X } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ClashItem, UnmatchedThesisItem } from '../../server/utils/types';
import { useVeredictum, verdictSummary } from '../composables/useVeredictum';
import SocialLogo from './SocialLogo.vue';

const { searchOpen, board, seedClash } = useVeredictum();

const query = ref('');
const loading = ref(false);
const clashes = ref<ClashItem[]>([]);
const unmatched = ref<UnmatchedThesisItem[]>([]);
const active = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

let debounce: ReturnType<typeof setTimeout> | null = null;
let reqSeq = 0;

async function runSearch(q: string) {
  const seq = ++reqSeq;
  if (!q.trim()) {
    clashes.value = (board.value?.clashes || []).slice(0, 6);
    unmatched.value = [];
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const res = await $fetch<{ clashes: ClashItem[]; unmatched: UnmatchedThesisItem[] }>('/api/search', {
      query: { q: q.trim() },
    });
    if (seq !== reqSeq) return;
    clashes.value = res.clashes || [];
    unmatched.value = res.unmatched || [];
  } catch {
    if (seq !== reqSeq) return;
    clashes.value = [];
    unmatched.value = [];
  } finally {
    if (seq === reqSeq) loading.value = false;
  }
}

watch(query, (q) => {
  active.value = 0;
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => void runSearch(q), 220);
});

watch(searchOpen, async (open) => {
  if (!open) return;
  if (!query.value.trim()) {
    clashes.value = (board.value?.clashes || []).slice(0, 6);
    unmatched.value = [];
  }
  await nextTick();
  inputRef.value?.focus();
  inputRef.value?.select();
});

type Row =
  | { kind: 'clash'; key: string; item: ClashItem }
  | { kind: 'unmatched'; key: string; item: UnmatchedThesisItem };

const rows = computed<Row[]>(() => [
  ...clashes.value.map((item) => ({ kind: 'clash' as const, key: `c-${item.id}`, item })),
  ...unmatched.value.map((item) => ({ kind: 'unmatched' as const, key: `u-${item.id}`, item })),
]);

function choose(row: Row | undefined) {
  if (!row) return;
  searchOpen.value = false;
  if (row.kind === 'clash') {
    seedClash(row.item);
    void navigateTo(`/clash/${row.item.id}`);
  }
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    active.value = Math.min(rows.value.length - 1, active.value + 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    active.value = Math.max(0, active.value - 1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    choose(rows.value[active.value]);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    searchOpen.value = false;
  }
}

function onGlobalKey(e: KeyboardEvent) {
  if (searchOpen.value) return;
  const t = e.target as HTMLElement | null;
  const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  if (!typing && (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'))) {
    e.preventDefault();
    searchOpen.value = true;
  }
}

onMounted(() => window.addEventListener('keydown', onGlobalKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKey));
</script>

<template>
  <Teleport to="body">
    <div v-if="searchOpen" class="pal-backdrop" @mousedown.self="searchOpen = false">
      <div class="pal vd-card" role="dialog" aria-modal="true" aria-label="Search Veredictum">
        <div class="pal-input-row">
          <Search :size="17" class="text-dim" />
          <input
            ref="inputRef"
            v-model="query"
            type="text"
            class="pal-input"
            placeholder="Search any ticker (BTC, NVDA, SOL, GOLD) or thesis…"
            autocomplete="off"
            spellcheck="false"
            @keydown="onKey"
          />
          <button v-if="query" type="button" class="pal-clear" aria-label="Clear search" @click="query = ''; inputRef?.focus()">
            <X :size="14" />
          </button>
          <kbd class="pal-kbd">Esc</kbd>
        </div>

        <div class="pal-list">
          <div v-if="loading" class="pal-empty text-xs text-dim">Searching Centaur, Polymarket, and Kalshi…</div>

          <button
            v-for="(row, i) in rows"
            :key="row.key"
            type="button"
            class="pal-row"
            :data-active="i === active"
            @mousemove="active = i"
            @click="choose(row)"
          >
            <template v-if="row.kind === 'clash'">
              <span class="pal-ticker mono">{{ row.item.asset.ticker }}</span>
              <div class="pal-main">
                <div class="pal-title">{{ row.item.thesis.title }}</div>
                <div class="pal-sub text-xs text-muted">
                  {{ verdictSummary(row.item.verdict).label }} · <SocialLogo platform="x" :size="10" /> {{ row.item.traderConsensusPct }}% vs Odds {{ row.item.premiseOddsPct }}%
                </div>
              </div>
              <strong class="mono pal-pct" :class="verdictSummary(row.item.verdict).toneClass">
                {{ row.item.premiseOddsPct }}%
              </strong>
              <CornerDownLeft v-if="i === active" :size="13" class="text-purple" />
            </template>

            <template v-else>
              <span class="pal-ticker mono">{{ row.item.asset.ticker }}</span>
              <div class="pal-main">
                <div class="pal-title">{{ row.item.title }}</div>
                <div class="pal-sub text-xs text-dim">
                  Centaur: {{ row.item.backerCount }} backers · No liquid prediction market for this catalyst yet
                </div>
              </div>
            </template>
          </button>

          <div v-if="query.trim() && !loading && !rows.length" class="pal-empty text-xs text-dim">
            No Centaur theses found matching "{{ query }}". Try NVDA, BTC, META, GOOGL, SP500, or Gold.
          </div>
        </div>

        <footer class="pal-foot text-xs text-dim">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span class="pal-foot-right">Centaur + Polymarket + Kalshi</span>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.pal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 85;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 84px 16px 24px;
  background: rgb(5 5 8 / 0.72);
  backdrop-filter: blur(10px);
}
.pal {
  width: min(640px, 100%);
  border: 1px solid var(--vd-edge-strong);
  display: flex;
  flex-direction: column;
}
.pal-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--vd-divider);
}
.pal-input {
  border: 0;
  background: transparent;
  padding: 0;
  flex: 1;
  font-size: 15px;
}
.pal-input:focus {
  background: transparent;
}
.pal-clear {
  border: 0;
  background: transparent;
  padding: 4px;
}
.pal-kbd,
.pal-foot kbd {
  padding: 2px 6px;
  border-radius: 5px;
  border: 1px solid var(--vd-edge);
  background: rgb(255 255 255 / 0.05);
  font-family: var(--vd-font-mono);
  font-size: 11px;
  color: var(--vd-text-subtle);
}
.pal-list {
  max-height: 400px;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pal-row {
  width: 100%;
  border: 0;
  background: transparent;
  padding: 10px 12px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: left;
}
.pal-row[data-active='true'],
.pal-row:hover {
  background: var(--vd-hover-faint);
}
.pal-ticker {
  width: 48px;
  font-size: 12px;
  font-weight: 700;
  color: var(--vd-brand-text);
  flex-shrink: 0;
}
.pal-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.pal-title {
  font-size: 13.5px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pal-pct {
  font-size: 15px;
  flex-shrink: 0;
}
.pal-empty {
  padding: 22px 12px;
  text-align: center;
}
.pal-foot {
  padding: 9px 14px;
  border-top: 1px solid var(--vd-divider);
  display: flex;
  align-items: center;
  gap: 12px;
}
.pal-foot-right {
  margin-left: auto;
}
</style>
