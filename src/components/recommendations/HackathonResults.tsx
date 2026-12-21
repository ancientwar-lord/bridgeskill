import { Calendar, ExternalLink, Globe, MapPin, Trophy } from 'lucide-react';
import type { CanonicalHackathon } from '../../lib/recommendationsSchemas';

interface HackathonResultsProps {
  hackathons: CanonicalHackathon[];
}

export function HackathonResults({ hackathons }: HackathonResultsProps) {
  if (hackathons.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-[#081124]/60 p-6 text-center text-xs text-slate-400">
        No active hackathons cached yet. Use Refresh live data to fetch current HackList listings.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {hackathons.map((h) => (
        <article
          key={h.hackathonId}
          className="rounded-2xl border border-[#a7b785]/22 bg-[#091326]/90 p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white leading-snug">{h.title}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {h.organizer}
                {h.aggregatorBadge && (
                  <span className="ml-2 inline-block rounded-md border border-slate-500/35 bg-slate-800/60 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                    {h.aggregatorBadge} (aggregator)
                  </span>
                )}
              </p>
            </div>
            <span className="rounded-full border border-[#cad6a4]/30 bg-[#a7b785]/12 px-2.5 py-0.5 text-[10px] font-mono uppercase text-[#cad6a4]">
              {h.sourceName} · {h.statusNormalized}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
            {h.dateTextRaw && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#cad6a4]" aria-hidden="true" />
                <span>{h.dateTextRaw}</span>
                {h.statusRaw && <span className="text-slate-400">({h.statusRaw})</span>}
              </span>
            )}
            {h.locationRaw && (
              <span className="inline-flex items-center gap-1">
                {h.isOnline ? (
                  <Globe className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                )}
                <span>{h.locationRaw}</span>
              </span>
            )}
            {h.prizeRaw && (
              <span className="inline-flex items-center gap-1 text-[#e4edd0]">
                <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>{h.prizeRaw}</span>
              </span>
            )}
          </div>

          {h.themes.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {h.themes.map((t) => (
                <span
                  key={t}
                  className="rounded-lg border border-white/10 bg-[#050c1b] px-2 py-0.5 text-[10px] font-medium text-slate-300"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={h.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#050c1b] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-[#cad6a4]/60 hover:text-white"
            >
              <span>View on HackList</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            {h.officialUrl && (
              <a
                href={h.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#cad6a4]/40 bg-[#a7b785]/15 px-2.5 py-1 text-[11px] font-semibold text-[#eef4de] hover:bg-[#a7b785]/25"
              >
                <span>Official page</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
