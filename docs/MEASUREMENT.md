# 成效數據：GSC 與 GA4 怎麼拿、怎麼用

選題和上線後追蹤都要看數據。資料不在這個 repo，在站主電腦的 `lenny-analytics`（跨站共用，羽球、高爾夫站也用它）。

## 資料從哪來

| 資料 | 在哪裡 | 怎麼更新 |
|---|---|---|
| Search Console（查詢、頁面、曝光、點擊、排名） | `C:\Users\USER\Desktop\lenny-analytics\reports\pickleball-tw\gsc-<日期>.json` | 在 lenny-analytics 跑 `python fetch_gsc.py --site pickleball-tw` |
| GA4（每頁瀏覽、互動率、流量來源） | 同資料夾 `ga4-<日期>.json` | `python fetch_ga4.py --site pickleball-tw` |
| 自動產生的優化建議 | 同資料夾 `optimization-plan-<日期>.md` | `python analyze_and_plan.py --site pickleball-tw` |
| 全站週報 | `lenny-analytics\reports\dashboard-<日期>.md` | `python weekly_dashboard.py` |

- 用 service account 唯讀讀取，金鑰在 lenny-analytics 的 `.secrets\`。**不要印出、不要搬進這個 repo。**
- GSC 區間是近 90 天、截到兩三天前；GA4 是近 90 天。站還新，數字很小，看方向不看小數點。
- 雲端 session 讀不到這個資料夾，要用站主電腦的資料夾權限或 Remote Control。

## 每篇文章報表

```
python -X utf8 scripts/report/article_report.py --analytics-root C:\Users\USER\Desktop\lenny-analytics --out .tmp/reports/articles.md
```

只讀上面兩份 JSON 的最新一份，不連 Google、不需要金鑰、只用 Python 標準庫。輸出三段：

1. **前後 7 天內到期的追蹤**：從選題卡「追蹤」段抓第 4、8 週日期，列出那幾篇的曝光、點擊、排名和帶來曝光的查詢。`--today`、`--window` 可以改。
2. **每篇文章**：曝光、點擊、平均排名、GA4 瀏覽、前 3 個查詢。GSC 的頁面表只列前幾十頁，沒列到的顯示 0。
3. **選題線索**：排名 5 到 30 可以補強的查詢；落在首頁、主題頁、知識卡、沒有對應文章的查詢。

報表放 `.tmp/`（已 gitignore），不 commit 真實數字。要記的結論寫進選題卡的「追蹤」段。

## 怎麼用

- **選題**（ARTICLE_WORKFLOW 第 1 步「有人搜」）：先看「選題線索」。落在首頁或主題頁的查詢代表站上沒有一頁正面回答它；排名 5 到 30 的查詢優先補進現有文章，不另開新篇。
- **第 4 週追蹤**：看「到期的追蹤」那篇帶來曝光的查詢，文章沒正面回答的補一段或一個常見問題；標題跟查詢說法差很多時考慮改標題。
- **第 8 週追蹤**：曝光、點擊、平均排名跟同類文章比。
- **知識卡開放收錄**（HANDOFF 排程）：查詢裡有卡片主題的，才把那張卡改 `index: true`。
