import type { Metadata } from 'next';
import Link from 'next/link';
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_PATH,
  SITE_NAME,
} from '../src/lib/siteMetadata';

const NOT_FOUND_TITLE = '페이지를 찾을 수 없습니다';
const NOT_FOUND_DESCRIPTION = '요청하신 페이지가 없거나 이동되었어요. 홈에서 다시 탐색해보세요.';

export const metadata: Metadata = {
  title: NOT_FOUND_TITLE,
  description: NOT_FOUND_DESCRIPTION,
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: `${NOT_FOUND_TITLE} | ${SITE_NAME}`,
    description: NOT_FOUND_DESCRIPTION,
    type: 'website',
    url: '/',
    siteName: SITE_NAME,
    locale: 'ko_KR',
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${NOT_FOUND_TITLE} | ${SITE_NAME}`,
    description: NOT_FOUND_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE_PATH],
  },
};

export default function NotFound() {
  return (
    <main className="news-page news-page--read">
      <section className="news-panel p-5 sm:p-7">
        <h1 className="page-title">{NOT_FOUND_TITLE}</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300">{NOT_FOUND_DESCRIPTION}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/" className="ui-action ui-action-primary">오늘의 뉴스</Link>
          <Link href="/explore" className="ui-action">이슈 탐색</Link>
          <Link href="/archive" className="ui-action">지난 브리핑</Link>
        </div>
      </section>
    </main>
  );
}
