import { Loader2, RefreshCw } from 'lucide-react';
import type { RecommendationStatusResponse } from '../../lib/recommendationsSchemas';

interface RecommendationRefreshButtonProps {
  status: RecommendationStatusResponse | null;
  loading: boolean;
  disabled?: boolean;
  onRefresh: () => void;
}

export function RecommendationRefreshButton({
  status,
  loading,
  disabled = false,
  onRefresh,
}: RecommendationRefreshButtonProps) {
  const canRun = Boolean(status?.monidConfigured && status?.monidCostCapsConfigured) && !disabled;

  return (
    <button
      type="button"
      disabled={loading || !canRun}
      onClick={onRefresh}
      className="inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] px-4 py-2 text-xs font-bold text-[#08100a] shadow-md shadow-[#8d9e6e]/25 transition hover:from-[#d7e3b3] hover:to-[#b8c796] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
    </button>
  );
}
