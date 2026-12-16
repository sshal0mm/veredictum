import { describe, expect, it } from 'vitest';
import { calculateProtection } from '../server/utils/hedge';

describe('calculateProtection', () => {
  it('sizes binary hedge shares so net payout offsets expected drawdown', () => {
    const res = calculateProtection({
      positionUsd: 2000,
      expectedDropPct: 20,
      hedgeSide: 'no',
      hedgeSidePrice: 0.4,
      liquidityUsd: 500_000,
    });

    // Target protection = $400. Net profit per share = $0.60 -> 667 shares -> $266.80 cost
    expect(res.targetProtectionUsd).toBe(400);
    expect(res.shares).toBe(667);
    expect(res.hedgeCostUsd).toBe(266.8);
    expect(res.hedgeCostPct).toBe(13.34);
    expect(res.netProfitIfTriggeredUsd).toBe(400.2);
    expect(res.payoutMultiple).toBe(2.5);
    expect(res.liquidityWarning).toBeNull();
  });

  it('flags liquidity warning when hedge exceeds 5% of market book liquidity', () => {
    const res = calculateProtection({
      positionUsd: 50_000,
      expectedDropPct: 30,
      hedgeSide: 'yes',
      hedgeSidePrice: 0.35,
      liquidityUsd: 20_000,
    });

    expect(res.targetProtectionUsd).toBe(15_000);
    expect(res.liquidityWarning).toContain('exceeds 5% of current book liquidity');
  });

  it('clamps extreme prices and handles zero position safely', () => {
    const res = calculateProtection({
      positionUsd: 0,
      expectedDropPct: 20,
      hedgeSide: 'no',
      hedgeSidePrice: 0.001,
    });

    expect(res.shares).toBe(0);
    expect(res.hedgeCostUsd).toBe(0);
    expect(res.hedgeSidePrice).toBe(0.02);
  });
});
