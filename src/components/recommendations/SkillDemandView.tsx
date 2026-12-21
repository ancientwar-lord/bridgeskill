import type { SkillDemandItem } from '../../lib/recommendationsSchemas';

interface SkillDemandViewProps {
  items: SkillDemandItem[];
  sampleSize: number;
  fetchedAt: string | null;
  activeFilterSkillId: string | null;
  onToggleFilterSkill: (skillId: string) => void;
}

const STATE_BADGE: Record<SkillDemandItem['userState'], string> = {
  know: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  basic: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  gap: 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200',
  unassessed: 'border-white/15 bg-slate-900/80 text-slate-300',
};

export function SkillDemandView({
  items,
  sampleSize,
  fetchedAt,
  activeFilterSkillId,
  onToggleFilterSkill,
}: SkillDemandViewProps) {
  if (items.length === 0 || sampleSize === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-[#081124]/60 p-4 text-xs text-slate-400">
        Skill demand is unavailable until job descriptions are fetched.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          <strong className="text-[#e4edd0]">In the fetched sample</strong> · detected across{' '}
          <span className="font-mono text-[#cad6a4]">{sampleSize}</span> job description(s)
          (click any skill to filter locally)
        </span>
        {fetchedAt && (
          <span className="font-mono text-[10px]">
            Fetched: {new Date(fetchedAt).toLocaleString()}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {items.map((item) => {
          const selected = activeFilterSkillId === item.skillId;
          return (
            <button
              key={item.skillId}
              type="button"
              onClick={() => onToggleFilterSkill(item.skillId)}
              aria-pressed={selected}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                selected
                  ? 'border-[#cad6a4] bg-[#a7b785]/25 text-white ring-1 ring-[#cad6a4]/60'
                  : STATE_BADGE[item.userState]
              }`}
            >
              <span>{item.skillName}</span>
              <span className="font-mono text-[10px] opacity-85">
                {item.jobCount}/{item.sampleSize} ({item.percentage}%)
              </span>
              {typeof item.trendDeltaPctPoints === 'number' && (
                <span
                  className={`font-mono text-[10px] ${
                    item.trendDeltaPctPoints >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                  title={
                    item.previousFetchedAt
                      ? `Compared with snapshot from ${new Date(item.previousFetchedAt).toLocaleString()}`
                      : undefined
                  }
                >
                  {item.trendDeltaPctPoints >= 0 ? '+' : ''}
                  {item.trendDeltaPctPoints}pp
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
