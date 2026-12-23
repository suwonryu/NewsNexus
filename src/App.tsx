'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ArticleCalendar from './components/ArticleCalendar';
import { getKoreaIsoDate as getTodayIsoDate } from './lib/koreaDate';
import SubMenu from './components/SubMenu';
import MainContent from './components/MainContent';
import {
  fetchArticleDetail,
  fetchArticlesByDate,
  fetchDateTree,
} from './services/articleApi';
import type { ArticleDetail, ArticleListItem, DateTreeYear, IsoDate } from './types/article';

const ARTICLE_LIST_PAGE_SIZE = 20;
const EMPTY_ARTICLES: ArticleListItem[] = [];
const HISTORY_SELECTED_DATE_KEY = '__newsnexusSelectedDate';

function getAdjacentDate(date: string | null, offset: number, dateTree: DateTreeYear[]) {
  if (!date) return null;
  const next = new Date(date + 'T00:00:00Z');
  next.setUTCDate(next.getUTCDate() + offset);
  if (Number.isNaN(next.getTime())) return null;
  const isoDate = next.toISOString().slice(0, 10);
  return dateTree.some(year => year.months.some(month => month.days.includes(isoDate))) ? isoDate : null;
}

function getBriefingHref(date: string | null): string {
  return `/briefing/${date ?? getTodayIsoDate()}`;
}

function normalizeToIsoDate(date: string | undefined): string | null {
  if (!date) {
    return null;
  }

  if (/^\d{8}$/.test(date)) {
    const year = date.slice(0, 4);
    const month = date.slice(4, 6);
    const day = date.slice(6, 8);
    return `${year}-${month}-${day}`;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date;
  }

  return null;
}

function inferIsoDateFromArticleId(id: number): string | null {
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }

  try {
    const milliseconds = Number(BigInt(id) / 1000n);
    const timestamp = new Date(milliseconds);

    if (Number.isNaN(timestamp.getTime())) {
      return null;
    }

    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });

    return formatter.format(timestamp);
  } catch {
    return null;
  }
}

function getArticleIsoDate(article: ArticleDetail, fallbackDate: string): string {
  return (
    normalizeToIsoDate(article.publishedDate) ??
    inferIsoDateFromArticleId(article.id) ??
    fallbackDate
  );
}

function getSelectedDateFromHistory(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const state = window.history.state;
  if (!state || typeof state !== 'object') {
    return null;
  }

  return normalizeToIsoDate(
    HISTORY_SELECTED_DATE_KEY in state && typeof state[HISTORY_SELECTED_DATE_KEY] === 'string'
      ? state[HISTORY_SELECTED_DATE_KEY]
      : undefined,
  );
}

function updateHistoryEntry(
  mode: 'push' | 'replace',
  url: string,
  selectedDate: string | null,
): void {
  if (typeof window === 'undefined') {
    return;
  }

  const currentState =
    window.history.state && typeof window.history.state === 'object' ? window.history.state : {};
  const nextState = {
    ...currentState,
    [HISTORY_SELECTED_DATE_KEY]: selectedDate ?? getTodayIsoDate(),
  };

  if (mode === 'push') {
    window.history.pushState(nextState, '', url);
    return;
  }

  window.history.replaceState(nextState, '', url);
}

function getArticleKey(article: Pick<ArticleListItem, 'id' | 'link'>): string {
  return `${article.id ?? 'null'}:${article.link}`;
}

function getSourceName(link: string): string {
  try {
    return new URL(link).hostname;
  } catch {
    return 'unknown';
  }
}

function dedupeArticles(items: ArticleListItem[]): ArticleListItem[] {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = getArticleKey(item);
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function createListItemFromDetail(article: ArticleDetail, fallbackDate: string): ArticleListItem {
  return {
    id: article.id,
    title: article.title,
    link: article.link,
    publishedDate: getArticleIsoDate(article, fallbackDate),
    sourceName: getSourceName(article.link),
  };
}

function ensureArticleInList(
  items: ArticleListItem[],
  selectedArticle: ArticleListItem,
): ArticleListItem[] {
  const dedupedItems = dedupeArticles(items);
  const selectedArticleKey = getArticleKey(selectedArticle);

  if (dedupedItems.some((item) => getArticleKey(item) === selectedArticleKey)) {
    return dedupedItems;
  }

  return [selectedArticle, ...dedupedItems];
}

function shouldRestoreArticlePosition(
  article: ArticleDetail | null,
  selectedArticleId: number | null,
  selectedDate: string | null,
): article is ArticleDetail & { offset: number } {
  return (
    article !== null &&
    article.id === selectedArticleId &&
    selectedDate !== null &&
    typeof article.offset === 'number' &&
    article.offset >= 0 &&
    getArticleIsoDate(article, selectedDate) === selectedDate
  );
}

async function fetchArticlesThroughOffset(
  date: IsoDate,
  offset: number,
): Promise<{
  items: ArticleListItem[];
  nextCursor: string | null;
  hasMore: boolean;
}> {
  let cursor: string | null = null;
  let aggregatedItems: ArticleListItem[] = [];
  let nextCursor: string | null = null;
  let hasMore = false;

  do {
    const response = await fetchArticlesByDate(date, cursor, ARTICLE_LIST_PAGE_SIZE);
    aggregatedItems = dedupeArticles([...aggregatedItems, ...response.items]);
    nextCursor = response.nextCursor;
    hasMore = response.hasNext;

    if (aggregatedItems.length > offset || !response.nextCursor) {
      break;
    }

    cursor = response.nextCursor;
  } while (cursor);

  return {
    items: aggregatedItems,
    nextCursor,
    hasMore,
  };
}

interface AppProps {
  initialArticleId?: number | null;
  initialArticleDetail?: ArticleDetail | null;
  initialSelectedDate?: string | null;
  initialDateTree?: DateTreeYear[];
  initialArticles?: ArticleListItem[];
  initialNextCursor?: string | null;
  initialHasMore?: boolean;
  deferInitialArticleList?: boolean;
}

function App({
  initialArticleId = null,
  initialArticleDetail = null,
  initialSelectedDate = null,
  initialDateTree = [],
  initialArticles = EMPTY_ARTICLES,
  initialNextCursor = null,
  initialHasMore = false,
  deferInitialArticleList = false,
}: AppProps) {
  const [dateTree, setDateTree] = useState<DateTreeYear[]>(initialDateTree);
  const [selectedDate, setSelectedDate] = useState<string | null>(
    () =>
      initialSelectedDate ??
      normalizeToIsoDate(initialArticleDetail?.publishedDate) ??
      getTodayIsoDate(),
  );
  const [selectedArticleId, setSelectedArticleId] = useState<number | null>(initialArticleId);
  const [selectedArticleKey, setSelectedArticleKey] = useState<string | null>(null);
  const [pendingArticle, setPendingArticle] = useState<ArticleListItem | null>(null);
  const [articles, setArticles] = useState<ArticleListItem[]>(initialArticles);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [isListLoading, setIsListLoading] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const loadMoreRequestRef = useRef<{ date: string; cursor: string } | null>(null);
  const [articleDetail, setArticleDetail] = useState<ArticleDetail | null>(initialArticleDetail);
  const [isDetailLoading, setIsDetailLoading] = useState(
    initialArticleId !== null && initialArticleDetail === null,
  );
  const [isDateSheetOpen, setIsDateSheetOpen] = useState(false);
  const mobileListScrollRef = useRef(0);
  const dateDialogRef = useRef<HTMLDivElement | null>(null);
  const articleBodyRef = useRef<HTMLElement | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>(() =>
    initialArticleId !== null ? 'detail' : 'list',
  );

  useEffect(() => {
    articleBodyRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [selectedArticleId, selectedArticleKey, selectedDate]);

  useEffect(() => {
    const nextSelectedDate =
      initialSelectedDate ?? normalizeToIsoDate(initialArticleDetail?.publishedDate);
    if (nextSelectedDate) {
      setSelectedDate(nextSelectedDate);
    }

    setSelectedArticleId(initialArticleId);
    if (initialArticleDetail) {
      setSelectedArticleKey(getArticleKey(initialArticleDetail));
    } else {
      setSelectedArticleKey(null);
    }
    setPendingArticle(null);
    setArticleDetail(initialArticleDetail);
    setIsDetailLoading(initialArticleId !== null && initialArticleDetail === null);
    if (initialArticleId !== null) {
      setMobileView('detail');
    }
  }, [initialArticleId, initialArticleDetail, initialSelectedDate]);

  useEffect(() => {
    const historySelectedDate = getSelectedDateFromHistory();
    if (!historySelectedDate || historySelectedDate === selectedDate) {
      return;
    }

    setSelectedDate(historySelectedDate);
    setArticles([]);
    setNextCursor(null);
    setHasMore(false);
    setIsFetchingMore(false);
  }, [selectedDate]);

  useEffect(() => {
    if (typeof window === 'undefined' || !selectedDate) {
      return;
    }

    const currentPath = window.location.pathname;
    if (currentPath !== '/' && !/^\/news\/\d+$/.test(currentPath)) {
      return;
    }

    const historySelectedDate = getSelectedDateFromHistory();
    if (currentPath === '/' && historySelectedDate && historySelectedDate !== selectedDate) {
      return;
    }

    if (historySelectedDate === selectedDate) {
      return;
    }

    updateHistoryEntry('replace', currentPath, selectedDate);
  }, [selectedArticleId, selectedDate]);

  useEffect(() => {
    if (initialDateTree.length > 0) {
      setDateTree(initialDateTree);
    }
  }, [initialDateTree]);

  useEffect(() => {
    let disposed = false;

    if (initialDateTree.length > 0) {
      return () => {
        disposed = true;
      };
    }

    const loadDateTree = async () => {
      try {
        const response = await fetchDateTree();
        if (!disposed) {
          setDateTree(response.years);
        }
      } catch {
        if (!disposed) {
          setDateTree([]);
        }
      }
    };

    void loadDateTree();
    return () => {
      disposed = true;
    };
  }, [initialDateTree]);

  useEffect(() => {
    let disposed = false;

    loadMoreRequestRef.current = null;
    setIsFetchingMore(false);
    setLoadMoreError(false);

    if (!selectedDate) {
      setArticles([]);
      setNextCursor(null);
      setHasMore(false);
      setIsListLoading(false);
      return () => {
        disposed = true;
      };
    }

    // Show the server snapshot immediately, then refresh it: it may come from
    // a prefetched navigation or an older server cache entry.
    const hasServerList = selectedDate === initialSelectedDate;
    if (hasServerList) {
      setArticles(initialArticles);
      setNextCursor(initialNextCursor);
      setHasMore(initialHasMore);
    } else {
      setArticles([]);
      setNextCursor(null);
      setHasMore(false);
    }

    const loadArticles = async () => {
      setIsListLoading(true);
      try {
        const restoringInitialList =
          deferInitialArticleList && hasServerList;
        const response = restoringInitialList &&
          typeof initialArticleDetail?.offset === 'number' && initialArticleDetail.offset >= 0
          ? await fetchArticlesThroughOffset(selectedDate, initialArticleDetail.offset)
          : await fetchArticlesByDate(selectedDate, null, ARTICLE_LIST_PAGE_SIZE).then((page) => ({
              items: page.items,
              nextCursor: page.nextCursor,
              hasMore: page.hasNext,
            }));

        if (disposed) {
          return;
        }

        setArticles(restoringInitialList && initialArticleDetail
          ? ensureArticleInList(response.items, createListItemFromDetail(initialArticleDetail, selectedDate))
          : dedupeArticles(response.items));
        setNextCursor(response.nextCursor);
        setHasMore(response.hasMore);
      } catch {
        if (!disposed && !hasServerList) {
          setArticles([]);
          setNextCursor(null);
          setHasMore(false);
        }
      } finally {
        if (!disposed) {
          setIsListLoading(false);
          setIsFetchingMore(false);
        }
      }
    };

    void loadArticles();
    return () => {
      disposed = true;
    };
  }, [
    deferInitialArticleList, initialArticleDetail, initialSelectedDate,
    initialArticles, initialNextCursor, initialHasMore, selectedDate,
  ]);

  useEffect(() => {
    let disposed = false;

    if (!shouldRestoreArticlePosition(articleDetail, selectedArticleId, selectedDate)) {
      return () => {
        disposed = true;
      };
    }

    const selectedArticleKey = getArticleKey(articleDetail);
    if (articles.some((item) => getArticleKey(item) === selectedArticleKey)) {
      return () => {
        disposed = true;
      };
    }

    const restoreDate = selectedDate;
    if (!restoreDate) {
      return () => {
        disposed = true;
      };
    }

    const restoreArticlePosition = async () => {
      setIsListLoading(true);
      try {
        const response = await fetchArticlesThroughOffset(restoreDate, articleDetail.offset);
        if (disposed) {
          return;
        }

        setArticles(response.items);
        setNextCursor(response.nextCursor);
        setHasMore(response.hasMore);
      } catch {
        if (!disposed) {
          setHasMore(false);
        }
      } finally {
        if (!disposed) {
          setIsListLoading(false);
          setIsFetchingMore(false);
        }
      }
    };

    void restoreArticlePosition();
    return () => {
      disposed = true;
    };
  }, [articleDetail, articles, selectedArticleId, selectedDate]);

  useEffect(() => {
    let disposed = false;

    if (selectedArticleId === null) {
      setArticleDetail(null);
      setIsDetailLoading(false);
      return () => {
        disposed = true;
      };
    }

    if (articleDetail?.id === selectedArticleId) {
      setIsDetailLoading(false);
      setPendingArticle(null);
      return () => {
        disposed = true;
      };
    }

    const loadArticleDetail = async () => {
      setIsDetailLoading(true);
      try {
        const response = await fetchArticleDetail(selectedArticleId);
        if (!disposed) {
          setArticleDetail(response);
          setPendingArticle(null);
        }
      } catch {
        if (!disposed) {
          setArticleDetail(null);
        }
      } finally {
        if (!disposed) {
          setIsDetailLoading(false);
        }
      }
    };

    void loadArticleDetail();
    return () => {
      disposed = true;
    };
  }, [selectedArticleId, articleDetail]);

  useEffect(() => {
    if (!articleDetail || articleDetail.id !== selectedArticleId) {
      return;
    }

    const articleDate = getArticleIsoDate(
      articleDetail,
      selectedDate ?? initialSelectedDate ?? getTodayIsoDate(),
    );
    if (selectedDate !== articleDate) {
      setSelectedDate(articleDate);
      return;
    }

    const selectedArticle = createListItemFromDetail(
      articleDetail,
      selectedDate ?? initialSelectedDate ?? getTodayIsoDate(),
    );

    setSelectedArticleKey(getArticleKey(selectedArticle));
    if (typeof articleDetail.offset !== 'number') {
      setArticles((prev) => ensureArticleInList(prev, selectedArticle));
    }
  }, [articleDetail, initialSelectedDate, selectedArticleId, selectedDate]);

  useEffect(() => {
    const handlePopState = () => {
      const currentPath = window.location.pathname;
      const matched = currentPath.match(/^\/news\/(\d+)$/);
      const nextSelectedDate = getSelectedDateFromHistory() ?? getTodayIsoDate();

      setSelectedDate((prevSelectedDate) =>
        prevSelectedDate === nextSelectedDate ? prevSelectedDate : nextSelectedDate,
      );

      if (!matched) {
        setSelectedArticleId(null);
        setPendingArticle(null);
        setSelectedArticleKey(null);
        setArticleDetail(null);
        setIsDetailLoading(false);
        setMobileView('list');
        return;
      }

      const parsedId = Number(matched[1]);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        return;
      }

      setPendingArticle(null);
      setSelectedArticleKey(null);
      setSelectedArticleId(parsedId);
      setIsDetailLoading(true);
      setMobileView('detail');
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleSelectDate = (date: string) => {
    if (date === selectedDate) {
      setIsDateSheetOpen(false);
      return;
    }

    mobileListScrollRef.current = 0;
    loadMoreRequestRef.current = null;
    setLoadMoreError(false);
    setSelectedDate(date);
    setSelectedArticleId(null);
    setSelectedArticleKey(null);
    setPendingArticle(null);
    setArticleDetail(null);
    setArticles([]);
    setNextCursor(null);
    setHasMore(false);
    setIsFetchingMore(false);
    setMobileView('list');
    setIsDateSheetOpen(false);

    if (typeof window !== 'undefined') {
      const articleExplorerPath = `/explore?view=articles&date=${date}`;
      if (window.location.pathname === '/explore') {
        updateHistoryEntry('replace', articleExplorerPath, date);
      } else {
        updateHistoryEntry('push', articleExplorerPath, date);
      }
    }
  };

  const handleSelectArticle = (article: ArticleListItem) => {
    const isMobile = window.matchMedia('(max-width: 1023px)').matches;
    if (isMobile && mobileView === 'list') {
      mobileListScrollRef.current = window.scrollY;
    }
    const articleKey = getArticleKey(article);
    if (articleKey === selectedArticleKey) {
      setMobileView('detail');
      if (isMobile) {
        requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      } else {
        articleBodyRef.current?.scrollTo({ top: 0, behavior: 'instant' });
      }
      return;
    }

    setSelectedArticleKey(articleKey);

    if (article.id === null) {
      setSelectedArticleId(null);
      setPendingArticle(article);
      setArticleDetail(null);
      setIsDetailLoading(false);
      if (typeof window !== 'undefined' && window.location.pathname !== '/explore') {
        updateHistoryEntry(
          'push',
          `/explore?view=articles&date=${selectedDate}`,
          selectedDate,
        );
      }
    } else {
      setPendingArticle(article);
      setArticleDetail(null);
      setIsDetailLoading(true);
      setSelectedArticleId(article.id);
      const targetPath = `/news/${article.id}`;
      if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
        updateHistoryEntry('push', targetPath, selectedDate);
      }
    }

    setMobileView('detail');
    if (isMobile) {
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    }
  };

  const handleShowArticleList = useCallback(() => {
    setMobileView('list');
    requestAnimationFrame(() => window.scrollTo({ top: mobileListScrollRef.current, behavior: 'instant' }));

    if (typeof window !== 'undefined' && window.location.pathname !== '/explore') {
      updateHistoryEntry(
        'push',
        `/explore?view=articles&date=${selectedDate ?? getTodayIsoDate()}`,
        selectedDate,
      );
    }
  }, [selectedDate]);

  const handleLoadMore = useCallback(async () => {
    if (!selectedDate || !nextCursor || isListLoading || isFetchingMore || loadMoreRequestRef.current) {
      return;
    }

    const request = { date: selectedDate, cursor: nextCursor };
    loadMoreRequestRef.current = request;
    setLoadMoreError(false);
    setIsFetchingMore(true);
    try {
      const response = await fetchArticlesByDate(request.date, request.cursor);
      if (loadMoreRequestRef.current !== request) return;
      setArticles((prev) => dedupeArticles([...prev, ...response.items]));
      setNextCursor(response.nextCursor);
      setHasMore(response.hasNext);
    } catch {
      if (loadMoreRequestRef.current === request) setLoadMoreError(true);
    } finally {
      if (loadMoreRequestRef.current === request) {
        loadMoreRequestRef.current = null;
        setIsFetchingMore(false);
      }
    }
  }, [selectedDate, nextCursor, isListLoading, isFetchingMore]);

  useEffect(() => {
    if (!isDateSheetOpen) {
      return undefined;
    }

    const prevOverflow = document.body.style.overflow;
    if (window.matchMedia('(max-width: 1023px)').matches) {
      document.body.style.overflow = 'hidden';
    }
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dateDialogRef.current;
    dialog?.querySelector<HTMLButtonElement>('button')?.focus();

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Tab' && dialog) {
        const controls = Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), input:not(:disabled), a[href]'));
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
      if (event.key === 'Escape') {
        setIsDateSheetOpen(false);
      }
    };

    window.addEventListener('keydown', onEscape);
    return () => {
      window.removeEventListener('keydown', onEscape);
      document.body.style.overflow = prevOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [isDateSheetOpen]);

  const previousDate = getAdjacentDate(selectedDate, -1, dateTree);
  const nextDate = getAdjacentDate(selectedDate, 1, dateTree);

  return (
    <div className="article-explorer mobile-app-shell mx-auto max-w-[1384px] lg:flex lg:h-full lg:w-full lg:min-h-0 lg:flex-col lg:gap-3 lg:px-8 lg:py-4">
      <section className="news-panel relative mb-3 p-3 lg:mb-0 lg:flex lg:shrink-0 lg:flex-wrap lg:items-center lg:justify-between lg:gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-1">
          <h1 className="text-lg font-[730] tracking-tight text-slate-950 dark:text-white lg:text-xl">기사별 보기</h1>
          <nav className="flex gap-2" aria-label="탐색 보기">
            <Link
              href={`/explore?date=${selectedDate ?? getTodayIsoDate()}`}
              className="ui-action"
            >
              이슈별
            </Link>
            <span
              aria-current="page"
              className="ui-action ui-action-primary"
            >
              기사별
            </span>
          </nav>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 dark:border-white/10 lg:mt-0 lg:border-t-0 lg:pt-0">
          <div className="flex flex-wrap items-center gap-2">
            {selectedDate && (
              <Link
                href={getBriefingHref(selectedDate)}
                className="ui-action"
              >
                브리핑 보기
              </Link>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button type="button" className="ui-action !px-2.5 disabled:opacity-40" disabled={!previousDate}
              aria-label="이전 날짜" onClick={() => previousDate && handleSelectDate(previousDate)}>←</button>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={isDateSheetOpen}
              aria-controls="article-date-calendar"
              onClick={() => {
                setIsDateSheetOpen(true);
              }}
              className="ui-action tabular-nums"
            >
              {selectedDate ?? '날짜 선택'}
            </button>
            <button type="button" className="ui-action !px-2.5 disabled:opacity-40" disabled={!nextDate}
              aria-label="다음 날짜" onClick={() => nextDate && handleSelectDate(nextDate)}>→</button>
          </div>
        </div>
        <div
          className={`fixed inset-0 z-50 lg:absolute lg:inset-auto lg:right-0 lg:top-full lg:mt-2 lg:w-[360px] transition-[visibility] duration-300 ${
            isDateSheetOpen ? 'visible' : 'invisible'
          }`}
        >
          <button
            type="button"
            aria-label="날짜 메뉴 닫기"
            onClick={() => setIsDateSheetOpen(false)}
            className={`absolute inset-0 lg:fixed lg:backdrop-blur-none backdrop-blur-[1px] transition-opacity duration-300 ${
              isDateSheetOpen
                ? 'bg-slate-900/40 lg:bg-transparent opacity-100 pointer-events-auto dark:bg-slate-950/65 lg:dark:bg-transparent'
                : 'bg-slate-900/0 opacity-0 pointer-events-none'
            }`}
          />
          <div
            ref={dateDialogRef}
            id="article-date-calendar"
            role="dialog"
            aria-modal="true"
            aria-labelledby="article-date-calendar-title"
            className={`absolute bottom-0 left-0 right-0 max-h-[78dvh] overflow-y-auto overscroll-contain lg:relative lg:inset-auto lg:w-full lg:rounded-[20px] rounded-t-[28px] border-t border-[#d2d2d7] bg-white px-5 pb-6 pt-4 shadow-[0_-20px_40px_rgba(0,0,0,0.16)] transition-transform duration-300 ease-out dark:border-[#424245] dark:bg-[#1d1d1f] dark:shadow-[0_-20px_48px_rgba(0,0,0,0.5)] ${
              isDateSheetOpen ? 'translate-y-0' : 'translate-y-full lg:translate-y-2'
            } mobile-bottom-sheet`}
          >
            <div className="mx-auto mb-4 lg:hidden h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="mb-4 flex items-center justify-between">
              <h2 id="article-date-calendar-title" className="text-base font-[650] text-slate-900 dark:text-slate-50">날짜 선택</h2>
              <button
                type="button"
                onClick={() => setIsDateSheetOpen(false)}
                className="ui-action"
              >
                닫기
              </button>
            </div>
            {isDateSheetOpen && (
              <ArticleCalendar
                dateTree={dateTree}
                selectedDate={selectedDate}
                onSelectDate={handleSelectDate}
              />
            )}
          </div>
        </div>
      </section>

      <div className="lg:hidden flex min-h-0 flex-col gap-3">
        <div className={mobileView === 'list' ? 'block' : 'hidden'}>
          <SubMenu
            selectedDate={selectedDate}
            items={articles}
            selectedArticleKey={selectedArticleKey}
            isLoading={isListLoading || isFetchingMore}
            hasMore={hasMore}
            loadMoreError={loadMoreError}
            onSelectArticle={handleSelectArticle}
            onLoadMore={handleLoadMore}
          />
        </div>
        {mobileView === 'detail' && (
          <div className="flex flex-col gap-2 transition-all duration-300 ease-out">
            <button
              type="button"
              onClick={handleShowArticleList}
              className="ui-action self-start"
            >
              ← 목록으로
            </button>
            <MainContent
              selectedDate={selectedDate}
              selectedArticleId={selectedArticleId}
              pendingArticle={pendingArticle}
              articleDetail={articleDetail}
              isLoading={isDetailLoading}
            />
          </div>
        )}
      </div>

      <div className="hidden lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[300px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-4">
        <SubMenu
          selectedDate={selectedDate}
          items={articles}
          selectedArticleKey={selectedArticleKey}
          isLoading={isListLoading || isFetchingMore}
          hasMore={hasMore}
          loadMoreError={loadMoreError}
          onSelectArticle={handleSelectArticle}
          onLoadMore={handleLoadMore}
        />
        <MainContent
          selectedDate={selectedDate}
          selectedArticleId={selectedArticleId}
          pendingArticle={pendingArticle}
          articleDetail={articleDetail}
          isLoading={isDetailLoading}
          scrollRef={articleBodyRef}
          className="lg:min-h-0 lg:min-w-0 lg:overflow-y-auto lg:overscroll-contain"
        />
      </div>
    </div>
  );
}

export default App;
