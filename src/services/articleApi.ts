import type {
  ArticleDetail,
  ArticleImpactAnalysis,
  ArticleListItem,
  ArticleListResponse,
  DateTreeResponse,
  IsoDate,
} from '../types/article';
import {
  getMockArticleDetail,
  getMockDateTree,
} from './mockArticleData';

const API_BASE = '/api/articles';
const KABANG_API_BASE = 'https://fury.kabang.app/v2/kabang/new';
const KABANG_ANALYSIS_API_BASE = 'https://fury.kabang.app/v2/kabang/analysis/articles';

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function fetchDateTree(): Promise<DateTreeResponse> {
  try {
    return await getJson<DateTreeResponse>(`${API_BASE}/dates`);
  } catch {
    return getMockDateTree();
  }
}

export async function fetchArticlesByDate(
  date: IsoDate,
  cursor: string | null,
  size = 20,
): Promise<ArticleListResponse> {
  const normalizedDate = normalizeDateForApi(date);
  const params = new URLSearchParams({ date: normalizedDate, size: String(size) });

  if (cursor) {
    params.set('cursor', cursor);
  }

  // Let the caller retain the displayed list on failure instead of replacing
  // real articles with mock data during revalidation.
  const response = await getJson<KabangListResponse>(`${KABANG_API_BASE}?${params.toString()}`, {
    cache: 'no-store',
  });
  return mapKabangListResponse(response);
}

export async function fetchArticleDetail(id: number): Promise<ArticleDetail> {
  try {
    const [response, analysis] = await Promise.all([
      getJson<KabangDetailResponse>(`${KABANG_API_BASE}/${id}`),
      getOptionalArticleAnalysis(id),
    ]);
    return mapKabangDetailResponse(response, analysis);
  } catch {
    const fallback = getMockArticleDetail(id);

    if (!fallback) {
      throw new Error('Article not found');
    }

    return fallback;
  }
}

interface KabangListItem {
  id: number | null;
  title: string;
  link: string;
}

interface KabangListResponse {
  date: string;
  totalCount: number;
  uniqueCount: number;
  offset: number;
  size: number;
  hasNext: boolean;
  nextCursor: string | null;
  items: KabangListItem[];
}

interface KabangDetailResponse {
  id: number;
  date?: string | null;
  offset?: number | null;
  cursor?: string | null;
  title: string;
  link: string;
  summary: string | null;
  sentiment: string | null;
  publishedDate?: string | null;
}

function normalizeDateForApi(date: string): string {
  return date.replace(/-/g, '');
}

function formatDateForDisplay(date: string): IsoDate {
  if (/^\d{8}$/.test(date)) {
    const year = date.slice(0, 4);
    const month = date.slice(4, 6);
    const day = date.slice(6, 8);
    return `${year}-${month}-${day}`;
  }

  return date;
}

function getSourceName(link: string): string {
  try {
    return new URL(link).hostname;
  } catch {
    return 'unknown';
  }
}

function mapKabangListResponse(response: KabangListResponse): ArticleListResponse {
  const items = response.items.map<ArticleListItem>((item) => ({
    id: item.id,
    title: item.title,
    link: item.link,
    publishedDate: formatDateForDisplay(response.date),
    sourceName: getSourceName(item.link),
  }));

  return {
    date: response.date,
    totalCount: response.totalCount,
    uniqueCount: response.uniqueCount,
    offset: response.offset,
    size: response.size,
    hasNext: response.hasNext,
    nextCursor: response.nextCursor,
    items,
  };
}

async function getOptionalArticleAnalysis(id: number): Promise<ArticleImpactAnalysis | null> {
  try {
    return await getJson<ArticleImpactAnalysis>(`${KABANG_ANALYSIS_API_BASE}/${id}`);
  } catch {
    return null;
  }
}

function mapKabangDetailResponse(
  response: KabangDetailResponse,
  analysis: ArticleImpactAnalysis | null = null,
): ArticleDetail {
  return {
    id: response.id,
    title: response.title,
    link: response.link,
    offset: typeof response.offset === 'number' ? response.offset : undefined,
    cursor: response.cursor ?? null,
    summary: response.summary,
    sentiment: response.sentiment,
    analysis,
    publishedDate: response.publishedDate
      ? formatDateForDisplay(response.publishedDate)
      : response.date
        ? formatDateForDisplay(response.date)
        : undefined,
  };
}
