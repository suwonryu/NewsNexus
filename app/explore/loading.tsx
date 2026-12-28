export default function Loading() {
  return (
    <main className="news-page" role="status" aria-label="뉴스를 불러오는 중">
      <div className="mb-5 h-9 w-48 max-w-full animate-pulse rounded-md bg-slate-200 dark:bg-white/10" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {[0, 1].map(index => (
          <div key={index} className="news-panel space-y-4 p-5 animate-pulse">
            <div className="h-6 w-2/3 rounded-md bg-slate-200 dark:bg-white/10" />
            <div className="h-4 w-full rounded-md bg-slate-100 dark:bg-white/10" />
            <div className="h-4 w-4/5 rounded-md bg-slate-100 dark:bg-white/10" />
            <div className="h-4 w-3/5 rounded-md bg-slate-100 dark:bg-white/10" />
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-slate-600 dark:text-slate-400" aria-live="polite">뉴스를 불러오고 있습니다.</p>
    </main>
  );
}
