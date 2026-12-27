# 專案交接

## 目標與使用情境
- 100% 瀏覽器本地運算的「EXIF 膠片展覽相框 × IG 4:5 無縫跨頁輪播切片」二合一暗房工作台（`film-carousel`）。
- 核心閉環：0 秒預載 3 張程序生成寬幅底片範例圖（京都黃昏／海邊藍調／咖啡光影）→ 點擊上傳、拖曳或貼上（`Ctrl+V`/`⌘V`）單張或多張（最多 12 張）本地照片，自動讀取 JPEG EXIF 與拍攝日期（相機／焦段／光圈／快門／ISO／日期，不讀取或印出 GPS）→ 4 款展覽相框＋4 種底部品牌色條（無／徠卡紅／哈蘇橘／富士綠）＋橘色日期戳記＋折疊式底片質感（顆粒／暗角），或 IG 4:5 兩頁／三頁無縫切片 → 畫布直接左右拖曳構圖＋模擬 IG 手機滑動預覽 → 匯出無損 PNG（單張、批次套框依序下載、逐張點擊切片卡片或 240ms 序列下載，含系統分享支援）。

## 使用者已確認的偏好、專案例外及原因
- **2026-12-25 `v001 · Beta` 首發**：一條龍完成實作、驗證、建立/推送公開 Repo `peterkuo/film-carousel`、GitHub Pages 部署、Local 與 `webApps`（`v118`）同步。
- **2026-12-25 `v002 · Beta` 授權微調**：新增橘色日期戳記、折疊式底片質感抽屜（顆粒／暗角）、4 種底部品牌色條、最多 12 張批次套框與全 18 語系工作台翻譯（91 keys）。
- **2026-12-25 `v003 · Beta` R2 規範升級、UI 打磨與 CI（本輪）**：依 `webapp-kit` `d6540e5` 規範全面升級並發布：
  - **四層 `docs/KNOWLEDGE.md`**：補齊願景／憲法／真人原話 → 給人看的技術真相 → 核心決策與踩坑 → 近期收件區（精簡 ≤ 150 行）。
  - **穩健性底線**：`localStorage` 偏好新增 `schemaVersion: 1` 與非物件／陣列損毀 JSON 安全降級（維持直接方法呼叫以相容 `history.mjs` 隔離正則）；新增全域 `window.error` / `unhandledrejection` 逃生出口 `#errorBanner`（含「重設設定」與「重新載入」`history.go(0)`，零干擾正常畫面）；維持零外部執行期 CDN。
  - **Design Tokens、WCAG AA 與觸控打磨**：補齊 `--bg`、`--surface`、`--ink`、`--accent`、`--line`、`--radius`、`--tap-min: 44px`、`--topbar-h`（`ResizeObserver` 動態對齊 sticky `.inspector`）；提亮 `--text-muted` 至 `#9696A0`（`5.93:1`）並獨立 `--accent-cta: #CF2D3A`（`5.14:1`）；全域 `:focus-visible`、主要互動控制項 ≥ `44×44px`、`@media (prefers-reduced-motion: reduce)`、`tabular-nums` 等寬數字防抖動、微按壓回饋、暗房畫布外框細線、手機 Toast 避開底部安全區；修復 `.toggle-row` 缺 `position: relative` 導致隱藏 checkbox 跳捲問題。
  - **微互動契約與 Open Graph**：一般／複製／分享 Toast 統一 `1800ms` 自動淡出；清空上傳提供 4.5s 含「復原」按鈕之 Toast；新增 `?` 開啟說明、`Esc` 關閉彈窗與點擊遮罩關閉（保留 `Ctrl/⌘+S` 下載離線單檔）；補齊 `og:type`/`og:title`/`og:description`（及 `web:head` 內 `og:image`，離線檔維持零外連）。
  - **R053 分享按鈕（`main`）**：於畫布工具列新增 `#btnShareLink` 乾淨網址分享／複製按鈕（本機或 `file://` 自動複製 `https://peterkuo.github.io/film-carousel/`，含 `execCommand('copy')` 降級），保留匯出列 `#btnShareOutput` 圖片系統分享鍵與「？」頂端 `#shareAppBtn`；補齊全 18 語系 6 個新鍵（`shareLink`、`undo`、`toastUndone`、`errorTitle`、`errorReset`、`errorReload`）。
  - **GitHub Actions CI**：新增 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`（靜態/離線單元驗證＋桌面/手機無頭瀏覽器煙霧測試＋公開 `main` Pages 查核）。
  - **封存與版標**：將 `v002`（`19a139149ea7e769aab89989bf61ee9b2512d073`）封存為 `history/v002.html`；維持 `v003 · Beta` 至實體手機實測通過後再拍板轉正。
- **2026-12-26 `v004 · Beta` 依 `docs/REVIEW.md` 完成 Top 3 與關鍵修繕（本輪）**：
  - **收斂常駐 EXIF 表單與真正零浮水印**：將 `DEFAULT_PREFS.showArchiveMark` 預設改為 `false`（兌現零浮水印承諾）；將 7 格 EXIF 輸入與顯示開關（EXIF／地點／橘色日期／落款）收斂進可折疊 `<details id="detailsExif">` 摘要卡，移除工程 `LIVE` 徽章，開啟「橘色日期」才顯示 `#inDate` 欄；`#rowShowGuides` 就近移至 Carousel 構圖區；精準更新匯出副標文案為無損 PNG。
  - **單排橫向膠卷條與手機動線修正**：`#sampleGrid` 改為單排橫向捲動膠卷列，最左側固定虛線 `+ 上傳照片` 膠片磚，並支援 EXIF 模式點擊 `#mainCanvas` 直接選檔；`#slicesStripSection` 改以 CSS Grid 排版，桌面維持左欄畫布下方、手機（`≤960px`）移至 `.inspector` 設定控制區之後；手機頂列 `.topbar-brand` 改為 flex 彈性寬度取代寫死 `224px`。
  - **垂直構圖 `panY`、無 EXIF 引導與細節打磨**：Carousel 模式新增 `panY` 垂直拖曳與滑桿；上傳無 EXIF 圖片時顯示溫和灰標 `No EXIF · Manual` 與明確 Toast 引導；`#btnExport` 新增防連點忙碌鎖定；IG 模擬器帳號名改為可點擊自訂編輯；`#toast` 升級 `popover="manual"`（R098 Top Layer Toast），避免被 `<dialog>` 遮蔽；全 18 語系補齊 5 個新鍵（102 keys）。
- R053 分享歸類：成果／互動型，主頁畫布工具列提供乾淨連結分享鍵 `#btnShareLink`，支援檔案分享裝置同時於匯出列提供圖片分享鍵 `#btnShareOutput`，「？」頂端保留 `#shareAppBtn`。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js` / `locales.js` / `site.js` / `download.js` / `versions.js` / `sw.js` / `version.js` / `manifest.webmanifest` / `icons/app-*.png` / `offline.html` / `history/index.json` / `history/v001.html` / `history/v002.html` / `tools/smoke.mjs` / `.github/workflows/verify.yml`。
- `version.js` 嚴格格式 `const RELEASE = 'v004';`；頁首顯示 `v004 · Beta by TaiOne`。
- `localStorage` 僅保存 `film-carousel.language`（手動語系）與 `film-carousel.prefs`（含 `schemaVersion: 1`，保存相框／比例／跨頁數／底板／`brandAccent`／`filmGrain`／`filmVignette`／顯示開關），絕不保存圖片或上傳照片 EXIF。
- `sw.js` 隔離 `browser` 與 `manual` 雙快取；`window.filmCarouselCanUpdate()` 於 `customPhotos.length > 0` 時防止手動更新直接重整遺失畫面。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 升版並產生自包含 `offline.html`（內嵌 CSS/JS/LICENSE、無外部資源／統計／SW／`og:image`，僅保留 R042 唯一目錄連結）。
- 全部程式、JPEG EXIF 解析器、圖示與範例圖均為原創，詳見 `docs/RIGHTS.md` 與 `LICENSE`。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25 對齊 `webapp-kit` `d6540e5` 規範（四層 `KNOWLEDGE.md`、防禦性前端、Design Tokens、WCAG AA、觸控 ≥ 44px、`prefers-reduced-motion`、OG meta、Toast 1.8s、`?`/`Esc`/`Ctrl/⌘+S`、R053 分享、GitHub Actions CI）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **公開目錄 `webApps`**：本輪依協調者指示**未修改 `webApps`**，待協調者統一批次同步至 `v003`（`v001` 原已收錄於 `webApps` `v118`）。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/film-carousel`（Public，分支 `main`）
- 歷史紀錄：
  - `v001 · Beta`：`e1a412a` → `f0ceb4d`（已封存為 `history/v001.html`）
  - `v002 · Beta`：`6ab229b` → `592898d` → `19a1391`（已封存為 `history/v002.html`）
  - `v003 · Beta`：本輪 R2 規範升級、UI 打磨、R053 分享與 CI 發布（推至 `origin/main`）。
- Pages 來源：`main` / `/` → 正式網址：`https://peterkuo.github.io/film-carousel/`

## 如何查核線上版本與本機待發布內容
- 比對 `version.js`、`index.html`、`git rev-parse HEAD` 與 `git ls-remote origin refs/heads/main`。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count?p=/film-carousel/&t=film-carousel`（僅正式站連線可見且非 iframe 觸發一次）。
- Google Search Console：尚未設定個別驗證碼。

## 已測項目與結果、實機待測項目
- **2026-12-26 自動化驗收（`v004 · Beta`）**：
  - `node tools/prepare-preview.mjs`：`Preview v004` 並重建 `offline.html`：**PASS**
  - `node --test tools/verify.mjs`：**21 / 21 PASS**（新增 `showArchiveMark` 預設 `false`、`#detailsExif`、`#sliderPanY`、`popover="manual"` R098 斷言）
  - `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs film-carousel`：**PASS（0 error, 0 warn）**
  - `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs film-carousel`：**PASS（5/5 gates）**
- **2026-12-25 自動化驗收（`v003 · Beta`）**：
  - `node --check` 全部 7 支 JS 檔 + `tools/smoke.mjs`：**PASS**
  - `node tools/history.mjs 19a1391...` 封存 `v002`：`history/v002.html` + `history/index.json`：**PASS**
  - `node tools/prepare-preview.mjs`：`Preview v003` 並重建 `offline.html`：**PASS**
  - `node --test tools/verify.mjs`：**21 / 21 PASS**（新增 R2 基線測試：`schemaVersion: 1`、損毀 JSON 復原、Design Tokens、OG meta、reduced-motion、錯誤逃生出口、R053、快捷鍵）
  - 未來 `v003` 封存 dry-run（`fixedHTML`）：**PASS**（`254577` bytes）
  - 無頭 Microsoft Edge CDP 端對端煙霧測試：**9 / 9 PASS**（`console.error=0`、`pageerror=0`、失敗請求 `0`；桌面 `1280×800` `v003`, `topbar=75px / inspTop=75px`, `langW=141px`, `contrast(muted=5.93:1, cta=5.14:1)`, `opts=19`；`localStorage` `schemaVersion=1` 重整還原與損毀降級；`?`/`Esc` 快捷鍵；R053 複製乾淨正式網址與 `1.8s` Toast 淡出；上傳→清空→復原 Undo→IG 2 頁預覽 `2160×1350` / `1 / 2`；桌面 `zh-TW`/`ja`/`ar`(RTL) 零溢位；手機 `390×844` `en`/`zh-TW`/`ar` 與 `360×740` 零溢位、頂列零重疊、主要按鍵全數 ≥ `44px`、`input=16px`；`file://` 獨立 `offline.html` `v003` `canvas=1800px` 零錯誤；錯誤逃生橫幅顯示）。
- **實機待測項目**：iPhone/iPad Safari 實拍 JPEG EXIF/日期與方向校正、批次下載與切片下載阻擋體驗、頂端動態島安全區與底部安全區留白、舊版 Safari 毛玻璃呈現、Android Chrome 主畫面安裝與 Web Share 分享圖片。

## 已知限制與下一步
- 上傳原圖最長邊等比縮放至 `<= 2200px`（像素上限 4.8 MP），單批最多 12 張避免行動端 Canvas OOM。
- 自動 EXIF 解析支援標準 JPEG（`APP1 Exif`），PNG/WebP/HEIC 仍可完整套用相框並手動填寫參數與日期。
- 下一步：由協調者統一同步 `webApps` 公開清單至 `v003`；待使用者完成實體手機（iOS Safari / Android Chrome）實測後移除 `Beta` 標記轉正。

- 2026-12-27 (v005): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
