export type ThesisSide = 'long' | 'short' | 'both';
export type ThesisHorizon = 'tactical' | 'swing' | 'structural' | null;
export type DepthTier = 'deep' | 'moderate' | 'thin';
export type ClashVerdict = 'big_clash' | 'watch' | 'aligned' | 'thin_book';
export type CategoryFilter = 'trending' | 'big_clash' | 'crypto' | 'stocks' | 'macro' | 'commodities' | 'all';

export interface CentaurAsset {
  id: number;
  ticker: string;
  symbol: string | null;
  name: string;
  slug: string;
  assetClass: string;
}

export interface CentaurThesis {
  id: number;
  assetId: number;
  kind: 'standard' | 'technical';
  side: ThesisSide;
  title: string;
  statement: string;
  category: string;
  horizon: ThesisHorizon;
  mustBeTrue: string | null;
  wrongIf: string | null;
  status: string;
  importance: number;
  backerCount: number;
  firstVoicedAt: string | null;
  lastSupportAt: string | null;
  debate: {
    crux?: string | null;
    counterpartIds?: number[];
  } | null;
}

export interface CentaurOpenPosition {
  id: number;
  direction: 'long' | 'short';
  openAt: string;
  openPrice: number | null;
  currentPrice: number | null;
  currentReturnPercentage: number | null;
  quoteSymbol: string | null;
  traderId: number;
  assetId: number;
}

export interface CentaurTraderStat {
  traderId: number;
  source: {
    platform: string;
    displayName: string;
    handle: string | null;
    avatarUrl: string | null;
    profileUrl: string | null;
    audienceCount: number | null;
  };
  summary: {
    timeBasedPerformances?: {
      '1D'?: PerformanceWindow;
      '7D'?: PerformanceWindow;
      '30D'?: PerformanceWindow;
    };
  };
}

export interface PerformanceWindow {
  window: string;
  averageReturnPercentage: number | null;
  medianReturnPercentage: number | null;
  winRatePercentage: number | null;
  sharpeRatio: number | null;
  positionsCount: number;
}

export interface CentaurBackerReason {
  id: number;
  side: 'long' | 'short';
  category: string;
  horizon: string | null;
  messageWrittenAt: string;
  hasQualifyingRow: boolean;
  source: {
    messageId: string;
    title: string | null;
    statement: string | null;
  } | null;
}

export interface CentaurBackerItem {
  traderId: number;
  traderName: string;
  muted: boolean;
  counts: boolean;
  weight: number;
  firstVoicedAt: string;
  lastVoicedAt: string;
  holding: {
    direction: 'long' | 'short';
    openPrice: number | null;
    currentPrice: number | null;
    currentReturnPercentage: number | null;
  } | null;
  reasons: CentaurBackerReason[];
}

export interface CentaurMessage {
  id: string;
  traderId: number;
  source: {
    platform: string;
    identity?: {
      displayName: string;
      handle: string | null;
      avatarUrl: string | null;
      profileUrl: string | null;
      audienceCount: number | null;
    };
    preview?: {
      platform: string;
      writtenAt: string;
      url: string | null;
      text: string | null;
    };
  };
}

export interface VenueMarketQuote {
  venue: 'polymarket' | 'kalshi';
  eventId: string;
  eventTitle: string;
  question: string;
  slug: string;
  url: string;
  yesPrice: number; // 0.01 - 0.99
  noPrice: number;  // 0.01 - 0.99
  volume24hUsd: number;
  liquidityUsd: number;
  delta1dPct: number | null;
  delta7dPct: number | null;
  endDate: string | null;
  resolutionRule: string;
  clobTokenId: string | null;
  imageUrl: string | null;
  tags: string[];
}

export interface MatchedVenueView {
  venue: 'polymarket' | 'kalshi';
  eventTitle: string;
  question: string;
  url: string;
  yesCents: number;
  noCents: number;
  volume24hUsd: number;
  liquidityUsd: number;
  delta7dPct: number | null;
  endDate: string | null;
  resolutionRule: string;
  clobTokenId: string | null;
  imageUrl: string | null;
}

export interface AssetPositionSummary {
  longCount: number;
  shortCount: number;
  totalCount: number;
  avgOpenReturnPct: number | null;
}

export type ProbPoint = [number, number]; // [unixSec, pct 0..100]

export interface ClashItem {
  id: number;
  asset: CentaurAsset;
  thesis: {
    id: number;
    side: 'long' | 'short';
    title: string;
    statement: string;
    category: string;
    horizon: ThesisHorizon;
    mustBeTrue: string | null;
    wrongIf: string | null;
    importance: number;
    backerCount: number;
    crux: string | null;
    counterpartIds: number[];
  };
  positions: AssetPositionSummary;
  traderConsensusPct: number;
  premiseOddsPct: number;
  clashGap: number;
  verdict: ClashVerdict;
  depth: DepthTier;
  combinedLiquidityUsd: number;
  combinedVolume24hUsd: number;
  supportsThesis: boolean; // true = YES on PM backs the thesis; false = YES triggers wrongIf
  hedgeSide: 'yes' | 'no'; // protective side for a holder aligned with the thesis
  archetypeId: string;
  matchExplanation: string;
  basisRiskNote: string;
  resolutionSummary: string;
  polymarket: MatchedVenueView | null;
  kalshi: MatchedVenueView | null;
  history: ProbPoint[];
  avgWinRatePct: number | null;
}

export interface UnmatchedThesisItem {
  id: number;
  asset: CentaurAsset;
  side: ThesisSide;
  title: string;
  statement: string;
  category: string;
  horizon: ThesisHorizon;
  mustBeTrue: string | null;
  wrongIf: string | null;
  importance: number;
  backerCount: number;
  positions: AssetPositionSummary;
}

export interface BackerReceipt {
  traderId: number;
  displayName: string;
  handle: string | null;
  platform: string;
  avatarUrl: string | null;
  profileUrl: string | null;
  audienceCount: number | null;
  winRate30d: number | null;
  avgReturn30d: number | null;
  positionsCount30d: number | null;
  holding: {
    direction: 'long' | 'short';
    openPrice: number | null;
    currentReturnPercentage: number | null;
  } | null;
  quoteTitle: string | null;
  quoteStatement: string | null;
  postUrl: string | null;
  writtenAt: string | null;
}

export interface ClashDetailResponse {
  clash: ClashItem;
  receipts: BackerReceipt[];
  counterpart: {
    id: number;
    side: ThesisSide;
    title: string;
    statement: string;
    mustBeTrue: string | null;
    wrongIf: string | null;
    backerCount: number;
  } | null;
  contextNote: string | null;
}

export interface HedgeCalculation {
  positionUsd: number;
  expectedDropPct: number;
  targetProtectionUsd: number;
  hedgeSide: 'yes' | 'no';
  hedgeSidePrice: number;
  shares: number;
  hedgeCostUsd: number;
  hedgeCostPct: number;
  grossPayoutUsd: number;
  netProfitIfTriggeredUsd: number;
  payoutMultiple: number;
  liquidityWarning: string | null;
}
