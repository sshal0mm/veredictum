<script setup lang="ts">
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';

const { toasts, dismiss } = useToast();
</script>

<template>
  <Teleport to="body">
    <div v-if="toasts.length" class="toast-stack" aria-live="polite">
      <div v-for="t in toasts" :key="t.id" class="toast-card vd-card">
        <div class="toast-icon">
          <CheckCircle2 v-if="t.kind === 'success'" :size="16" class="text-long" />
          <AlertCircle v-else-if="t.kind === 'error'" :size="16" class="text-short" />
          <Info v-else :size="16" class="text-purple" />
        </div>
        <div class="toast-copy">
          <div class="toast-title">{{ t.title }}</div>
          <div v-if="t.detail" class="toast-detail text-muted">{{ t.detail }}</div>
        </div>
        <button type="button" class="toast-close" aria-label="Dismiss" @click="dismiss(t.id)">
          <X :size="14" />
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  top: 72px;
  right: 16px;
  z-index: 95;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(360px, calc(100vw - 32px));
  pointer-events: none;
}
.toast-card {
  padding: 12px 14px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  pointer-events: auto;
  border: 1px solid var(--vd-edge);
}
.toast-icon {
  margin-top: 2px;
  flex-shrink: 0;
}
.toast-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.toast-title {
  font-size: var(--vd-text-sm);
  font-weight: 600;
}
.toast-detail {
  font-size: var(--vd-text-xs);
  word-break: break-word;
}
.toast-close {
  border: 0;
  background: transparent;
  padding: 2px;
}
</style>
