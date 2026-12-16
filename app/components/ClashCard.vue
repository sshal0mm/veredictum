<script setup lang="ts">
import { computed } from 'vue';
import type { ClashItem } from '../../server/utils/types';
import { compactUsd, fmtCents, useVeredictum, verdictSummary } from '../composables/useVeredictum';
import SocialLogo from './SocialLogo.vue';
import VenueLogo from './VenueLogo.vue';

const props = defineProps<{ clash: ClashItem }>();
const { seedClash } = useVeredictum();

const primaryVenue = computed(() => props.clash.polymarket ?? props.clash.kalshi);
const verdict = computed(() => verdictSummary(props.clash.verdict));

function open(side?: 'yes' | 'no') {
  seedClash(props.clash);
  const qs = side ? `?tab=bet&side=${side}` : '';
  void navigateTo(`/clash/${props.clash.id}${qs}`);
}
</script>

<template>
  <article class="mk" tabindex="0" @click="open()" @keydown.enter.self="open()">
    <header class="mk-head">
      <img
        v-if="primaryVenue?.imageUrl"
        :src="primaryVenue.imageUrl"
        alt=""
        class="mk-img"
        loading="lazy"
        decoding="async"
      />
      <span v-else class="mk-img mk-monogram mono">{{ clash.asset.ticker.slice(0, 4) }}</span>
      <h3 class="mk-title" :title="clash.thesis.title">{{ clash.thesis.title }}</h3>
    </header>

    <div class="mk-big">
      <strong v-tick="clash.premiseOddsPct" class="mono">{{ clash.premiseOddsPct }}<small>%</small></strong>
      <span class="mk-odds-lbl">{{ clash.supportsThesis ? 'market odds' : 'odds it holds' }}</span>
      <span class="mk-vs mono" :class="verdict.toneClass">
        vs {{ clash.traderConsensusPct }}% <SocialLogo platform="x" :size="10" /><SocialLogo platform="telegram" :size="11" />
      </span>
    </div>

    <p v-if="primaryVenue" class="mk-sub" :title="primaryVenue.question">
      <span v-if="!clash.supportsThesis" class="mk-inv">Breaks if:</span>{{ primaryVenue.question }}
    </p>

    <div v-if="primaryVenue" class="mk-actions">
      <button type="button" class="mk-btn yes" @click.stop="open('yes')">
        Yes <span class="mono">{{ fmtCents(primaryVenue.yesCents) }}</span>
      </button>
      <button type="button" class="mk-btn no" @click.stop="open('no')">
        No <span class="mono">{{ fmtCents(primaryVenue.noCents) }}</span>
      </button>
    </div>

    <footer class="mk-foot">
      <span class="mono mk-foot-meta">{{ compactUsd(clash.combinedLiquidityUsd || clash.combinedVolume24hUsd) }}</span>
      <span class="mk-dot">·</span>
      <span class="mk-foot-meta">{{ clash.thesis.backerCount }} traders</span>
      <span class="mk-venue">
        <VenueLogo v-if="clash.polymarket" venue="polymarket" :size="14" :with-name="!clash.kalshi" />
        <VenueLogo v-if="clash.kalshi" venue="kalshi" :size="14" :with-name="!clash.polymarket" />
      </span>
    </footer>
  </article>
</template>

<style scoped>
.mk {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 18px;
  background: var(--vd-surface);
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 160ms ease;
  min-height: 198px;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}
.mk:hover {
  background: var(--vd-surface-hover);
  box-shadow:
    inset 0 0 0 1px var(--vd-edge-strong),
    0 12px 32px -12px rgb(124 58 237 / 0.55);
  transform: translateY(-2px);
}
.mk:active {
  transform: scale(0.99);
}
.mk:focus-visible {
  outline: 2px solid var(--vd-brand-text);
  outline-offset: 2px;
}
.mk-head {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 40px;
}
.mk-img {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  object-fit: cover;
  flex-shrink: 0;
}
.mk-monogram {
  display: grid;
  place-items: center;
  background: var(--vd-brand-tint);
  color: var(--vd-brand-text);
  font-size: 11px;
  font-weight: 700;
}
.mk-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.01em;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.mk-big {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-top: auto;
}
.mk-big strong {
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1;
}
.mk-big small {
  font-size: 18px;
  margin-left: 1px;
}
.mk-odds-lbl {
  color: var(--vd-text-muted);
  font-size: 13px;
}
.mk-vs {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 600;
}
.mk-sub {
  margin: 0;
  font-size: 12.5px;
  color: var(--vd-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mk-inv {
  color: var(--vd-text);
  font-weight: 600;
  margin-right: 4px;
}
.mk-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.mk-btn {
  height: 38px;
  border: 0;
  border-radius: 12px;
  font-weight: 600;
  font-size: 14px;
  transition: background-color 120ms ease, transform 80ms ease;
}
.mk-btn span {
  opacity: 0.85;
  margin-left: 4px;
}
.mk-btn.yes {
  background: rgb(34 197 94 / 0.12);
  color: #4ade80;
}
.mk-btn.no {
  background: rgb(239 68 68 / 0.12);
  color: #f87171;
}
.mk-btn.yes:hover {
  background: #16a34a;
  color: #fff;
}
.mk-btn.no:hover {
  background: #dc2626;
  color: #fff;
}
.mk-foot {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: #a78bfa;
  white-space: nowrap;
}
.mk-foot-meta {
  overflow: hidden;
  text-overflow: ellipsis;
}
.mk-dot {
  opacity: 0.6;
}
.mk-venue {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
