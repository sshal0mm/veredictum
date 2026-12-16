<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';
import ClashCard from '../components/ClashCard.vue';
import HeroClash from '../components/HeroClash.vue';
import SocialLogo from '../components/SocialLogo.vue';
import VenueLogo from '../components/VenueLogo.vue';
import VeredictumPipelineCard from '../components/VeredictumPipelineCard.vue';
import MIcon from '../components/ui/MIcon.vue';
import UiSkeleton from '../components/ui/UiSkeleton.vue';
import UiStateBlock from '../components/ui/UiStateBlock.vue';
import { useVeredictum } from '../composables/useVeredictum';
import type { CategoryFilter } from '../../server/utils/types';

const {
  board,
  loading,
  loadErr,
  activeCategory,
  filteredClashes,
  fetchBoard,
} = useVeredictum();

onMounted(() => {
  if (!board.value) void fetchBoard();
});

const PAGE_SIZE = 12;
const cap = ref(PAGE_SIZE);
watch(activeCategory, () => (cap.value = PAGE_SIZE));

const onTrending = computed(() => activeCategory.value === 'trending');

const bigClashesRow = computed(() =>
  (board.value?.clashes || []).filter((c) => c.verdict === 'big_clash').slice(0, 4),
);
const cryptoRow = computed(() =>
  (board.value?.clashes || []).filter((c) => c.asset.assetClass === 'crypto').slice(0, 4),
);
const stocksRow = computed(() =>
  (board.value?.clashes || []).filter((c) => c.asset.assetClass === 'equities' && c.thesis.category !== 'Macro').slice(0, 4),
);
const macroRow = computed(() =>
  (board.value?.clashes || [])
    .filter((c) => c.thesis.category === 'Macro' || c.asset.assetClass === 'commodities' || c.asset.ticker === 'SP500')
    .slice(0, 4),
);

const SECTION_TITLES: Record<CategoryFilter, string> = {
  trending: 'All Clashes',
  big_clash: 'Big Clashes',
  crypto: 'Crypto Clashes',
  stocks: 'Stocks & AI',
  macro: 'Macro Theses',
  commodities: 'Commodities & FX',
  all: 'All Active Theses',
};

const visibleList = computed(() =>
  onTrending.value ? filteredClashes.value.slice(0, cap.value) : filteredClashes.value,
);
const canShowMore = computed(() => onTrending.value && filteredClashes.value.length > cap.value);

function viewAll(cat: CategoryFilter) {
  activeCategory.value = cat;
  if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
}
</script>

<template>
  <div class="pred-home">
    <section v-if="onTrending && board?.hero.length" class="hero-wrap">
      <HeroClash :items="board.hero" />
      <VeredictumPipelineCard :summary="board.summary" :updated-at="board.updatedAt" class="hero-side" />
    </section>

    <div v-else-if="loading && !board" class="hero-wrap">
      <UiSkeleton width="100%" height="340px" radius="22px" />
      <UiSkeleton width="100%" height="340px" radius="22px" class="hero-side" />
    </div>

    <UiStateBlock
      v-if="loadErr && !board"
      kind="error"
      title="Feeds Didn't Load"
      :description="loadErr"
      @retry="fetchBoard(true)"
    />

    <template v-else-if="board">
      <template v-if="onTrending">
        <section v-if="bigClashesRow.length" class="row-sec">
          <header class="row-head">
            <h2><MIcon name="local_fire_department" :size="22" /> Biggest Clashes</h2>
            <button type="button" class="view-all" @click="viewAll('big_clash')">
              View All <ChevronRight :size="14" />
            </button>
          </header>
          <div class="grid">
            <ClashCard v-for="c in bigClashesRow" :key="c.id" :clash="c" />
          </div>
        </section>

        <section v-if="cryptoRow.length" class="row-sec">
          <header class="row-head">
            <h2><MIcon name="bolt" :size="20" /> Crypto</h2>
            <button type="button" class="view-all" @click="viewAll('crypto')">
              View All <ChevronRight :size="14" />
            </button>
          </header>
          <div class="grid">
            <ClashCard v-for="c in cryptoRow" :key="c.id" :clash="c" />
          </div>
        </section>

        <section v-if="stocksRow.length" class="row-sec">
          <header class="row-head">
            <h2><MIcon name="trending_up" :size="20" /> Stocks &amp; AI</h2>
            <button type="button" class="view-all" @click="viewAll('stocks')">
              View All <ChevronRight :size="14" />
            </button>
          </header>
          <div class="grid">
            <ClashCard v-for="c in stocksRow" :key="c.id" :clash="c" />
          </div>
        </section>

        <section v-if="macroRow.length" class="row-sec">
          <header class="row-head">
            <h2><MIcon name="gavel" :size="20" /> Macro &amp; Commodities</h2>
            <button type="button" class="view-all" @click="viewAll('macro')">
              View All <ChevronRight :size="14" />
            </button>
          </header>
          <div class="grid">
            <ClashCard v-for="c in macroRow" :key="c.id" :clash="c" />
          </div>
        </section>

        <section class="row-sec why">
          <div class="why-cards">
            <article class="why-card">
              <MIcon name="verified_user" :size="22" />
              <h3>Real Money Over Hype</h3>
              <p>
                Every <SocialLogo platform="x" :size="12" /> <SocialLogo platform="telegram" :size="13" /> trade call is checked against live
                <VenueLogo venue="polymarket" :size="13" with-name /> and <VenueLogo venue="kalshi" :size="13" with-name /> odds.
              </p>
            </article>
            <article class="why-card">
              <MIcon name="query_stats" :size="22" />
              <h3>Receipts, Not Screenshots</h3>
              <p>Open any thesis to inspect the exact traders, 30-day win rates, and original source posts.</p>
            </article>
            <article class="why-card">
              <MIcon name="shield" :size="22" />
              <h3>Built-In Trade Protection</h3>
              <p>Size a simple hedge in seconds with no time decay and no margin calls.</p>
            </article>
          </div>
        </section>
      </template>

      <div class="sec-head">
        <h1>{{ SECTION_TITLES[activeCategory] }}</h1>
        <span class="live-state" aria-live="polite">
          <i />Live quotes
        </span>
      </div>

      <div v-if="visibleList.length" class="grid">
        <ClashCard v-for="c in visibleList" :key="c.id" :clash="c" />
      </div>
      <UiStateBlock
        v-else
        kind="empty"
        title="No matched clashes in this category"
        description="Switch back to Trending or press / to search any ticker."
      />

      <div v-if="canShowMore" class="more-state">
        <button type="button" class="more-btn" @click="cap += PAGE_SIZE">Show More Clashes</button>
      </div>

      <section v-if="activeCategory === 'all' && board.unmatched.length" class="row-sec">
        <header class="row-head">
          <h2><MIcon name="query_stats" :size="20" /> Unmatched Centaur Theses</h2>
          <span class="text-xs text-dim">{{ board.unmatched.length }} active without a direct event contract</span>
        </header>
        <div class="grid">
          <article v-for="u in board.unmatched.slice(0, 16)" :key="u.id" class="unmatched-card">
            <div class="u-meta">
              <strong class="mono">{{ u.asset.ticker }}</strong>
              <span :class="u.side === 'short' ? 'text-no' : 'text-yes'">{{ u.side === 'short' ? 'Short' : 'Long' }}</span>
              <span class="u-b text-dim">{{ u.backerCount }} traders</span>
            </div>
            <h3 class="u-title">{{ u.title }}</h3>
            <p v-if="u.wrongIf" class="u-wrong text-muted">Wrong if: {{ u.wrongIf }}</p>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.pred-home {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-top: 8px;
  min-width: 0;
}
.hero-wrap {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 20px;
  align-items: stretch;
  min-width: 0;
}
.sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 8px;
}
.sec-head h1 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.live-state {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--vd-text-subtle);
}
.live-state i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 0 3px rgb(34 197 94 / 0.15);
  animation: blip 2s ease-in-out infinite;
}
@keyframes blip {
  50% {
    box-shadow: 0 0 0 6px rgb(34 197 94 / 0.04);
  }
}
.grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  min-width: 0;
}
.grid > * {
  min-width: 0;
}
.row-sec {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 10px;
  min-width: 0;
}
.row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}
.row-head h2 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 21px;
  font-weight: 700;
  min-width: 0;
}
.row-head h2 .m-icon {
  color: #a78bfa;
}
.view-all {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 34px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: var(--vd-brand);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
}
.view-all:hover {
  background: var(--vd-brand-hover);
}
.why-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.why-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 22px;
  border-radius: 20px;
  background: var(--vd-surface);
}
.why-card .m-icon {
  color: #a78bfa;
}
.why-card h3 {
  margin: 4px 0 0;
  font-size: 17px;
}
.why-card p {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--vd-text-muted);
}
.more-state {
  display: flex;
  justify-content: center;
  padding: 12px 0 4px;
}
.more-btn {
  border: 0;
  border-radius: 999px;
  height: 36px;
  padding: 0 18px;
  background: var(--vd-brand);
  color: #fff;
  font-weight: 600;
  font-size: 13.5px;
}
.more-btn:hover {
  background: var(--vd-brand-hover);
}
.unmatched-card {
  padding: 16px;
  border-radius: 18px;
  background: var(--vd-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.u-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.u-b {
  margin-left: auto;
}
.u-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.35;
}
.u-wrong {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
}
@media (max-width: 1100px) {
  .grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .hero-wrap {
    grid-template-columns: minmax(0, 1fr);
  }
  .hero-side {
    display: none;
  }
}
@media (max-width: 820px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .why-cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 560px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
