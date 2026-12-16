<script setup lang="ts">
withDefaults(defineProps<{ height?: number }>(), { height: 26 });
</script>

<template>
  <span class="vd-wordmark" :style="{ fontSize: `${height}px` }">veredictum</span>
</template>

<style scoped>
.vd-wordmark {
  display: inline-block;
  font-family: 'Schibsted Grotesk', var(--vd-font-sans);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1;
  color: #ffffff;
  user-select: none;
  white-space: nowrap;
}
</style>
