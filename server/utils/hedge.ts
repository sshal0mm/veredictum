import type { HedgeCalculation } from './types';

export interface HedgeInput {
  positionUsd: number;
  expectedDropPct: number;
  hedgeSide: 'yes' | 'no';
  hedgeSidePrice: number; // 0.01 - 0.99
  liquidityUsd?: number;
}

/**
 * Computes binary prediction-market protection sizing ("seat belt") to offset an expected
 * portfolio drawdown if a trade thesis's invalidation trigger hits.
 */
export function calculateProtection(input: HedgeInput): HedgeCalculation {
  const positionUsd = Math.max(0, Number.isFinite(input.positionUsd) ? input.positionUsd : 0);
  const expectedDropPct = Math.min(95, Math.max(1, Number.isFinite(input.expectedDropPct) ? input.expectedDropPct : 20));
  const hedgeSidePrice = Math.min(0.97, Math.max(0.02, Number.isFinite(input.hedgeSidePrice) ? input.hedgeSidePrice : 0.5));

  const targetProtectionUsd = round2(positionUsd * (expectedDropPct / 100));
  const netProfitPerShare = Math.max(0.01, 1 - hedgeSidePrice);

  // Shares sized so net profit (payout minus stake) covers targetProtectionUsd.
  const shares = positionUsd > 0 ? Math.max(1, Math.round(targetProtectionUsd / netProfitPerShare)) : 0;
  const hedgeCostUsd = round2(shares * hedgeSidePrice);
  const grossPayoutUsd = round2(shares * 1);
  const netProfitIfTriggeredUsd = round2(grossPayoutUsd - hedgeCostUsd);
  const hedgeCostPct = positionUsd > 0 ? round2((hedgeCostUsd / positionUsd) * 100) : 0;
  const payoutMultiple = hedgeCostUsd > 0 ? round2(grossPayoutUsd / hedgeCostUsd) : 0;

  let liquidityWarning: string | null = null;
  if (typeof input.liquidityUsd === 'number' && input.liquidityUsd > 0 && hedgeCostUsd > input.liquidityUsd * 0.05) {
    liquidityWarning = `Your ~$${Math.round(hedgeCostUsd).toLocaleString('en-US')} hedge exceeds 5% of current book liquidity ($${Math.round(input.liquidityUsd).toLocaleString('en-US')}); expect slippage on fill.`;
  }

  return {
    positionUsd: round2(positionUsd),
    expectedDropPct: round2(expectedDropPct),
    targetProtectionUsd,
    hedgeSide: input.hedgeSide,
    hedgeSidePrice: round2(hedgeSidePrice),
    shares,
    hedgeCostUsd,
    hedgeCostPct,
    grossPayoutUsd,
    netProfitIfTriggeredUsd,
    payoutMultiple,
    liquidityWarning,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
