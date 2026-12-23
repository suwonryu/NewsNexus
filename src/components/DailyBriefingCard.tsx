import type { DailyBriefingResponse } from '../services/dailyBriefing';
import { normalizeEditorialText } from '../services/contentPresentation';

interface DailyBriefingCardProps {
  briefing: DailyBriefingResponse;
}

export default function DailyBriefingCard({ briefing }: DailyBriefingCardProps) {
  if (briefing.status !== 'READY' || !briefing.summary) {
    return (
      <section id="briefing-summary" className="news-panel p-4 sm:p-5">
        <h2 className="section-title">핵심 흐름</h2>
        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">이날 정리된 요약이 없습니다.</p>
      </section>
    );
  }

  return (
    <section id="briefing-summary" className="news-panel p-4 sm:p-6" aria-labelledby="briefing-summary-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="briefing-summary-heading" className="section-title">핵심 흐름</h2>
        <time className="text-sm text-slate-600 dark:text-slate-400" dateTime={briefing.date}>{briefing.date}</time>
      </div>
      <p className="mt-4 max-w-[75ch] whitespace-pre-line text-[15px] leading-7 text-slate-700 dark:text-slate-200 sm:text-lg sm:leading-8">
        {normalizeEditorialText(briefing.summary, Number.POSITIVE_INFINITY)}
      </p>
      {briefing.keywords.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="핵심 주제">
          {briefing.keywords.map(keyword => (
            <li key={keyword} className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200 sm:text-sm">{keyword}</li>
          ))}
        </ul>
      )}
      <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-200 pt-4 dark:border-white/15 sm:gap-5">
        <AnalysisCount label="관련 뉴스" value={briefing.articleCount} />
        <AnalysisCount label="언론사" value={briefing.sourceCount} suffix="곳" />
        <AnalysisCount label="대표 기사" value={briefing.featuredArticles.length} />
      </dl>
    </section>
  );
}

function AnalysisCount({ label, value, suffix = '건' }: { label: string; value: number; suffix?: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">{label}</dt>
      <dd className="mt-1 text-xl font-[750] tabular-nums tracking-tight sm:text-2xl">{value}{suffix}</dd>
    </div>
  );
}
