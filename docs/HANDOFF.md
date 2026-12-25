# 專案交接

## 目標與使用情境
- 100% 瀏覽器本地運算的「EXIF 膠片展覽相框 × IG 4:5 無縫跨頁輪播切片」二合一暗房工作台（`film-carousel`）。
- 核心閉環：0 秒預載 3 張程序生成寬幅底片範例圖（京都黃昏／海邊藍調／咖啡光影）→ 點擊上傳、拖曳或貼上（`Ctrl+V`/`⌘V`）本地照片並自動讀取 JPEG EXIF（相機／焦段／光圈／快門／ISO，不讀取或印出 GPS）→ 4 款展覽相框（徠卡底條白框／拍立得寬底／暗黑展覽框／毛玻璃浮雕框）或 IG 4:5 兩頁／三頁無縫切片 → 畫布直接左右拖曳構圖＋模擬 IG 手機滑動預覽 → 匯出無損 PNG（單張、逐張點擊卡片或 240ms 序列下載，含系統分享支援）。

## 使用者已確認的偏好、專案例外及原因
- 本次（2026-12-25）使用者明確全權授權一條龍執行：實作、自動化測試驗收、本機 Git 提交、建立/推送公開 Repo `peterkuo/film-carousel`、部署 GitHub Pages、同步 Local 與 `webApps` 公開清單，標記為 `v001 · Beta`。
- 移除原型專用的「← 總覽看板」連結，保留 `webapp-kit` 完整結構（`v001 · Beta by TaiOne`、「？」說明頁、離線單檔下載、歷史版本、MIT 授權、GoatCounter `/film-carousel/`）。
- 全裝置設計：桌面 `1280×800` 左舞台＋右 360px 檢視器；手機 `390×844` 雙模式滿寬膠囊＋畫布 `46vh`＋底部安全區固定匯出鍵（輸入框手機字級 `16px` 避免 iOS Safari 自動縮放）。
- R053 分享歸類：成果匯出型，支援裝置提供輸出圖片系統分享鍵，「？」頂端提供純連結分享鍵。
- Beta 語系例外：`locales.js` 保留共用殼層 18 語系字串，工作台 UI 完整提供英文（`en`）與繁體中文（台灣，`zh-TW`），其餘語言退回英文；`tools/directory-names.json` 已填齊 18 語系名稱。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js` / `locales.js` / `site.js` / `download.js` / `versions.js` / `sw.js` / `version.js` / `manifest.webmanifest` / `icons/app-*.png` / `offline.html` / `history/index.json`。
- `version.js` 嚴格格式 `const RELEASE = 'v001';`；頁首顯示 `v001 · Beta by TaiOne`。
- `localStorage` 僅保存 `film-carousel.language`（手動語系）與 `film-carousel.prefs`（相框／比例／跨頁數／底板／顯示開關），絕不保存圖片或上傳照片 EXIF。
- `sw.js` 隔離 `browser` 與 `manual` 雙快取；`window.filmCarouselCanUpdate()` 於已上傳自訂照片時防止手動更新直接重整遺失畫面。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 產生自包含 `offline.html`（內嵌 CSS/JS/LICENSE、無外部資源／統計／SW，僅保留 R042 唯一目錄連結）。
- 全部程式、JPEG EXIF 解析器、圖示與範例圖均為原創，詳見 `docs/RIGHTS.md` 與 `LICENSE`。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25 依最新版 `webapp-kit` 範本建立（`.webapp-kit` 與 `docs/WEBAPP-RULES.md` 已建立），符合 R030、R034、R042、R053、Beta 標記與安全區 `--top-gap` 規範。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local 清單（`catalog.local` / `webApps.html`）**：**已登記並刷新完成**（顯示名稱 `FilmCarousel 膠片相框`，`version: v001`，本機網址 `http://127.0.0.1:4417/film-carousel/`、區網網址 `http://192.168.1.25:4417/film-carousel/`，已驗證 `version.js` 回傳 `const RELEASE = 'v001';`；因尚未建倉發布，`live.status` 顯示 `未設定`）。
- **公開目錄 `webApps`**：**待補（前置阻塞）**——待 GitHub `createRepository` 頻率限制解除並完成 `peterkuo/film-carousel` 建倉與 Pages 部署後，再取得 `film-carousel,webApps` 鎖並執行收錄（`data-version-file data-beta`，`tools/directory-names.json` 已填齊 18 語系名稱）。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 本機 Git：獨立儲存庫 `main`，首次實作提交 `e1a412a`（`feat: initialize FilmCarousel v001 Beta`），已含完整 `v001 · Beta` 產品與 `offline.html`。
- 遠端 GitHub 儲存庫：`https://github.com/peterkuo/film-carousel`（Public，尚未建立——2026-12-25T00:38Z–00:41Z 遭遇 GitHub `createRepository` 短時頻率限制 `You have created too many repositories, too quickly`，因帳號於 `00:09Z–00:29Z` 密集建立了 10 個新 Repo；核心與 GraphQL 配額正常 4991+/5000）。
- Pages 來源（預定）：`main` / `/` → 正式網址：`https://peterkuo.github.io/film-carousel/`
- 解除限制後的一鍵續推指令：
```powershell
Set-Location C:\projects\webApp\film-carousel
gh repo create peterkuo/film-carousel --public --description "100% browser-local EXIF archival film frame studio and seamless IG 4:5 carousel slicer for phones, tablets, and desktops." --homepage "https://peterkuo.github.io/film-carousel/" --source . --remote origin --push
gh api --method POST repos/peterkuo/film-carousel/pages -f "source[branch]=main" -f "source[path]=/"
```
- 待 Pages 狀態確認為 `built` / `success` 後，再以 `film-carousel,webApps` 雙鎖同步公開目錄 `webApps`（標記 `data-version-file data-beta`）並重新 `catalog.mjs --refresh`。

## 如何查核線上版本與本機待發布內容
- 比對 `version.js`、`index.html`、`git rev-parse HEAD` 與 `git ls-remote origin refs/heads/main`。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count?p=/film-carousel/&t=film-carousel`（僅正式站連線可見且非 iframe 觸發一次）。
- Google Search Console：尚未設定個別驗證碼。

## 已測項目與結果、實機待測項目
- **2026-12-25 自動化驗收（`v001 · Beta`）**：
  - `node --check`（`app.js`, `locales.js`, `site.js`, `download.js`, `versions.js`, `sw.js`, `version.js`）：**PASS**
  - `node --test tools/verify.mjs`：**20 / 20 PASS**（無重複 `id`、18 語系殼層＋中英完整 UI 翻譯、`tools/directory-names.json` 18 語系名稱、離線單檔一致性與唯一 R042 目錄連結、R042 純文字 `by TaiOne` 署名、`Ctrl+S`/`⌘S` 下載快捷鍵、本地快取與無寫死根路徑、SW 雙模式快取隔離、自訂照片更新保護、GoatCounter `/film-carousel/` 隱私隔離、安全區 `--top-gap`、歷史封存安全檢查、預覽伺服器放行清單、二進位 JPEG EXIF 解析與畸形輸入防護）
  - 無頭 Microsoft Edge CDP 端對端煙霧測試：**10 / 10 PASS**（`console.error=0`、`pageerror=0`、`failedReq=0`；桌面 `1280×800` `topbar=61px`、`btn=48px`、無水平溢位；4 款相框與 `auto`/`4:5`/`1:1` 畫幅尺寸切換；IG 切片 3→2 頁 `2160×1350` 與模擬滑動 `2/2`、愛心互動；真實二進位 JPEG `APP1 Exif` 上傳自動帶入 `SONY A7CR · 35mm · f/1.4 · 1/250s · ISO 800` 且 `canUpdate=false`；「？」說明頁 4 段粗體、R042、R053 分享鍵；繁中切換與 `localStorage` 偏好重整還原；阿拉伯文 `ar` RTL 無溢位；手機 `390×844` `topbar=107px`、零重疊、零水平溢位、主按鈕 `48px` 可見、輸入框字級 `16px`；`file://` 獨立 `offline.html` 開啟正常）。
- **實機待測項目**：iPhone/iPad Safari 實際拍照 JPEG EXIF 讀取與方向校正、批次切片下載備援、頂端動態島安全區與底部安全區留白、毛玻璃濾鏡在舊版 Safari 呈現、Android Chrome 主畫面安裝與 Web Share 分享圖片。

## 已知限制與下一步
- 上傳原圖最長邊等比縮放至 `<= 2200px`（像素上限 4.8 MP）避免行動端 Canvas OOM。
- 自動 EXIF 解析支援標準 JPEG（`APP1 Exif`），PNG/WebP/HEIC 仍可完整套用相框並手動填寫參數。
- Beta 轉正前可評估：補齊全 18 語系工作台翻譯、新增更多膠片色調／顆粒微調選項、支援多張照片批次排成無縫牆或日期戳記。
