<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Inbox, Loader2, RefreshCw } from 'lucide-vue-next';

withDefaults(
  defineProps<{
    kind: 'loading' | 'empty' | 'error' | 'success';
    title: string;
    description?: string;
    retryLabel?: string;
  }>(),
  { retryLabel: 'Retry' },
);

const emit = defineEmits<{ (e: 'retry'): void }>();
</script>

<template>
  <div
    class="vd-state"
    :role="kind === 'error' ? 'alert' : 'status'"
    :aria-busy="kind === 'loading' ? 'true' : undefined"
  >
    <Loader2 v-if="kind === 'loading'" :size="22" class="vd-spin text-purple" />
    <AlertTriangle v-else-if="kind === 'error'" :size="22" class="text-short" />
    <CheckCircle2 v-else-if="kind === 'success'" :size="22" class="state-ok" />
    <Inbox v-else :size="22" class="text-dim" />

    <div class="vd-state-title">{{ title }}</div>
    <p v-if="description" class="vd-state-desc text-muted">{{ description }}</p>

    <button v-if="kind === 'error'" type="button" class="vd-mini-btn" @click="emit('retry')">
      <RefreshCw :size="13" />
      <span>{{ retryLabel }}</span>
    </button>
  </div>
</template>

<style scoped>
.state-ok {
  color: #22c55e;
}
.vd-state {
  padding: 28px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
}
.vd-state-title {
  font-size: var(--vd-text-body);
  font-weight: 600;
  color: var(--vd-text);
}
.vd-state-desc {
  margin: 0;
  font-size: var(--vd-text-sm);
  max-width: 44ch;
}
</style>
