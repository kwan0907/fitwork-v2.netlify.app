# BZ 記錄器 — 資料流程（DATA_FLOW）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 建立：2026-12-21（自主開發計劃批次 1，A 類）
> 基準：`kwan0907/fitwork-v2.netlify.app` commit `5bd5bf6`、Netlify 正式站、Supabase `ajnunehxtiofcphdyhqn`
> 證據範圍：本地原始碼備份 40 檔（App.vue、15 個 src 模組、4 components、Functions、database SQL 等）＋部署產物分析。16 views、stores（mainStore、productFundStore）及其餘約 35 個 src 模組**未讀內容**（本地備份因 GitHub 429 未完整）；正式資料庫實際狀態**未核實**，待 V4.2 SQL 包結果。本文件已確認與未確認分明記錄，不作推測斷言。
> 舊版 SYNC_FLOWS.md 描述的是歷史單檔版（97f4780），與正式版無直接關係，僅作歷史記錄；本文件為正式版資料流程。

## 1. 整體讀寫路徑（已確認）

```
使用者瀏覽器（Vue 3 SPA，Pinia 狀態）
  ├─ Supabase Auth：電郵密碼登入、OTP verifyOtp、註冊、忘記密碼
  ├─ Supabase PostgREST：前端以 publishable key 直連資料表讀寫（RLS 把關，實際狀態待核實）
  ├─ RPC adjust_stock：庫存調整（RetailView 呼叫；定義在正式庫，不在 repo）
  ├─ Supabase Realtime：部署產物分析顯示有綁定（細節未讀，見第 4 節）
  ├─ Netlify Functions：monitor-customers / monitor-attendance（Bearer 經 Supabase Auth 驗證）
  │                     classes（env 課表憑證登入外部課表來源；production 值待確認）
  ├─ Edge Function classes：Netlify Blobs 短期 session
  ├─ CDN：SheetJS（Excel 匯入匯出）、Tesseract.js（OCR）、Unsplash 圖片
  └─ WhatsApp 深連結（前端跳轉，無後端整合）
```

- 無自有中間 API 層處理一般業務讀寫；業務資料主要由前端直連 Supabase。
- Preview 只讀防護：`isReadOnlyPreview`（supabase.js，僅知存在）攔截 preview 環境寫入；demo 模式存在於 App.vue。攔截範圍與完整性未逐項驗證。
- 草稿：account-scoped client/checkout drafts（5bd5bf6 commit 主題實證存在）；儲存位置與同步邊界未讀，未確認。

## 2. 資料表與模組共用關係

前端/build 確認 10 表；帳戶備份來源共 15 表（accountBackupData.js 實證歸屬欄位）。模組對應部分為已知、部分為推斷，已標示。

| 表 | 歸屬 | 共用模組 | 確認狀態 |
|---|---|---|---|
| clients | user_id | ClientsView、clientSave、clientTimeline、clientHistory、clientCsvImport、monitor-customers | 前端確認；模組對應已知 |
| transactions | user_id | RetailView、AccountingView、checkout 草稿 | 前端確認 |
| stock | user_id | InventoryView、adjust_stock RPC | 前端確認 |
| products | 無（共用目錄） | RetailView、InventoryView | 前端確認 |
| promotions | owner_email | PromoView | 前端確認；模組推斷 |
| movement_package_settings | owner_email | MovementView | 前端確認；模組推斷 |
| bz_product_fund_entries | user_id | ProductFundView、productFundStore | 前端＋SQL 定義確認 |
| bz_product_fund_settings | user_id | ProductFundView、productFundStore | 前端＋SQL 定義確認 |
| herbalife_stats | 無 | ReportCenterView（推測） | 前端確認；模組推測 |
| herbalife_images | 無 | PromoView（推測） | 前端確認；模組推測 |
| inventory | user_id | InventoryView（與 stock 並存，關係未明） | 僅備份來源，未確認存在 |
| finances | user_id | AccountingView（推測） | 僅備份來源，未確認存在 |
| trials | user_id | 試用跟進（推測） | 僅備份來源，未確認存在 |
| monthly_metrics | user_id | 月報（推測） | 僅備份來源，未確認存在 |
| monthly_analytics | user_id | 月報（推測） | 僅備份來源，未確認存在 |

注意：`promotions`、`movement_package_settings` 以 `owner_email` 歸屬（非 user_id）；`products`、`herbalife_*` 無歸屬欄位。帳戶隔離判讀需待 SQL 包 RLS/policies 結果。

## 3. 前端讀取路徑

已確認：
- 登入/註冊/OTP 流程在 App.vue；登入後進入主框架，16 views 按模組載入（views 內容未讀，逐 view 查詢方式未確認）。
- 帳戶備份匯出（accountBackup/accountBackupData）：15 表來源、分頁讀取＋筆數校验——證明至少備份路徑有分頁處理。
- 客戶匯入（clientCsvImport）、智能貼上（clientSmartPasteV2）、客戶完整性檢查（clientIntegrity）、時間線（clientTimeline/clientHistory）模組存在（檔名/結構層面已讀，細節未逐行核實）。

未確認（待原始碼補完後核實）：
- 一般查詢是否全量載入、分頁上限、error 處理方式（舊單檔版有靜默截斷與吞 error 缺陷；正式版未知，不可假設相同或已修復）。
- stores（mainStore、productFundStore）如何快取及失效資料。

## 4. 同步

- Realtime：部署產物分析顯示有 Supabase Realtime 綁定；訂閱邊啲表、衝突策略、多裝置並行行為**未讀、未確認**。
- 客戶同步屬 B 類範疇（總指令）；現行同步機制細節待 views/stores 原始碼補完後盤點。
- 草稿（account-scoped drafts）跨裝置/跨帳戶邊界未確認。
- Functions 監察路徑：monitor-customers / monitor-attendance 以 Bearer token 經 Supabase Auth 驗證後查詢資料；classes 經外部課表來源＋Blobs 短期 session。寫入與否、頻率未逐項核實。

## 5. 寫入、刪除、作廢、修改紀錄保留

已確認（產品基金，設計證據最完整）：
- `bz_product_fund_entries/settings`：RLS 啟用、authenticated 限本人（auth.uid()=user_id）select/insert/update、**無 delete grant**、trigger `bz_validate_product_fund_entry`（security invoker）校验。
- 作廢保留原文（盤點報告實證）：基金紀錄以作廢代替刪除，保留歷史。

未確認：
- 其餘表（clients、transactions、stock 等）刪除行為：硬刪除或軟刪除、刪除後關聯沖銷（如刪除交易是否回補庫存/沖銷收入）、audit trail 是否存在——views 未讀，正式庫 triggers/policies 待 SQL 包，不可斷言。
- 跨表寫入編排：交易＋收入＋扣庫存是否經 RPC/資料庫交易原子完成，抑或前端多步編排——未讀，不能斷言；屬批次 5（B 類）核實範圍。
- `adjust_stock` 定義不在 repo：是否原子扣減、負庫存防護、冪等性，待 SQL 包 Q7/Q8 結果及 Kwan 目視遮蓋檢查。
- 交易更正前自動 JSON 備份（部署產物分析實證存在）；觸發範圍與保留方式未讀。

## 6. 匯入匯出與備份路徑

已確認存在：
- 帳戶 JSON 匯出（15 表來源、分頁＋筆數校验）；文件明言**不等於完整備份**（無 Auth、Storage、日誌）。
- 客戶 JSON 備份（clientsBackup）、CSV 匯入（clientCsvImport）、Excel 匯入匯出（SheetJS CDN）、OCR（Tesseract.js）。
- 匯入校验細節、重複資料處理、匯入失敗回滾：未逐行核實，屬 B 類隔離測試範圍。

## 7. 報表計算

- ReportCenterView、AccountingView、Dashboard（Chart.js）存在；月報相關表 `monthly_metrics`、`monthly_analytics` 僅見備份來源，是否存在及如何產生未確認。
- 報表是前端即時計算、資料庫彙總、抑或預先寫入 monthly_* 表：**未確認**，待 views 原始碼及 SQL 包結果。
- 歷史報表正確性（修改/作廢後舊月份數字是否變動）：未確認，屬 B 類十項檢查之一。

## 8. 交易、成本、利潤互相影響

已知骨架（模組層面）：
- transactions 為交易主表（user_id 歸屬），RetailView/AccountingView 共用；產品成本來自 products 目錄（推斷）；庫存經 stock＋adjust_stock 調整；產品基金獨立記帳（entries/settings）；finances 表（僅備份來源）可能承載財務彙總，未確認。

未確認（不可假設，待核實）：
- 利潤公式、成本取值時點（交易時快照或即時目錄價）、折扣/推廣（promotions）如何影響收入與利潤、運動套票（movement_package_settings）扣點與收入確認方式、產品基金提撥規則。
- 交易修改/作廢對成本、利潤、庫存、基金、月報的連鎖影響。
- 以上屬批次 5（交易/庫存完整性）及批次 7（報表/月報核對）範圍，需測試環境及業務規則確認後才可結論。

## 9. 待補完清單

1. V4.2 SQL 包結果：實際表清單（10 vs 15）、RLS/policies/grants、adjust_stock 定義、triggers、行數。
2. 本地原始碼補齊（GitHub 限流解除後）：16 views、stores、其餘模組逐檔登記後，補完第 3–5、7–8 節。
3. Realtime 訂閱清單與衝突策略。
4. 刪除/作廢/audit trail 全表盤點。
