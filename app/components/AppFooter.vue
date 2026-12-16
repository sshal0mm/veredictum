<script setup lang="ts">
import VenueLogo from './VenueLogo.vue';
import VeredictumWordmark from './VeredictumWordmark.vue';
</script>

<template>
  <footer class="site-foot">
    <div class="foot-inner">
      <div class="foot-brand">
        <VeredictumWordmark :height="28" />
        <span class="powered">
          Powered by
          <span class="pw"><VenueLogo venue="centaur" :size="15" with-name /></span>
          <span class="pw-sep">·</span>
          <span class="pw"><VenueLogo venue="polymarket" :size="15" with-name /></span>
          <span class="pw-sep">·</span>
          <span class="pw"><VenueLogo venue="kalshi" :size="15" with-name /></span>
        </span>
      </div>
      <p class="foot-note text-xs text-dim">
        Analytics &amp; thesis verification only — not financial advice. Event contracts have basis &amp; settlement risk; inspect venue rules before trading.
      </p>
    </div>
  </footer>
</template>

<style scoped>
.site-foot {
  margin-top: 40px;
}
.foot-inner {
  max-width: var(--vd-page-max);
  margin: 0 auto;
  padding: 22px var(--vd-page-pad) 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  position: relative;
}
.foot-inner::before {
  content: '';
  position: absolute;
  top: 0;
  left: var(--vd-page-pad);
  right: var(--vd-page-pad);
  height: 1px;
  background: rgb(255 255 255 / 0.06);
}
.foot-brand {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.powered {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--vd-text-subtle);
}
.pw-sep {
  opacity: 0.5;
}
.pw {
  display: inline-flex;
  align-items: center;
  color: var(--vd-text);
}
.foot-note {
  margin: 0;
  max-width: 58ch;
  line-height: 1.45;
}
</style>
