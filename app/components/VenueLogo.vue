<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{ venue: 'polymarket' | 'kalshi' | 'centaur'; size?: number; withName?: boolean }>(), {
  size: 16,
  withName: false,
});

const META: Record<'polymarket' | 'kalshi' | 'centaur', { label: string; src: string }> = {
  polymarket: { label: 'Polymarket', src: '/logos/polymarket.png' },
  kalshi: { label: 'Kalshi', src: '/logos/kalshi.png' },
  centaur: { label: 'Centaur', src: '/logos/centaur.png' },
};

const info = computed(() => META[props.venue]);
</script>

<template>
  <span class="venue-logo" :title="info.label">
    <img
      :src="info.src"
      :alt="withName ? '' : info.label"
      :width="size"
      :height="size"
      class="venue-img"
      loading="lazy"
      decoding="async"
    />
    <span v-if="withName" class="venue-name">{{ info.label }}</span>
  </span>
</template>

<style scoped>
.venue-logo {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  vertical-align: middle;
}
.venue-img {
  border-radius: 4px;
  object-fit: cover;
  display: block;
  flex-shrink: 0;
}
.venue-name {
  font-weight: 600;
}
</style>
