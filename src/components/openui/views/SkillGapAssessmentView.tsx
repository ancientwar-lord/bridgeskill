import { useState } from 'react';
import { useTriggerAction } from '@openuidev/react-lang';
import { ClipboardCheck } from 'lucide-react';
import { useStreamAutoScroll } from '../../../hooks/useStreamAutoScroll';
import type { SkillGapAssessmentLevel, SkillGapItemData } from '../schemas';
import { SkillGapAssessmentRow } from '../rows/SkillGapAssessmentRow';

export function SkillGapAssessmentView({
  roleTitle,
  detectedLevel,
  skills,
}: {
  roleTitle: string;
  detectedLevel: string;
  skills: SkillGapItemData[];
}) {
  const triggerAction = useTriggerAction();
  const [ratings, setRatings] = useState<Record<string, SkillGapAssessmentLevel>>({});

  const { containerRef, onScroll, onWheel } = useStreamAutoScroll<HTMLDivElement>({
    itemCount: skills.length,
    bottomThreshold: 24,
  });

  const handleSelect = (skillId: string, level: SkillGapAssessmentLevel) => {
    if (!skillId.trim()) return;
    const nextRatings = { ...ratings };
    if (nextRatings[skillId] === level) {
      delete nextRatings[skillId];
    } else {
      nextRatings[skillId] = level;
    }
    setRatings(nextRatings);

    const assessments = skills.map((skill) => ({
      id: skill.id,
      name: skill.name,
      category: skill.category,
      level: nextRatings[skill.id] ?? null,
    }));

    triggerAction(`Updated ${skillId}`, undefined, {
      type: 'skill_gap_assessment_update',
      params: {
        roleTitle,
        detectedLevel,
        assessments,
      },
    });
  };

  return (
    <div className="p-5 space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#cad6a4] shrink-0" aria-hidden="true" />
          <h3 className="text-sm sm:text-base font-bold text-white">{roleTitle}</h3>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Select <span className="font-semibold text-emerald-300">Know</span> if you are confident
          in a skill, <span className="font-semibold text-amber-300">Basic</span> if you only know
          the basics, or leave it unmarked if you don&apos;t know it yet.
        </p>
      </div>

      <div
        ref={containerRef}
        onScroll={onScroll}
        onWheel={onWheel}
        className="h-[310px] overflow-y-auto pr-1.5 space-y-2.5"
      >
        {skills.map((skill) => (
          <SkillGapAssessmentRow
            key={skill.id}
            skill={skill}
            selectedLevel={ratings[skill.id]}
            onSelectLevel={handleSelect}
          />
        ))}
      </div>
    </div>
  );
}
