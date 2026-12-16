import { getOrSetCache } from '../utils/cache';
import {
  fetchCentaurAssetsByIds,
  fetchCentaurOpenPositions,
  fetchCentaurTheses,
} from '../utils/centaur';
import { buildClashBoard } from '../utils/matcher';
import type { ClashItem, UnmatchedThesisItem } from '../utils/types';
import {
  fetchKalshiCatalog,
  fetchPolymarketCatalog,
  fetchPolymarketHistory,
} from '../utils/venues';

export interface ClashesApiResponse {
  updatedAt: string;
  summary: {
    totalTheses: number;
    matchedCount: number;
    bigClashes: number;
    watchCount: number;
    deepBookCount: number;
  };
  hero: ClashItem[];
  clashes: ClashItem[];
  unmatched: UnmatchedThesisItem[];
}

export async function loadClashBoard(forceRefresh = false): Promise<ClashesApiResponse> {
  return getOrSetCache(
    'api:clashes:board',
    180_000,
    async () => {
      const theses = await fetchCentaurTheses(50, forceRefresh);
      const assetIds = [...new Set(theses.map((t) => t.assetId).filter((id) => id > 0))];
      const [assetsMap, positions, kalshiCatalog] = await Promise.all([
        fetchCentaurAssetsByIds(assetIds, forceRefresh),
        fetchCentaurOpenPositions(assetIds, forceRefresh),
        fetchKalshiCatalog(forceRefresh),
      ]);

      // Derive Polymarket search queries dynamically from whatever assets Centaur's live theses cover.
      const dynamicQueries = [...assetsMap.values()].map((a) =>
        a.name.replace(/\s*\([^)]*\)/g, '').replace(/\b(Corporation|Group|N\.V\.|Platforms|Inc\.?)\b/gi, '').trim(),
      );
      const pmCatalog = await fetchPolymarketCatalog(forceRefresh, dynamicQueries);

      const { clashes, unmatched } = buildClashBoard(theses, assetsMap, positions, pmCatalog, kalshiCatalog);

      // Hydrate Polymarket 7d chart history for diverse top clashes so hero + featured cards have live SVG charts.
      const seenHeroAssets = new Set<string>();
      const diverseTop: ClashItem[] = [];
      for (const c of clashes) {
        if (!c.polymarket?.clobTokenId || c.depth === 'thin') continue;
        if (seenHeroAssets.has(c.asset.ticker)) continue;
        seenHeroAssets.add(c.asset.ticker);
        diverseTop.push(c);
        if (diverseTop.length >= 6) break;
      }

      await Promise.all(
        diverseTop.map(async (c) => {
          const pts = await fetchPolymarketHistory(c.polymarket!.clobTokenId);
          c.history = c.supportsThesis ? pts : pts.map(([t, p]) => [t, Math.round((100 - p) * 10) / 10]);
          if (c.polymarket && c.history.length >= 2) {
            const first = c.history[0]![1];
            const last = c.history[c.history.length - 1]![1];
            c.polymarket.delta7dPct = Math.round(last - first);
          }
        }),
      );

      const hero = diverseTop.filter((c) => c.history.length > 1).slice(0, 4);
      const fallbackHero = hero.length ? hero : clashes.slice(0, 4);

      return {
        updatedAt: new Date().toISOString(),
        summary: {
          totalTheses: theses.length,
          matchedCount: clashes.length,
          bigClashes: clashes.filter((c) => c.verdict === 'big_clash').length,
          watchCount: clashes.filter((c) => c.verdict === 'watch').length,
          deepBookCount: clashes.filter((c) => c.depth === 'deep').length,
        },
        hero: fallbackHero,
        clashes,
        unmatched,
      };
    },
    forceRefresh,
  );
}

export default defineEventHandler(async (event) => {
  const q = getQuery(event);
  const force = q.refresh === '1' || q.refresh === 'true';
  return loadClashBoard(force);
});
