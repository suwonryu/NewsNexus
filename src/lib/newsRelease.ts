// No stage configured preserves the previous P3/P4 opt-in behaviour.
export function rollout(stage: string | undefined, bucket: number) {
  if (stage === undefined || stage === '100') return true;
  if (stage === 'internal') return process.env.NEWS_INTERNAL_PREVIEW === 'true';
  return (stage === '5' || stage === '25') && Number.isInteger(bucket) && bucket >= 0 && bucket < Number(stage);
}

export function indexing() {
  return process.env.NEWS_READ_STAGE === '100' && process.env.NEWS_INDEX_ENABLED === 'true' &&
    process.env.NEWS_EVENTS_ENABLED === 'true';
}

export function sitemapEnabled() {
  return indexing() && process.env.NEWS_SITEMAP_ENABLED === 'true';
}
