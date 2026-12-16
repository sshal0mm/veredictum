import { describe, expect, it } from 'vitest';
import { buildClashBoard, matchThesisToVenues } from '../server/utils/matcher';
import type { CentaurAsset, CentaurOpenPosition, CentaurThesis, VenueMarketQuote } from '../server/utils/types';
import { classifyDepth, selectBestPolymarketSubmarket } from '../server/utils/venues';

const sp500Asset: CentaurAsset = {
  id: 839,
  ticker: 'SP500',
  symbol: 'SPY',
  name: 'S&P 500',
  slug: 'sp500',
  assetClass: 'equities',
};

const longSp500Thesis: CentaurThesis = {
  id: 884,
  assetId: 839,
  kind: 'standard',
  side: 'long',
  title: 'Recession fear and drawdowns are buying opportunities in the S&P 500',
  statement: 'Recession fears remain overblown as growth holds.',
  category: 'Macro',
  horizon: 'swing',
  mustBeTrue: 'No US recession materializes.',
  wrongIf: 'A recession materializes and the index fails to recover.',
  status: 'active',
  importance: 273,
  backerCount: 41,
  firstVoicedAt: '2026-12-01T00:00:00Z',
  lastSupportAt: '2026-12-16T00:00:00Z',
  debate: null,
};

const recessionMarket: VenueMarketQuote = {
  venue: 'polymarket',
  eventId: 'rec-2027',
  eventTitle: 'US recession by end of 2027?',
  question: 'US recession by end of 2027?',
  slug: 'us-recession-by-end-of-2027',
  url: 'https://polymarket.com/event/us-recession-by-end-of-2027',
  yesPrice: 0.55,
  noPrice: 0.45,
  volume24hUsd: 80_000,
  liquidityUsd: 240_000,
  delta1dPct: 4,
  delta7dPct: 12,
  endDate: '2027-12-31T00:00:00Z',
  resolutionRule: 'Resolves Yes if NBER declares a US recession or two negative GDP quarters occur.',
  clobTokenId: 'tok-1',
  imageUrl: null,
  tags: ['economics'],
};

const trashMovieMarket: VenueMarketQuote = {
  venue: 'polymarket',
  eventId: 'movie-1',
  eventTitle: 'Highest grossing movie in 2026?',
  question: 'Will Avatar win?',
  slug: 'highest-grossing-movie-2026',
  url: 'https://polymarket.com/event/highest-grossing-movie-2026',
  yesPrice: 0.5,
  noPrice: 0.5,
  volume24hUsd: 900_000,
  liquidityUsd: 1_500_000,
  delta1dPct: 0,
  delta7dPct: 0,
  endDate: null,
  resolutionRule: 'Box office.',
  clobTokenId: 'tok-2',
  imageUrl: null,
  tags: ['culture'],
};

describe('matcher & venue filtering', () => {
  it('inverts polarity for wrong-if markets (US recession YES hurts SP500 long) and flags big clash', () => {
    const pos = { longCount: 18, shortCount: 2, totalCount: 20, avgOpenReturnPct: 1.8 };
    const clash = matchThesisToVenues(longSp500Thesis, sp500Asset, pos, [recessionMarket, trashMovieMarket], []);

    expect(clash).not.toBeNull();
    expect(clash!.supportsThesis).toBe(false);
    // 55% recession odds -> 45% premise odds; ~89% trader consensus -> clashGap >= 40
    expect(clash!.premiseOddsPct).toBe(45);
    expect(clash!.hedgeSide).toBe('yes');
    expect(clash!.verdict).toBe('big_clash');
    expect(clash!.depth).toBe('deep');
  });

  it('rejects unrelated high-volume culture/movie and tabloid/affairs markets', () => {
    const pos = { longCount: 18, shortCount: 2, totalCount: 20, avgOpenReturnPct: 1.8 };
    expect(matchThesisToVenues(longSp500Thesis, sp500Asset, pos, [trashMovieMarket], [])).toBeNull();

    const nvdaAsset: CentaurAsset = { id: 822, ticker: 'NVDA', symbol: 'NVDA', name: 'NVIDIA', slug: 'nvda', assetClass: 'equities' };
    const nvdaThesis: CentaurThesis = { ...longSp500Thesis, id: 7251, assetId: 822, title: 'Hyperscaler AI spending keeps demand for NVIDIA compute strong' };
    const gossipMarket: VenueMarketQuote = { ...trashMovieMarket, eventTitle: 'Jensen Huang affairs', question: 'Will 5 Jensen Huang affairs be reported?' };
    expect(matchThesisToVenues(nvdaThesis, nvdaAsset, pos, [gossipMarket], [])).toBeNull();
  });

  it('avoids degenerate 0.002 strikes when selecting best submarket', () => {
    const picked = selectBestPolymarketSubmarket([
      {
        question: 'BTC reaches $95k?',
        outcomePrices: '["0.0025", "0.9975"]',
        liquidityNum: 4_000_000,
        volume24hr: 900_000,
        active: true,
        closed: false,
      },
      {
        question: 'BTC reaches $85k?',
        outcomePrices: '["0.42", "0.58"]',
        liquidityNum: 300_000,
        volume24hr: 120_000,
        active: true,
        closed: false,
      },
    ]);
    expect(picked?.question).toBe('BTC reaches $85k?');
  });

  it('classifies thin books and never labels them big_clash', () => {
    expect(classifyDepth(5_000, 1_000)).toBe('thin');
    expect(classifyDepth(25_000, 1_000)).toBe('moderate');
    expect(classifyDepth(150_000, 1_000)).toBe('deep');

    const thinRecession = { ...recessionMarket, liquidityUsd: 4_000, volume24hUsd: 800 };
    const assetsMap = new Map<number, CentaurAsset>([[839, sp500Asset]]);
    const positions: CentaurOpenPosition[] = [];
    const board = buildClashBoard([longSp500Thesis], assetsMap, positions, [thinRecession], []);
    expect(board.clashes[0]?.verdict).toBe('thin_book');
  });

  it('deduplicates repeated (ticker, market) pairs and caps shared proxy markets at 2', () => {
    const t2: CentaurThesis = { ...longSp500Thesis, id: 885, importance: 150, title: 'S&P 500 soft landing continues' };
    const assetsMap = new Map<number, CentaurAsset>([[839, sp500Asset]]);
    const board = buildClashBoard([longSp500Thesis, t2], assetsMap, [], [recessionMarket], []);
    expect(board.clashes).toHaveLength(1);
    expect(board.clashes[0]?.id).toBe(884);
    expect(board.unmatched).toHaveLength(1);
    expect(board.unmatched[0]?.id).toBe(885);
  });
});
