import path from 'node:path';
import { readFileSync } from 'node:fs';
const release = JSON.parse(readFileSync(new URL('./news-release.json', import.meta.url), 'utf8'));

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: Object.fromEntries(Object.entries(release).filter(([key]) =>
    ['NEWS_EVENTS_ENABLED','NEWS_EDITIONS_ENABLED','NEWS_READ_STAGE','NEWS_INDEX_ENABLED',
      'NEWS_SITEMAP_ENABLED','NEWS_RELEASE_ID'].includes(key))),
  // Keep canonical and robots in the initial head for every user agent.
  htmlLimitedBots: /.*/,
  reactStrictMode: true,
  outputFileTracingRoot: path.join(process.cwd()),
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
