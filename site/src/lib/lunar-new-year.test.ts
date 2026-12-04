import { describe, expect, it } from 'vitest';
import {
  FORBIDDEN_IN_2027_BLOCK,
  LNY_CITY_SLUGS,
  NOT_MENTIONED,
  STALE_NOTICE,
  allLnyCities,
  dayRows,
  displayedSentences2026,
  formatDateWithWeekday,
  loadLnyCity,
  springFestival2027,
  springFestivalSentence,
  status2027Sentence,
} from './lunar-new-year';

const cities = allLnyCities();

describe('春節收運資料檔', () => {
  it('四市、順序固定', () => {
    expect(cities.map((c) => c.slug)).toEqual([...LNY_CITY_SLUGS]);
    expect(cities.map((c) => c.name)).toEqual(['高雄市', '臺中市', '桃園市', '新北市']);
  });

  it('2027 春節連假取自行事曆:2027-02-04 到 2027-02-10,共 7 天', () => {
    const sf = springFestival2027();
    expect([sf.start, sf.end, sf.days]).toEqual(['2027-02-04', '2027-02-10', 7]);
  });

  it('日期格式化含星期', () => {
    expect(formatDateWithWeekday('2026-02-15')).toBe('2月15日(日)');
    expect(formatDateWithWeekday('2027-02-04')).toBe('2月4日(四)');
  });
});

describe('驗收:2026 年每一筆內容都有出處網址', () => {
  for (const c of cities) {
    it(`${c.name}:出處有 https 網址與讀取日期`, () => {
      expect(c.year2026.sources.length).toBeGreaterThan(0);
      for (const s of c.year2026.sources) {
        expect(s.url, s.id).toMatch(/^https:\/\//);
        expect(s.readOn, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(s.label.length).toBeGreaterThan(0);
      }
    });
    it(`${c.name}:資料檔每一天與每一則補充都對得到出處`, () => {
      const ids = new Set(c.year2026.sources.map((s) => s.id));
      for (const d of c.year2026.days) {
        expect(ids.has(d.sourceId), d.date).toBe(true);
        expect(d.date.startsWith('2026-')).toBe(true);
        expect(d.summary.trim().length).toBeGreaterThan(0);
      }
      for (const e of c.year2026.extras) {
        expect(ids.has(e.sourceId), e.title).toBe(true);
        expect(e.items.length).toBeGreaterThan(0);
      }
    });
    it(`${c.name}:頁面上顯示的每一句 2026 安排都帶出處網址`, () => {
      const sentences = displayedSentences2026(c);
      expect(sentences.length).toBeGreaterThan(5);
      for (const s of sentences) {
        expect(s.sourceUrl, s.text).toMatch(/^https:\/\//);
        expect(s.text.length).toBeGreaterThan(0);
      }
      for (const r of dayRows(c)) expect(r.sourceUrl).toMatch(/^https:\/\//);
    });
  }
});

describe('驗收:2027 未公布時不得出現 2027 的停收/恢復日期', () => {
  for (const c of cities) {
    it(`${c.name}:2027 區塊只有連假日期與「尚未公布」`, () => {
      expect(c.year2027.status).toBe('unpublished');
      const block = [c.year2027.statusText, c.year2027.note, status2027Sentence(c), springFestivalSentence(springFestival2027())].join('\n');
      expect(block).not.toMatch(FORBIDDEN_IN_2027_BLOCK);
      expect(block).toContain('尚未公布');
      // 日期只可能是連假範圍 2/4–2/10(來自行事曆),且不得出現其他 2027 日期
      const md = [...block.matchAll(/(\d{1,2})月(\d{1,2})日/g)].map((m) => [Number(m[1]), Number(m[2])]);
      for (const [m, d] of md) {
        expect(m, block).toBe(2);
        expect(d, block).toBeGreaterThanOrEqual(4);
        expect(d, block).toBeLessThanOrEqual(10);
      }
      expect(block).not.toMatch(/2027-\d{2}-\d{2}/);
    });
    it(`${c.name}:官方公告連結為 https`, () => {
      expect(c.year2027.officialUrl).toMatch(/^https:\/\//);
      expect(c.year2027.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  }
  it('高雄的官方連結是 ksepb 春節清運頁', () => {
    expect(loadLnyCity('kaohsiung').year2027.officialUrl).toBe('https://ksepb.kcg.gov.tw/Cleanup/springfestival');
  });
});

describe('「公告未提及」原則', () => {
  it('沒資料的日子一律「公告未提及」,且不被標成有提及', () => {
    for (const c of cities) {
      const given = new Set(c.year2026.days.map((d) => d.date));
      for (const r of dayRows(c)) {
        if (!given.has(r.date)) {
          expect(r.summary).toBe(NOT_MENTIONED);
          expect(r.mentioned).toBe(false);
        }
      }
    }
  });
  it('桃園初六、臺中初五、新北初五/初六皆為公告未提及', () => {
    const get = (slug: string, date: string) => dayRows(loadLnyCity(slug)).find((r) => r.date === date)!.summary;
    expect(get('taoyuan', '2026-02-22')).toBe(NOT_MENTIONED);
    expect(get('taichung', '2026-02-21')).toBe(NOT_MENTIONED);
    expect(get('xinbei', '2026-02-21')).toBe(NOT_MENTIONED);
    expect(get('xinbei', '2026-02-22')).toBe(NOT_MENTIONED);
  });
  it('視窗涵蓋小年夜(2/15)到初六(2/22),每市每天一列、無重複', () => {
    for (const c of cities) {
      const dates = dayRows(c).map((r) => r.date);
      expect(new Set(dates).size).toBe(dates.length);
      expect(dates).toContain('2026-02-15');
      expect(dates).toContain('2026-02-22');
    }
  });
});

describe('各市內容限制', () => {
  const all = (slug: string) =>
    displayedSentences2026(loadLnyCity(slug))
      .map((s) => s.text)
      .join('\n');
  // 只看逐日與補充句(不含「適用範圍」說明,那裡會用到「資源回收、廚餘」字眼說明公告沒寫)
  const body = (slug: string) =>
    displayedSentences2026(loadLnyCity(slug))
      .filter((s) => s.kind !== '適用範圍')
      .map((s) => s.text)
      .join('\n');
  it('只有新北寫一般垃圾、資源回收、廚餘一起恢復;臺中、桃園只寫垃圾', () => {
    expect(body('xinbei')).toContain('一般垃圾、資源回收物及廚餘');
    for (const slug of ['taichung', 'taoyuan']) {
      expect(body(slug), slug).not.toMatch(/資源回收|廚餘/);
    }
    expect(body('kaohsiung')).not.toContain('廚餘');
  });
  it('高雄:各區細節不同,不得寫全市一致,且舉新興與鼓山、左營的差異', () => {
    const t = all('kaohsiung');
    expect(t).toContain('各區細節不同,請至官方頁面選擇所在行政區');
    expect(t).not.toMatch(/全市一致/);
    expect(t).toContain('新興區最早 10:48 起、各點提早 5 小時');
    expect(t).toContain('鼓山區、左營區 10:00 起、提早 6 小時');
  });
  it('高雄資源回收路線句標明限新興、鼓山、左營三區;不含宣傳圖卡那句', () => {
    const t = all('kaohsiung');
    expect(t).toContain('新興、鼓山、左營三區:除夕的資源回收依星期一、四路線;小年夜與初四晚間依星期二、五路線。');
    expect(t).not.toMatch(/宣傳圖卡/);
  });
  it('桃園註明不含復興區', () => {
    expect(all('taoyuan')).toContain('不含復興區');
  });
  it('去年參考提示文字固定', () => {
    expect(STALE_NOTICE).toBe('每年安排不同,2027 年可能完全不同,請以官方公告為準。');
  });
  it('2026 句子不含 undefined/NaN/null', () => {
    for (const c of cities) {
      const t = displayedSentences2026(c).map((s) => s.text).join('\n');
      expect(t).not.toMatch(/undefined|NaN|\bnull\b/);
    }
  });
});
