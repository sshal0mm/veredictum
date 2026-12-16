<script setup lang="ts">
type GalaxyCanvas = HTMLCanvasElement & { __galaxyStop?: () => void };
type GalaxyWindow = Window & { nullGalaxy?: (c: HTMLCanvasElement) => void };

useHead({ script: [{ key: 'null-galaxy', src: '/galaxy.js?v=2', defer: true }] });

const canvas = ref<GalaxyCanvas | null>(null);
onMounted(() => {
  const start = () => canvas.value && (window as GalaxyWindow).nullGalaxy?.(canvas.value);
  if ((window as GalaxyWindow).nullGalaxy) start();
  else window.addEventListener('load', start, { once: true });
});
onBeforeUnmount(() => canvas.value?.__galaxyStop?.());
</script>

<template>
  <div class="galaxy" aria-hidden="true">
    <canvas ref="canvas" class="galaxy-stars" data-galaxy />
  </div>
</template>

<style scoped>
.galaxy {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background:
    radial-gradient(ellipse 60% 42% at 18% 22%, rgb(139 92 246 / 0.08), transparent 70%),
    radial-gradient(ellipse 50% 38% at 82% 70%, rgb(124 58 237 / 0.05), transparent 70%),
    radial-gradient(ellipse 80% 30% at 50% 50%, rgb(255 255 255 / 0.02), transparent 75%),
    #000;
}
.galaxy-stars {
  display: block;
  width: 100%;
  height: 100%;
}
</style>

<style>
html:has(.galaxy) body,
html:has(.galaxy) .app-shell {
  background: transparent;
}
</style>
