import type { SkillGapAssessmentLevel, SkillGapItemData } from '../schemas';

const SKILL_LEVEL_OPTIONS: ReadonlyArray<{
  value: SkillGapAssessmentLevel;
  label: string;
  activeClass: string;
}> = [
  {
    value: 'know',
    label: 'Know',
    activeClass: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
  },
  {
    value: 'basic',
    label: 'Basic',
    activeClass: 'border-amber-400/60 bg-amber-500/20 text-amber-200',
  },
];

interface SkillGapAssessmentRowProps {
  skill: SkillGapItemData;
  selectedLevel: SkillGapAssessmentLevel | undefined;
  onSelectLevel: (skillId: string, level: SkillGapAssessmentLevel) => void;
}

export function SkillGapAssessmentRow({
  skill,
  selectedLevel,
  onSelectLevel,
}: SkillGapAssessmentRowProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#0d182d] px-3.5 py-3">
      <div className="min-w-0">
        <p className="text-xs sm:text-[13px] font-semibold text-white truncate">{skill.name}</p>
        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mt-0.5">
          {skill.category}
        </p>
      </div>

      <div
        className="flex items-center gap-1.5 shrink-0"
        role="group"
        aria-label={`Rate ${skill.name}`}
      >
        {SKILL_LEVEL_OPTIONS.map((opt) => {
          const isSelected = selectedLevel === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              data-skill-id={skill.id}
              data-skill-level={opt.value}
              aria-pressed={isSelected}
              onClick={() => onSelectLevel(skill.id, opt.value)}
              className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                isSelected
                  ? opt.activeClass
                  : 'border-white/10 bg-[#091224] text-slate-300 hover:border-[#cad6a4]/40 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
