import { useMemo, useState } from 'react';
import type { DateTreeYear } from '../types/article';
import { getKoreaIsoDate } from '../lib/koreaDate';

interface ArticleCalendarProps {
  dateTree: DateTreeYear[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}

export default function ArticleCalendar({ dateTree, selectedDate, onSelectDate }: ArticleCalendarProps) {
  const today = getKoreaIsoDate();
  const availableDates = useMemo(
    () => new Set(dateTree.flatMap((year) => year.months.flatMap((month) => month.days))),
    [dateTree],
  );
  const availableMonths = useMemo(
    () => [...new Set([...availableDates].map(date => date.slice(0, 7)))].sort(),
    [availableDates],
  );
  const [month, setMonth] = useState(() => (selectedDate ?? today).slice(0, 7));
  const years = [...new Set([...availableMonths, month].map(value => value.slice(0, 4)))].sort().reverse();
  const monthsInYear = [...new Set([...availableMonths, month].filter(value => value.startsWith(month.slice(0, 4))))].sort();
  const monthIndex = availableMonths.indexOf(month);
  const [year, monthNumber] = month.split('-').map(Number);
  const firstWeekday = new Date(year, monthNumber - 1, 1).getDay();
  const dayCount = new Date(year, monthNumber, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + dayCount) / 7) * 7;
  const moveMonth = (offset: number) => {
    const next = availableMonths[monthIndex + offset];
    if (next) setMonth(next);
  };
  const changeYear = (value: string) => {
    const months = availableMonths.filter(candidate => candidate.startsWith(value));
    setMonth(months.find(candidate => candidate.endsWith(month.slice(4))) ?? months.at(-1) ?? month);
  };
  const navigationClass = 'ui-action !px-2 disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <button type="button" aria-label="이전 달" disabled={monthIndex <= 0} className={navigationClass} onClick={() => moveMonth(-1)}>‹</button>
        <div className="flex min-w-0 items-center gap-1.5">
          <select aria-label="연도 선택" className="ui-action !px-2" value={String(year)} onChange={event => changeYear(event.target.value)}>
            {years.map(value => <option key={value} value={value}>{value}년</option>)}
          </select>
          <select aria-label="월 선택" className="ui-action !px-2" value={month} onChange={event => setMonth(event.target.value)}>
            {monthsInYear.map(value => <option key={value} value={value}>{Number(value.slice(5))}월</option>)}
          </select>
        </div>
        <button type="button" aria-label="다음 달" disabled={monthIndex === -1 || monthIndex >= availableMonths.length - 1} className={navigationClass} onClick={() => moveMonth(1)}>›</button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {['일', '월', '화', '수', '목', '금', '토'].map((day) => (
          <span key={day} className="pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">{day}</span>
        ))}
        {Array.from({ length: cellCount }, (_, index) => {
          const day = index - firstWeekday + 1;
          if (day < 1 || day > dayCount) return <span key={index} />;
          const date = `${month}-${String(day).padStart(2, '0')}`;
          const available = availableDates.has(date);
          const selected = date === selectedDate;
          return (
            <button
              key={date}
              type="button"
              disabled={!available}
              aria-label={`${year}년 ${monthNumber}월 ${day}일${available ? ', 선택 가능' : ', 선택 불가'}`}
              aria-pressed={selected}
              aria-current={date === today ? 'date' : undefined}
              onClick={() => onSelectDate(date)}
              className={`relative mx-auto flex h-11 w-full max-w-11 flex-col items-center justify-center rounded-xl text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] ${selected ? 'bg-[#0071e3] font-semibold text-white dark:bg-[#2997ff] dark:text-black' : available ? 'text-slate-800 hover:bg-blue-50 dark:text-slate-100 dark:hover:bg-blue-500/15' : 'text-slate-300 dark:text-slate-600'} ${date === today && !selected ? 'ring-1 ring-inset ring-[#0071e3]/40' : ''}`}
            >
              {day}
              {available && <span aria-hidden="true" className={`absolute bottom-1 h-1 w-1 rounded-full ${selected ? 'bg-current' : 'bg-[#0071e3] dark:bg-[#2997ff]'}`} />}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-white/10">
        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><span className="h-1.5 w-1.5 rounded-full bg-[#0071e3] dark:bg-[#2997ff]" />선택 가능한 날짜</p>
        <button type="button" className={navigationClass} onClick={() => {
          setMonth(today.slice(0, 7));
          if (availableDates.has(today)) onSelectDate(today);
        }}>오늘</button>
      </div>
    </div>
  );
}
