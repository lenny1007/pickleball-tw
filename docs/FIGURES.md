# 圖解目錄與畫圖規則

寫文章前先看這裡有沒有現成的圖可以用，沒有再畫新的。元件都在 `src/components/fig/`，在 MDX 裡 `import X from '../../components/fig/X.astro';` 再放 `<X />`。

## 現成的圖

| 元件 | 畫什麼 | 用在 |
|---|---|---|
| `CourtDimensions` | 全場俯視與尺寸（公尺＋呎），非截擊區 | pickleball-rules |
| `ServeDiagram` | 發球往對角、要越過非截擊區，壓非截擊區線算失誤 | pickleball-rules |
| `TwoBounce` | 雙彈跳三格：發球、接發球要落地，第 3 拍起可截擊 | pickleball-rules |
| `NvzCases` | 非截擊區四種情況（線外截擊、踩線、區內打彈地球、衝進去） | pickleball-rules、non-volley-zone |
| `NvzSideView` | 側面：非截擊區只算地面，上空不算 | non-volley-zone |
| `NvzFeet` | 腳印：兩腳都退出才能截擊 | non-volley-zone |
| `LineCall` | 壓線算界內、有空隙才出界、發球壓非截擊區線算失誤 | pickleball-rules |
| `ScoreCall` | 報分「4－2－1」三個數字各是什麼 | pickleball-rules、pickleball-scoring |
| `ScorePositions` | 雙打用分數檢查站位（雙數右、單數左） | pickleball-scoring |
| `SideOutLoop` | 雙打發球權輪轉 | pickleball-scoring |
| `SingleServe` | 單打發球位置 | pickleball-scoring、pickleball-singles |
| `RespectX` | 中間球誰接（教練的分工建議） | beginner-mistakes |
| `ServeDots` | 發球的三個點（側面） | beginner-mistakes、pickleball-practice-drills |
| `BallTypes` | 室內球與戶外球 | first-time-pickleball |
| `PaddleRack` | 臨打排球拍 | first-time-pickleball |
| `PaddleShapes` | 三種拍型與甜區 | how-to-choose-paddle |
| `CoreThickness` | 芯材厚度剖面 | how-to-choose-paddle |
| `CourtCompare` | 網球場、羽球場、匹克球場大小疊圖（依比例） | pickleball-vs-tennis-badminton |
| `NetCompare` | 三種運動網子中央高度（依比例） | pickleball-vs-tennis-badminton |
| `PointFlow` | 一分球前三拍與站位：接發方上網、發球方留底線 | how-to-play-pickleball |
| `ServeTypes` | 截擊式發球與落地發球的側面對照 | pickleball-serve |
| `ServeLandings` | 發球落點：擦網落進、中線、底線算好球，非截擊區線失誤 | pickleball-serve |
| `ReturnDepth` | 接發球：站底線後、過網高度、落點深度（側面） | pickleball-serve、pickleball-return-of-serve |
| `CourtLines` | 各條線的名稱（底線、邊線、中線、非截擊區線）與發球區 | pickleball-court-size |
| `NetHeight` | 球網正面：邊線處 91.4、中間 86.4 公分，網柱間距 | pickleball-court-size |
| `CourtClearance` | 球場一角：最小與建議的場外空間 | pickleball-court-size |
| `BadmintonCompare` | 羽球前發球線 vs 非截擊區線、兩種網高 | pickleball-court-size |
| `OutCallTiming` | 2026 喊出界的時機：沒回球要馬上喊、回了球要在對方擊球前喊 | pickleball-rules-2026 |
| `RallyVsSideOut` | 接發球方贏球：傳統計分只換發、每球得分制直接得分 | pickleball-rules-2026 |
| `HistoryTimeline` | 匹克球發展時間軸：1965 發明到 2025 美國人數 | what-is-pickleball |
| `HandleLength` | 短柄與長柄：總長相同，握把越長拍面越短（依比例） | paddle-grip |
| `GripShapes` | 握把橫切面：圓形、方形、八角形 | paddle-grip |
| `PadelCourtCompare` | 板式網球場與匹克球場大小疊圖（依比例，含牆） | pickleball-vs-padel |
| `PadelWall` | 側視：板式網球球先落地可彈牆、匹克球碰圍網算失誤 | pickleball-vs-padel |
| `StepBackDrill` | 側視：從非截擊區一步步退到底線的練習，越往後弧度越高 | pickleball-practice-drills |
| `ShoeCompare` | 鞋子正面剖面：慢跑鞋鞋底外擴 vs 球場鞋側邊加強 | pickleball-shoes |
| `SoleCompare` | 戶外鞋底硬耐磨 vs 室內鞋底軟、不留痕 | pickleball-shoes |
| `TransitionReady` | 側視：發球方往前推進時，準備姿勢跟著位置變（過渡區放低→非截擊區線一般姿勢） | pickleball-doubles-strategy |
| `ForehandMiddle` | 三格半場：兩人右手／一右一左時「正手在中間」有沒有答案 | pickleball-doubles-strategy |
| `TargetLine` | 俯視：被針對時斜線回球 vs 改打直線 | pickleball-doubles-strategy |
| `PaddleBudget` | 三支入門拍的價格長條與芯材厚度剖面（依比例） | paddle-recommendations |
| `ApprovedListName` | 賣場上的品牌名 vs 核可清單上登記的名字（Kuikma → DECATHLON） | paddle-recommendations |
| `DinkContact` | push dink 擊球點：俯視兩腳之間的半圓、側面身體前方 30–45 公分與地面到桌面 | pickleball-dink |
| `DinkTargets` | 網前俯視：對手外側腳、內側腳、中間，1·2 外側 → 3 內側 | pickleball-dink |
| `AttackCheck` | speed up 前三個檢查（離網距離、穩不穩、球的高度）與兩種結果 | pickleball-dink |
| `GripClock` | 握把底端時鐘：大陸式 V 靠上偏左、東方式 V 約 1 點、指節約 3 點 | how-to-hold-paddle |
| `GripPressure` | 握力量尺 1–10：兩位教練的 dink 與擋網截擊參考值 | how-to-hold-paddle |
| `VolleyElbow` | 側視兩格：截擊手肘在前有力 ✓ vs 手腕拱成山 ✗ | pickleball-volley |
| `HighLowDecision` | 側視：擊球點高能往下打就攻，低只能往上就 reset | pickleball-volley |
| `BackhandZone` | 俯視：球拍舉在 11 點時，左側到右髖用反手、右髖外側用正手 | pickleball-backhand |
| `DriveRhythm` | 雙手反手抽球節奏：轉身、停、踏步揮拍；力量後腳→轉體→左手 | pickleball-backhand |
| `RollSpectrum` | 反手 roll volley 光譜：純 roll（肩膀）到純 flick（手腕），球低靠肩膀 | pickleball-backhand |
| `ForehandSequence` | 正手抽球四步驟（直式）：整體轉身、快快慢、蓄力、先踏步再揮拍 | pickleball-forehand-drive |
| `DropArc` | 側面：第三拍 drop 最高點在自己這邊、過網留 2 到 3 呎、落到對手腳邊；對照想擦網而過的虛線 | third-shot-drop |
| `ReturnTime` | 側面對照：接發球低又快來不及上網；高一點、軟一點走得到非截擊區線 | pickleball-return-of-serve |
| `ReturnWind` | 接發球站位看風向：沒風底線後約 3 呎、風往臉上吹往後、風從背後吹往前 | pickleball-return-of-serve |
| `WarmupSteps` | 熱身三步（直式）：讓心跳上來、動態伸展、每一種球都熱過 | pickleball-warm-up |
| `MiniSingles` | 迷你單打兩格：兩人都雙數打斜線、一雙一單打直線；淡色半邊出界、中線延伸過非截擊區 | pickleball-singles |
| `RatingSystems` | 總會看 DUPR（NR、2.000–8.000）vs 協會分級辦法四級 | pickleball-tournaments |
| `BallSpec` | 比賽用球規格：直徑、重量、洞數＋彈跳測試 | pickleball-balls |
| `InjuryBars` | 美國急診資料三組水平長條：60 歲以上診斷、骨折原因與部位、眼傷原因 | pickleball-injuries |
| `MaterialSpectrum` | 拍面材質光譜：玻璃纖維偏力量、碳纖維偏控制 | how-to-choose-paddle |
| `WeightZones` | 球拍重量三區（輕、中等 207–235 克、重），軸依比例 | how-to-choose-paddle |
| `DuprThresholds` | DUPR 分數門檻（港都盃 2.5／3.5 組）與可靠度門檻（30、40） | pickleball-tournaments |
| `VenueRegions` | 兩份清單都有列的公共場地，一格一個場地，室內／室外／風雨球場分色 | where-to-play-taiwan |
| `WallSetup` | 側面：對牆練習的網高線 86.4 公分、目標框，截擊／dink、reset／drop 站離牆多遠 | pickleball-practice-equipment |
| `MachineSpots` | 俯視：發球機兩種擺位（底線後中間、邊線與非截擊區線交叉角落）與你站哪裡 | pickleball-practice-equipment |
| `WallTargets` | 牆面正面：86.4 公分網高線、dink 瞄準帶（線上 8–15 公分）、30 × 30 公分目標框（線上 15–30 公分） | pickleball-practice-equipment |
| `NetTypes` | 兩格：回彈網側面（球彈回來、可後傾）vs 可攜式球網正面（91.4 公分 × 6.71 公尺） | pickleball-practice-equipment |
| `MachineCompare` | 三台發球機橫條：裝球數、電池款重量、美國零售價（依比例） | pickleball-practice-equipment |
| `GearPicker` | 一個人練球器材怎麼選：四個問題由上往下對到牆、回彈網、可攜式球網、發球機 | pickleball-practice-equipment |
| `RefereeCourt` | 比賽裡誰判什麼：裁判在網柱旁判腳誤、短發球、非截擊區並報分，司線判負責的那條線 | pickleball-referee |
| `RefereeTimeline` | 總會裁判證時間軸：每年增能、4 年換證、滿 2 年可報乙級 | pickleball-referee |
| `KidsAgeStages` | 年齡分期：0–6 Active Start、6–9 改良場地玩遊戲、約 8–12 標準場地（加拿大長期發展文件） | pickleball-for-kids |
| `KidsCourt` | 給孩子的縮短場地：非截擊區線和底線中間貼膠帶 | pickleball-for-kids |
| `KidsPaddles` | 兩支兒童拍依比例的長寬重，加規則長度上限 | pickleball-for-kids |
| `MetZones` | 強度刻度：輕度、中等、費力的 MET 範圍，加匹克球實測平均 4.1 與範圍 1.5–7.7 | pickleball-calories-benefits |
| `PaddleSizeLimit` | 依比例：長＋寬剛好 60.96 公分的三種拍（標準、長、寬）與長度上限 43.18 公分虛線 | pickleball-paddle-rules |
| `PaddleTapeZones` | 拍面正面：貼紙膠帶只能貼外緣 1.27 公分一圈、握把上方 2.54 公分一段 | pickleball-paddle-rules |
| `TennisLayouts` | 一面網球場（連場外 18.29 × 36.58 公尺）畫一面、兩面、四面匹克球場（依比例，三格直排） | pickleball-on-tennis-court |
| `TennisOverlay` | 網球半場上的匹克球場：非截擊區線 2.13、底線 6.71（發球線 6.40 後約 30 公分）、邊線在單打邊線內 1.07、中線沿用中央發球線 | pickleball-on-tennis-court |
| `TennisNetHeight` | 正面：網球網（網柱 107、中間 91.4）vs 匹克球網應有高度（邊線 91.4、中間 86.4），依比例 | pickleball-on-tennis-court |
| `MeasureCourt` | 兩把捲尺量四個角：邊線 13.41、底線 6.10、對角線 14.73；4.57／6.71／8.84 記號與 3.05 中線 | pickleball-on-tennis-court |
| `LevelLadder` | 自評分級階梯 2.0–5.0，每級一個最好認的特徵（長度無比例意義） | pickleball-skill-levels |
| `DuprBands` | DUPR 分數對照（3.0 以下起步到 5.5 以上頂尖），右側 2–8 全刻度小尺 | pickleball-skill-levels |
| `ReliabilityDecay` | DUPR 可靠度沒有新紀錄時往下掉：100→60%（約 6 個月）→30%（約 3 個月）→不到 10%（約 6 個月） | pickleball-skill-levels |
| `NetFaults` | 側面三格：在自己這邊擊球後收拍過網合法、球沒過網就伸過去打失誤、碰網失誤 | pickleball-faults |
| `LineOwnership` | 俯視兩格：臨打自己這半場的線（底線、邊線、中線、非截擊區線）自己喊；有司線時球員只喊自己的中線 | pickleball-line-calls |
| `CityCourts` | 一個城市的公共球場依行政區分組，每列一個場地＋專用／共用標籤（通用，傳 groups） | where-to-play-taipei |
| `StrayBall` | 俯視兩格：隔壁場的球滾進來喊「Ball」、這一球重打；要經過正在打的場地後方，等這一球打完再一起快速通過 | pickleball-open-play-etiquette |
| `GearStages` | 新手裝備分三次買：第一次去、確定會常打、打一陣子，加一格「先不用買」，每格一列物品膠囊 | pickleball-beginner-gear |
| `StackDiagram` | 俯視我方半場：換位 `mode="serve"`（發球員靠中線發、隊友站旁邊，發完滑到另一邊）、`mode="return"`（隊友站邊線外，接發員回球後斜跑到另一邊） | pickleball-stacking |
| `ArticleCover` | 每篇的封面，依 slug 關鍵字選畫面 | 全部 |
| `CoachTimeline` | 總會教練證時間軸：每年增能、4 年換證、滿 2 年可報乙級 | pickleball-coach |
| `CallDeadlines` | 2027 年版各種情況最晚什麼時候喊：接發球前、球打完前、報下一分前 | pickleball-rules-2027 |

畫新圖用的零件：

| 零件 | 說明 |
|---|---|
| `Figure` | 外框與圖說，`caption` 必填 |
| `Court` | 俯視球場底圖，可用 `x0 x1 y0 y1`（呎）裁切範圍 |
| `Player` | 球員圓點，`side="us/them"`、`label`、`mark="ok/fault"` |
| `Path` | 球的飛行弧線，`bend` 控制彎曲、`num` 標拍數 |
| `Bounce`、`Ball` | 落地點、球 |

通用圖（傳資料進去就能用，補圖時優先用這幾個，站上看起來才一致）：

| 元件 | 適合 | 字數上限（手機會放大字） |
|---|---|---|
| `StepCards` | 有先後順序的步驟（`marker="num"`）或檢查清單（`marker="check"`），可加一條黃色結論 `footer` | 標題 14、說明 17、結論 18 |
| `PickCards` | 「什麼情況選什麼」：情況＋答案膠囊＋補充 | 情況 17、答案 7、補充 9 |
| `BarCompare` | 分組水平長條，依比例；`hl` 畫成綠色標「符合條件」 | 名稱 9、數值 7 |
| `TwoCards` | 上下兩張對照卡，每張幾列「項目：內容」 | 標題 14、項目 5、內容 15 |

`InjuryBars` 可以用 `only="diag|fracture|eye"` 只畫一組，放在講那件事的段落。

**圖上只放文章內文已經寫、已經查證過的事**（換算可以，例如一盒的價格換成一顆），不要在圖上加內文沒有的新說法；這樣補圖不用重新查證。

新圖畫好要加進上面的表。

## 座標

- `Court` 俯視：1 呎 = 10 單位。球場 440 × 200，網在 x=220，非截擊區線在 x=150、290，中線 y=100。
- 球員面向 +x（往右）時，他的右手邊是 y 大的那一側（圖的下方）。畫左右站位時先對這一條。
- 側面圖自己定比例，在元件開頭註解寫清楚（例：`NvzSideView` 1 呎 = 20 單位）。

## 規則

1. **顏色只用 token**：`var(--court)`、`--kitchen`、`--apron`、`--line`、`--ball`、`--ink`、`--muted`、`--ok`、`--fault` 等，不寫死色碼。深色模式會自動換色。
2. **字要夠大**：手機上圖會整張縮小。viewBox 寬 480 到 560 的圖，字用 `class="lab"`（手機自動放大到 18）或 `lab big`。自訂字級時，手機實際顯示要 ≥ 11px，`npm run shoot` 會抓。
3. **不要在圖上寫長句**：圖上只放 2 到 8 個字的標籤，說明寫在圖說。長句在手機上一定會擠到。
4. **一張圖只講一件事**：要講兩件事就分兩列或兩格，上下排（手機上左右並排會太小）。
5. **圖說**：先說是什麼圖（「俯視示意圖」「側面示意圖」），再一兩句講重點。不放規則條號。
6. **合法／失誤**用 `mark="ok/fault"` 或同樣的綠勾、紅叉，全站一致。

## AI 封面

封面情境圖在站主電腦產，prompt 寫在 `scripts/covers/prompts.json`（slug 的描述＋共用的 `_suffix`）。新文章要在合併前做好封面（站主 2026-11-19）。

- **2026-11-22 起用 Codex CLI 生圖**（站主決定，Gemini 每月額度用完）。開 Remote Control 到 `Desktop\pickleball-tw-extract`，抓 PR 分支，用 prompts.json 的 prompt 請 Codex CLI 產圖，存成 `src/assets/covers/<slug>.webp`，只 commit 這張圖推回 PR 分支，再在文章加 `cover:`、`cover_alt:`。
- `scripts/covers/generate_scenes.py`（Gemini）留著當備用，Gemini 額度恢復時可用。

AI 畫的人和手常出錯，所以：

1. **只畫靜態構圖**：準備姿勢、站位、器材靜物。不畫擊球瞬間、動態模糊、畫出來的球路線、文字、商標。
2. **prompt 寫死約束**：每人只拿一支球拍、球是有洞的匹克球、雙手握在同一支拍上、網子和兩隊的位置。
3. **一次產 3 張挑一張**：golfer-tw 的經驗是三張常有兩張不能用。
4. **逐張放大看**：手指數量、哪隻手握拍、是不是真的握住；左右腳和面向；球拍和球的數量；網子位置、隊友在同一邊；有沒有文字、商標、網球。
5. **驗不過就重產**，不要用圖說去解釋一張畫錯的圖。
6. **人體動作的圖解先不做**：握法、手腕角度這類要畫人體才講得清楚的，AI 會畫錯、SVG 也容易誤導。用文字加影片時間點（`VideoEmbed`）。

## 分享圖（og:image）

文章有 `cover` 就自動把封面裁成 1200×630 的 JPG 當分享圖（LINE、FB、X 預覽用），不用另外做。沒有封面的文章和其他頁用站方預設圖 `public/og-default.png`；改了站名或色票後跑 `npm run og:default` 重產。

## 檢查

```
npm run build
npm run shoot -- <slug> [slug…]
```

會把封面和每張圖截成桌機、手機、手機深色三種，放在 `.tmp/shots/<slug>/`，並列出手機橫向捲動和太小的字。指令沒報錯之後，還是要**自己打開截圖看一次**：字有沒有互相壓到、圖是不是放在讀到那裡剛好需要的位置。
