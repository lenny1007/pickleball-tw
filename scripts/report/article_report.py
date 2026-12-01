#!/usr/bin/env python3
"""每篇文章的搜尋與造訪報表（唯讀、只用標準庫）。

資料來自站主電腦的 lenny-analytics：它每次跑 fetch_gsc.py／fetch_ga4.py 會把
pickleball-tw 的 GSC 與 GA4 彙總存成 reports/pickleball-tw/gsc-<日期>.json、ga4-<日期>.json。
這支只讀那兩份 JSON，不連 Google API、不需要金鑰，輸出 Markdown 到標準輸出或 --out。

  python -X utf8 scripts/report/article_report.py --analytics-root C:\\Users\\USER\\Desktop\\lenny-analytics
  python -X utf8 scripts/report/article_report.py --analytics-root <路徑> --out .tmp/reports/articles.md

用途見 docs/MEASUREMENT.md：選題（有曝光、沒對應文章的查詢）和第 4、8 週追蹤。
"""

import argparse
import json
import re
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = 'https://pickleball-tw.com'
TRACK_RE = re.compile(r'第\s*([48])\s*週[（(：:]\s*(\d{4}-\d{2}-\d{2})')


def latest(folder: Path, prefix: str):
    files = sorted(folder.glob(f'{prefix}-*.json'))
    if not files:
        return None, None
    f = files[-1]
    return json.loads(f.read_text(encoding='utf-8')), f.name


def article_slugs():
    return sorted(p.stem for p in (ROOT / 'src/content/articles').glob('*.md*'))


def briefs():
    """slug → {'title', 'tracks': [(週, 日期)]}"""
    out = {}
    for p in sorted((ROOT / 'docs/briefs').glob('*.md')):
        if p.name in ('README.md', '_TEMPLATE.md'):
            continue
        text = p.read_text(encoding='utf-8')
        m = re.search(r'^- slug：\s*(\S+)', text, re.M)
        if not m:
            continue
        tracks = [(int(w), d) for w, d in TRACK_RE.findall(text)]
        out[m.group(1)] = {'brief': p.name, 'tracks': tracks}
    return out


def page_slug(url: str):
    m = re.match(re.escape(SITE) + r'/articles/([^/]+)/?$', url)
    return m.group(1) if m else None


def fmt_pos(x):
    return f'{x:.1f}' if isinstance(x, (int, float)) else '—'


def build(analytics_root: Path, today: date, window: int):
    folder = analytics_root / 'reports' / 'pickleball-tw'
    gsc, gsc_name = latest(folder, 'gsc')
    ga4, ga4_name = latest(folder, 'ga4')
    if gsc is None:
        sys.exit(f'找不到 {folder}\\gsc-*.json。先在 lenny-analytics 跑 fetch_gsc.py --site pickleball-tw。')

    slugs = article_slugs()
    stats = {s: {'clicks': 0, 'impressions': 0, 'position': None, 'queries': [], 'views': 0} for s in slugs}
    other_pages = []
    for row in gsc.get('top_pages', []):
        url = row['keys'][0]
        s = page_slug(url)
        if s in stats:
            stats[s].update(clicks=row['clicks'], impressions=row['impressions'], position=row['position'])
        else:
            other_pages.append(row)
    unmatched_queries = []
    for row in gsc.get('query_page', []):
        q, url = row['keys']
        s = page_slug(url)
        if s in stats:
            stats[s]['queries'].append(row)
        else:
            unmatched_queries.append(row)
    if ga4:
        for row in ga4.get('top_pages', []):
            m = re.match(r'^/articles/([^/]+)/?$', row.get('page', ''))
            if m and m.group(1) in stats:
                stats[m.group(1)]['views'] = row.get('page_views', 0)

    L = []
    p = gsc.get('period', {})
    L.append('# pickleball-tw 文章成效報表')
    L.append('')
    L.append(f'- GSC：{gsc_name}（{p.get("start")} → {p.get("end")}）')
    if ga4:
        gp = ga4.get('period', {})
        L.append(f'- GA4：{ga4_name}（{gp.get("start")} → {gp.get("end")}）')
    else:
        L.append('- GA4：沒有資料檔')
    s = gsc.get('summary', {})
    L.append(f'- 全站：點擊 {s.get("total_clicks")}、曝光 {s.get("total_impressions")}、有曝光的查詢 {s.get("total_queries")}')
    L.append('')
    L.append('GSC 的頁面表只列前幾十頁，沒列到的文章顯示 0，不代表一定零曝光。')
    L.append('')

    # 1. 到期的追蹤
    bs = briefs()
    due = []
    for slug, b in bs.items():
        for week, d in b['tracks']:
            dd = date.fromisoformat(d)
            if today - timedelta(days=window) <= dd <= today + timedelta(days=window):
                due.append((dd, week, slug, b['brief']))
    L.append(f'## 前後 {window} 天內到期的追蹤')
    L.append('')
    if due:
        L.append('| 日期 | 週 | 文章 | 曝光 | 點擊 | 平均排名 | 帶來曝光的查詢 |')
        L.append('|---|---|---|---|---|---|---|')
        for dd, week, slug, brief in sorted(due):
            st = stats.get(slug, {})
            qs = '、'.join(r['keys'][0] for r in sorted(st.get('queries', []), key=lambda r: -r['impressions'])[:5]) or '—'
            L.append(f'| {dd} | {week} | {slug} | {st.get("impressions", 0)} | {st.get("clicks", 0)} | {fmt_pos(st.get("position"))} | {qs} |')
        L.append('')
        L.append('照 ARTICLE_WORKFLOW「7. 追蹤」：有曝光但文章沒正面回答的查詢，補段落或常見問題；結果記回選題卡。')
    else:
        L.append('沒有。')
    L.append('')

    # 2. 每篇
    L.append('## 每篇文章')
    L.append('')
    L.append('| 文章 | 曝光 | 點擊 | 平均排名 | GA4 瀏覽 | 前 3 個查詢 |')
    L.append('|---|---|---|---|---|---|')
    for slug in sorted(slugs, key=lambda x: (-stats[x]['impressions'], x)):
        st = stats[slug]
        qs = '、'.join(f'{r["keys"][0]}（{r["impressions"]}）' for r in sorted(st['queries'], key=lambda r: -r['impressions'])[:3]) or '—'
        L.append(f'| {slug} | {st["impressions"]} | {st["clicks"]} | {fmt_pos(st["position"])} | {st["views"]} | {qs} |')
    L.append('')

    # 3. 選題線索
    L.append('## 選題線索')
    L.append('')
    L.append('### 排名 5 到 30、可以補強的查詢')
    L.append('')
    near = [r for r in gsc.get('query_page', []) if 5 <= r['position'] <= 30 and r['impressions'] >= 3]
    if near:
        L.append('| 查詢 | 頁面 | 曝光 | 排名 |')
        L.append('|---|---|---|---|')
        for r in sorted(near, key=lambda r: -r['impressions'])[:25]:
            L.append(f'| {r["keys"][0]} | {page_slug(r["keys"][1]) or r["keys"][1].replace(SITE, "")} | {r["impressions"]} | {fmt_pos(r["position"])} |')
    else:
        L.append('沒有。')
    L.append('')
    L.append('### 落在非文章頁（首頁、主題頁、知識卡）的查詢')
    L.append('')
    L.append('可能是還沒有專文的題目，先過 ARTICLE_WORKFLOW 選題三關再開選題卡。')
    L.append('')
    if unmatched_queries:
        L.append('| 查詢 | 頁面 | 曝光 | 排名 |')
        L.append('|---|---|---|---|')
        for r in sorted(unmatched_queries, key=lambda r: -r['impressions'])[:25]:
            L.append(f'| {r["keys"][0]} | {r["keys"][1].replace(SITE, "") or "/"} | {r["impressions"]} | {fmt_pos(r["position"])} |')
    else:
        L.append('沒有。')
    L.append('')
    return '\n'.join(L)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--analytics-root', required=True, type=Path, help='lenny-analytics 資料夾')
    ap.add_argument('--out', type=Path, help='寫到檔案（建議放 .tmp/，不 commit）')
    ap.add_argument('--today', default=date.today().isoformat(), help='YYYY-MM-DD，預設今天')
    ap.add_argument('--window', type=int, default=7, help='列出前後幾天內到期的追蹤，預設 7')
    a = ap.parse_args(argv)
    md = build(a.analytics_root, date.fromisoformat(a.today), a.window)
    if a.out:
        a.out.parent.mkdir(parents=True, exist_ok=True)
        a.out.write_text(md + '\n', encoding='utf-8')
        print(f'已寫入 {a.out}')
    else:
        print(md)


if __name__ == '__main__':
    main()
