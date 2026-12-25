# film-carousel 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 先查 `README.md`、`docs/HANDOFF.md`、`docs/RIGHTS.md` 和 Git 工作區。保留既有修改。新偏好依共用流程維護，不在多個專案重複改寫。
- 修改後執行 `node tools/prepare-preview.mjs`、`node --test tools/verify.mjs` 及無頭瀏覽器煙霧測試，確認離線檔與來源同步。用 `node tools/preview.mjs` 預覽。按階段本機存檔。
- 收到明確「存檔並發布」才依共用流程發布。確認 GitHub 目的地（`peterkuo/film-carousel`）、隱私、授權與 Pages 設定，乾淨的 `main` 使用 `node tools/publish.mjs`（或共用庫 `publish-app.mjs`）。另行等待 Pages 部署並核對線上版號及離線檔。

## 本專案特有需求與例外

- 專案路徑、儲存庫與 Pages 子路徑一致：`film-carousel` → `https://peterkuo.github.io/film-carousel/`。
- `v003 · Beta` 現況：全 18 語系工作台與共用殼層翻譯皆已補齊；`tools/directory-names.json` 已填齊 18 語系名稱。維持 `Beta` 標記至實體手機實測（iOS Safari / Android Chrome）完成後再拍板轉正。
- `version.js` 維持嚴格格式 `const RELEASE = 'v003';`（每次改版由 `prepare-preview.mjs` 遞增）；頁首版號旁以純文字低調顯示 `· Beta` 與 `by TaiOne`（不可點擊、可選取複製）。
- 隱私底線：圖片全程於瀏覽器本地 Canvas 處理與重繪，絕不上傳、不存入 `localStorage`，且預設不將 GPS 座標印上相框；`localStorage` 僅保存語言偏好與相框/切片外觀選項。
- 僅 `offline.html` 與 `history/vNNN.html` 放行 R042 說明頁底部的 `https://peterkuo.github.io/webApps/` 外部連結，其餘外部資源一律禁止。
