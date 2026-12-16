<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { onBeforeUnmount, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    size?: 'sm' | 'md' | 'lg' | 'xl';
  }>(),
  { size: 'md' },
);

const emit = defineEmits<{ (e: 'close'): void }>();

function onKeydown(ev: KeyboardEvent) {
  if (ev.key === 'Escape' && props.open) emit('close');
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = isOpen ? 'hidden' : '';
    if (isOpen) window.addEventListener('keydown', onKeydown);
    else window.removeEventListener('keydown', onKeydown);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKeydown);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="vd-modal-fade">
      <div v-if="open" class="vd-modal-scrim" @click.self="emit('close')">
        <section
          class="vd-modal-panel vd-card"
          :class="`is-${size}`"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
        >
          <header class="vd-modal-head">
            <div class="vd-row-inline">
              <slot name="icon" />
              <h2 class="vd-modal-title">{{ title }}</h2>
            </div>
            <button type="button" class="vd-modal-close" aria-label="Close modal" @click="emit('close')">
              <X :size="16" />
            </button>
          </header>
          <div class="vd-modal-body">
            <slot />
          </div>
          <footer v-if="$slots.legal" class="vd-modal-legal">
            <slot name="legal" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.vd-modal-legal {
  margin-top: 2px;
  font-size: 11.5px;
  line-height: 1.5;
  text-align: center;
  color: var(--vd-text-subtle);
}
.vd-modal-scrim {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgb(5 5 8 / 0.72);
  backdrop-filter: blur(12px);
}
.vd-modal-panel {
  max-height: 90vh;
  overflow-y: auto;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  border: 1px solid var(--vd-edge);
}
.vd-modal-panel.is-sm {
  width: min(24rem, 100%);
}
.vd-modal-panel.is-md {
  width: min(28rem, 100%);
}
.vd-modal-panel.is-lg {
  width: min(38rem, 100%);
}
.vd-modal-panel.is-xl {
  width: min(50rem, 100%);
}
.vd-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.vd-modal-title {
  margin: 0;
  font-size: var(--vd-text-heading);
  font-weight: 600;
}
.vd-modal-close {
  padding: 6px;
  border-radius: var(--vd-r-tab);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.vd-modal-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.vd-modal-fade-enter-active,
.vd-modal-fade-leave-active {
  transition: opacity var(--vd-dur) var(--vd-ease);
}
.vd-modal-fade-enter-from,
.vd-modal-fade-leave-to {
  opacity: 0;
}
</style>
