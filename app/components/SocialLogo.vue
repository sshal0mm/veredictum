<script setup lang="ts">
withDefaults(defineProps<{ platform: 'x' | 'telegram'; size?: number }>(), { size: 13 });
</script>

<template>
  <span class="social-logo" :title="platform === 'x' ? 'X' : 'Telegram'" :aria-label="platform === 'x' ? 'X' : 'Telegram'">
    <svg v-if="platform === 'x'" :width="size" :height="size" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
    <svg v-else :width="size" :height="size" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#26A5E4" />
      <path
        d="M17.2 7.6 5.6 12.1c-.8.3-.8.8-.1 1l2.9.9 6.8-4.3c.3-.2.6-.1.4.1l-5.5 5-.2 3c.3 0 .5-.1.7-.3l1.6-1.5 3.3 2.4c.6.3 1 .2 1.2-.5l2.1-9.9c.2-.9-.3-1.3-.9-1z"
        fill="#FFFFFF"
      />
    </svg>
  </span>
</template>

<style scoped>
.social-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  vertical-align: -0.14em;
  flex-shrink: 0;
}
</style>
