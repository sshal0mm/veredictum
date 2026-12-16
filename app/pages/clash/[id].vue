<script setup lang="ts">
import { ArrowLeft, ExternalLink, Link2 } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import ProbChart, { type ProbSeries } from '../../components/ProbChart.vue';
import SocialLogo from '../../components/SocialLogo.vue';
import VenueLogo from '../../components/VenueLogo.vue';
import UiSkeleton from '../../components/ui/UiSkeleton.vue';
import UiStateBlock from '../../components/ui/UiStateBlock.vue';
import { useToast } from '../../composables/useToast';
import {
  agoLabel,
  compactUsd,
  depthLabel,
  fmtCents,
  useVeredictum,
  verdictSummary,
} from '../../composables/useVeredictum';
import { calculateProtection } from '../../../server/utils/hedge';
import type { ClashDetailResponse, ClashItem } from '../../../server/utils/types';

const route = useRoute();
const toast = useToast();
const { getSeededClash, loadDetail } = useVeredictum();

const thesisId = computed(() => Number(route.params.id));
const seeded = computed<ClashItem | null>(() =>
  Number.isInteger(thesisId.value) ? getSeededClash(thesisId.value) : null,
);

const detail = ref<ClashDetailResponse | null>(null);
const loading = ref(true);
const loadErr = ref<string | null>(null);

const ticketMode = ref<'bet' | 'protect'>(route.query.tab === 'protect' ? 'protect' : 'bet');
const betSide = ref<'yes' | 'no'>(route.query.side === 'no' ? 'no' : 'yes');
const stakeUsd = ref<number>(100);
const selectedVenue = ref<'polymarket' | 'kalshi'>('polymarket');
const positionUsd = ref(2000);
const expectedDropPct = ref(20);

async function fetchDetail() {
  if (!Number.isInteger(thesisId.value) || thesisId.value <= 0) {
    loadErr.value = 'Invalid thesis ID';
    loading.value = false;
    return;
  }
  loading.value = !seeded.value;
  loadErr.value = null;
  try {
    const res = await loadDetail(thesisId.value);
    detail.value = res;
    if (!res.clash.polymarket && res.clash.kalshi) selectedVenue.value = 'kalshi';
  } catch (err) {
    if (!seeded.value) {
      loadErr.value = err instanceof Error ? err.message : 'Unable to load thesis details';
    }
  } finally {
    loading.value = false;
  }
}

watch(thesisId, () => void fetchDetail(), { immediate: true });
onMounted(() => {
  if (seeded.value && !seeded.value.polymarket && seeded.value.kalshi) {
    selectedVenue.value = 'kalshi';
  }
});

const clash = computed<ClashItem | null>(() => detail.value?.clash ?? seeded.value);
const primaryVenue = computed(() => {
  const c = clash.value;
  if (!c) return null;
  if (selectedVenue.value === 'kalshi' && c.kalshi) return c.kalshi;
  return c.polymarket ?? c.kalshi;
});
const verdict = computed(() => (clash.value ? verdictSummary(clash.value.verdict) : null));
const depth = computed(() => (clash.value ? depthLabel(clash.value.depth) : null));

const chartSeries = computed<ProbSeries[]>(() => {
  const c = clash.value;
  if (!c || !c.history.length) return [];
  return [
    {
      id: `detail-${c.id}`,
      label: c.supportsThesis ? 'Market odds' : 'Odds thesis holds',
      color: c.verdict === 'big_clash' ? '#fb7185' : '#53e67f',
      points: c.history,
    },
  ];
});

const betQuote = computed(() => {
  const v = primaryVenue.value;
  if (!v) return null;
  const cents = betSide.value === 'yes' ? v.yesCents : v.noCents;
  const price = Math.max(0.01, cents / 100);
  const stake = Math.max(1, Number(stakeUsd.value || 0));
  const shares = Math.round(stake / price);
  const payout = Math.round(shares);
  const mult = Math.round((payout / stake) * 100) / 100;
  return { cents, stake, shares, payout, mult };
});

const hedge = computed(() => {
  const c = clash.value;
  const v = primaryVenue.value;
  if (!c || !v) return null;
  const sideCents = c.hedgeSide === 'yes' ? v.yesCents : v.noCents;
  return calculateProtection({
    positionUsd: positionUsd.value,
    expectedDropPct: expectedDropPct.value,
    hedgeSide: c.hedgeSide,
    hedgeSidePrice: sideCents / 100,
    liquidityUsd: v.liquidityUsd || v.volume24hUsd,
  });
});

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('') || '?';
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    toast.success('Link copied');
  } catch {
    /* ignore */
  }
}

useHead({
  title: () => (clash.value ? `${clash.value.premiseOddsPct}% · ${clash.value.asset.ticker} · Veredictum` : 'Clash · Veredictum'),
});
</script>

<template>
  <div class="detail-page">
    <NuxtLink to="/" class="back-link pm-link">
      <ArrowLeft :size="15" />
      <span>Clashes</span>
    </NuxtLink>

    <div v-if="loading && !clash" class="detail-grid">
      <div class="left-col">
        <div class="vd-card pad"><UiSkeleton width="65%" height="28px" /><UiSkeleton width="100%" height="270px" radius="12px" /></div>
        <div class="vd-card pad"><UiSkeleton v-for="i in 4" :key="i" width="100%" height="44px" /></div>
      </div>
      <div class="right-col"><div class="vd-card pad"><UiSkeleton width="100%" height="360px" radius="12px" /></div></div>
    </div>

    <div v-else-if="loadErr && !clash" class="vd-card">
      <UiStateBlock kind="error" title="Couldn't Load Clash" :description="loadErr" @retry="fetchDetail" />
    </div>

    <div v-else-if="clash" class="detail-grid">
      <div class="left-col">
        <!-- Header + chart -->
        <section class="vd-card pad hero">
          <header class="hero-head">
            <img
              v-if="primaryVenue?.imageUrl"
              :src="primaryVenue.imageUrl"
              alt=""
              class="hero-thumb"
            />
            <div v-else class="hero-thumb hero-thumb-fb mono">{{ clash.asset.ticker.slice(0, 4) }}</div>
            <div class="hero-copy">
              <div class="hero-meta text-xs text-muted">
                <strong class="meta-ticker">{{ clash.asset.ticker }}</strong>
                <span :class="clash.thesis.side === 'short' ? 'text-no' : 'text-yes'">
                  {{ clash.thesis.side === 'short' ? 'Short' : 'Long' }}
                </span>
                <span class="meta-social">· {{ clash.thesis.backerCount }} <SocialLogo platform="x" :size="11" /> <SocialLogo platform="telegram" :size="12" /> backers</span>
                <span v-if="primaryVenue">· <VenueLogo :venue="primaryVenue.venue" :size="13" with-name /></span>
                <span v-if="verdict" :class="verdict.toneClass">· {{ verdict.label }}</span>
              </div>
              <h1 class="hero-title">{{ clash.thesis.title }}</h1>
            </div>
            <button type="button" class="icon-btn" aria-label="Copy link" @click="copyLink">
              <Link2 :size="16" />
            </button>
          </header>

          <div class="binary-big">
            <strong class="mono">{{ clash.premiseOddsPct }}%</strong>
            <span class="text-dim">{{ clash.supportsThesis ? 'real-money odds' : 'real-money odds it holds' }}</span>
            <span class="mono text-sm meta-social" :class="verdict?.toneClass">
              vs {{ clash.traderConsensusPct }}% <SocialLogo platform="x" :size="12" /> <SocialLogo platform="telegram" :size="13" />
            </span>
          </div>
          <p class="hero-plain">
            {{ clash.traderConsensusPct }}% of tracked traders are {{ clash.thesis.side === 'short' ? 'bearish' : 'bullish' }}, while real money gives it {{ clash.premiseOddsPct }}%.
          </p>

          <ProbChart :series="chartSeries" :height="270">
            <template #footer-left>
              <span class="mono text-xs text-dim">
                {{ compactUsd(clash.combinedLiquidityUsd || clash.combinedVolume24hUsd) }} liquidity
                <template v-if="clash.avgWinRatePct !== null"> · {{ clash.avgWinRatePct }}% avg 30D win rate</template>
              </span>
            </template>
          </ProbChart>
        </section>

        <!-- Premise & Settlement Rules -->
        <section class="vd-card pad prose-card">
          <h2 class="card-title">Thesis &amp; Settlement Rules</h2>
          <p class="prose-stmt">{{ clash.thesis.statement }}</p>

          <dl class="rules-dl">
            <div v-if="clash.thesis.mustBeTrue" class="dl-row">
              <dt class="text-yes">Must be true</dt>
              <dd>{{ clash.thesis.mustBeTrue }}</dd>
            </div>
            <div v-if="clash.thesis.wrongIf" class="dl-row">
              <dt class="text-no">Wrong if</dt>
              <dd>{{ clash.thesis.wrongIf }}</dd>
            </div>
            <div v-if="detail?.counterpart" class="dl-row">
              <dt class="text-purple">Opposing thesis ({{ detail.counterpart.backerCount }} backers)</dt>
              <dd>
                <strong>{{ detail.counterpart.title }}</strong>
                <span v-if="detail.counterpart.mustBeTrue" class="text-muted"> — {{ detail.counterpart.mustBeTrue }}</span>
              </dd>
            </div>
            <div class="dl-row">
              <dt class="text-muted">What settles Yes</dt>
              <dd>{{ clash.resolutionSummary }}</dd>
            </div>
            <div class="dl-row">
              <dt class="text-dim">Heads up</dt>
              <dd class="text-dim">{{ clash.basisRiskNote }}</dd>
            </div>
          </dl>
        </section>

        <!-- Trader Receipts -->
        <section class="vd-card pad receipts-card">
          <div class="rc-head">
            <h2 class="card-title">Trader Receipts</h2>
            <span v-if="clash.avgWinRatePct !== null" class="mono text-xs text-yes">
              {{ clash.avgWinRatePct }}% avg 30D win rate
            </span>
          </div>

          <div v-if="loading && !detail" class="rc-skels">
            <UiSkeleton v-for="i in 4" :key="i" width="100%" height="52px" />
          </div>
          <div v-else-if="detail?.receipts.length" class="rc-list">
            <article v-for="r in detail.receipts" :key="r.traderId" class="rc-row">
              <div class="rc-top">
                <img v-if="r.avatarUrl" :src="r.avatarUrl" alt="" class="rc-ava" loading="lazy" />
                <span v-else class="rc-ava rc-ava-fb mono">{{ initials(r.displayName) }}</span>
                <div class="rc-who">
                  <div class="rc-name">
                    <SocialLogo :platform="r.platform.toLowerCase().includes('tele') ? 'telegram' : 'x'" :size="12" />
                    <strong>{{ r.displayName }}</strong>
                    <span v-if="r.handle" class="text-xs text-dim mono">@{{ r.handle }}</span>
                  </div>
                  <div class="rc-stats mono text-xs">
                    <span v-if="r.winRate30d !== null" :class="r.winRate30d >= 50 ? 'text-yes' : 'text-no'">
                      {{ Math.round(r.winRate30d) }}% 30D win
                    </span>
                    <span v-if="r.avgReturn30d !== null" class="text-muted">
                      · {{ r.avgReturn30d >= 0 ? '+' : '' }}{{ r.avgReturn30d.toFixed(1) }}% avg
                    </span>
                    <span v-if="r.holding" :class="r.holding.direction === 'short' ? 'text-no' : 'text-yes'">
                      · Holding {{ r.holding.direction }}
                    </span>
                    <span v-if="r.writtenAt" class="text-dim">· {{ agoLabel(r.writtenAt) }}</span>
                  </div>
                </div>
                <a
                  v-if="r.postUrl"
                  :href="r.postUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="pm-link text-xs"
                >
                  Source <ExternalLink :size="12" />
                </a>
              </div>
              <p v-if="r.quoteStatement || r.quoteTitle" class="rc-quote text-sm text-muted">
                "{{ r.quoteStatement || r.quoteTitle }}"
              </p>
            </article>
          </div>
          <p v-else class="text-sm text-dim">No public backer receipts indexed yet.</p>
        </section>
      </div>

      <!-- Sticky Right Action Ticket -->
      <aside class="right-col">
        <div class="vd-card pad ticket">
          <div class="segmented ticket-mode">
            <button type="button" :class="{ active: ticketMode === 'bet' }" @click="ticketMode = 'bet'">
              Bet the Story
            </button>
            <button type="button" :class="{ active: ticketMode === 'protect' }" @click="ticketMode = 'protect'">
              Protect Trade
            </button>
          </div>

          <div v-if="clash.polymarket && clash.kalshi" class="venue-row">
            <span class="text-xs text-muted">Venue</span>
            <div class="segmented">
              <button type="button" :class="{ active: selectedVenue === 'polymarket' }" @click="selectedVenue = 'polymarket'">
                Polymarket ({{ fmtCents(clash.polymarket.yesCents) }})
              </button>
              <button type="button" :class="{ active: selectedVenue === 'kalshi' }" @click="selectedVenue = 'kalshi'">
                Kalshi ({{ fmtCents(clash.kalshi.yesCents) }})
              </button>
            </div>
          </div>

          <template v-if="primaryVenue && ticketMode === 'bet' && betQuote">
            <div class="t-venue-head">
              <VenueLogo :venue="primaryVenue.venue" :size="16" with-name />
              <span v-if="depth" class="mono text-xs" :class="depth.cls">
                {{ compactUsd(primaryVenue.liquidityUsd || primaryVenue.volume24hUsd) }}
              </span>
            </div>

            <p class="t-question">{{ primaryVenue.question }}</p>

            <p class="text-xs text-muted t-polarity">
              <template v-if="clash.supportsThesis">
                "Yes" backs the traders. "No" bets against the crowd.
              </template>
              <template v-else>
                Inverse market: "Yes" bets against the crowd. "No" backs the traders.
              </template>
            </p>

            <div class="side-grid">
              <button
                type="button"
                class="pm-btn-yes side-btn"
                :class="{ 'is-active': betSide === 'yes' }"
                @click="betSide = 'yes'"
              >
                Yes {{ fmtCents(primaryVenue.yesCents) }}
              </button>
              <button
                type="button"
                class="pm-btn-no side-btn"
                :class="{ 'is-active': betSide === 'no' }"
                @click="betSide = 'no'"
              >
                No {{ fmtCents(primaryVenue.noCents) }}
              </button>
            </div>

            <div class="vd-field">
              <div class="vd-row-between">
                <span>Stake (USD)</span>
                <div class="chips">
                  <button type="button" class="chip mono" @click="stakeUsd += 50">+$50</button>
                  <button type="button" class="chip mono" @click="stakeUsd += 100">+$100</button>
                  <button type="button" class="chip mono" @click="stakeUsd += 500">+$500</button>
                </div>
              </div>
              <input v-model.number="stakeUsd" type="number" min="1" step="10" class="mono" />
            </div>

            <dl class="summary-dl mono text-sm">
              <div>
                <dt class="text-muted">Est. shares</dt>
                <dd>{{ betQuote.shares.toLocaleString('en-US') }}</dd>
              </div>
              <div>
                <dt class="text-muted">Payout if right</dt>
                <dd class="text-yes">${{ betQuote.payout.toLocaleString('en-US') }} ({{ betQuote.mult }}x)</dd>
              </div>
            </dl>

            <a :href="primaryVenue.url" target="_blank" rel="noopener noreferrer" class="btn-primary t-cta">
              <span>Open on {{ primaryVenue.venue === 'kalshi' ? 'Kalshi' : 'Polymarket' }}</span>
              <ExternalLink :size="15" />
            </a>
          </template>

          <template v-else-if="primaryVenue && ticketMode === 'protect' && hedge">
            <p class="t-question">
              Seat belt: buy <strong :class="hedge.hedgeSide === 'yes' ? 'text-yes' : 'text-no'">{{ hedge.hedgeSide.toUpperCase() }}</strong>
              on "{{ primaryVenue.question }}"
            </p>

            <label class="sl-field">
              <div class="vd-row-between">
                <span class="text-sm text-muted">Your {{ clash.asset.ticker }} position</span>
                <strong class="mono">${{ positionUsd.toLocaleString('en-US') }}</strong>
              </div>
              <input v-model.number="positionUsd" type="range" min="250" max="50000" step="250" />
            </label>

            <label class="sl-field">
              <div class="vd-row-between">
                <span class="text-sm text-muted">Expected drop if broken</span>
                <strong class="mono">{{ expectedDropPct }}% (${{ Math.round(positionUsd * (expectedDropPct / 100)).toLocaleString('en-US') }})</strong>
              </div>
              <input v-model.number="expectedDropPct" type="range" min="5" max="60" step="5" />
            </label>

            <dl class="summary-dl mono text-sm">
              <div>
                <dt class="text-muted">Hedge cost</dt>
                <dd>${{ hedge.hedgeCostUsd.toLocaleString('en-US') }} ({{ hedge.hedgeCostPct }}%)</dd>
              </div>
              <div>
                <dt class="text-muted">Net payout if wrong</dt>
                <dd class="text-yes">+${{ hedge.netProfitIfTriggeredUsd.toLocaleString('en-US') }} ({{ hedge.payoutMultiple }}x)</dd>
              </div>
              <div>
                <dt class="text-muted">Contracts</dt>
                <dd>{{ hedge.shares.toLocaleString('en-US') }} @ {{ Math.round(hedge.hedgeSidePrice * 100) }}¢</dd>
              </div>
            </dl>

            <p class="t-plain-hedge text-xs">
              If {{ clash.asset.ticker }} drops {{ expectedDropPct }}% (-${{ Math.round(positionUsd * (expectedDropPct / 100)).toLocaleString('en-US') }}),
              spending ${{ hedge.hedgeCostUsd.toLocaleString('en-US') }} on {{ hedge.hedgeSide.toUpperCase() }} pays
              +${{ hedge.netProfitIfTriggeredUsd.toLocaleString('en-US') }} to cover your loss.
            </p>

            <p v-if="hedge.liquidityWarning" class="text-xs text-no t-note">{{ hedge.liquidityWarning }}</p>
            <p class="text-xs text-dim t-note">{{ clash.basisRiskNote }}</p>

            <a :href="primaryVenue.url" target="_blank" rel="noopener noreferrer" class="btn-primary t-cta">
              <span>Open Hedge on {{ primaryVenue.venue === 'kalshi' ? 'Kalshi' : 'Polymarket' }}</span>
              <ExternalLink :size="15" />
            </a>
          </template>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 6px;
}
.back-link {
  align-self: flex-start;
  font-size: 14px;
}
.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 20px;
  align-items: start;
}
.left-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.right-col {
  position: sticky;
  top: 82px;
}
.pad {
  padding: 20px;
}
.hero {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.hero-head {
  display: flex;
  align-items: center;
  gap: 14px;
}
.hero-thumb {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  object-fit: cover;
  flex-shrink: 0;
}
.hero-thumb-fb {
  display: grid;
  place-items: center;
  background: var(--vd-brand-tint);
  color: var(--vd-brand-text);
  font-size: 13px;
  font-weight: 700;
}
.hero-copy {
  flex: 1;
  min-width: 0;
}
.hero-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.meta-ticker {
  color: var(--vd-text);
}
.meta-social {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.hero-title {
  margin: 4px 0 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
}
.icon-btn {
  width: 34px;
  height: 34px;
  border: 0;
  background: rgb(255 255 255 / 0.05);
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.binary-big {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}
.binary-big strong {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1;
}
.card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}
.prose-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.prose-stmt {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--vd-text-muted);
}
.rules-dl {
  margin: 0;
  display: flex;
  flex-direction: column;
}
.dl-row {
  padding: 11px 0;
  border-top: 1px solid var(--vd-divider);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dl-row dt {
  font-size: 12.5px;
  font-weight: 600;
}
.dl-row dd {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--vd-text);
}
.receipts-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rc-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.rc-skels,
.rc-list {
  display: flex;
  flex-direction: column;
}
.rc-row {
  padding: 12px 0;
  border-top: 1px solid var(--vd-divider);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.rc-top {
  display: flex;
  align-items: center;
  gap: 10px;
}
.rc-ava {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.rc-ava-fb {
  display: grid;
  place-items: center;
  background: var(--vd-brand-tint);
  color: var(--vd-brand-text);
  font-size: 12px;
  font-weight: 700;
}
.rc-who {
  flex: 1;
  min-width: 0;
}
.rc-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
}
.rc-stats {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.rc-quote {
  margin: 0;
  line-height: 1.45;
  padding-left: 44px;
}
.ticket {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ticket-mode {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.venue-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.t-venue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.t-question {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}
.hero-plain {
  margin: -6px 0 0;
  font-size: 13px;
  color: var(--vd-text-muted);
  line-height: 1.45;
}
.t-polarity {
  margin: -4px 0 0;
  line-height: 1.4;
}
.t-plain-hedge {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgb(124 58 237 / 0.12);
  color: var(--vd-text);
  line-height: 1.45;
}
.side-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.side-btn {
  height: 40px;
  border-radius: 11px;
  font-size: 14px;
}
.chips {
  display: inline-flex;
  gap: 4px;
}
.chip {
  border: 0;
  background: rgb(255 255 255 / 0.06);
  border-radius: 7px;
  padding: 3px 8px;
  font-size: 11.5px;
  color: var(--vd-text-muted);
}
.chip:hover {
  background: var(--vd-hover-faint);
  color: var(--vd-text);
}
.sl-field {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.summary-dl {
  margin: 0;
  padding-top: 8px;
  border-top: 1px solid var(--vd-divider);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.summary-dl > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.summary-dl dd {
  margin: 0;
  font-weight: 600;
}
.t-note {
  margin: 0;
  line-height: 1.45;
}
.t-cta {
  height: 42px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
@media (max-width: 980px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
  .right-col {
    position: static;
  }
}
</style>
