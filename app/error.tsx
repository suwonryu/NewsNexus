'use client';

import Link from 'next/link';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="news-page news-page--read">
      <section className="news-panel p-5 sm:p-7">
        <h1 className="page-title">뉴스를 불러오지 못했습니다</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">잠시 후 다시 시도하거나 다른 뉴스를 찾아보세요.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="ui-action ui-action-primary" onClick={reset}>다시 시도</button>
          <Link href="/" className="ui-action">오늘의 뉴스</Link>
          <Link href="/explore" className="ui-action">탐색</Link>
        </div>
      </section>
    </main>
  );
}
