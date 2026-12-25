# 專案交接

## 目標與使用情境
- 100% 瀏覽器本地運算的「EXIF 膠片展覽相框 × IG 4:5 無縫跨頁輪播切片」二合一暗房工作台（`film-carousel`）。
- 核心閉環：0 秒預載 3 張程序生成寬幅底片範例圖（京都黃昏／海邊藍調／咖啡光影）→ 點擊上傳、拖曳或貼上（`Ctrl+V`/`⌘V`）單張或多張（最多 12 張）本地照片，自動讀取 JPEG EXIF 與拍攝日期（相機／焦段／光圈／快門／ISO／日期，不讀取或印出 GPS）→ 4 款展覽相框＋4 種底部品牌色條（無／徠卡紅／哈蘇橘／富士綠）＋橘色日期戳記＋折疊式底片質感（顆粒／暗角），或 IG 4:5 兩頁／三頁無縫切片 → 畫布直接左右拖曳構圖＋模擬 IG 手機滑動預覽 → 匯出無損 PNG（單張、批次套框依序下載、逐張點擊切片卡片或 240ms 序列下載，含系統分享支援）。

## 使用者已確認的偏好、專案例外及原因
- **2026-12-25 `v001 · Beta` 首發**：一條龍完成實作、驗證、建立/推送公開 Repo `peterkuo/film-carousel`、GitHub Pages 部署、Local 與 `webApps`（`v118`）同步。
- **2026-12-25 `v002 · Beta` 授權微調**：使用者明確授權依專業判斷落實上一輪高價值微調建議（跳過需實體手機決定的部分）：
  - 新增 **經典橘色日期戳記**（`inDate`＋`chkShowDate`，預設關閉維持 80/20 極簡預設；自動讀取 JPEG `DateTimeOriginal`/`DateTimeDigitized`/`DateTime` 轉為 `'YY MM DD` 格式）。
  - 新增 **折疊式底片質感抽屜**（`<details id="detailsFilmLook">` 預設收合，含顆粒強度／暗角強度滑桿與重置鍵；採 256×256 可平鋪 noise canvas＋`overlay`，零逐像素卡頓）。
  - 升級 **底部品牌色條風格**（`無` / `徠卡紅` / `哈蘇橘` / `富士綠` 四選一，整合取代原單一紅點開關；向後相容舊 `showRedDot: false`）。
  - 新增 **多張照片批次套框**（支援一次選取/拖曳/貼上最多 12 張照片，各自保留獨立 EXIF 與日期，單張模式下隱藏批次鍵維持乾淨，≥2 張時顯示「批次 (N)」依序匯出）。
  - 補齊 **全 18 語系工作台翻譯**（`UI_TEXT` 全部 18 語系 × 91 keys，開放下拉選單全語系選擇；修正 `statusModeLabel` 隨語系切換，並依 `design.md` 修正 `#language` 寬度下限桌機 `112px`／手機 `7.4rem`）。
  - **維持 `v002 · Beta` 暫不轉正**：因實體手機待測項目（iOS Safari 實拍 JPEG 方向、批次下載阻擋、動態島安全區與舊版 Safari 毛玻璃、Android Chrome 安裝與 Web Share）尚未驗證，待實機確認後再拿掉 `Beta` 標記轉正 `v003`。
- R053 分享歸類：成果匯出型，支援裝置提供輸出圖片系統分享鍵，「？」頂端提供純連結分享鍵。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js` / `locales.js` / `site.js` / `download.js` / `versions.js` / `sw.js` / `version.js` / `manifest.webmanifest` / `icons/app-*.png` / `offline.html` / `history/index.json` / `history/v001.html`（發布時自動封存）。
- `version.js` 嚴格格式 `const RELEASE = 'v002';`；頁首顯示 `v002 · Beta by TaiOne`。
- `localStorage` 僅保存 `film-carousel.language`（手動語系）與 `film-carousel.prefs`（相框／比例／跨頁數／底板／`brandAccent`／`filmGrain`／`filmVignette`／顯示開關），絕不保存圖片或上傳照片 EXIF。
- `sw.js` 隔離 `browser` 與 `manual` 雙快取；`window.filmCarouselCanUpdate()` 於 `customPhotos.length > 0` 時防止手動更新直接重整遺失畫面。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 升版並產生自包含 `offline.html`（內嵌 CSS/JS/LICENSE、無外部資源／統計／SW，僅保留 R042 唯一目錄連結）。
- 全部程式、JPEG EXIF 解析器、圖示與範例圖均為原創，詳見 `docs/RIGHTS.md` 與 `LICENSE`。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25 核對 `webapp-kit` 規則（`b580bef6604c`），符合 R030、R034（5 段粗體）、R042（純文字 `by TaiOne`＋問號底部目錄連結）、R053、Beta 標記、`--top-gap` 安全區及 `#language` 寬度下限規範（桌機 `112px`／手機 `7.4rem`）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local 清單（`catalog.local` / `webApps.html`）**：**已刷新至 `v002`**（`updated: 2026-12-25T01:43:46.585Z`，名稱 `FilmCarousel 膠片相框`、本機 `http://192.168.1.25:4417/film-carousel/`、正式 `https://peterkuo.github.io/film-carousel/`；`live.status: "未能核對"` 因本機環境連線 `*.github.io` 逾時）。
- **公開目錄 `webApps`**：`v001` 已於 `v118`（`ffd1e7a`，第 53 款、`app52` / `summary52`、`data-version-file data-beta`）收錄上線；**`v002` 待同步**（發布當下 `webApps` 寫入鎖由其他專案持有並排隊中，且本機直連 `*.github.io` 逾時）。待網路恢復與鎖空閒後於 `webapp-kit` 執行：`node tools/publish-app.mjs film-carousel --sync`（純版號與更新時間同步，R023）。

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
  - `v001 · Beta`：`e1a412a` → `5f11928` → `f0ceb4d`（Pages deployment `8833905117`，已自動封存為 `history/v001.html`）
  - `v002 · Beta`：功能提交 `6ab229b` → 發布提交 `592898d1bb4b9eda7cd5d7ce8832597c4fc7a354`（Pages deployment `8834170896`：`status: built`, `state: success`, `updated_at: 2026-12-25T01:42:56Z`）
- Pages 來源：`main` / `/` → 正式網址：`https://peterkuo.github.io/film-carousel/`
- 線上查驗備註：GitHub API 已確認 `592898d` 部署成功；目前本機環境直連 `https://peterkuo.github.io/film-carousel/version.js` 逾時（與 `v001` 相同之環境限制），未直連核對 HTTP 回應。

## 如何查核線上版本與本機待發布內容
- 比對 `version.js`、`index.html`、`git rev-parse HEAD` 與 `git ls-remote origin refs/heads/main`。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count?p=/film-carousel/&t=film-carousel`（僅正式站連線可見且非 iframe 觸發一次）。
- Google Search Console：尚未設定個別驗證碼。

## 已測項目與結果、實機待測項目
- **2026-12-25 自動化驗收（`v002 · Beta`）**：
  - `node --check` 全部 7 支 JS 檔：**PASS**
  - `node tools/prepare-preview.mjs`：`Preview v002` 並重建 `offline.html`：**PASS**
  - `node --test tools/verify.mjs`：**20 / 20 PASS**（含全 18 語系 `UI_TEXT` 91 keys 完整性、離線單檔一致性、R042、R034、SW 雙快取、GoatCounter 隱私隔離、安全區、`formatExifDate` 與含 `DateTimeOriginal` 之 JPEG APP1 Exif 二進位解析）
  - 無頭 Microsoft Edge CDP 端對端煙霧測試：**12 / 12 PASS**（`console.error=0`、`pageerror=0`、`failedReq=0`；桌面 `1280×800` `v002`, `opts=19`, `langW=141px`, `topbar=61px`, `btn=48px`；4 款色條＋橘色日期戳記＋顆粒 50% / 暗角 45% 畫布像素皆有區隔；`localStorage` 重整完整還原；質感重置歸零 `0% · 0%`；批次上傳 2 張真實 JPEG 辨識 `SONY A7CR · 35mm · '26 12 25`、顯示 `批次 (2)` 與 `canUpdate=false`，清空後回復 `3` 縮圖與 `canUpdate=true`；IG 2 頁 `2160×1350` 與滑動 `2/2`；「？」說明頁 5 段粗體＋R042＋R053；`zh-TW`/`ja`/`ar` RTL 零溢位；手機 `390×844` `topbar=107px`, `langW=129px`, `btn=48px`, `input=16px` 與 `zh-TW`/`ar` 零溢位；`file://` 獨立 `offline.html` `v002` `canvasW=1800`）。
- **實機待測項目**：iPhone/iPad Safari 實拍 JPEG EXIF/日期與方向校正、批次下載與切片下載阻擋體驗、頂端動態島安全區與底部安全區留白、舊版 Safari 毛玻璃呈現、Android Chrome 主畫面安裝與 Web Share 分享圖片。

## 已知限制與下一步
- 上傳原圖最長邊等比縮放至 `<= 2200px`（像素上限 4.8 MP），單批最多 12 張避免行動端 Canvas OOM。
- 自動 EXIF 解析支援標準 JPEG（`APP1 Exif`），PNG/WebP/HEIC 仍可完整套用相框並手動填寫參數與日期。
- 下一步：待使用者於 iPhone Safari / Android Chrome 完成實機體驗確認後，拿掉 `Beta` 標記並升版為 `v003` 正式版。
