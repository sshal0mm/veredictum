import { getOrSetCache } from './cache';
import { summarizeRule } from './sanitize';
import type { DepthTier, ProbPoint, VenueMarketQuote } from './types';

const GAMMA_BASE = 'https://gamma-api.polymarket.com';
const DATA_API_BASE = 'https://data-api.polymarket.com/v2';
const KALSHI_BASE = 'https://api.elections.kalshi.com/trade-api/v2';

const MACRO_BASELINE_QUERIES = ['Fed', 'rate cuts', 'recession', 'inflation', 'AI', 'capex'];

const KALSHI_SERIES = [
  'KXFEDDECISION',
  'KXFED',
  'KXCPI',
  'KXRECSSNBER',
  'KXBTC',
  'KXETH',
  'KXINX',
  'KXGOLD',
  'KXOIL',
];

interface RawGammaMarket {
  id?: string;
  question?: string;
  groupItemTitle?: string;
  description?: string;
  outcomePrices?: string | number[];
  clobTokenIds?: string | string[];
  active?: boolean;
  closed?: boolean;
  volume24hr?: number | string;
  liquidityNum?: number | string;
  liquidity?: number | string;
  oneDayPriceChange?: number | string;
  oneWeekPriceChange?: number | string;
  bestBid?: number | string;
  bestAsk?: number | string;
  lastTradePrice?: number | string;
  endDate?: string;
}

interface RawGammaEvent {
  id?: string;
  title?: string;
  slug?: string;
  description?: string;
  active?: boolean;
  closed?: boolean;
  volume24hr?: number | string;
  volume?: number | string;
  liquidity?: number | string;
  endDate?: string;
  image?: string;
  tags?: Array<{ label?: string; slug?: string }>;
  markets?: RawGammaMarket[];
}

function parseJsonArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function num(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function parseYesPrice(m: RawGammaMarket): number | null {
  const prices = parseJsonArray<string | number>(m.outcomePrices);
  if (prices.length >= 1) {
    const p = Number(prices[0]);
    if (Number.isFinite(p) && p > 0 && p < 1) return p;
  }
  const bid = num(m.bestBid);
  const ask = num(m.bestAsk);
  if (bid > 0 && ask > 0 && ask < 1) return (bid + ask) / 2;
  const last = num(m.lastTradePrice);
  if (last > 0 && last < 1) return last;
  return null;
}

/**
 * Pick the most informative, liquid, non-degenerate sub-market in a Polymarket event
 * (avoiding 0.2% or 99.8% dead strikes when a competitive strike is available).
 */
export function selectBestPolymarketSubmarket(markets: RawGammaMarket[] | undefined): RawGammaMarket | null {
  const active = (markets || []).filter((m) => m.active !== false && !m.closed);
  if (!active.length) return null;

  const scored = active
    .map((m) => {
      const p = parseYesPrice(m);
      const liq = num(m.liquidityNum || m.liquidity);
      const vol = num(m.volume24hr);
      const isCompetitive = p !== null && p >= 0.06 && p <= 0.94;
      // Reward competitive probability near 0.50 plus real liquidity/volume.
      const closeness = p !== null ? 1 - Math.abs(p - 0.5) * 1.8 : 0;
      const score =
        (isCompetitive ? 1000 : 0) +
        closeness * 250 +
        Math.log10(1 + liq) * 40 +
        Math.log10(1 + vol) * 35;
      return { m, p, score };
    })
    .filter((x) => x.p !== null)
    .sort((a, b) => b.score - a.score);

  return scored[0]?.m ?? null;
}

function normalizeGammaEvent(ev: RawGammaEvent): VenueMarketQuote | null {
  if (ev.active === false || ev.closed || !ev.slug || !ev.title) return null;
  const sub = selectBestPolymarketSubmarket(ev.markets);
  if (!sub) return null;
  const yesPrice = parseYesPrice(sub);
  if (yesPrice === null) return null;

  const tokens = parseJsonArray<string>(sub.clobTokenIds);
  const liq = Math.max(num(sub.liquidityNum || sub.liquidity), num(ev.liquidity));
  const vol = Math.max(num(sub.volume24hr), num(ev.volume24hr));

  return {
    venue: 'polymarket',
    eventId: String(ev.id || ev.slug),
    eventTitle: ev.title,
    question: sub.question || ev.title,
    slug: ev.slug,
    url: `https://polymarket.com/event/${ev.slug}`,
    yesPrice,
    noPrice: Math.max(0.01, Math.min(0.99, 1 - yesPrice)),
    volume24hUsd: vol,
    liquidityUsd: liq,
    delta1dPct: sub.oneDayPriceChange !== undefined ? Math.round(num(sub.oneDayPriceChange) * 100) : null,
    delta7dPct: sub.oneWeekPriceChange !== undefined ? Math.round(num(sub.oneWeekPriceChange) * 100) : null,
    endDate: sub.endDate || ev.endDate || null,
    resolutionRule: summarizeRule(sub.description || ev.description),
    clobTokenId: tokens[0] || null,
    imageUrl: ev.image || null,
    tags: (ev.tags || []).map((t) => String(t.slug || t.label || '').toLowerCase()).filter(Boolean),
  };
}

export async function fetchPolymarketCatalog(
  forceRefresh = false,
  dynamicAssetQueries: string[] = [],
): Promise<VenueMarketQuote[]> {
  const cleanDynamic = [...new Set(dynamicAssetQueries.map((q) => q.trim()).filter((q) => q.length >= 2))].slice(0, 14);
  const queries = [...new Set([...cleanDynamic, ...MACRO_BASELINE_QUERIES])];
  const cacheKey = `venues:polymarket:catalog:${queries.slice().sort().join('|')}`;

  return getOrSetCache(
    cacheKey,
    180_000,
    async () => {
      const bySlug = new Map<string, VenueMarketQuote>();

      const topPromise = fetch(`${GAMMA_BASE}/events?active=true&closed=false&limit=60&order=volume24hr&ascending=false`, {
        headers: { 'User-Agent': 'veredictum/1.0' },
        signal: AbortSignal.timeout(10_000),
      })
        .then((r) => (r.ok ? (r.json() as Promise<RawGammaEvent[]>) : []))
        .catch(() => [] as RawGammaEvent[]);

      const searchPromises = queries.map((q) =>
        fetch(`${GAMMA_BASE}/public-search?q=${encodeURIComponent(q)}&limit_per_type=6`, {
          headers: { 'User-Agent': 'veredictum/1.0' },
          signal: AbortSignal.timeout(9_000),
        })
          .then((r) => (r.ok ? (r.json() as Promise<{ events?: RawGammaEvent[] }>) : { events: [] }))
          .then((d) => d.events || [])
          .catch(() => [] as RawGammaEvent[]),
      );

      const [topEvents, ...searchBatches] = await Promise.all([topPromise, ...searchPromises]);

      for (const ev of [...topEvents, ...searchBatches.flat()]) {
        const norm = normalizeGammaEvent(ev);
        if (norm && !bySlug.has(norm.slug)) {
          bySlug.set(norm.slug, norm);
        }
      }

      return [...bySlug.values()];
    },
    forceRefresh,
  );
}

export async function searchPolymarketLive(query: string): Promise<VenueMarketQuote[]> {
  const q = query.trim();
  if (!q) return [];
  return getOrSetCache(`venues:polymarket:search:${q.toLowerCase()}`, 120_000, async () => {
    try {
      const res = await fetch(`${GAMMA_BASE}/public-search?q=${encodeURIComponent(q)}&limit_per_type=10`, {
        headers: { 'User-Agent': 'veredictum/1.0' },
        signal: AbortSignal.timeout(8_000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { events?: RawGammaEvent[] };
      return (data.events || [])
        .map(normalizeGammaEvent)
        .filter((x): x is VenueMarketQuote => Boolean(x));
    } catch {
      return [];
    }
  });
}

export async function fetchPolymarketHistory(clobTokenId: string | null): Promise<ProbPoint[]> {
  if (!clobTokenId) return [];
  return getOrSetCache(`venues:polymarket:hist:${clobTokenId}`, 300_000, async () => {
    try {
      const url = `${DATA_API_BASE}/prices-history?token_id=${encodeURIComponent(clobTokenId)}&interval=1w&bucket_seconds=3600`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'veredictum/1.0' },
        signal: AbortSignal.timeout(8_000),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: Array<{ timestamp?: number; price?: number }> };
      const pts: ProbPoint[] = [];
      for (const row of json.data || []) {
        if (typeof row.timestamp === 'number' && typeof row.price === 'number' && Number.isFinite(row.price)) {
          pts.push([row.timestamp, Math.round(row.price * 1000) / 10]);
        }
      }
      return pts;
    } catch {
      return [];
    }
  });
}

interface RawKalshiMarket {
  ticker?: string;
  title?: string;
  subtitle?: string;
  yes_sub_title?: string;
  status?: string;
  yes_bid_dollars?: string | number;
  yes_ask_dollars?: string | number;
  yes_bid?: number;
  yes_ask?: number;
  last_price_dollars?: string | number;
  volume?: number;
  volume_24h?: number;
  liquidity_dollars?: string | number;
  liquidity?: number;
  close_time?: string;
  rules_primary?: string;
}

interface RawKalshiEvent {
  event_ticker?: string;
  series_ticker?: string;
  title?: string;
  sub_title?: string;
  category?: string;
  markets?: RawKalshiMarket[];
}

function kalshiYesPrice(m: RawKalshiMarket): number | null {
  const bid = m.yes_bid_dollars !== undefined ? num(m.yes_bid_dollars) : num(m.yes_bid) / 100;
  const ask = m.yes_ask_dollars !== undefined ? num(m.yes_ask_dollars) : num(m.yes_ask) / 100;
  if (bid > 0 && ask > 0 && ask <= 1) return Math.min(0.99, Math.max(0.01, (bid + ask) / 2));
  const last = num(m.last_price_dollars);
  if (last > 0 && last < 1) return last;
  if (ask > 0 && ask < 1) return ask;
  return null;
}

function normalizeKalshiEvent(ev: RawKalshiEvent): VenueMarketQuote | null {
  if (!ev.event_ticker || !ev.title) return null;
  const open = (ev.markets || []).filter((m) => !m.status || ['open', 'active'].includes(m.status.toLowerCase()));
  if (!open.length) return null;

  const picked = open
    .map((m) => {
      const p = kalshiYesPrice(m);
      const vol = num(m.volume_24h || m.volume);
      const isCompetitive = p !== null && p >= 0.06 && p <= 0.94;
      const closeness = p !== null ? 1 - Math.abs(p - 0.5) * 1.8 : 0;
      return { m, p, score: (isCompetitive ? 1000 : 0) + closeness * 250 + Math.log10(1 + vol) * 40 };
    })
    .filter((x) => x.p !== null)
    .sort((a, b) => b.score - a.score)[0];

  if (!picked || picked.p === null) return null;
  const m = picked.m;
  const series = (ev.series_ticker || ev.event_ticker.split('-')[0] || '').toLowerCase();
  const liq = num(m.liquidity_dollars) || num(m.liquidity) / 100;
  const vol = num(m.volume_24h || m.volume);

  return {
    venue: 'kalshi',
    eventId: ev.event_ticker,
    eventTitle: ev.title,
    question: m.title || (m.yes_sub_title ? `${ev.title} (${m.yes_sub_title})` : ev.title),
    slug: ev.event_ticker.toLowerCase(),
    url: `https://kalshi.com/markets/${series}/${ev.event_ticker.toLowerCase()}`,
    yesPrice: picked.p,
    noPrice: Math.max(0.01, Math.min(0.99, 1 - picked.p)),
    volume24hUsd: vol,
    liquidityUsd: liq,
    delta1dPct: null,
    delta7dPct: null,
    endDate: m.close_time || null,
    resolutionRule: summarizeRule(m.rules_primary),
    clobTokenId: null,
    imageUrl: null,
    tags: [String(ev.category || '').toLowerCase(), series].filter(Boolean),
  };
}

export async function fetchKalshiCatalog(forceRefresh = false): Promise<VenueMarketQuote[]> {
  return getOrSetCache(
    'venues:kalshi:catalog',
    240_000,
    async () => {
      const byTicker = new Map<string, VenueMarketQuote>();

      const seriesRequests = KALSHI_SERIES.map((series) =>
        fetch(`${KALSHI_BASE}/events?series_ticker=${series}&status=open&with_nested_markets=true&limit=6`, {
          headers: { 'User-Agent': 'veredictum/1.0' },
          signal: AbortSignal.timeout(8_000),
        })
          .then((r) => (r.ok ? (r.json() as Promise<{ events?: RawKalshiEvent[] }>) : { events: [] }))
          .then((d) => d.events || [])
          .catch(() => [] as RawKalshiEvent[]),
      );

      const generalReq = fetch(`${KALSHI_BASE}/events?status=open&with_nested_markets=true&limit=25`, {
        headers: { 'User-Agent': 'veredictum/1.0' },
        signal: AbortSignal.timeout(8_000),
      })
        .then((r) => (r.ok ? (r.json() as Promise<{ events?: RawKalshiEvent[] }>) : { events: [] }))
        .then((d) => d.events || [])
        .catch(() => [] as RawKalshiEvent[]);

      const batches = await Promise.all([generalReq, ...seriesRequests]);
      for (const ev of batches.flat()) {
        const norm = normalizeKalshiEvent(ev);
        if (norm && !byTicker.has(norm.eventId)) {
          byTicker.set(norm.eventId, norm);
        }
      }
      return [...byTicker.values()];
    },
    forceRefresh,
  );
}

export function classifyDepth(liquidityUsd: number, volume24hUsd: number): DepthTier {
  if (liquidityUsd >= 100_000 || volume24hUsd >= 50_000) return 'deep';
  if (liquidityUsd >= 15_000 || volume24hUsd >= 8_000) return 'moderate';
  return 'thin';
}
