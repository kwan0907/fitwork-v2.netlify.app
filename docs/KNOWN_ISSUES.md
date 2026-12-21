# BZ 記錄器 — 已知問題（KNOWN_ISSUES）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 建立：2026-12-21（自主開發計劃批次 1，A 類）
> 基準：`kwan0907/fitwork-v2.netlify.app` commit `5bd5bf6`、Supabase `ajnunehxtiofcphdyhqn`
> 原則：證據與推測分明；每項標優先級及 A/B/C 分類（總指令 V1.0：A 完全自主、B 自主＋隔離測試、C 必須 Kwan 明確批准）。正式資料庫實際狀態未核實（待 V4.2 SQL 包），不作斷言。

## 高優先

### KI-01 正式庫 RLS 未實證
- 內容：publishable key 公開＋公開註冊，帳戶隔離全靠 RLS；除產品基金 2 表有 repo SQL 定義（RLS 啟用、限本人、無 delete、trigger 校验）外，其餘表 RLS/policies/grants 無 repo 定義，正式庫實際狀態未知。`promotions`/`movement_package_settings` 以 owner_email 歸屬、`products`/`herbalife_*` 無歸屬欄位，需重點核對。
- 影響：若 RLS 未啟用或 policy 過寬，任何人可讀寫他人客戶/交易資料。
- 分類：核實屬唯讀（V4.2 SQL 包，Kwan 執行）；任何 RLS/GRANTS 修改屬 **C 類**，逐項申請。優先級：最高。

### KI-02 備份及還原未實證
- 內容：Supabase plan、平台備份、PITR 狀態未知；app 內帳戶 JSON 匯出明言不等於完整備份（無 Auth/Storage/日誌）；還原三層次（有紀錄／有機制／已在測試 project 成功還原核對）均未完成。
- 影響：正式庫出事能否完整救回客戶、交易、庫存、帳目，目前無實際答案。
- 分類：Dashboard 核實（Kwan）；還原演練 **B 類**（測試 project）；plan 變更 **C 類**。優先級：最高。

### KI-03 無獨立測試環境
- 內容：無 Staging Supabase project；Netlify Preview 只讀防護不等於隔離測試環境，B 類寫入流程無法安全驗證。
- 分類：建立 project/env 設定需 Kwan 批准（批次 3）。優先級：最高（B 類前置）。

### KI-04 表清單 10 vs 15 不一致
- 內容：前端/build 確認 10 表；帳戶備份來源另列 inventory、finances、trials、monthly_metrics、monthly_analytics。實際存在與否、用途、與 stock/finances 等關係未明。
- 分類：唯讀核實（SQL 包 Q1/Q11）。優先級：高。

### KI-05 Schema 真源在正式庫
- 內容：正式庫有 32 個 migration 記錄，repo 無 migrations 目錄；`adjust_stock` RPC 定義不在 repo。重建環境依賴正式庫匯出，版本控制有缺口。
- 分類：定義核實唯讀（SQL 包）；補回 repo 屬文件/程式整理（B 類謹慎處理，不改正式庫）。優先級：高。

### KI-06 跨表寫入完整性未知
- 內容：交易＋收入＋扣庫存編排方式未讀（views 未本地保存）；若為前端多步編排而非 RPC/資料庫交易，重複提交/中途失敗可能重複入帳。`adjust_stock` 原子性、負庫存防護、冪等性未知。
- 分類：**B 類**（批次 5，隔離測試十項檢查）。優先級：高。不可在未驗證前斷言有 bug 或無 bug。

## 中優先

### KI-07 stock 與 inventory 兩表並存
- 內容：inventory 僅見備份來源，與 stock 關係未明，可能造成庫存雙源不一致；亦可能為已停用舊表。
- 分類：唯讀核實後，處理屬 **B 類**。優先級：中。

### KI-08 刪除/作廢/audit trail 不明
- 內容：產品基金作廢保留原文、無 delete grant（良好）；其餘表刪除行為、關聯沖銷、操作紀錄未知。
- 分類：盤點唯讀；修改屬 **B 類**（刪除正式資料屬 C 類）。優先級：中。

### KI-09 同步與並行策略未知
- 內容：Realtime 有綁定但訂閱範圍、衝突策略、多裝置並行、草稿同步邊界未讀。
- 分類：盤點唯讀；修改屬 **B 類**。優先級：中。

### KI-10 課表功能正式啟用狀態未明
- 內容：classes Function 依賴 env 課表憑證（BZ_TIMETABLE_USER/PASSWORD，只記名稱）；repo docs 顯示 production context 為空，正式課表功能可能未啟用，待 Dashboard 確認。
- 分類：核實唯讀；env Secret 正式設定屬 **C 類**。優先級：中。

### KI-11 部署設定未記錄
- 內容：netlify.toml 無 build command/publish dir，設定只在 Dashboard；Deploy ID、env context 未記錄；main 合併即正式部署，無 branch protection 證據；rollback 已文件化但未演練。
- 分類：記錄屬 A 類；改 netlify.toml 須先確認 Dashboard 現值（B 類謹慎處理）；branch protection 屬帳戶設定，需批准。優先級：中。

### KI-12 本地原始碼備份不完整
- 內容：本地備份 40 檔後遇 GitHub HTTP 429 限流停止；16 views、stores、tests 23 檔等未本地保存。完整原始碼保留於 GitHub production-baseline 分支，無遺失，但本地盤點受限。
- 分類：**A 類**（批次 2，限流解除後補齊＋SHA-256 核對）。優先級：中。

### KI-13 測試覆蓋未知
- 內容：tests/ 23 檔未讀未執行；無 CI test workflow 證據；無 E2E/手機版自動測試證據。詳見 TESTING.md。
- 分類：登記/執行屬 A/B 類（視乎是否需測試環境）。優先級：中。

### KI-14 文件過時段落
- 內容：ARCHITECTURE/DATA_MODEL/SYNC_FLOWS/DEPLOYMENT 主體仍描述舊 BZIncome-Record，靠修訂節補正；MASTER_GUIDE 內舊段落已被後文取代但未清理；BZ_HANDOVER「協議全文未收到」已過時（總指令 V1.0 已頒布）。
- 分類：**A 類**（批次 1/2 文件整理，保留歷史標示）。優先級：中。
- 狀態更新（2026-12-21 批次 A）：文件整理已處理——每份 docs/ 文件文首已加正式基準聲明；舊 BZIncome-Record 主體段落已明確標示「歷史版本（已非正式基準）」並保留不刪除；MASTER_GUIDE／BZ_HANDOVER 過時段落已加更正註記。原文保留作歷史，故過時字句仍可在標示範圍內見到，屬預期；後續新文件須沿用基準聲明格式。

## 低優先

### KI-15 favicon.ico 來源未明
- 內容：正式部署產物含 favicon.ico，repo public/ 無此檔；來源未明（可能 Dashboard/手動部署遺留或 build 產生）。屬版本差異記錄，不自行猜測。
- 分類：查明記錄屬 **A 類**；補入 public/ 屬程式資產變更，獨立分支處理，不直接改正式部署。優先級：低。

### KI-16 手機版修補痕跡
- 內容：存在 clientModalMobileFix、app-polish-round2.css 等修補檔，顯示手機版曾有問題；現況需逐 view 在 preview 檢查，未盤點前不虛構清單。
- 分類：**A 類**（批次 2 盤點）。優先級：低。

### KI-17 全量載入/分頁截斷風險
- 內容：舊單檔版有無分頁靜默截斷缺陷；正式版備份匯出已分頁，一般查詢未知。
- 分類：盤點唯讀；修正屬 A/B 類視乎模組。優先級：低。

## 已確認良好（記錄，避免誤改）

- 產品基金：RLS＋限本人 policy＋無 delete grant＋trigger 校验＋作廢保留原文。
- 帳戶備份匯出：分頁＋筆數校验，並明言不等於完整備份。
- Preview 只讀防護（isReadOnlyPreview）及 demo 模式存在。
- Functions 以 Bearer 經 Supabase Auth 驗證；前端只有 publishable key，無 service_role/sb_secret（秘密掃描通過）。

## 批次 C 盤點新增（2026-12-21，逐模組盤點.md）

### KI-18 隱藏 RPC patch_owned_client / patch_owned_transaction
- 內容：`src/supabase.js:28-48` fetch 攔截將 clients/transactions 單筆 PATCH 改走此二 RPC，定義不在 repo；連同 adjust_stock 共 3 RPC 待審核（SECURITY DEFINER/owner/search_path/ACL/身份驗證）。前端 grep `.rpc(` 找不到，屬隱蔽寫入路徑。
- 分類：核實唯讀（V4.2 SQL 包須涵蓋）；任何函數修改 **C 類**。優先級：高。

### KI-19 Preview 唯讀防護 hostname 覆蓋不全（Vercel 第二部署面）
- 內容：vercel.json 將 functions 轉發 Netlify 正式站；previewSafety 只認 Netlify deploy-preview 及 Vercel `*-git-*` hostname。Vercel 一般 preview（無 -git-）及 Netlify branch deploy 不被視為唯讀，可寫正式庫（判斷邏輯已證實；實際部署在用情況未確認）。supabase.js 連接為硬編碼（非 env 驅動，已證實），staging 分流須先改程式。
- 分類：**B 類**（防護邏輯＋隔離測試）；部署面設定變更需批准。優先級：高。

### KI-20 歸屬欄位四軌並存
- 內容：讀取以 owner_email 過濾、備份以 user_id、stock 更新寫 own_email、herbalife 用 user_email；寫入多同時寫三欄。RLS 以何者為準未確認；改 email 可能令資料「消失」（推測）。
- 分類：核實唯讀（SQL 包）；統一屬 **B/C 類**。優先級：高。

### KI-21 跨表寫入非原子（已證實寫法）
- 內容：結帳 insert transactions 後逐項 adjust_stock、刪交易後逐項回補、Inventory/stocktake read-modify-write、匯入多表串連；部分失敗只 alert 手動核對。submitGuard 只鎖 3 個按鈕文字，結帳不在名單。
- 分類：**B 類**（批次 5，staging 十項檢查）。優先級：高。KI-06 就此由「未知」更新為「寫法已證實、影響待測」。

### KI-22 CDN 未鎖版本／無 SRI
- 內容：SheetJS `xlsx-latest` 同步載入（index.html）、Tesseract.js jsdelivr 動態載入，均無 SRI；build 不可重現、CDN 事故影響匯入/OCR。
- 分類：鎖版本/SRI 屬 **B 類**謹慎處理（需驗證匯入功能）。優先級：中。

### KI-23 死碼多版本並存
- 內容：purchaseImportCompat/ReferralCompat/V2、quickActions 零引用（quick-actions.css 仍載入）；purchaseImport V1、inventoryOrderImport V1、MovementView 舊版（alias 取代）同屬死碼；trial 六件套同時運行。
- 分類：移除屬 **A 類**前端整理（獨立分支＋Preview）；trial 重構屬 B 類。優先級：中。

### 狀態更新（2026-12-21 批次 C+F）
- KI-09 更正：原始碼無 Supabase Realtime（只有 Pinia $subscribe），同步為手動 syncAll＋loadAll；並行衝突策略仍未知。
- KI-12 更新：本地原始碼已補齊 140/140，逐模組盤點完成（逐模組盤點.md）。
- KI-13 更新：tests 23 檔已登記；本地跑無依賴 20 檔＋新增 3 檔共 92 tests 通過，3 檔需 npm 依賴未跑（見 dev-work/CHANGES.md）。
- KI-16/KI-17 更新：手機修補層已盤點（!important 約 475 處）；transactions limit 500 有自動 loadAll 緩解，clients 無分頁截斷風險仍在（推測）。
- 批次 F 已修（dev-work，未部署）：clientSmartPasteV2 innerHTML 未 escape、全域搜尋電話格式、mainStore localStorage 損壞白屏及 console email、BaseModal 手機/無障礙、ProductsView 排序/空狀態、index.html 禁縮放。待 PR＋Preview 驗收，合併部署屬 C 類。
