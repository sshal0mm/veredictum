import { computed, ref } from 'vue';
import type {
  CategoryFilter,
  ClashDetailResponse,
  ClashItem,
  ClashVerdict,
  UnmatchedThesisItem,
} from '../../server/utils/types';
import { useToast } from './useToast';

export interface ClashesPayload {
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

const board = ref<ClashesPayload | null>(null);
const loading = ref(false);
const loadErr = ref<string | null>(null);
const activeCategory = ref<CategoryFilter>('trending');
const searchOpen = ref(false);
const detailCache = new Map<number, ClashDetailResponse>();
const clashSeed = new Map<number, ClashItem>();

export function useVeredictum() {
  const toast = useToast();

  async function fetchBoard(force = false) {
    if (loading.value) return;
    loading.value = true;
    loadErr.value = null;
    try {
      const url = force ? '/api/clashes?refresh=1' : '/api/clashes';
      const data = await $fetch<ClashesPayload>(url);
      board.value = data;
      for (const c of [...data.hero, ...data.clashes]) {
        clashSeed.set(c.id, c);
      }
      if (force) toast.success('Feeds updated', `${data.summary.matchedCount} theses matched against live odds`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load live feeds';
      loadErr.value = msg;
      toast.error('Unable to refresh feeds', msg);
    } finally {
      loading.value = false;
    }
  }

  function seedClash(clash: ClashItem) {
    clashSeed.set(clash.id, clash);
  }

  function getSeededClash(id: number): ClashItem | null {
    return clashSeed.get(id) ?? board.value?.clashes.find((c) => c.id === id) ?? null;
  }

  async function loadDetail(thesisId: number): Promise<ClashDetailResponse> {
    const cached = detailCache.get(thesisId);
    if (cached) return cached;
    const data = await $fetch<ClashDetailResponse>(`/api/clash/${thesisId}`);
    detailCache.set(thesisId, data);
    return data;
  }

  const filteredClashes = computed(() => {
    const items = board.value?.clashes || [];
    const cat = activeCategory.value;
    if (cat === 'trending' || cat === 'all') return items;
    if (cat === 'big_clash') return items.filter((c) => c.verdict === 'big_clash');
    if (cat === 'crypto') return items.filter((c) => c.asset.assetClass === 'crypto');
    if (cat === 'stocks') return items.filter((c) => c.asset.assetClass === 'equities' && c.thesis.category !== 'Macro');
    if (cat === 'macro') {
      return items.filter(
        (c) =>
          c.thesis.category === 'Macro' ||
          c.thesis.category === 'Sentiment' ||
          c.asset.ticker === 'SP500',
      );
    }
    if (cat === 'commodities') return items.filter((c) => c.asset.assetClass === 'commodities' || c.asset.assetClass === 'fx');
    return items;
  });

  const categoryCounts = computed(() => {
    const items = board.value?.clashes || [];
    return {
      trending: items.length,
      big_clash: items.filter((c) => c.verdict === 'big_clash').length,
      crypto: items.filter((c) => c.asset.assetClass === 'crypto').length,
      stocks: items.filter((c) => c.asset.assetClass === 'equities' && c.thesis.category !== 'Macro').length,
      macro: items.filter(
        (c) =>
          c.thesis.category === 'Macro' ||
          c.thesis.category === 'Sentiment' ||
          c.asset.ticker === 'SP500',
      ).length,
      commodities: items.filter((c) => c.asset.assetClass === 'commodities' || c.asset.assetClass === 'fx').length,
      all: items.length + (board.value?.unmatched.length || 0),
    };
  });

  return {
    board,
    loading,
    loadErr,
    activeCategory,
    searchOpen,
    filteredClashes,
    categoryCounts,
    fetchBoard,
    seedClash,
    getSeededClash,
    loadDetail,
  };
}

export function compactUsd(usd: number | null | undefined): string {
  const v = Number(usd || 0);
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${Math.round(v)}`;
}

export function fmtCents(c: number | null | undefined): string {
  if (typeof c !== 'number' || !Number.isFinite(c)) return '—';
  return `${Number.isInteger(c) ? c : c.toFixed(1)}¢`;
}

export function verdictSummary(v: ClashVerdict): { label: string; toneClass: string } {
  switch (v) {
    case 'big_clash':
      return { label: 'Big clash', toneClass: 'text-no' };
    case 'watch':
      return { label: 'Shaky odds', toneClass: 'text-amber' };
    case 'aligned':
      return { label: 'Odds agree', toneClass: 'text-yes' };
    default:
      return { label: 'Low liquidity', toneClass: 'text-dim' };
  }
}

export function depthLabel(depth: 'deep' | 'moderate' | 'thin'): { label: string; cls: string } {
  if (depth === 'deep') return { label: 'High liquidity', cls: 'vd-depth-deep' };
  if (depth === 'moderate') return { label: 'Moderate liquidity', cls: 'vd-depth-moderate' };
  return { label: 'Low liquidity', cls: 'vd-depth-thin' };
}

export function agoLabel(iso: string | null | undefined): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return 'just now';
  const mins = Math.round(diff / 60_000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}
