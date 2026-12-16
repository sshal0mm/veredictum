<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ClashItem } from '../../server/utils/types';
import { compactUsd, fmtCents, useVeredictum, verdictSummary } from '../composables/useVeredictum';
import ProbChart, { type ProbSeries } from './ProbChart.vue';
import SocialLogo from './SocialLogo.vue';
import VenueLogo from './VenueLogo.vue';

const props = defineProps<{ items: ClashItem[] }>();
const { seedClash } = useVeredictum();

const SLIDE_MS = 7500;
const idx = ref(0);
const paused = ref(false);
const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const current = computed(() => props.items[idx.value % Math.max(1, props.items.length)] ?? null);
const prevItem = computed(() => props.items[(idx.value - 1 + props.items.length) % Math.max(1, props.items.length)] ?? null);
const nextItem = computed(() => props.items[(idx.value + 1) % Math.max(1, props.items.length)] ?? null);

const primaryVenue = computed(() => (current.value ? current.value.polymarket ?? current.value.kalshi : null));
const verdict = computed(() => (current.value ? verdictSummary(current.value.verdict) : null));

const series = computed<ProbSeries[]>(() => {
  const c = current.value;
  if (!c || !c.history.length) return [];
  return [
    {
      id: `hero-${c.id}`,
      label: c.supportsThesis ? 'Market odds' : 'Odds thesis holds',
      color: c.verdict === 'big_clash' ? '#fb7185' : '#53e67f',
      points: c.history,
    },
  ];
});

const plainVerdict = computed(() => {
  const c = current.value;
  if (!c) return '';
  const dir = c.thesis.side === 'short' ? 'bearish' : 'bullish';
  if (c.verdict === 'aligned') {
    return `${c.traderConsensusPct}% of tracked traders are ${dir}, and real money mostly agrees at ${c.premiseOddsPct}%.`;
  }
  return `${c.traderConsensusPct}% of tracked traders are ${dir}, while real money only gives it ${c.premiseOddsPct}%.`;
});

let timer: ReturnType<typeof setTimeout> | null = null;
function schedule() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (paused.value || reduceMotion || props.items.length < 2) return;
  timer = setTimeout(() => {
    if (!document.hidden) idx.value = (idx.value + 1) % props.items.length;
    schedule();
  }, SLIDE_MS);
}
function go(i: number) {
  if (!props.items.length) return;
  idx.value = (i + props.items.length) % props.items.length;
  schedule();
}
watch([paused, () => props.items.length], schedule);
onMounted(schedule);
onBeforeUnmount(() => timer && clearTimeout(timer));

function openClash(c: ClashItem, side?: 'yes' | 'no') {
  seedClash(c);
  const qs = side ? `?tab=bet&side=${side}` : '';
  void navigateTo(`/clash/${c.id}${qs}`);
}
</script>

<template>
  <div
    v-if="current"
    class="hero"
    @mouseenter="paused = true"
    @mouseleave="paused = false"
    @focusin="paused = true"
    @focusout="paused = false"
  >
    <Transition name="hero-swap" mode="out-in">
      <article :key="current.id" class="hero-slide">
        <header class="hero-head" @click="openClash(current)">
          <img
            v-if="primaryVenue?.imageUrl"
            :src="primaryVenue.imageUrl"
            alt=""
            class="hero-img"
            loading="lazy"
          />
          <span v-else class="hero-img hero-monogram mono">{{ current.asset.ticker.slice(0, 4) }}</span>
          <div class="hero-head-copy">
            <span class="hero-meta">
              <strong class="hero-ticker">{{ current.asset.ticker }}</strong>
              <span :class="current.thesis.side === 'short' ? 'text-no' : 'text-yes'">
                {{ current.thesis.side === 'short' ? 'Short' : 'Long' }}
              </span>
              <span class="hero-social-grp">· {{ current.thesis.backerCount }} <SocialLogo platform="x" :size="11" /> <SocialLogo platform="telegram" :size="12" /> traders</span>
              <span v-if="primaryVenue">· <VenueLogo :venue="primaryVenue.venue" :size="13" with-name /></span>
              <span v-if="verdict" :class="verdict.toneClass">· {{ verdict.label }}</span>
            </span>
            <h2 class="hero-title">{{ current.thesis.title }}</h2>
          </div>
        </header>

        <div class="hero-body">
          <div class="hero-left">
            <ul class="hero-outcomes">
              <li class="hero-stat-row">
                <span class="hero-stat-label"><SocialLogo platform="x" :size="12" /> <SocialLogo platform="telegram" :size="13" /> traders {{ current.thesis.side === 'short' ? 'bearish' : 'bullish' }}</span>
                <strong class="mono hero-pct">{{ current.traderConsensusPct }}%</strong>
              </li>
              <li class="hero-stat-row">
                <span class="hero-stat-label">{{ current.supportsThesis ? 'Real-money odds' : 'Real-money odds it holds' }}</span>
                <strong class="mono hero-pct" :class="verdict?.toneClass">{{ current.premiseOddsPct }}%</strong>
              </li>
            </ul>

            <p v-if="plainVerdict" class="hero-plain">{{ plainVerdict }}</p>

            <p v-if="primaryVenue" class="hero-q" :title="primaryVenue.question">
              <span v-if="!current.supportsThesis" class="hero-inv">Breaks if: </span>{{ primaryVenue.question }}
            </p>

            <p v-if="current.thesis.wrongIf" class="hero-wrong">
              <strong>Wrong if:</strong> {{ current.thesis.wrongIf }}
            </p>

            <div v-if="primaryVenue" class="hero-btns">
              <button type="button" class="hb yes" @click="openClash(current, 'yes')">
                Yes {{ fmtCents(primaryVenue.yesCents) }}
              </button>
              <button type="button" class="hb no" @click="openClash(current, 'no')">
                No {{ fmtCents(primaryVenue.noCents) }}
              </button>
            </div>
          </div>

          <div class="hero-chart">
            <ProbChart :series="series" :height="220" />
          </div>
        </div>
      </article>
    </Transition>

    <footer class="hero-foot">
      <span class="mono">
        {{ compactUsd(current.combinedLiquidityUsd || current.combinedVolume24hUsd) }} liquidity ·
        <span :class="verdict?.toneClass">{{ current.clashGap }}% gap</span>
      </span>

      <div class="pager" role="tablist" aria-label="Featured clashes">
        <button
          v-for="(c, i) in items"
          :key="c.id"
          type="button"
          role="tab"
          class="pager-dot"
          :class="{ on: i === idx % items.length, paused }"
          :aria-selected="i === idx % items.length"
          :aria-label="c.thesis.title"
          :style="{ '--slide': `${SLIDE_MS}ms` }"
          @click="go(i)"
        >
          <i />
        </button>
      </div>

      <div v-if="items.length > 1" class="hero-nav">
        <button type="button" class="hero-step" :title="prevItem?.thesis.title" @click="go(idx - 1)">
          <ChevronLeft :size="14" />
          <span>{{ prevItem?.asset.ticker }}</span>
        </button>
        <button type="button" class="hero-step" :title="nextItem?.thesis.title" @click="go(idx + 1)">
          <span>{{ nextItem?.asset.ticker }}</span>
          <ChevronRight :size="14" />
        </button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  border-radius: 22px;
  padding: 22px 22px 16px;
  background:
    radial-gradient(90% 120% at 100% 0%, rgb(124 58 237 / 0.18), transparent 60%),
    radial-gradient(60% 80% at 0% 100%, rgb(124 58 237 / 0.07), transparent 70%),
    linear-gradient(to bottom right, rgb(255 255 255 / 0.055) 0%, transparent 55%),
    #0a0a0a;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 340px;
}
.hero-slide {
  display: flex;
  flex-direction: column;
  gap: 18px;
  flex: 1;
}
.hero-head {
  display: flex;
  gap: 14px;
  align-items: center;
  cursor: pointer;
}
.hero-img {
  width: 54px;
  height: 54px;
  border-radius: 14px;
  object-fit: cover;
  flex-shrink: 0;
}
.hero-monogram {
  display: grid;
  place-items: center;
  background: var(--vd-brand-tint);
  color: var(--vd-brand-text);
  font-size: 13px;
  font-weight: 700;
}
.hero-head-copy {
  min-width: 0;
}
.hero-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--vd-text-muted);
}
.hero-ticker {
  color: var(--vd-text);
}
.hero-title {
  margin: 4px 0 0;
  font-size: 23px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.22;
}
.hero-head:hover .hero-title {
  color: var(--vd-brand-text);
}
.hero-body {
  display: grid;
  grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.14fr);
  gap: 24px;
  align-items: center;
}
.hero-left {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.hero-outcomes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hero-stat-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.hero-stat-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  font-weight: 500;
  color: var(--vd-text);
}
.hero-social-grp {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.hero-pct {
  font-size: 18px;
  font-weight: 700;
}
.hero-plain {
  margin: 0;
  font-size: 13px;
  color: var(--vd-text-muted);
  line-height: 1.4;
}
.hero-inv {
  color: var(--vd-text);
  font-weight: 700;
}
.hero-q {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--vd-brand-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hero-wrong {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--vd-text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.hero-wrong strong {
  color: var(--vd-text);
  font-weight: 600;
}
.hero-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 2px;
}
.hb {
  height: 36px;
  border: 0;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  transition: background-color 120ms ease, transform 80ms ease;
}
.hb.yes {
  background: rgb(34 197 94 / 0.12);
  color: #4ade80;
}
.hb.no {
  background: rgb(239 68 68 / 0.12);
  color: #f87171;
}
.hb.yes:hover {
  background: #16a34a;
  color: #fff;
}
.hb.no:hover {
  background: #dc2626;
  color: #fff;
}
.hero-chart {
  min-width: 0;
}
.hero-foot {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--vd-text-subtle);
}
.pager {
  display: flex;
  gap: 6px;
  margin: 0 auto;
}
.pager-dot {
  width: 18px;
  height: 4px;
  border-radius: 2px;
  border: 0;
  padding: 0;
  background: rgb(255 255 255 / 0.14);
  overflow: hidden;
  transition: width 200ms ease;
}
.pager-dot.on {
  width: 36px;
}
.pager-dot i {
  display: block;
  height: 100%;
  width: 0;
  background: #a78bfa;
}
.pager-dot.on i {
  animation: fill var(--slide) linear forwards;
}
.pager-dot.on.paused i {
  animation-play-state: paused;
}
@keyframes fill {
  to {
    width: 100%;
  }
}
.hero-nav {
  display: flex;
  gap: 6px;
  min-width: 0;
}
.hero-step {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.05);
  color: var(--vd-text-muted);
  font-size: 12px;
  font-weight: 600;
}
.hero-step:hover {
  color: var(--vd-text);
  background: rgb(139 92 246 / 0.16);
}
.hero-swap-enter-active,
.hero-swap-leave-active {
  transition: opacity 240ms ease, transform 240ms ease;
}
.hero-swap-enter-from {
  opacity: 0;
  transform: translateX(12px);
}
.hero-swap-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}
@media (max-width: 820px) {
  .hero-body {
    grid-template-columns: minmax(0, 1fr);
  }
  .hero-chart {
    order: -1;
  }
}
@media (max-width: 560px) {
  .hero {
    padding: 16px;
  }
  .hero-title {
    font-size: 19px;
  }
  .hero-nav {
    display: none;
  }
}
</style>
