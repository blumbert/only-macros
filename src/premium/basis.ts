import type { AiReport } from './aiSearch';

/** "https://www.chipotle.com/nutrition" → "chipotle.com". */
export function siteName(url: string): string | null {
  const host = /^https?:\/\/(?:[^/@]*@)?([^/:?#]+)/i.exec(url)?.[1]?.toLowerCase();
  return host?.replace(/^(?:www\d?|m)\./, '') || null;
}

/**
 * Where an answer's numbers came from, in a few words. Published numbers name
 * the site they were read on: a restaurant's bowl has no label to speak of.
 */
export function basisLine({ basis, sources }: Pick<AiReport, 'basis' | 'sources'>): string {
  if (basis === 'similar_products') return 'Estimate: similar products';
  if (basis === 'general_knowledge') return 'Estimate: typical values';
  const site = sources.length ? siteName(sources[0].url) : null;
  return site ? `From ${site}` : 'From published nutrition';
}
