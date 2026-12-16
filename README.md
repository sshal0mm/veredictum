<div align="center">

# Veredictum

**When X traders and real-money prediction market odds disagree.**

Check live X and Telegram trade calls against Polymarket and Kalshi order books in real time. Inspect the exact condition that breaks a thesis, audit every trader's 30-day win rate and original post, and size a clean binary hedge with zero time decay or margin calls.

[**Live app**](https://veredictum.sshal0mm.dev) · [**GitHub**](https://github.com/sshal0mm/veredictum)

</div>

<table>
  <tr>
    <td align="center" width="50%">
      <a href="docs/screenshots/home-board.png"><img src="docs/screenshots/home-board.png" alt="Live Veredictum clash board showing social conviction vs Polymarket odds" /></a>
      <br /><sub><b>Live Clash Board</b> · Social consensus vs Polymarket &amp; Kalshi</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/screenshots/clash-protect.png"><img src="docs/screenshots/clash-protect.png" alt="BTC clash detail page with Trader Receipts and Protect Trade calculator" /></a>
      <br /><sub><b>Receipts &amp; Protect Trade</b> · Binary hedge calculator with live odds</sub>
    </td>
  </tr>
</table>

---

## The problem

1. **Social feeds reward loud certainty over accuracy.** High-conviction calls spread fast across X and Telegram without ever showing what real money is willing to price that same outcome at.
2. **Checking event markets manually is messy and error-prone.** A trader might be bullish because a token "won't dip below \$40K," while Polymarket prices *"Will BTC dip to \$40,000?"*. Without inverting the contract polarity (`Yes` vs `No`), the odds look backward.
3. **Standard hedges carry theta decay and liquidation risk.** Retail traders rarely want options Greeks or margin calls just to protect a spot position if a crowded thesis breaks.

## Try it in 60 seconds (no wallet, no login)

1. Open [veredictum.sshal0mm.dev](https://veredictum.sshal0mm.dev) to see the live **Hero Clash** and **Biggest Clashes** board sorted by conviction gap.
2. Press `/` anywhere to open **Quick Search** and filter any live ticker (`GOOGL`, `BTC`, `NVDA`, `IGV`).
3. Click any card to open its full clash breakdown: exact **Must be true** and **Wrong if** settlement triggers, opposing counter-theses, and real-money historical odds (`6H`, `1D`, `1W`).
4. Scroll to **Trader Receipts** to inspect the individual X and Telegram accounts backing the thesis, their 30-day win rates, and direct links to the original posts.
5. Toggle **Protect Trade** in the right-hand ticket, set your position size and expected drop, and see the exact binary contract count, hedge cost, payout multiple, and slippage warning.

## How it works

```mermaid
flowchart LR
    C["Centaur v2 API"] -->|"Live theses, mustBeTrue, wrongIf, 30D stats"| M["Matcher & Polarity Engine"]
    P["Polymarket Gamma & Data API"] -->|"Dynamic event search + v2 price history"| M
    K["Kalshi v2 Markets"] -->|"Public event contracts & depth"| M
    M -->|"Clashes, inverse odds & depth tiers"| UI["Nuxt 3 Dark Terminal UI"]
    UI -->|"Bet the Story or Protect Trade"| H["Seat Belt Hedge Sizing"]
```

1. **Ingest live theses from Centaur v2.** Server routes pull active theses, tracked assets, and open positions via `CENTAUR_API_KEY` (kept strictly server-side with in-memory TTL caching and request coalescing), never exposing keys to the browser.
2. **Dynamically discover and match real-money contracts.** Instead of hardcoded market lists, `venues.ts` derives Polymarket and Kalshi search queries directly from Centaur's live tracked assets and catalyst archetypes, filters out tabloid/non-financial noise, and pulls 1-week hourly odds via Polymarket Data API v2.
3. **Normalize inverse polarity and liquidity depth.** `matcher.ts` compares the market's resolution question against each thesis's `mustBeTrue` and `wrongIf` criteria. When a market settles on a breaking condition (`!supportsThesis`), Veredictum automatically inverts the probability into *"odds it holds"* (`Yes` bets against the crowd, `No` backs the traders) and flags books across `deep`, `moderate`, and `thin` depth tiers.
4. **Hydrate trader receipts and size protection hedges.** Opening any clash fetches real backer profiles, 30-day win rates, average returns, and source post links via `/api/clash/[id]`, while `hedge.ts` computes binary contract sizing so a target drawdown is offset with bounded cost, zero time decay, and explicit slippage alerts whenever hedge size exceeds 5% of book liquidity.

### Repository map

| Layer | Path | Stack | Responsibility |
| :--- | :--- | :--- | :--- |
| **Terminal UI** | [`app/`](app/) | Nuxt 3 · Vue 3 · TypeScript | Hero Clash carousel, SVG probability chart (`ProbChart.vue`), `/` Quick Search (`SearchPalette.vue`), clash detail + Protect Trade ticket |
| **Server API Proxy** | [`server/api/`](server/api/) | Nitro · Server Runtime | `/api/clashes`, `/api/clash/[id]`, and `/api/search` keeping `CENTAUR_API_KEY` server-only |
| **Matching & Hedge Logic** | [`server/utils/`](server/utils/) | TypeScript | Centaur v2 client (`centaur.ts`), Polymarket/Kalshi adapters (`venues.ts`), polarity & depth matcher (`matcher.ts`), Seat Belt sizing (`hedge.ts`) |
| **Unit Tests** | [`tests/`](tests/) | Vitest (`8` tests) | Polarity inversion, duplicate filtering, liquidity tiers (`matcher.spec.ts`), and binary hedge math (`hedge.spec.ts`) |
| **Docker & Tunnel Deploy** | [`deploy/`](deploy/) | Docker · Nginx-free Nitro · `cloudflared` | Production multi-stage image exposing `127.0.0.1:18090` + Cloudflare Tunnel service profile |

## Honest limits & caveats

| Property | Explicit boundary |
| :--- | :--- |
| **Basis risk between thesis and contract** | A trader thesis (for example, equity valuation or spot price target) may settle differently from a related event contract (such as capex guidance or a specific exchange candle cutoff). Every clash displays a **Heads up** note next to the venue question. |
| **Book depth and slippage** | Thin event books can move sharply on modest size. `calculateProtection` checks order cost against venue liquidity and surfaces a slippage warning whenever your hedge exceeds `5%` of available book liquidity. |
| **Public vs server-key separation** | `CENTAUR_API_KEY` lives strictly on the Nuxt server runtime (`server/utils/centaur.ts`). Polymarket and Kalshi order books are fetched from their public read APIs without user wallets or keys. |
| **Informational analytics only** | Veredictum does not execute on-chain trades, custody funds, or give financial advice. Always verify exact venue settlement rules before entering a position. |

## Run it yourself

### Local development

```bash
# 1. Clone and install dependencies (Node.js 22+ and pnpm)
git clone https://github.com/sshal0mm/veredictum.git
cd veredictum
pnpm install

# 2. Configure your Centaur API key (free at app.centaur.io/settings/api-keys)
cp .env.example .env
# Edit .env and set CENTAUR_API_KEY=pa_pk_live_...

# 3. Run the dev server on http://localhost:3000
pnpm dev
```

### Build & test

```bash
pnpm test       # 8 Vitest unit tests (tests/matcher.spec.ts, tests/hedge.spec.ts)
pnpm typecheck  # Nuxt + TypeScript strict typecheck
pnpm build      # Production server bundle (.output/server/index.mjs)
```

### Production Docker + Cloudflare Tunnel

```bash
# 1. Configure deploy/.env from deploy/.env.example (CENTAUR_API_KEY + TUNNEL_TOKEN)
cp deploy/.env.example deploy/.env

# 2. Start web app (127.0.0.1:18090 -> container :3000) and Cloudflare Tunnel (web:3000)
cd deploy
docker compose --profile tunnel up -d --build
```
