import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { ArticleListItem } from '../types/article';

type AvailabilityFilter = 'all' | 'detail' | 'source';

interface SubMenuProps {
  selectedDate: string | null;
  items: ArticleListItem[];
  selectedArticleKey: string | null;
  isLoading: boolean;
  hasMore: boolean;
  loadMoreError: boolean;
  onSelectArticle: (article: ArticleListItem) => void;
  onLoadMore: () => void;
}

function SubMenu({
  selectedDate,
  items,
  selectedArticleKey,
  isLoading,
  hasMore,
  loadMoreError,
  onSelectArticle,
  onLoadMore,
}: SubMenuProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef(new Map<string, HTMLLIElement>());
  const previousSelectedKeyRef = useRef<string | null>(null);
  const previousSelectedItemIndexRef = useRef(-1);
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('all');
  const shouldHandleInPlaceNavigation = (event: MouseEvent<HTMLAnchorElement>) =>
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey;

  useEffect(() => {
    setQuery('');
    setSourceFilter('all');
    setAvailabilityFilter('all');
  }, [selectedDate]);

  const sourceOptions = useMemo(
    () => [...new Set(items.map((article) => article.sourceName))].sort((a, b) => a.localeCompare(b, 'ko')),
    [items],
  );
  const trimmedQuery = query.trim().toLocaleLowerCase('ko-KR');
  const visibleItems = useMemo(
    () =>
      items.filter((article) => {
        const matchesQuery =
          trimmedQuery.length === 0 ||
          article.title.toLocaleLowerCase('ko-KR').includes(trimmedQuery) ||
          article.sourceName.toLocaleLowerCase('ko-KR').includes(trimmedQuery);
        const matchesSource = sourceFilter === 'all' || article.sourceName === sourceFilter;
        const matchesAvailability =
          availabilityFilter === 'all' ||
          (availabilityFilter === 'detail' && article.id !== null) ||
          (availabilityFilter === 'source' && article.id === null);

        return matchesQuery && matchesSource && matchesAvailability;
      }),
    [availabilityFilter, items, sourceFilter, trimmedQuery],
  );
  const hasActiveFilters =
    trimmedQuery.length > 0 || sourceFilter !== 'all' || availabilityFilter !== 'all';
  const resetFilters = () => {
    setQuery('');
    setSourceFilter('all');
    setAvailabilityFilter('all');
  };

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [selectedDate, query, sourceFilter, availabilityFilter]);

  useEffect(() => {
    if (!selectedDate || !hasMore || isLoading || loadMoreError) {
      return;
    }

    const target = sentinelRef.current;
    if (!target) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin: '120px' },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [selectedDate, hasMore, isLoading, loadMoreError, onLoadMore]);

  useEffect(() => {
    if (!selectedArticleKey) {
      previousSelectedKeyRef.current = null;
      previousSelectedItemIndexRef.current = -1;
      return;
    }

    const container = containerRef.current;
    const selectedItem = itemRefs.current.get(selectedArticleKey);
    const selectedItemIndex = visibleItems.findIndex(
      (item) => `${item.id ?? 'null'}:${item.link}` === selectedArticleKey,
    );
    const selectedItemMoved =
      previousSelectedKeyRef.current !== selectedArticleKey ||
      previousSelectedItemIndexRef.current !== selectedItemIndex;

    previousSelectedKeyRef.current = selectedArticleKey;
    previousSelectedItemIndexRef.current = selectedItemIndex;

    if (!container || !selectedItem || !selectedItemMoved || container.clientHeight === 0) {
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const itemRect = selectedItem.getBoundingClientRect();
    const isAboveViewport = itemRect.top < containerRect.top;
    const isBelowViewport = itemRect.bottom > containerRect.bottom;

    if (window.matchMedia('(min-width: 1024px)').matches && (isAboveViewport || isBelowViewport)) {
      container.scrollTo({
        top: container.scrollTop + itemRect.top - containerRect.top - container.clientHeight / 2 + itemRect.height / 2,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  }, [visibleItems, selectedArticleKey]);

  return (
    <aside
      className="news-panel overflow-visible p-4 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden"
    >
      <h2 className="section-title mb-3 lg:shrink-0">기사 목록</h2>

      {!selectedDate && <p className="text-sm text-slate-600 dark:text-slate-300">날짜를 선택하세요</p>}

      {selectedDate && (
        <>
          <div className="mb-4 space-y-2 rounded-[18px] border border-[#d2d2d7] bg-[#f5f5f7] p-3 dark:border-[#424245] dark:bg-[#272729] lg:mb-3 lg:shrink-0 lg:rounded-xl lg:p-2">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="제목 또는 출처 검색"
              aria-label="기사 검색"
              className="h-10 w-full rounded-xl border border-[#d2d2d7] bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0071e3] focus:ring-2 focus:ring-[#0071e3]/20 dark:border-[#424245] dark:bg-[#1d1d1f] dark:text-slate-50 dark:placeholder:text-slate-500 dark:focus:border-[#2997ff] dark:focus:ring-[#2997ff]/20 lg:h-9"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={sourceFilter}
                onChange={(event) => setSourceFilter(event.target.value)}
                aria-label="출처 필터"
                className="h-9 min-w-0 rounded-xl border border-[#d2d2d7] bg-white px-2 text-xs font-medium text-slate-700 outline-none transition focus:border-[#0071e3] focus:ring-2 focus:ring-[#0071e3]/20 dark:border-[#424245] dark:bg-[#1d1d1f] dark:text-slate-200 dark:focus:border-[#2997ff] dark:focus:ring-[#2997ff]/20"
              >
                <option value="all">전체 출처</option>
                {sourceOptions.map((sourceName) => (
                  <option key={sourceName} value={sourceName}>
                    {sourceName}
                  </option>
                ))}
              </select>
              <select
                value={availabilityFilter}
                onChange={(event) => setAvailabilityFilter(event.target.value as AvailabilityFilter)}
                aria-label="기사 보기 방식"
                className="h-9 min-w-0 rounded-xl border border-[#d2d2d7] bg-white px-2 text-xs font-medium text-slate-700 outline-none transition focus:border-[#0071e3] focus:ring-2 focus:ring-[#0071e3]/20 dark:border-[#424245] dark:bg-[#1d1d1f] dark:text-slate-200 dark:focus:border-[#2997ff] dark:focus:ring-[#2997ff]/20"
              >
                <option value="all">전체 기사</option>
                <option value="detail">핵심 내용 보기</option>
                <option value="source">기사 원문</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {hasActiveFilters ? `표시 ${visibleItems.length} / ${items.length}건` : `${items.length}건 불러옴`}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full px-2 py-1 font-medium text-[#0066cc] transition hover:bg-blue-50 dark:text-[#2997ff] dark:hover:bg-blue-500/10"
                >
                  초기화
                </button>
              )}
            </div>
          </div>

          <div
            ref={containerRef}
            data-article-scroll
            role="region"
            aria-label="기사 목록"
            tabIndex={0}
            className="lg:-mx-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:px-1 lg:pb-1"
          >
            <ul className="space-y-2">
              {visibleItems.map((article) => {
                const articleKey = `${article.id ?? 'null'}:${article.link}`;
                const isSelected = selectedArticleKey === `${article.id}:${article.link}`;

                return (
                  <li
                    key={articleKey}
                    ref={(node) => {
                      if (node) {
                        itemRefs.current.set(articleKey, node);
                      } else {
                        itemRefs.current.delete(articleKey);
                      }
                    }}
                  >
                    <a
                      href={article.id !== null ? `/news/${article.id}` : article.link}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={(event) => {
                        if (!shouldHandleInPlaceNavigation(event)) return;
                        event.preventDefault();
                        onSelectArticle(article);
                      }}
                      className={`block w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'border-[#0071e3] bg-blue-50 dark:border-[#2997ff] dark:bg-blue-950/50'
                          : 'border-slate-200 bg-white hover:border-[#0071e3] dark:border-white/10 dark:bg-[#272729] dark:hover:border-[#2997ff]'
                      }`}
                    >
                      <div className="text-sm font-[650] leading-5 text-slate-950 dark:text-slate-50">{article.title}</div>
                      <div className="mt-1 break-all text-xs text-slate-600 dark:text-slate-400">
                        {article.sourceName} · {article.id !== null ? '요약' : '원문'}
                      </div>
                    </a>
                  </li>
                );
              })}
            </ul>

            {isLoading && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">불러오는 중...</p>}
            {selectedDate && !isLoading && items.length === 0 && (
              <p className="text-sm text-slate-600 dark:text-slate-300">이날은 보여드릴 기사가 없어요.</p>
            )}
            {selectedDate && !isLoading && items.length > 0 && visibleItems.length === 0 && (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/75 dark:text-slate-300">
                조건을 조금 바꾸면 더 많은 기사를 볼 수 있어요.
              </p>
            )}

            {loadMoreError && <p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-300">추가 기사를 불러오지 못했습니다.</p>}
            {hasMore && !isLoading && <button type="button" className="ui-action mt-3 w-full" onClick={onLoadMore}>{loadMoreError ? '다시 불러오기' : '기사 더 보기'}</button>}
            <div ref={sentinelRef} className="h-3" />
          </div>
        </>
      )}
    </aside>
  );
}

export default SubMenu;
