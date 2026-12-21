import type { RoadmapTaskData, RoadmapTaskResources } from './api';

export interface CuratedResourceLink {
  title: string;
  url: string;
  source: string;
}

export interface ResolvedTaskResources {
  officialDocs: CuratedResourceLink[];
  featuredVideos: CuratedResourceLink[];
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'reference';
  }
}

function formatLinkTitle(url: string): string {
  try {
    const parsed = new URL(url);
    const domain = parsed.hostname.replace(/^www\./, '');
    const segments = parsed.pathname
      .split('/')
      .filter((s) => s.length > 0 && !/^(en|docs|v\d+|latest)$/i.test(s));
    const last = segments[segments.length - 1];
    if (last) {
      const readable = decodeURIComponent(last)
        .replace(/\.(html?|md|php)$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      if (readable.length >= 3) {
        const titled = readable.replace(/\b\w/g, (ch) => ch.toUpperCase());
        return `${titled} — ${domain}`;
      }
    }
    return domain;
  } catch {
    return 'Official Documentation';
  }
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isGenericYoutubeSearch(url: string): boolean {
  return /youtube\.com\/results\?/i.test(url);
}

function isDirectYoutubeVideo(url: string): boolean {
  return /(?:youtube\.com\/watch\?v=|youtu\.be\/)/i.test(url);
}

/**
 * Sanitizes AI-generated task resources during roadmap streaming & final validation.
 * Strips invalid URLs and generic YouTube search links.
 */
export function sanitizeTaskResources(raw: unknown): RoadmapTaskResources | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;

  const seen = new Set<string>();
  const cleanUrls = (input: unknown, filter?: (url: string) => boolean): string[] => {
    if (!Array.isArray(input)) return [];
    const out: string[] = [];
    for (const item of input) {
      if (typeof item !== 'string') continue;
      const clean = item.trim();
      if (!isSafeHttpUrl(clean) || isGenericYoutubeSearch(clean) || seen.has(clean)) continue;
      if (filter && !filter(clean)) continue;
      seen.add(clean);
      out.push(clean);
    }
    return out;
  };

  const articles = cleanUrls(obj.articles, (u) => !isDirectYoutubeVideo(u)).slice(0, 3);
  const youtubeLinks = cleanUrls(obj.youtubeLinks, isDirectYoutubeVideo).slice(0, 2);

  if (articles.length === 0 && youtubeLinks.length === 0) return undefined;
  return {
    ...(articles.length > 0 ? { articles } : {}),
    ...(youtubeLinks.length > 0 ? { youtubeLinks } : {}),
  };
}

export function resolveTaskResources(task: RoadmapTaskData): ResolvedTaskResources {
  const stored = task.resources;
  const officialDocs: CuratedResourceLink[] = [];
  const featuredVideos: CuratedResourceLink[] = [];
  const seen = new Set<string>();

  const addUrl = (target: CuratedResourceLink[], raw: string, title: string) => {
    const clean = raw.trim();
    if (!isSafeHttpUrl(clean) || seen.has(clean) || isGenericYoutubeSearch(clean)) return;
    seen.add(clean);
    target.push({
      title,
      url: clean,
      source: extractDomain(clean),
    });
  };

  for (const link of stored?.articles ?? []) {
    addUrl(officialDocs, link, formatLinkTitle(link));
  }
  for (const link of stored?.practiceLinks ?? []) {
    addUrl(officialDocs, link, formatLinkTitle(link));
  }
  for (const link of stored?.youtubeLinks ?? []) {
    if (isDirectYoutubeVideo(link)) {
      addUrl(featuredVideos, link, 'Featured Technical Talk');
    }
  }

  return { officialDocs, featuredVideos };
}
