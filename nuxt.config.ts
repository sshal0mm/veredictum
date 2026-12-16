export default defineNuxtConfig({
  compatibilityDate: '2025-02-01',
  devtools: { enabled: false },
  telemetry: false,
  ssr: false,
  srcDir: 'app/',
  dir: {
    public: '../public',
  },
  serverDir: 'server',
  css: ['~/assets/css/theme.css'],
  app: {
    head: {
      title: 'Veredictum — When X Traders & Real-Money Odds Disagree',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#000000' },
        {
          name: 'description',
          content: 'Verify public X and Telegram trader theses against live Polymarket and Kalshi real-money odds.',
        },
        { property: 'og:title', content: 'Veredictum — When X Traders & Real-Money Odds Disagree' },
        {
          property: 'og:description',
          content: 'Verify public X and Telegram trader theses against live Polymarket and Kalshi real-money odds.',
        },
        { property: 'og:type', content: 'website' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Schibsted+Grotesk:wght@700;800&display=swap',
        },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..24,400..600,0..1,0&icon_names=arrow_outward,auto_awesome,bolt,check,check_circle,close,error,gavel,local_fire_department,open_in_new,query_stats,refresh,schedule,search,search_off,shield,trending_down,trending_up,verified_user,warning&display=swap',
        },
      ],
    },
  },
  typescript: {
    strict: true,
    typeCheck: false,
  },
  nitro: {
    // @ts-ignore
    compressPublicAssets: { gzip: true, brotli: true },
  },
  runtimeConfig: {
    centaurApiKey: process.env.CENTAUR_API_KEY || '',
  },
});
