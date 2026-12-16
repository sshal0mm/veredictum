import { sanitizePlainText, summarizeRule } from './sanitize';
import type {
  AssetPositionSummary,
  CentaurAsset,
  CentaurOpenPosition,
  CentaurThesis,
  ClashItem,
  ClashVerdict,
  MatchedVenueView,
  UnmatchedThesisItem,
  VenueMarketQuote,
} from './types';
import { classifyDepth } from './venues';

interface CatalystRule {
  id: string;
  /** Must match the thesis text or asset ticker */
  thesisMatch: (thesis: CentaurThesis, asset: CentaurAsset, thesisText: string) => boolean;
  /** Scores a candidate prediction market; return 0 to reject */
  scoreMarket: (market: VenueMarketQuote, marketText: string, asset: CentaurAsset) => number;
  /**
   * Returns true if YES on this prediction market aligns with the thesis being TRUE;
   * false if YES on this market triggers the thesis's wrongIf / hurts the thesis side.
   */
  yesSupportsThesis: (marketText: string, thesis: CentaurThesis) => boolean;
  explanation: (thesis: CentaurThesis, asset: CentaurAsset, market: VenueMarketQuote, supports: boolean) => string;
  basisRisk: (asset: CentaurAsset, market: VenueMarketQuote) => string;
}

const FOREIGN_GEO_FILTER = /\b(south africa|china|turkey|brazil|argentina|uk |united kingdom|europe|eurozone|japan|india|canada|australia|korea|nigeria|mexico)\b/i;
const NOISE_MARKET_FILTER = /\b(affairs?|cheating|divorce|married|marriage|pregnant|dating|arrested|jail|prison|murder|oscar|grammy|nba|nfl|nhl|mlb|ufc|fifa|world cup|premier league|bachelor|movie|eurovision|say during|mrbeast|youtube|spotify|tiktok)\b/i;

function isDownsideMarket(text: string): boolean {
  return /\b(dip|low|drop|fall|below|crash|default|recession|cut|cuts|decrease|resign|ban|tariff|lose)\b/i.test(text);
}

function isUpsideMarket(text: string): boolean {
  return /\b(reach|high|above|hit \$|surge|rally|hike|increase|resume|best ai|top model|#1 ai|serves a public)\b/i.test(text);
}

const CATALYST_RULES: CatalystRule[] = [
  {
    id: 'fed-inflation-rates',
    thesisMatch: (_t, _a, txt) => /\b(fed|fomc|rate hike|rate cuts?|inflation|cpi|pce|real yields)\b/i.test(txt),
    scoreMarket: (m, mtxt) => {
      if (FOREIGN_GEO_FILTER.test(mtxt)) return 0;
      if (!/\b(fed|fomc|federal reserve|rate cut|rate hike|interest rate|cpi|inflation|fed funds)\b/i.test(mtxt)) {
        return 0;
      }
      let score = 70;
      if (/\b(fed|fomc|fed funds|rate cut)\b/i.test(mtxt)) score += 25;
      if (m.liquidityUsd >= 50_000 || m.volume24hUsd >= 20_000) score += 15;
      return score;
    },
    yesSupportsThesis: (mtxt, thesis) => {
      const hawkishMarket = /\b(no fed rate cut|hike|increase|above|pause|hold)\b/i.test(mtxt);
      const dovishMarket = /\b(decrease|rate cut|cut interest)\b/i.test(mtxt) && !/\bno fed rate cut\b/i.test(mtxt);
      const thesisWantsHawkish = /\b(more fed hikes|reaccelerating inflation|higher rates)\b/i.test(
        `${thesis.title} ${thesis.mustBeTrue || ''}`,
      );
      if (thesisWantsHawkish) {
        if (hawkishMarket) return true;
        if (dovishMarket) return false;
      }
      return thesis.side === 'short' ? !dovishMarket : dovishMarket;
    },
    explanation: (_t, asset, m, supports) =>
      supports
        ? `Traders' ${asset.ticker} thesis depends on this macro rate outcome, which ${m.venue === 'kalshi' ? 'Kalshi' : 'Polymarket'} prices directly.`
        : `A YES resolution on "${m.question}" directly threatens the macro rate backdrop behind this ${asset.ticker} thesis.`,
    basisRisk: (asset) =>
      `Fed-rate probabilities reflect FOMC policy steps, not ${asset.ticker} earnings or equity multiples directly.`,
  },
  {
    id: 'us-recession-macro',
    thesisMatch: (_t, asset, txt) =>
      /\b(recession|soft landing|hard landing|gdp|drawdowns are buying)\b/i.test(txt) ||
      (asset.ticker === 'SP500' && /\brecession\b/i.test(txt)),
    scoreMarket: (_m, mtxt) => {
      if (FOREIGN_GEO_FILTER.test(mtxt)) return 0;
      if (!/\brecession\b/i.test(mtxt)) return 0;
      return /\b(us|u\.s\.|united states|nber|this year|2026|2027)\b/i.test(mtxt) ? 95 : 70;
    },
    yesSupportsThesis: (_mtxt, thesis) => thesis.side === 'short',
    explanation: (_t, asset, m) =>
      `Traders' ${asset.ticker} thesis assumes recession fears are overblown; "${m.question}" prices real-money odds of that exact wrong-if trigger.`,
    basisRisk: (asset) =>
      `NBER/GDP recession timing can lag stock drawdowns; ${asset.ticker} can drop without an official recession declaration.`,
  },
  {
    id: 'bitcoin-crypto-price',
    thesisMatch: (_t, asset, txt) =>
      asset.ticker === 'BTC' || asset.ticker === 'ETH' || asset.ticker === 'SOL' || /\b(bitcoin|btc|ethereum|eth|solana|sol)\b/i.test(txt),
    scoreMarket: (m, mtxt, asset) => {
      const coinNames: Record<string, RegExp> = {
        BTC: /\b(bitcoin|btc)\b/i,
        ETH: /\b(ethereum|eth)\b/i,
        SOL: /\b(solana|sol)\b/i,
      };
      const pat = coinNames[asset.ticker] || /\b(bitcoin|btc|ethereum|solana)\b/i;
      if (!pat.test(mtxt)) return 0;
      // Exclude pure daily/hourly "Up or Down" noise when swing/structural price targets exist.
      if (/\bup or down\b/i.test(mtxt)) return 25;
      let score = 80;
      if (/\b(hit|reach|above|dip|below|price)\b/i.test(mtxt)) score += 20;
      if (m.liquidityUsd >= 100_000) score += 10;
      return score;
    },
    yesSupportsThesis: (mtxt, thesis) => {
      const down = isDownsideMarket(mtxt) && !/\b(reach|high|above)\b/i.test(mtxt);
      return thesis.side === 'short' ? down : !down;
    },
    explanation: (_t, asset, m, supports) =>
      supports
        ? `Tracks real-money odds on ${asset.ticker} hitting a recovery target—testing whether traders' rebound call is priced in.`
        : `Tracks downside price risk on ${asset.ticker}, directly mirroring this thesis's wrong-if breakdown scenario.`,
    basisRisk: (asset) =>
      `Strike markets settle on specific exchange candles and calendar cutoffs, whereas ${asset.ticker} traders may hold beyond expiry.`,
  },
  {
    id: 'gold-commodities',
    thesisMatch: (_t, asset, txt) =>
      asset.ticker === 'XAU' || asset.ticker === 'XAG' || /\b(gold|xau|silver|bullion|fiat|debase)\b/i.test(txt),
    scoreMarket: (_m, mtxt) => {
      if (!/\b(gold|xau|xauusd|gc)\b/i.test(mtxt)) return 0;
      if (/\b(olympic|medal|league|cup)\b/i.test(mtxt)) return 0;
      return 92;
    },
    yesSupportsThesis: (mtxt, thesis) => {
      const dip = /\b(dip|low|below|drop)\b/i.test(mtxt);
      return thesis.side === 'short' ? dip : !dip;
    },
    explanation: (_t, _a, m, supports) =>
      supports
        ? `Real-money contract on Gold upside targets tests whether traders' debasement rally thesis is backed by market odds.`
        : `Contract "${m.question}" directly prices the downside level where the bullish Gold debasement thesis breaks.`,
    basisRisk: () =>
      'CME/spot gold barrier contracts depend on intra-month highs/lows and settlement dates rather than macro deficit trends alone.',
  },
  {
    id: 'nvidia-semis',
    thesisMatch: (_t, asset, txt) =>
      asset.ticker === 'NVDA' || /\bnvidia\b/i.test(txt),
    scoreMarket: (_m, mtxt) => {
      if (NOISE_MARKET_FILTER.test(mtxt)) return 0;
      if (/\b(nvidia|nvda)\b/i.test(mtxt)) {
        if (/\b(china|chip|shipment|revenue|earnings|closing low|capex|data centre|data center)\b/i.test(mtxt)) {
          return 98;
        }
        return 75;
      }
      // Hyperscaler capex guidance directly drives NVIDIA compute demand.
      if (/\b(capex guidance|alphabet guide 2027 capex|meta 2027 capex)\b/i.test(mtxt)) return 84;
      if (/\b(ai companies default)\b/i.test(mtxt)) return 72;
      return 0;
    },
    yesSupportsThesis: (mtxt, thesis) => {
      const bearish = /\b(below|resign|removal|ban|default|cut)\b/i.test(mtxt);
      return thesis.side === 'short' ? bearish : !bearish;
    },
    explanation: (_t, _a, m, supports) =>
      supports
        ? `Prices a real-money AI compute / capex milestone ("${m.question}") directly driving NVIDIA demand.`
        : `Prices a key NVIDIA downside risk ("${m.question}") that could invalidate bullish compute assumptions.`,
    basisRisk: () =>
      'Event contracts measure discrete milestones (hyperscaler capex thresholds, China shipments, or credit events) rather than NVIDIA quarterly EPS directly.',
  },
  {
    id: 'meta-capex-ai',
    thesisMatch: (_t, asset, txt) =>
      asset.ticker === 'META' || /\bmeta\b/i.test(txt),
    scoreMarket: (_m, mtxt) => {
      if (!/\b(meta|facebook|zuckerberg)\b/i.test(mtxt)) return 0;
      let score = 82;
      if (/\b(capex|guidance|hit|ai)\b/i.test(mtxt)) score += 18;
      return score;
    },
    yesSupportsThesis: (mtxt, thesis) => {
      const down = isDownsideMarket(mtxt) && !isUpsideMarket(mtxt);
      return thesis.side === 'short' ? down : !down;
    },
    explanation: (_t, _a, m) =>
      `Directly prices Meta's forward capex / price milestones ("${m.question}") against traders' AI-spending payback thesis.`,
    basisRisk: () =>
      'Capex guidance thresholds reflect spending commitment, while trader returns depend on ad/AI ROI and operating margins.',
  },
  {
    id: 'google-alphabet-ai',
    thesisMatch: (_t, asset, txt) =>
      asset.ticker === 'GOOGL' || asset.ticker === 'GOOG' || /\b(alphabet|google|gemini)\b/i.test(txt),
    scoreMarket: (_m, mtxt) => {
      if (!/\b(google|alphabet|gemini)\b/i.test(mtxt) && !/\bbest ai model\b/i.test(mtxt)) return 0;
      let score = 78;
      if (/\b(google|gemini)\b/i.test(mtxt)) score += 18;
      return score;
    },
    yesSupportsThesis: (mtxt, thesis) => {
      const bull = /\b(best ai|reach|above|#1)\b/i.test(mtxt);
      return thesis.side === 'short' ? !bull : bull;
    },
    explanation: () =>
      'Real-money odds on Google holding #1 AI model leadership test the durability of Alphabet’s growth premium.',
    basisRisk: () =>
      'Arena model rankings measure technical perception, whereas Alphabet valuation also depends on Search/Cloud revenue.',
  },
  {
    id: 'broadcom-ai-chips',
    thesisMatch: (_t, asset, txt) =>
      asset.ticker === 'AVGO' || /\bbroadcom\b/i.test(txt),
    scoreMarket: (_m, mtxt) => (/\bbroadcom\b/i.test(mtxt) ? 95 : 0),
    yesSupportsThesis: (_mtxt, thesis) => thesis.side !== 'short',
    explanation: () =>
      'Prices whether Broadcom’s custom AI silicon hits live production with OpenAI—validating AI ASIC demand.',
    basisRisk: () =>
      'A single custom-chip deployment milestone does not capture Broadcom’s full networking and VMware revenue mix.',
  },
  {
    id: 'ai-capex-compute-complex',
    thesisMatch: (_t, asset, txt) =>
      !['NVDA', 'META', 'GOOGL', 'GOOG', 'AVGO', 'BTC', 'ETH', 'SOL', 'XAU', 'SP500'].includes(asset.ticker) &&
      (['MU', 'SKHX', 'SMH', 'DRAM', 'ARTY', 'BE', 'NBIS', 'IREN', 'IGV'].includes(asset.ticker) ||
        /\b(hyperscaler|ai capex|ai compute|data[- ]centre|memory|dram|hbm|ai-native)\b/i.test(txt)),
    scoreMarket: (_m, mtxt, asset) => {
      if (FOREIGN_GEO_FILTER.test(mtxt)) return 0;
      if (asset.ticker === 'IGV' && /\b(best ai model|default)\b/i.test(mtxt)) return 78;
      if (/\b(capex guidance|alphabet guide 2027 capex|meta 2027 capex|ai companies default)\b/i.test(mtxt)) return 80;
      if (/\b(hyperscaler|capex|best ai model|anthropic|openai)\b/i.test(mtxt)) {
        return /\b(capex|anthropic)\b/i.test(mtxt) ? 74 : 62;
      }
      return 0;
    },
    yesSupportsThesis: (mtxt, thesis) => {
      const creditStress = /\b(default|bankrupt|crash|cut)\b/i.test(mtxt);
      if (creditStress) return thesis.side === 'short';
      return thesis.side !== 'short';
    },
    explanation: (_t, asset, m) =>
      `Maps ${asset.ticker}'s AI infrastructure thesis onto the most liquid real-money AI capex/credit stress contract ("${m.question}").`,
    basisRisk: (asset) =>
      `Proxy match: AI model/credit event markets reflect sector health rather than ${asset.ticker}'s exact quarterly margins.`,
  },
];

function fallbackKeywordScore(thesis: CentaurThesis, asset: CentaurAsset, m: VenueMarketQuote): number {
  const mtxt = `${m.eventTitle} ${m.question}`.toLowerCase();
  if (FOREIGN_GEO_FILTER.test(mtxt)) return 0;
  if (/\b(oscar|grammy|nba|nfl|nhl|mlb|ufc|fifa|world cup|premier league|bachelor|movie|eurovision)\b/i.test(mtxt)) {
    return 0;
  }

  const ticker = asset.ticker.toLowerCase();
  const nameTokens = asset.name
    .toLowerCase()
    .replace(/\b(inc|corp|corporation|group|n\.v\.|etf|ishares|vaneck|roundhill|platforms|technologies)\b/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  let score = 0;
  if (ticker.length >= 3 && new RegExp(`\\b${ticker}\\b`, 'i').test(mtxt)) score += 75;
  for (const tok of nameTokens) {
    if (new RegExp(`\\b${tok}\\b`, 'i').test(mtxt)) score += 55;
  }

  const thesisWords = `${thesis.title} ${thesis.mustBeTrue || ''}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 5 && !['market', 'growth', 'price', 'prices', 'demand', 'higher', 'lower', 'stays', 'keeps', 'while'].includes(w));
  const hits = new Set<string>();
  for (const w of thesisWords) {
    if (mtxt.includes(w)) hits.add(w);
  }
  score += Math.min(30, hits.size * 10);
  return score >= 65 ? score : 0;
}

function toVenueView(m: VenueMarketQuote): MatchedVenueView {
  return {
    venue: m.venue,
    eventTitle: m.eventTitle,
    question: m.question,
    url: m.url,
    yesCents: Math.round(m.yesPrice * 1000) / 10,
    noCents: Math.round(m.noPrice * 1000) / 10,
    volume24hUsd: Math.round(m.volume24hUsd),
    liquidityUsd: Math.round(m.liquidityUsd),
    delta7dPct: m.delta7dPct,
    endDate: m.endDate,
    resolutionRule: m.resolutionRule,
    clobTokenId: m.clobTokenId,
    imageUrl: m.imageUrl,
  };
}

export function summarizeAssetPositions(
  positions: CentaurOpenPosition[],
): Map<number, AssetPositionSummary> {
  const grouped = new Map<number, { long: number; short: number; returns: number[] }>();
  for (const p of positions) {
    let g = grouped.get(p.assetId);
    if (!g) {
      g = { long: 0, short: 0, returns: [] };
      grouped.set(p.assetId, g);
    }
    if (p.direction === 'long') g.long++;
    else if (p.direction === 'short') g.short++;
    if (typeof p.currentReturnPercentage === 'number' && Number.isFinite(p.currentReturnPercentage)) {
      g.returns.push(p.currentReturnPercentage);
    }
  }

  const out = new Map<number, AssetPositionSummary>();
  for (const [assetId, g] of grouped.entries()) {
    const totalCount = g.long + g.short;
    const avgOpenReturnPct = g.returns.length
      ? Math.round((g.returns.reduce((a, b) => a + b, 0) / g.returns.length) * 10) / 10
      : null;
    out.set(assetId, { longCount: g.long, shortCount: g.short, totalCount, avgOpenReturnPct });
  }
  return out;
}

export function computeTraderConsensusPct(
  thesisSide: 'long' | 'short',
  backerCount: number,
  pos: AssetPositionSummary,
): number {
  if (pos.totalCount >= 4) {
    const aligned = thesisSide === 'long' ? pos.longCount : pos.shortCount;
    const raw = (aligned / pos.totalCount) * 100;
    // Blend position alignment with backer conviction so active thesis consensus stays bounded 35–95%.
    const blended = raw * 0.65 + Math.min(92, 58 + backerCount * 0.75) * 0.35;
    return Math.round(Math.min(95, Math.max(35, blended)));
  }
  return Math.round(Math.min(92, 56 + backerCount * 0.85));
}

export function matchThesisToVenues(
  thesis: CentaurThesis,
  asset: CentaurAsset,
  pos: AssetPositionSummary,
  pmCatalog: VenueMarketQuote[],
  kalshiCatalog: VenueMarketQuote[],
): ClashItem | null {
  if (thesis.kind !== 'standard' || !['active', 'emerging'].includes(thesis.status)) {
    return null;
  }
  const side = thesis.side === 'short' ? 'short' : 'long';
  const thesisText = `${asset.ticker} ${asset.name} ${thesis.title} ${thesis.statement} ${thesis.mustBeTrue || ''} ${thesis.wrongIf || ''}`;

  const matchedRule = CATALYST_RULES.find((r) => r.thesisMatch(thesis, asset, thesisText));

  const pickBest = (catalog: VenueMarketQuote[]) => {
    let best: { market: VenueMarketQuote; score: number } | null = null;
    for (const m of catalog) {
      const mtxt = `${m.eventTitle} ${m.question} ${m.tags.join(' ')}`;
      if (NOISE_MARKET_FILTER.test(mtxt)) continue;
      const baseScore = matchedRule ? matchedRule.scoreMarket(m, mtxt, asset) : fallbackKeywordScore(thesis, asset, m);
      if (baseScore <= 0) continue;
      // Prefer liquid markets and non-degenerate probabilities.
      const competitiveBonus = m.yesPrice >= 0.08 && m.yesPrice <= 0.92 ? 20 : -15;
      const liqBonus = Math.min(20, Math.log10(1 + m.liquidityUsd + m.volume24hUsd) * 3);
      const total = baseScore + competitiveBonus + liqBonus;
      if (!best || total > best.score) {
        best = { market: m, score: total };
      }
    }
    return best;
  };

  const bestPm = pickBest(pmCatalog);
  const bestKalshi = pickBest(kalshiCatalog);
  const primary = bestPm?.market ?? bestKalshi?.market ?? null;
  if (!primary) return null;

  const primaryText = `${primary.eventTitle} ${primary.question}`;
  const supportsThesis = matchedRule
    ? matchedRule.yesSupportsThesis(primaryText, thesis)
    : !isDownsideMarket(primaryText) === (side === 'long');

  const premiseProb = supportsThesis ? primary.yesPrice : 1 - primary.yesPrice;
  const premiseOddsPct = Math.round(Math.min(99, Math.max(1, premiseProb * 100)));
  const traderConsensusPct = computeTraderConsensusPct(side, thesis.backerCount, pos);
  const clashGap = Math.round(traderConsensusPct - premiseOddsPct);

  const combinedLiquidityUsd = Math.round((bestPm?.market.liquidityUsd || 0) + (bestKalshi?.market.liquidityUsd || 0));
  const combinedVolume24hUsd = Math.round((bestPm?.market.volume24hUsd || 0) + (bestKalshi?.market.volume24hUsd || 0));
  const depth = classifyDepth(combinedLiquidityUsd, combinedVolume24hUsd);

  let verdict: ClashVerdict = 'aligned';
  if (depth === 'thin') {
    verdict = 'thin_book';
  } else if (clashGap >= 25) {
    verdict = 'big_clash';
  } else if (clashGap >= 12) {
    verdict = 'watch';
  }

  // Protective ("seat belt") side: buy NO if YES supports thesis, else buy YES.
  const hedgeSide: 'yes' | 'no' = supportsThesis ? 'no' : 'yes';

  const matchExplanation = matchedRule
    ? matchedRule.explanation(thesis, asset, primary, supportsThesis)
    : `Real-money market "${primary.question}" tracks a key condition behind this ${asset.ticker} thesis.`;

  const basisRiskNote = matchedRule
    ? matchedRule.basisRisk(asset, primary)
    : `Event settlement rules apply only to "${primary.question}", not directly to ${asset.ticker}'s spot price.`;

  return {
    id: thesis.id,
    asset,
    thesis: {
      id: thesis.id,
      side,
      title: sanitizePlainText(thesis.title, 200),
      statement: sanitizePlainText(thesis.statement, 400),
      category: thesis.category,
      horizon: thesis.horizon,
      mustBeTrue: thesis.mustBeTrue ? sanitizePlainText(thesis.mustBeTrue, 300) : null,
      wrongIf: thesis.wrongIf ? sanitizePlainText(thesis.wrongIf, 300) : null,
      importance: Math.round(thesis.importance),
      backerCount: thesis.backerCount,
      crux: thesis.debate?.crux ? sanitizePlainText(thesis.debate.crux, 260) : null,
      counterpartIds: thesis.debate?.counterpartIds || [],
    },
    positions: pos,
    traderConsensusPct,
    premiseOddsPct,
    clashGap,
    verdict,
    depth,
    combinedLiquidityUsd,
    combinedVolume24hUsd,
    supportsThesis,
    hedgeSide,
    archetypeId: matchedRule?.id || 'keyword',
    matchExplanation,
    basisRiskNote,
    resolutionSummary: summarizeRule(primary.resolutionRule, 200),
    polymarket: bestPm ? toVenueView(bestPm.market) : null,
    kalshi: bestKalshi ? toVenueView(bestKalshi.market) : null,
    history: [],
    avgWinRatePct: null,
  };
}

export function buildClashBoard(
  theses: CentaurThesis[],
  assetsMap: Map<number, CentaurAsset>,
  positions: CentaurOpenPosition[],
  pmCatalog: VenueMarketQuote[],
  kalshiCatalog: VenueMarketQuote[],
): { clashes: ClashItem[]; unmatched: UnmatchedThesisItem[] } {
  const posMap = summarizeAssetPositions(positions);
  const clashes: ClashItem[] = [];
  const unmatched: UnmatchedThesisItem[] = [];

  const eligible = theses
    .filter((t) => t.kind === 'standard' && ['active', 'emerging'].includes(t.status))
    .sort((a, b) => b.importance - a.importance);

  const seenAssetMarket = new Set<string>();
  const marketUsageCount = new Map<string, number>();

  for (const t of eligible) {
    const asset = assetsMap.get(t.assetId) ?? {
      id: t.assetId,
      ticker: `ASSET-${t.assetId}`,
      symbol: null,
      name: `Asset #${t.assetId}`,
      slug: `asset-${t.assetId}`,
      assetClass: 'other',
    };
    const pos = posMap.get(t.assetId) ?? { longCount: 0, shortCount: 0, totalCount: 0, avgOpenReturnPct: null };
    const matched = matchThesisToVenues(t, asset, pos, pmCatalog, kalshiCatalog);
    const marketKey = (matched?.polymarket?.question || matched?.kalshi?.question || '').toLowerCase();
    const assetMarketKey = `${asset.ticker}::${marketKey}`;
    const usedCount = marketKey ? marketUsageCount.get(marketKey) ?? 0 : 0;

    if (matched && !seenAssetMarket.has(assetMarketKey) && usedCount < 2) {
      seenAssetMarket.add(assetMarketKey);
      if (marketKey) marketUsageCount.set(marketKey, usedCount + 1);
      clashes.push(matched);
    } else {
      unmatched.push({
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

  // Rank liquid clashes first, largest disagreement gap + importance at the top.
  const verdictRank: Record<ClashVerdict, number> = {
    big_clash: 3,
    watch: 2,
    aligned: 1,
    thin_book: 0,
  };
  clashes.sort((a, b) => {
    const vr = verdictRank[b.verdict] - verdictRank[a.verdict];
    if (vr !== 0) return vr;
    if (b.clashGap !== a.clashGap) return b.clashGap - a.clashGap;
    return b.thesis.importance - a.thesis.importance;
  });

  return { clashes, unmatched };
}
