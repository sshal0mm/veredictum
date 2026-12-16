import { getOrSetCache } from './cache';
import { sanitizePlainText } from './sanitize';
import type {
  CentaurAsset,
  CentaurBackerItem,
  CentaurMessage,
  CentaurOpenPosition,
  CentaurThesis,
  CentaurTraderStat,
} from './types';

const CENTAUR_BASE = 'https://api.centaur.io/v2';
const REQ_TIMEOUT_MS = 12_000;

function getApiKey(): string {
  try {
    const cfg = useRuntimeConfig();
    if (cfg?.centaurApiKey) return String(cfg.centaurApiKey);
  } catch {
    // Fallback for standalone unit tests / CLI scripts outside Nitro runtime.
  }
  return process.env.CENTAUR_API_KEY || '';
}

async function centaurFetch<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('CENTAUR_API_KEY is not configured on the server.');
  }
  const url = new URL(`${CENTAUR_BASE}${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
    }
  }

  const res = await fetch(url.toString(), {
    headers: {
      'x-api-key': apiKey,
      'Accept': 'application/json',
      'User-Agent': 'veredictum/1.0',
    },
    signal: AbortSignal.timeout(REQ_TIMEOUT_MS),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Centaur API ${res.status} on ${path}: ${text.slice(0, 200)}`);
  }

  const json = (await res.json()) as { success?: boolean; data?: T; error?: { message?: string } };
  if (!json?.success || !json.data) {
    throw new Error(json?.error?.message || `Unexpected Centaur API response on ${path}`);
  }
  return json.data;
}

function cleanThesis(t: CentaurThesis): CentaurThesis {
  return {
    ...t,
    title: sanitizePlainText(t.title, 260),
    statement: sanitizePlainText(t.statement, 500),
    mustBeTrue: t.mustBeTrue ? sanitizePlainText(t.mustBeTrue, 360) : null,
    wrongIf: t.wrongIf ? sanitizePlainText(t.wrongIf, 360) : null,
    debate: t.debate
      ? {
          crux: t.debate.crux ? sanitizePlainText(t.debate.crux, 300) : null,
          counterpartIds: Array.isArray(t.debate.counterpartIds) ? t.debate.counterpartIds : [],
        }
      : null,
  };
}

export async function fetchCentaurTheses(limit = 50, forceRefresh = false): Promise<CentaurThesis[]> {
  return getOrSetCache(
    `centaur:theses:${limit}`,
    180_000,
    async () => {
      const data = await centaurFetch<{ theses?: CentaurThesis[] }>('/theses', { limit });
      return (data.theses || []).map(cleanThesis);
    },
    forceRefresh,
  );
}

export interface CentaurThesisDetailPayload {
  thesis: CentaurThesis | null;
  backers: CentaurBackerItem[];
  contextNote: string | null;
}

export async function fetchCentaurThesisDetail(id: number, forceRefresh = false): Promise<CentaurThesisDetailPayload> {
  return getOrSetCache(
    `centaur:thesis:${id}`,
    120_000,
    async () => {
      const data = await centaurFetch<{
        thesis?: CentaurThesis | null;
        backers?: { items?: CentaurBackerItem[] } | CentaurBackerItem[];
        contextNote?: { summary?: string; note?: string; text?: string } | string | null;
      }>(`/theses/${id}`);

      const rawBackers = Array.isArray(data.backers) ? data.backers : data.backers?.items || [];
      const backers = rawBackers.map((b) => ({
        ...b,
        traderName: sanitizePlainText(b.traderName, 80),
        reasons: (b.reasons || []).map((r) => ({
          ...r,
          source: r.source
            ? {
                ...r.source,
                title: r.source.title ? sanitizePlainText(r.source.title, 200) : null,
                statement: r.source.statement ? sanitizePlainText(r.source.statement, 360) : null,
              }
            : null,
        })),
      }));

      let contextNote: string | null = null;
      if (typeof data.contextNote === 'string') {
        contextNote = sanitizePlainText(data.contextNote, 400);
      } else if (data.contextNote && typeof data.contextNote === 'object') {
        const raw = data.contextNote.summary || data.contextNote.note || data.contextNote.text;
        contextNote = raw ? sanitizePlainText(raw, 400) : null;
      }

      return {
        thesis: data.thesis ? cleanThesis(data.thesis) : null,
        backers,
        contextNote,
      };
    },
    forceRefresh,
  );
}

export async function fetchCentaurAssetsByIds(assetIds: number[], forceRefresh = false): Promise<Map<number, CentaurAsset>> {
  const unique = [...new Set(assetIds.filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
  if (!unique.length) return new Map();

  return getOrSetCache(
    `centaur:assets:${unique.join(',')}`,
    600_000,
    async () => {
      const map = new Map<number, CentaurAsset>();
      for (let i = 0; i < unique.length; i += 150) {
        const chunk = unique.slice(i, i + 150);
        const data = await centaurFetch<{ results?: CentaurAsset[] }>('/assets', {
          assetIds: chunk.join(','),
          limit: 200,
        });
        for (const a of data.results || []) {
          map.set(a.id, {
            ...a,
            ticker: a.ticker || a.symbol || a.slug.toUpperCase(),
            name: sanitizePlainText(a.name, 80),
          });
        }
      }
      return map;
    },
    forceRefresh,
  );
}

export async function searchCentaurAssets(query: string): Promise<CentaurAsset[]> {
  const q = query.trim();
  if (!q) return [];
  return getOrSetCache(`centaur:asset-search:${q.toLowerCase()}`, 180_000, async () => {
    const data = await centaurFetch<{ results?: CentaurAsset[] }>('/assets', { search: q, limit: 12 });
    return (data.results || []).map((a) => ({
      ...a,
      ticker: a.ticker || a.symbol || a.slug.toUpperCase(),
      name: sanitizePlainText(a.name, 80),
    }));
  });
}

export async function fetchCentaurAssetTheses(assetId: number): Promise<CentaurThesis[]> {
  return getOrSetCache(`centaur:asset-theses:${assetId}`, 180_000, async () => {
    const data = await centaurFetch<{ theses?: CentaurThesis[] }>(`/assets/${assetId}/theses`);
    return (data.theses || []).map(cleanThesis);
  });
}

export async function fetchCentaurOpenPositions(assetIds: number[], forceRefresh = false): Promise<CentaurOpenPosition[]> {
  const unique = [...new Set(assetIds.filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
  if (!unique.length) return [];

  return getOrSetCache(
    `centaur:open-pos:${unique.join(',')}`,
    180_000,
    async () => {
      const data = await centaurFetch<{ results?: CentaurOpenPosition[] }>('/positions/open', {
        assetIds: unique.slice(0, 150).join(','),
        limit: 200,
      });
      return data.results || [];
    },
    forceRefresh,
  );
}

export async function fetchCentaurTraderStats(traderIds: number[]): Promise<Map<number, CentaurTraderStat>> {
  const unique = [...new Set(traderIds.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 40).sort((a, b) => a - b);
  if (!unique.length) return new Map();

  return getOrSetCache(`centaur:trader-stats:${unique.join(',')}`, 300_000, async () => {
    const data = await centaurFetch<{ results?: CentaurTraderStat[] }>('/traders/stats', {
      traderIds: unique.join(','),
    });
    const map = new Map<number, CentaurTraderStat>();
    for (const s of data.results || []) {
      map.set(s.traderId, s);
    }
    return map;
  });
}

export async function fetchCentaurMessages(messageIds: string[]): Promise<Map<string, CentaurMessage>> {
  const unique = [...new Set(messageIds.filter(Boolean))].slice(0, 30).sort();
  if (!unique.length) return new Map();

  return getOrSetCache(`centaur:messages:${unique.join(',')}`, 300_000, async () => {
    const data = await centaurFetch<{ results?: CentaurMessage[] }>('/messages', {
      ids: unique.join(','),
      limit: 50,
    });
    const map = new Map<string, CentaurMessage>();
    for (const m of data.results || []) {
      map.set(m.id, {
        ...m,
        source: {
          ...m.source,
          preview: m.source.preview
            ? {
                ...m.source.preview,
                text: m.source.preview.text ? sanitizePlainText(m.source.preview.text, 400) : null,
              }
            : undefined,
        },
      });
    }
    return map;
  });
}
