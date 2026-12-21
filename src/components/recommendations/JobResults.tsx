import { Building2, ExternalLink, MapPin } from 'lucide-react';
import type { CanonicalJob } from '../../lib/recommendationsSchemas';

interface JobResultsProps {
  jobs: CanonicalJob[];
}

export function JobResults({ jobs }: JobResultsProps) {
  if (jobs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-[#081124]/60 p-6 text-center text-xs text-slate-400">
        No matching job openings in cache. Select a job source and click Refresh live data.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {jobs.map((job) => (
        <article
          key={job.jobId}
          className="rounded-2xl border border-[#a7b785]/22 bg-[#091326]/90 p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white leading-snug">{job.title}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-[#cad6a4]" aria-hidden="true" />
                  <span>{job.company}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>{job.location}</span>
                </span>
                {job.postedAt && <span>· {job.postedAt}</span>}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="rounded-full border border-white/15 bg-[#050c1b] px-2.5 py-0.5 text-[10px] font-mono text-slate-300">
                {job.sourceName}
              </span>
              <span
                className="rounded-full border border-[#cad6a4]/40 bg-[#a7b785]/15 px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#eef4de]"
                title="Deterministic match indicator (Known=1, Basic=0.5, Gap=0); not an eligibility guarantee"
              >
                {typeof job.matchScore === 'number' ? `${job.matchScore}% match` : 'Match: N/A'}
              </span>
            </div>
          </div>

          {job.descriptionStatus === 'unavailable' && (
            <p className="text-[11px] text-amber-300/90">
              Full description unavailable from provider — requirement matching is incomplete.
            </p>
          )}

          {(job.matchedSkills.length > 0 || job.missingSkills.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {job.matchedSkills.slice(0, 6).map((s) => (
                <span
                  key={`m-${s}`}
                  className="rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-200"
                >
                  ✓ {s}
                </span>
              ))}
              {job.missingSkills.slice(0, 6).map((s) => (
                <span
                  key={`g-${s}`}
                  className="rounded-lg border border-indigo-400/30 bg-indigo-500/12 px-2 py-0.5 text-[10px] font-medium text-indigo-200"
                >
                  Gap: {s}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={job.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#050c1b] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#cad6a4]/60 hover:text-white"
            >
              <span>View source</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            {job.applyUrl && (
              <a
                href={job.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-linear-to-r from-[#cad6a4] to-[#a7b785] px-2.5 py-1 text-[11px] font-bold text-[#08100a]"
              >
                <span>Apply</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
