<script setup lang="ts">
import { computed } from 'vue';
import { agoLabel } from '../composables/useVeredictum';
import SocialLogo from './SocialLogo.vue';
import VenueLogo from './VenueLogo.vue';
import MIcon from './ui/MIcon.vue';

const props = defineProps<{
  summary: {
    totalTheses: number;
    matchedCount: number;
    bigClashes: number;
    watchCount: number;
    deepBookCount: number;
  };
  updatedAt: string;
}>();

const steps = computed(() => [
  {
    key: 'theses',
    icon: 'query_stats',
    title: 'Centaur Theses',
    live: true,
  },
  {
    key: 'premise',
    icon: 'gavel',
    title: 'What Breaks It',
  },
  {
    key: 'books',
    icon: 'verified_user',
    title: 'Liquid Markets',
  },
  {
    key: 'verdict',
    icon: 'bolt',
    title: 'Clash Verdict',
  },
]);
</script>

<template>
  <section class="vd-card pc" aria-labelledby="pc-title">
    <header class="pc-head">
      <span class="pc-badge"><MIcon name="verified_user" :size="16" fill /></span>
      <div>
        <h2 id="pc-title" class="pc-title">Verified by Real Money</h2>
        <p class="pc-sub">
          <VenueLogo venue="centaur" :size="13" with-name class="pc-v" /> theses checked against
          <VenueLogo venue="polymarket" :size="13" with-name class="pc-v" /> &amp;
          <VenueLogo venue="kalshi" :size="13" with-name class="pc-v" />.
        </p>
      </div>
    </header>

    <ol class="pc-route" aria-label="How Veredictum verifies theses">
      <li v-for="(s, i) in steps" :key="s.key" class="pc-step" :style="{ '--i': i }">
        <span class="pc-node">
          <MIcon :name="s.icon" :size="16" />
        </span>
        <span class="pc-copy">
          <strong>{{ s.title }}</strong>
          <span class="pc-note">
            <i v-if="s.live" class="pc-live" aria-hidden="true" />
            <template v-if="s.key === 'theses'">
              {{ summary.totalTheses }} active <SocialLogo platform="x" :size="11" /> <SocialLogo platform="telegram" :size="12" /> theses tracked.
            </template>
            <template v-else-if="s.key === 'premise'">
              Pulls the exact trigger that proves each call right or wrong.
            </template>
            <template v-else-if="s.key === 'books'">
              {{ summary.deepBookCount }} active <VenueLogo venue="polymarket" :size="12" /> <VenueLogo venue="kalshi" :size="12" /> markets matched.
            </template>
            <template v-else>
              {{ summary.bigClashes }} big clashes where <SocialLogo platform="x" :size="11" /> <SocialLogo platform="telegram" :size="12" /> &amp; real money disagree.
            </template>
          </span>
        </span>
      </li>
    </ol>

    <dl class="pc-stats">
      <div>
        <dt>Theses</dt>
        <dd class="mono">{{ summary.totalTheses }}</dd>
      </div>
      <div>
        <dt>Big Clashes</dt>
        <dd class="mono text-no">{{ summary.bigClashes }}</dd>
      </div>
      <div>
        <dt>Liquid Markets</dt>
        <dd class="mono text-yes">{{ summary.deepBookCount }}</dd>
      </div>
    </dl>

    <footer class="pc-foot">
      <MIcon name="schedule" :size="14" />
      <span>Updated {{ agoLabel(updatedAt) || 'just now' }}</span>
    </footer>
  </section>
</template>

<style scoped>
.pc {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background:
    radial-gradient(120% 80% at 100% 0%, rgb(124 58 237 / 0.16), transparent 60%),
    var(--vd-card-bg);
  border-color: transparent;
}
.pc-head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.pc-badge {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  color: #c4b5fd;
  background: var(--vd-brand-tint);
  border: 1px solid var(--vd-brand-tint-edge);
  flex-shrink: 0;
}
.pc-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.pc-sub {
  margin: 2px 0 0;
  font-size: var(--vd-text-xs);
  color: var(--vd-text-muted);
  line-height: 1.45;
}
.pc-v {
  color: var(--vd-text);
}
.pc-route {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 8px;
  position: relative;
}
.pc-route::before {
  content: '';
  position: absolute;
  left: 25px;
  top: 24px;
  bottom: 24px;
  width: 2px;
  background: linear-gradient(var(--vd-brand-tint-edge), rgb(139 92 246 / 0.08));
}
.pc-route::after {
  content: '';
  position: absolute;
  left: 24px;
  top: 24px;
  width: 4px;
  height: 18px;
  border-radius: 2px;
  background: linear-gradient(transparent, #a78bfa, transparent);
  animation: pc-flow 2.8s ease-in-out infinite;
}
@keyframes pc-flow {
  0% {
    top: 24px;
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  100% {
    top: calc(100% - 42px);
    opacity: 0;
  }
}
.pc-step {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 8px 10px;
  border-radius: 14px;
  background: rgb(255 255 255 / 0.045);
  position: relative;
  flex: 1;
}
.pc-node {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #0a0a0a;
  color: #a78bfa;
  border: 1px solid var(--vd-brand-tint-edge);
  flex-shrink: 0;
  position: relative;
  z-index: 1;
}
.pc-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.pc-copy strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--vd-text);
}
.pc-copy span {
  font-size: 12px;
  color: var(--vd-text-muted);
  line-height: 1.35;
}
.pc-live {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22c55e;
  margin-right: 4px;
  vertical-align: middle;
}
.pc-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 0;
  padding-top: 10px;
  border-top: 1px solid rgb(255 255 255 / 0.06);
}
.pc-stats > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.pc-stats dt {
  font-size: 11px;
  color: var(--vd-text-subtle);
}
.pc-stats dd {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
}
.pc-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--vd-text-subtle);
}
@media (prefers-reduced-motion: reduce) {
  .pc-route::after {
    animation: none;
    opacity: 0;
  }
}
</style>
