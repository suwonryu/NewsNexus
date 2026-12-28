'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type MouseEvent, useEffect, useRef, useState } from 'react';
import { SITE_NAME } from '../lib/siteMetadata';
import { ThemeToggle } from './ThemeToggle';

export type SiteSection = 'today' | 'events' | 'daily' | 'weekly' | 'briefings' | 'explore';

interface SiteHeaderProps {
  active?: SiteSection;
  sections?: { events: boolean; editions: boolean };
  className?: string;
}

const NAV_ITEMS: Array<{
  key: SiteSection;
  href: string;
  label: string;
  shortLabel?: string;
}> = [
  { key: 'today', href: '/', label: '오늘' },
  { key: 'events', href: '/events', label: '사건' },
  { key: 'daily', href: '/briefings/daily', label: '일일 브리핑', shortLabel: '일일' },
  { key: 'weekly', href: '/briefings/weekly', label: '주간 브리핑', shortLabel: '주간' },
  { key: 'explore', href: '/explore', label: '탐색' },
  { key: 'briefings', href: '/archive', label: '지난 브리핑', shortLabel: '보관함' },
];

function getActiveSection(pathname: string): SiteSection | undefined {
  const section = NAV_ITEMS.find(item => pathname === item.href || pathname.startsWith(item.href + '/'));
  if (section) return section.key;
  if (pathname === '/') {
    return 'today';
  }
  if (
    pathname === '/archive' ||
    pathname.startsWith('/briefing/') ||
    pathname.startsWith('/briefings/')
  ) {
    return 'briefings';
  }
  if (pathname === '/explore' || pathname.startsWith('/news/') || pathname.startsWith('/topics/')) {
    return 'explore';
  }
  return undefined;
}

export function SiteHeader({ active, className, sections }: SiteHeaderProps) {
  const items = NAV_ITEMS.filter(({ key }) => {
    if (key === 'events') return sections?.events ?? true;
    if (key === 'daily' || key === 'weekly') return sections?.editions ?? true;
    return true;
  });
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);
  const [pendingKey, setPendingKey] = useState<SiteSection | null>(null);
  const resolvedActive = active ?? getActiveSection(pathname);

  useEffect(() => {
    setPendingKey(null);
  }, [pathname]);

  useEffect(() => {
    const shell = headerRef.current?.closest('.site-header-shell');
    if (!shell) return;
    const updateHeight = () =>
      document.documentElement.style.setProperty('--site-header-height', `${shell.clientHeight}px`);
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(shell);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--site-header-height');
    };
  }, []);

  const handleNavigate = (
    event: MouseEvent<HTMLAnchorElement>,
    item: (typeof NAV_ITEMS)[number],
  ) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    if (pathname === item.href) {
      if (window.location.search === '') event.preventDefault();
      setPendingKey(null);
      return;
    }

    setPendingKey(item.key);
  };

  return (
    <>
      {pendingKey && (
        <div
          className="site-route-progress"
          role="progressbar"
          aria-label={`${NAV_ITEMS.find((item) => item.key === pendingKey)?.label ?? '페이지'}로 이동 중`}
        />
      )}
      <header
        ref={headerRef}
        className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200/90 dark:border-white/10 lg:gap-5 lg:pb-1 ${
          className ?? ''
        }`}
        aria-busy={pendingKey !== null}
      >
        <Link
          href="/"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 lg:flex-none"
        >
          <p className="text-base font-[750] leading-tight tracking-[-0.03em] text-slate-950 dark:text-white sm:text-lg">
            {SITE_NAME}
          </p>
        </Link>

        <nav
          aria-label="주요 메뉴"
          className="order-3 grid w-full lg:order-none lg:ml-auto lg:flex lg:w-auto lg:gap-1"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((item) => {
            const isActive = resolvedActive === item.key;
            const isPending = pendingKey === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                prefetch={false}
                onClick={(event) => handleNavigate(event, item)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                className={`relative inline-flex min-h-11 items-center justify-center whitespace-nowrap border-b-2 px-1 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#0071e3] sm:text-sm lg:px-3 ${
                  isActive
                    ? 'border-[#0066cc] text-[#0066cc] dark:border-[#2997ff] dark:text-[#2997ff]'
                    : isPending
                      ? 'border-transparent text-[#0066cc] dark:text-[#2997ff]'
                      : 'border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <span className="lg:hidden">{item.shortLabel ?? item.label}</span>
                <span className="hidden lg:inline">{item.label}</span>
                {isPending && (
                  <span
                    className="absolute right-2 h-1.5 w-1.5 animate-pulse rounded-full bg-[#0071e3] dark:bg-[#2997ff]"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <ThemeToggle />
      </header>
    </>
  );
}
