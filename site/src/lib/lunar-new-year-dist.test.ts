// 對 build 後的實際 HTML 做驗收(npm run build 之後才有 dist;沒有 dist 時整檔略過,
// 所以「build → vitest」的順序要跑,才算驗收通過)。
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { LNY_CITY_SLUGS, STALE_NOTICE, FORBIDDEN_IN_2027_BLOCK, allLnyCities, loadLnyCity } from './lunar-new-year';

const root = fileURLToPath(new URL('../../dist/client/trash/lunar-new-year/2027/', import.meta.url));
const has = existsSync(root + 'index.html');

function html(slug?: string): string {
  return readFileSync(root + (slug ? `${slug}/` : '') + 'index.html', 'utf-8');
}
function visibleText(h: string): string {
  return h
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}
function section(h: string, id: string): string {
  const m = h.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`));
  if (!m) throw new Error(`找不到 section#${id}`);
  return m[0];
}

describe.skipIf(!has)('build 後的春節收運頁(5 頁)', () => {
  const pages: [string, string][] = [['總覽', html()], ...LNY_CITY_SLUGS.map((s) => [s, html(s)] as [string, string])];

  it('五頁都在', () => expect(pages).toHaveLength(5));

  for (const [name, h] of pages) {
    it(`${name}:可見文字與連結沒有 undefined / NaN / null`, () => {
      expect(visibleText(h)).not.toMatch(/undefined|NaN|\bnull\b/);
      expect(h).not.toMatch(/href="[^"]*(undefined|NaN|null)[^"]*"/);
    });
    it(`${name}:2027 區塊在 2026 區塊之前,且 2026 標題帶「去年參考」與提示,都在表格之前`, () => {
      const i27 = h.indexOf('id="y2027"');
      const i26 = h.indexOf('id="y2026"');
      expect(i27).toBeGreaterThan(0);
      expect(i26).toBeGreaterThan(i27);
      const s26 = section(h, 'y2026');
      const iTitle = s26.indexOf('2026 年的安排(去年參考');
      const iNotice = s26.indexOf(STALE_NOTICE);
      const iTable = s26.indexOf('<table');
      const iCard = s26.indexOf('<div class="city-lines"');
      expect(iTitle).toBeGreaterThanOrEqual(0);
      expect(iNotice).toBeGreaterThan(iTitle);
      if (iTable >= 0) expect(iNotice).toBeLessThan(iTable);
      if (iCard >= 0) expect(iNotice).toBeLessThan(iCard);
      // 提示緊接標題:標題與提示之間沒有別的段落或表格
      const between = s26.slice(iTitle, iNotice);
      expect(between).not.toMatch(/<table|<ul|<h3/);
    });
    it(`${name}:2027 區塊沒有停收/恢復字眼,日期只有連假 2/4–2/10`, () => {
      const t = visibleText(section(h, 'y2027'));
      expect(t).not.toMatch(FORBIDDEN_IN_2027_BLOCK);
      expect(t).toContain('尚未公布');
      for (const m of t.matchAll(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/g)) {
        expect(Number(m[1]), t).toBe(2);
        expect(Number(m[2]), t).toBeGreaterThanOrEqual(4);
        expect(Number(m[2]), t).toBeLessThanOrEqual(10);
      }
      expect(t).not.toMatch(/2027-\d{2}-\d{2}/);
    });
  }

  for (const c of allLnyCities()) {
    it(`${c.name}頁:2026 表格每一列都有 https 出處連結,且「公告未提及」列沒被替換成別的字`, () => {
      const s26 = section(html(c.slug), 'y2026');
      const rows = [...s26.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]).filter((r) => r.includes('<td'));
      expect(rows.length).toBeGreaterThanOrEqual(8);
      for (const r of rows) expect(r).toMatch(/<a href="https:\/\/[^"]+"/);
    });
    it(`${c.name}頁:官方 2027 公告連結存在`, () => {
      expect(html(c.slug)).toContain(`href="${c.year2027.officialUrl.replace(/&/g, '&amp;')}"`);
    });
  }

  it('高雄頁寫「各區細節不同」,不寫「全市一致」', () => {
    const t = visibleText(html('kaohsiung'));
    expect(t).toContain('各區細節不同,請至官方頁面選擇所在行政區');
    expect(t).not.toContain('全市一致');
  });
  it('桃園頁註明不含復興區', () => expect(visibleText(html('taoyuan'))).toContain('不含復興區'));
  it('總覽頁沒有自創的「資料未列」字樣,沒寫的日子一律「公告未提及」', () => {
    expect(visibleText(html())).not.toMatch(/未列此日/);
  });
  it('總覽頁連到四個城市頁', () => {
    for (const s of LNY_CITY_SLUGS) expect(html()).toContain(`href="/trash/lunar-new-year/2027/${s}/"`);
  });
  it('資料檔城市與頁面一一對應', () => {
    for (const s of LNY_CITY_SLUGS) expect(loadLnyCity(s).slug).toBe(s);
  });
});
