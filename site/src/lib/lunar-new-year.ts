// 春節垃圾車收運(2027 預覽)。資料來自 data/normalized/lunar-new-year/{slug}.json,
// 比照 calendar.ts 用 import.meta.glob 在 build 時內嵌。四市公告結構不同,每天以
// 「日期 + 官方原文摘要」記錄,不套統一欄位。
//
// 原則(DECISIONS.md 2026-12-04):
// - 公告沒寫的日子一律「公告未提及」,不得推論為照常或停收;
// - 2027 官方尚未公布時,頁面不得出現 2027 年的停收/恢復日期,也不得用往年規律推算;
// - 高雄資料由 Jun 手動查閱,不得以程式抓取該網站。

import { loadCalendarYear } from './calendar';

export const LNY_CITY_SLUGS = ['kaohsiung', 'taichung', 'taoyuan', 'xinbei'] as const;
export type LnyCitySlug = (typeof LNY_CITY_SLUGS)[number];

export const NOT_MENTIONED = '公告未提及';
export const STALE_NOTICE = '每年安排不同,2027 年可能完全不同,請以官方公告為準。';
export const PAGE_BASE = '/trash/lunar-new-year/2027/';

export interface LnySource {
  id: string;
  label: string;
  url: string;
  readOn: string;
  method: string;
  published: string | null;
  license?: string;
}

export interface LnyDay {
  date: string;
  label: string;
  summary: string;
  sourceId: string;
}

export interface LnyExtra {
  title: string;
  items: string[];
  sourceId: string;
}

export interface LnyCityData {
  slug: LnyCitySlug;
  name: string;
  year2027: {
    status: 'unpublished' | 'published';
    statusText: string;
    checkedOn: string;
    officialUrl: string;
    officialUrlLabel: string;
    note: string;
  };
  year2026: {
    sources: LnySource[];
    scopeNote: string;
    days: LnyDay[];
    extras: LnyExtra[];
  };
}

const modules = import.meta.glob<{ default: LnyCityData }>('../../../data/normalized/lunar-new-year/*.json', {
  eager: true,
});

export function loadLnyCity(slug: string): LnyCityData {
  const entry = Object.entries(modules).find(([p]) => p.endsWith(`/${slug}.json`));
  if (!entry) throw new Error(`找不到春節收運資料 ${slug}`);
  return entry[1].default;
}

export function allLnyCities(): LnyCityData[] {
  return LNY_CITY_SLUGS.map((s) => loadLnyCity(s));
}

export function lnyCityPath(slug: string): string {
  return `${PAGE_BASE}${slug}/`;
}

// ---------- 日期 ----------

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

/** "2026-02-15" → "2月15日(日)" */
export function formatDateWithWeekday(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
  return `${m}月${day}日(${wd})`;
}

export function formatMDShort(d: string): string {
  const [, m, day] = d.split('-').map(Number);
  return `${m}月${day}日`;
}

function addDays(d: string, n: number): string {
  const [y, m, day] = d.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, day + n));
  return t.toISOString().slice(0, 10);
}

// ---------- 2027 春節連假(取自 calendar/2027.json) ----------

export interface SpringFestival2027 {
  start: string;
  end: string;
  days: number;
}

export function springFestival2027(): SpringFestival2027 {
  const lw = loadCalendarYear(2027).long_weekends.find((w) => w.names.includes('春節'));
  if (!lw) throw new Error('2027 行事曆找不到春節連假');
  return { start: lw.start, end: lw.end, days: lw.days };
}

export function springFestivalSentence(sf: SpringFestival2027): string {
  return `2027 年春節連假為 ${formatDateWithWeekday(sf.start)}至 ${formatDateWithWeekday(sf.end)},共 ${sf.days} 天(依行政院人事行政總處辦公日曆表)。`;
}

export function springFestivalShort(sf: SpringFestival2027): string {
  return `2027 春節連假:${formatDateWithWeekday(sf.start)}–${formatDateWithWeekday(sf.end)},共 ${sf.days} 天`;
}

// ---------- 2027 狀態 ----------

export function status2027Short(c: LnyCityData): string {
  if (c.year2027.status !== 'unpublished') {
    throw new Error(`${c.slug} 的 2027 狀態不是 unpublished,頁面尚未支援顯示已公布內容`);
  }
  return `${c.name}環保局${c.year2027.statusText}(確認日期 ${c.year2027.checkedOn})。`;
}


export function status2027Sentence(c: LnyCityData): string {
  if (c.year2027.status === 'unpublished') {
    return `${c.name}環保局${c.year2027.statusText}2027 年春節的垃圾收運安排(確認日期:${c.year2027.checkedOn})。`;
  }
  // 日後公告發布時,須由人工把官方內容寫進資料檔後再改這裡;現在沒有任何城市走到這個分支。
  throw new Error(`${c.slug} 的 2027 狀態不是 unpublished,頁面尚未支援顯示已公布內容`);
}

/**
 * 2027 區塊不得出現的字眼(官方未公布時):任何停收/恢復/加班/提前/提早等安排用語。
 * 連假日期本身(2/4–2/10)是日曆資料,允許出現。
 */
export const FORBIDDEN_IN_2027_BLOCK = /停收|停止|恢復|加班|提前|提早|照常|正常|休息日|不收/;

// ---------- 2026 逐日列 ----------

export interface LnyDayRow {
  date: string;
  dateText: string;
  label: string;
  summary: string;
  mentioned: boolean;
  sourceId: string;
  sourceUrl: string;
}

export const WINDOW_START = '2026-02-15';
export const WINDOW_END = '2026-02-22';

/** 以 小年夜(2/15)~初六(2/22) 為基本視窗,加上資料檔中更早/更晚的日期;沒資料的日子補「公告未提及」。 */
export function dayRows(c: LnyCityData): LnyDayRow[] {
  const byDate = new Map(c.year2026.days.map((d) => [d.date, d]));
  const dates = [...byDate.keys(), WINDOW_START, WINDOW_END].sort();
  const start = dates[0];
  const end = dates[dates.length - 1];
  const fallbackSource = c.year2026.sources[0];
  const rows: LnyDayRow[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const hit = byDate.get(d);
    const sid = hit?.sourceId ?? fallbackSource.id;
    const src = c.year2026.sources.find((s) => s.id === sid);
    if (!src) throw new Error(`${c.slug} ${d} 的 sourceId ${sid} 找不到對應出處`);
    const summary = hit ? hit.summary : NOT_MENTIONED;
    rows.push({
      date: d,
      dateText: formatDateWithWeekday(d),
      label: hit?.label ?? fallbackLabel(d),
      summary,
      mentioned: summary !== NOT_MENTIONED,
      sourceId: sid,
      sourceUrl: src.url,
    });
  }
  return rows;
}

const FALLBACK_LABELS: Record<string, string> = {
  '2026-02-14': '小年夜前一天',
  '2026-02-15': '小年夜',
  '2026-02-16': '除夕',
  '2026-02-17': '初一',
  '2026-02-18': '初二',
  '2026-02-19': '初三',
  '2026-02-20': '初四',
  '2026-02-21': '初五',
  '2026-02-22': '初六',
  '2026-02-23': '初七',
};
function fallbackLabel(d: string): string {
  return FALLBACK_LABELS[d] ?? '';
}

// ---------- 頁面上實際顯示的「2026 年安排」句子(供驗收對照表與測試使用) ----------

export interface DisplayedSentence {
  city: string;
  kind: '逐日' | '補充' | '適用範圍';
  text: string;
  sourceUrl: string;
}

export function displayedSentences2026(c: LnyCityData): DisplayedSentence[] {
  const out: DisplayedSentence[] = [];
  const first = c.year2026.sources[0];
  out.push({ city: c.name, kind: '適用範圍', text: c.year2026.scopeNote, sourceUrl: first.url });
  for (const r of dayRows(c)) {
    out.push({
      city: c.name,
      kind: '逐日',
      text: `${r.dateText} ${r.label}:${r.summary}`,
      sourceUrl: r.sourceUrl,
    });
  }
  for (const e of c.year2026.extras) {
    const src = c.year2026.sources.find((s) => s.id === e.sourceId);
    if (!src) throw new Error(`${c.slug} 補充 ${e.title} 的 sourceId 找不到`);
    for (const item of e.items) {
      out.push({ city: c.name, kind: '補充', text: `${e.title}:${item}`, sourceUrl: src.url });
    }
  }
  return out;
}

/** 各城市垃圾車首頁 / 行事曆 2027 頁連結文字(由資料狀態決定,不寫死「尚未公布」)。 */
export function entryLinkText(c: LnyCityData | null): string {
  if (!c) return '2027 春節垃圾車收運安排';
  return c.year2027.status === 'unpublished'
    ? '2027 春節垃圾車收運安排(官方尚未公布,可看 2026 年安排參考)'
    : '2027 春節垃圾車收運安排';
}

export function overviewLinkText(): string {
  const cities = allLnyCities();
  const allUnpublished = cities.every((c) => c.year2027.status === 'unpublished');
  return allUnpublished
    ? '2027 春節垃圾車收運安排(高雄、臺中、桃園、新北官方尚未公布,可看 2026 年安排參考)'
    : '2027 春節垃圾車收運安排';
}
