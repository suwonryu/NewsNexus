import Link from 'next/link';
import type { DailyBriefingArticle } from '../services/dailyBriefing';

export function BriefingArticleCard({ article }: { article: DailyBriefingArticle }) {
  const className = 'group flex min-h-14 items-center justify-between gap-3 px-3 py-3 hover:bg-slate-50 dark:hover:bg-white/5 sm:px-4';
  const content = (
    <>
      <div className="min-w-0">
        <h3 className="text-base font-[680] leading-6 group-hover:text-[#0066cc] dark:group-hover:text-[#2997ff]">{article.title}</h3>
        <p className="mt-1 break-all text-xs text-slate-600 dark:text-slate-400">
          {article.sourceName} · {article.id !== null ? '요약 기사' : '원문 새 창'}
        </p>
      </div>
      <span aria-hidden="true" className="shrink-0 text-slate-500">{article.id !== null ? '→' : '↗'}</span>
    </>
  );
  return article.id !== null ? (
    <Link href={`/news/${article.id}`} className={className}>{content}</Link>
  ) : (
    <a href={article.link} target="_blank" rel="noreferrer" className={className}>{content}</a>
  );
}
