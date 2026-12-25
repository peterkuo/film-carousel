# film-carousel 專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `film-carousel` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後 ≤ 150 行，不抄錄全域共通規範）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

- 待實體手機（iOS Safari / Android Chrome）實測後，決定是否移除 `Beta` 標記轉正下一版。

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 100% 瀏覽器本地運算的「EXIF 膠片展覽相框 × IG 4:5 無縫跨頁輪播切片」二合一暗房工作台：零上傳、零壓縮、零浮水印，打開 0 秒即可用範例圖體驗完整套框與切片流程。

### 🏛️ 不可動憲法原則
- 隱私底線：圖片全程於瀏覽器本地 Canvas 處理與重繪，絕不上傳、不存入 `localStorage`，且預設不將 GPS 座標讀取或印上相框。
- 零外部執行期依賴：禁止 runtime 外部字體／CSS／JS CDN；離線單檔僅放行 R042 說明頁底部 `webApps` 目錄連結。
- 維持 `Beta` 標記至 iOS Safari / Android Chrome 實體手機實測通過後再拍板轉正。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- `2026-12-25`（v002 授權）：依專業判斷落實高價值微調建議，跳過需實體手機決定的項目。
- `2026-12-25`（R2 授權）：全面升級最新 `webapp-kit` 規範（`d6540e5`）、打磨既有 UI／互動、實作 R053 分享鍵與 GitHub Actions CI、自動封存舊版並發布。

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-25`｜圖片縮放與批次上限｜原圖最長邊等比縮至 `<= 2200px`（`<= 4.8 MP`）、單批最多 `12` 張｜代價是超大型原圖會略降解析度，但可避免手機 Safari Canvas OOM 閃退。
- `2026-12-25`｜JPEG EXIF 解析範圍｜純前端解析標準 JPEG `APP1 Exif` 欄位（不含 GPS）；PNG/WebP/HEIC 不自動解析但仍可套框與手動填入。
- `2026-12-25`｜iOS Safari 批次下載節流｜連續觸發多檔下載時 iOS Safari 可能阻擋，因此切片區每張卡片都保留獨立點擊下載（`1080×1350` PNG）作為可靠替代。
- `2026-12-25`｜`history.mjs` 儲存隔離正則｜封存器只替換 `localStorage.getItem/setItem/removeItem(`，若 `app.js` 內（含註解）出現裸 `localStorage` 字樣會擋下封存；所有讀寫必須保持直接方法呼叫並包在 `try/catch`。
- `2026-12-25`｜`offline.html` 靜態安全限制｜`verify.mjs` 禁 `offline.html` 出現 `location.reload`，因此錯誤逃生出口「重新載入」按鈕使用 `history.go(0)`，避免誤觸自動重整規則同時支援 `http://` 與 `file://`。
- `2026-12-25`｜本機直連 `*.github.io` 逾時｜本機開發環境連線 Pages 正式網址常逾時，線上版號查核需輔以 GitHub API / Actions 或外部網路複核。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- `2026-12-25`｜80/20 控件收斂｜顆粒與暗角收進預設收合 `<details id="detailsFilmLook">`；橘色日期戳記預設關閉；底部色條四選一（無／徠卡紅／哈蘇橘／富士綠）整合取代原紅點開關；批次按鈕僅在上傳 ≥2 張且單張相框模式顯示。
- `2026-12-25`｜R053 分享雙入口｜主頁畫布工具列放置 `#btnShareLink` 複製／分享乾淨正式網址（本機或 `file://` 自動指向 `https://peterkuo.github.io/film-carousel/`，1.8s Toast 不擠動版面）；支援檔名分享之行動裝置同時於匯出列顯示 `#btnShareOutput` 分享圖片；「？」頂端保留 `#shareAppBtn`。
- `2026-12-25`｜清空上傳支援復原（Undo）｜點擊「清空」立即清除並以 4.5s 含「復原」按鈕之 Toast 留存快照，一般操作／複製／分享 Toast 統一 1.8s 自動淡出。
- `2026-12-25`｜WCAG AA 對比與 Design Tokens｜補齊 `--bg`/`--surface`/`--ink`/`--accent`/`--line`/`--radius`/`--tap-min: 44px`；提亮 `--text-muted` 至 `#9696A0`、獨立 `--accent-cta: #CF2D3A` 使白字按鈕對比 ≥ 5:1，並透過 `ResizeObserver` 動態同步 `--topbar-h`。

### 踩坑與解法（防重踩）
- `2026-12-25`｜顆粒特效效能｜對 1800×1200 畫布逐像素跑 `getImageData` 會卡頓；改用固定種子 256×256 noise pattern + `createPattern('repeat')` + `overlay`。
- `2026-12-25`｜`.toggle-row` 隱藏 checkbox 跳捲｜原 `.toggle-row` 未設 `position: relative`，導致 `position: absolute` 的 checkbox 脫離容器，鍵盤 Tab 時可能誤捲動；補上 `position: relative` 修復。
- `2026-12-25`｜`parseJpegExif` 向後相容｜僅在 JPEG 含有效日期欄位（`0x9003`/`0x9004`/`0x0132`）時才附 `date` 屬性。
- `2026-12-25`｜`#language` 窄螢幕防截字｜桌機下限 `112px`、手機 `7.4rem`、`white-space: nowrap`，並配合 44px 按鍵與 `.topbar-brand` `max-width` 防止 390px 水平溢位。
- `2026-12-25`｜`loadPrefs` 損毀 JSON 與 schemaVersion｜加入 `PREFS_SCHEMA_VERSION = 1` 與非物件／陣列防護，讀取 `"null"` / `"[]"` / 損毀字串安全降級回預設值。

## 📥 第四層：近期討論收件區（待壓縮）

- （目前無；本輪 `v003 · Beta` R2 升級紀錄已壓縮上移至各層）
