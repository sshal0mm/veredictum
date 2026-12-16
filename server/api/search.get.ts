import {
  fetchCentaurAssetTheses,
  fetchCentaurOpenPositions,
  searchCentaurAssets,
} from '../utils/centaur';
import { matchThesisToVenues, summarizeAssetPositions } from '../utils/matcher';
import type { ClashItem, UnmatchedThesisItem } from '../utils/types';
import {
  fetchKalshiCatalog,
  fetchPolymarketCatalog,
  searchPolymarketLive,
} from '../utils/venues';
import { loadClashBoard } from './clashes.get';

export default defineEventHandler(async (event) => {
  const q = String(getQuery(event).q || '').trim();
  if (!q) {
    const board = await loadClashBoard(false);
    return {
      query: '',
      clashes: board.clashes.slice(0, 8),
      unmatched: [],
    };
  }

  const lower = q.toLowerCase();
  const board = await loadClashBoard(false);

  const localClashes = board.clashes.filter(
    (c) =>
      c.asset.ticker.toLowerCase().includes(lower) ||
      c.asset.name.toLowerCase().includes(lower) ||
      c.thesis.title.toLowerCase().includes(lower) ||
      (c.thesis.mustBeTrue || '').toLowerCase().includes(lower),
  );
  const localUnmatched = board.unmatched.filter(
    (u) =>
      u.asset.ticker.toLowerCase().includes(lower) ||
      u.asset.name.toLowerCase().includes(lower) ||
      u.title.toLowerCase().includes(lower),
  );

  // If query matches a ticker or term not well-covered in cached top 50, hit Centaur live asset search + PM live search.
  const extraClashes: ClashItem[] = [];
  const extraUnmatched: UnmatchedThesisItem[] = [];
  const seenThesisIds = new Set([...localClashes.map((c) => c.id), ...localUnmatched.map((u) => u.id)]);

  if (localClashes.length + localUnmatched.length < 4 && q.length >= 2) {
    const [assets, pmLive, pmCatalog, kalshiCatalog] = await Promise.all([
      searchCentaurAssets(q).catch(() => []),
      searchPolymarketLive(q).catch(() => []),
      fetchPolymarketCatalog().catch(() => []),
      fetchKalshiCatalog().catch(() => []),
    ]);

    const mergedPm = [...pmLive, ...pmCatalog];
    const targetAssets = assets.slice(0, 3);
    if (targetAssets.length) {
      const assetIds = targetAssets.map((a) => a.id);
      const [positions, ...thesesPerAsset] = await Promise.all([
        fetchCentaurOpenPositions(assetIds).catch(() => []),
        ...targetAssets.map((a) => fetchCentaurAssetTheses(a.id).catch(() => [])),
      ]);
      const posMap = summarizeAssetPositions(positions);

      targetAssets.forEach((asset, idx) => {
        const assetTheses = thesesPerAsset[idx] || [];
        const pos = posMap.get(asset.id) ?? { longCount: 0, shortCount: 0, totalCount: 0, avgOpenReturnPct: null };
        for (const t of assetTheses.filter((x) => x.kind === 'standard').slice(0, 5)) {
          if (seenThesisIds.has(t.id)) continue;
          seenThesisIds.add(t.id);
          const matched = matchThesisToVenues(t, asset, pos, mergedPm, kalshiCatalog);
          if (matched) extraClashes.push(matched);
          else {
            extraUnmatched.push({
              id: t.id,
              asset,
              side: t.side,
              title: t.title,
              statement: t.statement,
              category: t.category,
              horizon: t.horizon,
              mustBeTrue: t.mustBeTrue,
              wrongIf: t.wrongIf,
              importance: Math.round(t.importance),
              backerCount: t.backerCount,
              positions: pos,
            });
          }
        }
      });
    }
  }

  return {
    query: q,
    clashes: [...localClashes, ...extraClashes].slice(0, 12),
    unmatched: [...localUnmatched, ...extraUnmatched].slice(0, 8),
  };
});
