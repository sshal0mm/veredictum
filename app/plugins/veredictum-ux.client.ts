export default defineNuxtPlugin((nuxtApp) => {
  const iconsReady = () => document.documentElement.classList.add('icons-ready');
  if (document.fonts?.load) {
    void document.fonts.load('20px "Material Symbols Rounded"').then(iconsReady, iconsReady);
    window.setTimeout(iconsReady, 3000);
  } else {
    iconsReady();
  }

  nuxtApp.vueApp.directive<HTMLElement, number | null | undefined>('tick', {
    updated(el, binding) {
      const next = binding.value;
      const prev = binding.oldValue;
      if (typeof next !== 'number' || typeof prev !== 'number' || next === prev) return;
      const cls = next > prev ? 'tick-up' : 'tick-down';
      el.classList.remove('tick-up', 'tick-down');
      void el.offsetWidth;
      el.classList.add(cls);
      window.setTimeout(() => el.classList.remove(cls), 900);
    },
  });
});
