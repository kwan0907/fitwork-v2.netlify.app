# BZ 記錄器 — 系統架構（ARCHITECTURE）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 初版，2026-12-21 第一次唯讀審核。只記錄已核實事實；未確認事項明確標示。

## 現行正式版架構（已確認，2026-12-21 整理時併入）

- 形態：Vite + Vue 3 SPA（Pinia、Chart.js），`src/` 50+ 模組、16 views、7 components、stores（mainStore、productFundStore）。
- Repo／部署：`kwan0907/fitwork-v2.netlify.app`，`production-baseline` @ `5bd5bf6`；Netlify Production Deploy（main，2026-12-08 20:11 HKT）至 https://dynamic-gumption-005003.netlify.app/ 。
- 後端：Supabase project `ajnunehxtiofcphdyhqn`（Auth 電郵密碼＋OTP、PostgREST 直連、Realtime 綁定、RPC `adjust_stock`）；前端只有 publishable key（秘密掃描通過，無 service_role／sb_secret）。
- Netlify Functions：`monitor-customers`、`monitor-attendance`、`classes`；Edge Function `classes`（Netlify Blobs 短期 session）。
- Preview 只讀防護（`isReadOnlyPreview`）及 demo 模式存在；**不等於隔離測試環境**（見 `STAGING_PLAN.md`、`ENVIRONMENTS.md`）。
- 未確認：16 views／stores／其餘約 35 個 src 模組內容（本地備份 40 檔，GitHub 429 未補齊）；Realtime 訂閱範圍；正式庫 RLS／policies／備份實際狀態（待 V4.2 SQL 包）；build command／publish dir（應在 Netlify Dashboard，未記錄）；favicon.ico 來源。
- 資料流程詳見 `DATA_FLOW.md`；資料表詳見 `DATA_MODEL.md`「現行正式版」節。

## 歷史版本（已非正式基準）— 以下原文保留，僅作歷史記錄

> 以下內容描述舊單檔版／舊 repo，**已非正式基準**，與現行正式版（見文首基準聲明及下文「現行正式版」節）無直接關係。保留原文不刪除，以免遺失審核脈絡；閱讀時不得以此推斷現行系統行為。

## 形態

- 單頁網頁應用（SPA），單一 `index.html`，無建置步驟、無前端框架（vanilla JS）。
- Repository：`kwan0907/BZIncome-Record`（public，main）。
- 後端：Supabase（Auth + Postgres/PostgREST），project ref `ywsvurcdilrzguxmkmws`。
- 無自有伺服器、無中間 API 層；前端直接讀寫 Supabase。

## 版本現況（重要）

| 版本 | Commit | 狀態 |
|---|---|---|
| HEAD | `cc96c9c`（2026-04-17） | **損壞**：檔案第 1,155 行截斷，主要邏輯缺失，無法登入 |
| 歷史完整版 | `97f4780`（2026-04-17 03:10 UTC） | 功能完整：79 函數、7 表讀寫、Auth 全流程 |
| 歷史完整版（較早） | `146149c`（2026-04-16） | 與上同等規模 |

正式環境運行版本：**未確認**（待 Kwan 提供正式網址／部署平台）。

## 模組（頁面）

dashboard（儀表板＋圖表＋到期提醒）、customers（客戶）、exercise（運動套票銷售）、products（產品零售）、finance（收入／支出／月結）、inventory（庫存）、reports（報表）、settings（個人資料／密碼／生物認證／自定義類別／刪除帳號）；auth：login／register／forgot。

## 外部依賴（CDN）

- Tailwind CSS（`cdn.tailwindcss.com`，未鎖版本）
- Font Awesome 6.5.x（cdnjs）
- Chart.js 4.4.x（jsDelivr）
- supabase-js `@2` UMD（jsDelivr，浮動版本）
- Inter 字體（Google Fonts，僅 HEAD）

無 SRI integrity；無其他第三方 API、分析、付款或訊息整合（程式碼範圍內）。

## 前端狀態

- 全域：`currentUser`、`userId`、`D`（customers／exerciseSales／productSales／incomes／expenses／inventory／settings 記憶體副本）、`charts`、`editId`、`isLoggingIn`。
- 登入後全量載入，之後篩選／統計／圖表全在前端計算；無 realtime、無定期刷新。
- 瀏覽器儲存：supabase-js session（函式庫預設）＋ localStorage `fitEmail`（記住電郵）。無 service worker／PWA／離線支援。

## 硬編碼業務資料（前端）

- `PRODUCTS` 67 項：編號、中英文名、類別、VP、6 級價格、成本、排序值。
- `DISCOUNT_TIERS`：標準價／銅級／銀級／金級／58%／50%。
- `BRANCHES`：觀塘／中環／佐敦。`PERSONS`：Kwan／Cat。
- 套票定價與利潤公式（試堂／10 點／35 點）硬編碼於 `calcEx`／`saveEx`。

## 認證

- Supabase Auth 電郵＋密碼；註冊、忘記密碼（redirect 回 origin）、改密碼、改顯示名稱。
- 生物認證（WebAuthn）為未完成實作：建立 credential 後棄置，登入按鈕只顯示提示。
- Auth server 設定（公開註冊、電郵確認、密碼政策）：**未確認**。

## 未確認事項

- 部署平台與正式網址；正式版本與 repo 是否一致。
- Supabase server 端：RLS、觸發器、Edge Functions、Storage、Realtime、備份設定。
- 測試環境是否存在（程式碼只有單一 Supabase URL）。

## 修訂（2026-12-21，正式版事實，取代上文推斷）
正式版為 Vite + Vue 3 SPA（Pinia、Chart.js），repo `kwan0907/fitwork-v2.netlify.app` main@`5bd5bf6`，Netlify 部署，Supabase `ajnunehxtiofcphdyhqn`（publishable key），Netlify Functions `monitor-customers`/`monitor-attendance`/`classes`＋Edge Function `classes`，src/ 50+ 模組、16 views。BZIncome-Record 單檔版與正式版無直接關係，僅歷史記錄。詳見 MASTER_GUIDE、ENVIRONMENTS。
