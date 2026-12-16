import {
  fetchCentaurAssetsByIds,
  fetchCentaurMessages,
  fetchCentaurOpenPositions,
  fetchCentaurThesisDetail,
  fetchCentaurTraderStats,
} from '../../utils/centaur';
import { matchThesisToVenues, summarizeAssetPositions } from '../../utils/matcher';
import type { BackerReceipt, ClashDetailResponse } from '../../utils/types';
import {
  fetchKalshiCatalog,
  fetchPolymarketCatalog,
  fetchPolymarketHistory,
} from '../../utils/venues';
import { loadClashBoard } from '../clashes.get';

export default defineEventHandler(async (event): Promise<ClashDetailResponse> => {
  const rawId = getRouterParam(event, 'id');
  const thesisId = Number(rawId);
  if (!Number.isInteger(thesisId) || thesisId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid thesis ID' });
  }

  const [board, detail] = await Promise.all([
    loadClashBoard(false).catch(() => null),
    fetchCentaurThesisDetail(thesisId),
  ]);

  let clash = board?.clashes.find((c) => c.id === thesisId) ?? null;

  if (!clash) {
    if (!detail.thesis) {
      throw createError({ statusCode: 404, statusMessage: 'Thesis not found' });
    }
    const [assetsMap, positions, pmCatalog, kalshiCatalog] = await Promise.all([
      fetchCentaurAssetsByIds([detail.thesis.assetId]),
      fetchCentaurOpenPositions([detail.thesis.assetId]),
      fetchPolymarketCatalog(),
      fetchKalshiCatalog(),
    ]);
    const asset = assetsMap.get(detail.thesis.assetId) ?? {
      id: detail.thesis.assetId,
      ticker: `ASSET-${detail.thesis.assetId}`,
      symbol: null,
      name: `Asset #${detail.thesis.assetId}`,
      slug: `asset-${detail.thesis.assetId}`,
      assetClass: 'other',
    };
    const pos = summarizeAssetPositions(positions).get(detail.thesis.assetId) ?? {
      longCount: 0,
      shortCount: 0,
      totalCount: 0,
      avgOpenReturnPct: null,
    };
    clash = matchThesisToVenues(detail.thesis, asset, pos, pmCatalog, kalshiCatalog);
    if (!clash) {
      throw createError({ statusCode: 404, statusMessage: 'No prediction market match for this thesis' });
    }
  }

  // Hydrate chart history if missing
  if (!clash.history.length && clash.polymarket?.clobTokenId) {
    const pts = await fetchPolymarketHistory(clash.polymarket.clobTokenId);
    clash.history = clash.supportsThesis ? pts : pts.map(([t, p]) => [t, Math.round((100 - p) * 10) / 10]);
  }

  // Hydrate top 10 backers with stats + original X/Telegram post URLs
  const topBackers = detail.backers.slice(0, 10);
  const traderIds = topBackers.map((b) => b.traderId);
  const msgIds = topBackers
    .map((b) => b.reasons[0]?.source?.messageId)
    .filter((id): id is string => Boolean(id));

  const counterpartId = clash.thesis.counterpartIds[0];

  const [statsMap, msgMap, counterpartDetail] = await Promise.all([
    fetchCentaurTraderStats(traderIds).catch(() => new Map()),
    fetchCentaurMessages(msgIds).catch(() => new Map()),
    counterpartId ? fetchCentaurThesisDetail(counterpartId).catch(() => null) : Promise.resolve(null),
  ]);

  const receipts: BackerReceipt[] = topBackers.map((b) => {
    const stat = statsMap.get(b.traderId);
    const reason = b.reasons[0];
    const msgId = reason?.source?.messageId;
    const msg = msgId ? msgMap.get(msgId) : undefined;
    const perf30 = stat?.summary?.timeBasedPerformances?.['30D'];

    return {
      traderId: b.traderId,
      displayName: stat?.source?.displayName || msg?.source?.identity?.displayName || b.traderName,
      handle: stat?.source?.handle || msg?.source?.identity?.handle || null,
      platform: stat?.source?.platform || msg?.source?.platform || 'X',
      avatarUrl: stat?.source?.avatarUrl || msg?.source?.identity?.avatarUrl || null,
      profileUrl: stat?.source?.profileUrl || msg?.source?.identity?.profileUrl || null,
      audienceCount: stat?.source?.audienceCount ?? msg?.source?.identity?.audienceCount ?? null,
      winRate30d: perf30?.winRatePercentage ?? null,
      avgReturn30d: perf30?.averageReturnPercentage ?? null,
      positionsCount30d: perf30?.positionsCount ?? null,
      holding: b.holding
        ? {
            direction: b.holding.direction,
            openPrice: b.holding.openPrice,
            currentReturnPercentage: b.holding.currentReturnPercentage,
          }
        : null,
      quoteTitle: reason?.source?.title || null,
      quoteStatement: reason?.source?.statement || msg?.source?.preview?.text || null,
      postUrl: msg?.source?.preview?.url || stat?.source?.profileUrl || null,
      writtenAt: reason?.messageWrittenAt || msg?.source?.preview?.writtenAt || b.lastVoicedAt || null,
    };
  });

  const winRates = receipts.map((r) => r.winRate30d).filter((w): w is number => typeof w === 'number');
  if (winRates.length) {
    clash.avgWinRatePct = Math.round(winRates.reduce((a, b) => a + b, 0) / winRates.length);
  }

  return {
    clash,
    receipts,
    counterpart: counterpartDetail?.thesis
      ? {
          id: counterpartDetail.thesis.id,
          side: counterpartDetail.thesis.side,
          title: counterpartDetail.thesis.title,
          statement: counterpartDetail.thesis.statement,
          mustBeTrue: counterpartDetail.thesis.mustBeTrue,
          wrongIf: counterpartDetail.thesis.wrongIf,
          backerCount: counterpartDetail.thesis.backerCount,
        }
      : null,
    contextNote: detail.contextNote,
  };
});
