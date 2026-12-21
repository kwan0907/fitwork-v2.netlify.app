# BZ 記錄器 — MASTER_GUIDE（永久技術文件）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

最後更新：2026-12-21

## 接管基準決策（Kwan 於 2026-12-21 正式指定）

- 唯一現行接管基準：Netlify 正式版本 https://dynamic-gumption-005003.netlify.app/
- Kwan 認為此版本功能及設計良好，必須保留其介面及所有現有功能。
- 不要恢復 GitHub 舊版 commit `97f4780`。
- 不要以目前損壞的 GitHub `main`（HEAD `cc96c9c`，index.html 截斷）作為開發基礎。
- 不要自行重新設計或重寫整個系統。
- 必須先找回 Netlify 最新正式部署的完整原始碼及所有資產，並納入 GitHub 版本控制。
- 保留目前正式網站，接管不得中斷服務。
- 核實現有 Supabase 資料庫及資料關聯。
- 完成備份及測試環境後，才開始新功能修改。
- 日後所有開發均以正式版本為基礎。
- 如無法取得完整正式原始碼，先告知 Kwan 需在 Netlify 哪裡操作，不可用舊版拼湊。
- 目前只執行版本保存及核實，不進行正式部署或資料庫修改。

> **更正註記（2026-12-21 批次 A 整理）**：上節為 Kwan 指定基準當刻的決策記錄，原文保留。其中「必須先找回完整原始碼」「如無法取得先告知」已完成／已不適用：原始碼已找回並核實為 `kwan0907/fitwork-v2.netlify.app` main@`5bd5bf6`，`production-baseline` 分支已建立（見下文「正式版原始碼已找回」「接管第一階段」）。「目前只執行版本保存及核實」已被總指令 V1.0 A/B/C 授權分級取代（見文末「總指令 V1.0」節及 `PERMISSIONS.md`）；不變的底線：不恢復 `97f4780`、不以損壞 main 為基礎、不重設計／重寫、正式部署及正式資料庫修改仍屬 C 類須批准。

## 已核實事實（截至 2026-12-21）

- GitHub repo：`kwan0907/BZIncome-Record`（public，main）。HEAD index.html 約 52KB、截斷損壞、無法登入。
- 歷史版 `97f4780`：91,035 bytes 完整版（FITWORKHK，79 函數，Supabase 7 表 + RPC `delete_user_account`），但已被 Kwan 否決為恢復目標，僅作歷史記錄。
- 正式版（Netlify）：第三個版本，標題「BZ記錄器」，登入／註冊／6 位驗證碼介面完整可互動；原始碼不在 repo main 歷史內，來源待查（部署紀錄／commit 連結待 Netlify Dashboard 資料）。
- Supabase：歷史版 project ref 已由程式碼確認；正式版連接的 project、RLS、Policies、備份狀態待核實（唯讀 SQL 包 Q1–Q10 已備，見 `../Supabase唯讀核實SQL包.md`）。
- 安全邊界：不修改正式資料／資料表／正式部署；不記錄秘密金鑰；不索取 Service Role Key、資料庫密碼等敏感憑證；Supabase 正式／測試隔離須實證，不可假設。

> **更正註記（2026-12-21 批次 A 整理）**：上節「已核實事實」為基準指定前後的過渡狀態，原文保留，下列說法**已被後文取代**，不得再引用為現況：「正式版原始碼不在 repo main 歷史內，來源待查」→ 已確認在 `fitwork-v2.netlify.app`@`5bd5bf6`；「正式版連接的 project 待核實」→ 已確認 `ajnunehxtiofcphdyhqn`；「SQL 包 Q1–Q10」→ 現行版本為 V4.2（待 Kwan 最後批准並親自執行）。仍未確認：正式庫 RLS／Policies／備份實際狀態。舊 repo／舊 commit 描述屬**歷史版本（已非正式基準）**。

## 待完成（按次序）

1. 取得正式部署完整檔案（HTML/JS/CSS/圖片/資產），SHA-256 備份及清單。
2. 秘密掃描確認後，將正式版本納入 GitHub 版本控制（獨立分支，如 `production-baseline`，不覆蓋 main、不刪歷史）。
3. 核實 Supabase 資料庫、資料關聯、RLS、備份與還原。
4. 建立測試環境。
5. 以上完成並經 Kwan 批准後，才開始新功能修改。

> **更正註記（2026-12-21 批次 A 整理）**：上列「待完成」進度更新——(1) 部署檔案取得及 SHA-256 備份：已完成（`../production-rescue/`）；(2) 納入版本控制：`production-baseline` 分支已建立指向 `5bd5bf6`（main 未改）；(3) Supabase 核實：靜態核實已完成，正式庫實際狀態待 V4.2 SQL 包結果，**未確認**；(4) 測試環境：尚未建立，方案見 `STAGING_PLAN.md`（只提案，需 Kwan 批准建立）；(5) 已被總指令 V1.0 取代：A 類可自主推進、B 類須隔離測試、C 類須批准，不再是「全部完成才可開始」。

## 相關文件

- `../A-G全面審核報告.md`（第一階段）
- `../第二階段核實報告.md`（含正式網站實地核實附錄）
- `../Supabase唯讀核實SQL包.md`
- `ARCHITECTURE.md`、`DATA_MODEL.md`、`SYNC_FLOWS.md`、`DEPLOYMENT.md`、`PERMISSIONS.md`（初版，待正式版分析後更新）
- `BZ_HANDOVER.md`（接管記錄）

> **更正註記（2026-12-21 批次 A 整理）**：相關文件現況——永久技術文件已擴充為 `ARCHITECTURE.md`、`DATA_MODEL.md`、`DATA_FLOW.md`、`SYNC_FLOWS.md`（歷史版記錄）、`DEPLOYMENT.md`、`DEPLOYMENT_PROCESS.md`、`ENVIRONMENTS.md`、`PERMISSIONS.md`、`TESTING.md`、`KNOWN_ISSUES.md`、`CHANGELOG.md`、`STAGING_PLAN.md`（批次 3 方案，只提案）及本文件、`BZ_HANDOVER.md`；每份文首均有正式基準聲明，舊主體段落已標示「歷史版本（已非正式基準）」。SQL 核實包現行版本為 `../Supabase正式庫唯讀核實SQL包-V4.2.md`。另有 `../接手報告.md`、`../系統盤點報告.md`、`../自主開發計劃.md`。

## 搶救結果更新（2026-12-21）

- 正式版為 Vite Vue SPA。公開部署檔案已完整下載備份（index.html、assets JS/CSS、manifest、icons），SHA-256 清單見 `../production-rescue/MANIFEST.md`，本地快照已建立。
- 重要：取得的是 minified build 產物，不是完整原始碼。無 source map、無 .vue 原始檔；Netlify Functions 本體不可公開取得。完整原始碼仍待找回（Netlify Dashboard 部署來源，或上載者專案資料夾）。
- 秘密掃描通過：無 sb_secret／service_role／私鑰／JWT；僅 publishable key（只記存在與類型）。
- 正式版 Supabase project ref：`ajnunehxtiofcphdyhqn`（即 Income-Records 的 project，非 BZIncome-Record 歷史版 project）。10 張表、RPC `adjust_stock`、Auth 密碼＋OTP、Realtime、Netlify Functions `monitor-customers`／`monitor-attendance`。
- 原始碼不在已搜尋的 GitHub repo 內。
- `production-baseline` GitHub 分支尚未建立：待原始碼找回及 Kwan 明確批准後處理；本地備份已 secured。
- SQL 核實包的 project ref 須改為 `ajnunehxtiofcphdyhqn`。

> **更正註記（2026-12-21 批次 A 整理）**：上節「搶救結果更新」為原始碼找回前的狀態，原文保留，下列說法**已被下文取代**：「完整原始碼仍待找回」「原始碼不在已搜尋的 GitHub repo 內」→ 已找回並核實（`fitwork-v2.netlify.app`@`5bd5bf6`）；「`production-baseline` 分支尚未建立」→ 已建立指向 `5bd5bf6`；「SQL 包 ref 須改」→ V4.2 已以 `ajnunehxtiofcphdyhqn` 為準。仍然成立：部署產物備份為 minified build 而非原始碼、秘密掃描僅 publishable key、正式 Supabase ref 及 10 表／RPC／Functions 靜態事實。

## 正式版原始碼已找回（2026-12-21 核實）

- Netlify Production Deploy：branch `main`、commit `5bd5bf6`、2026-12-08 20:11 HKT（Kwan 提供 Activity 資料，已核實屬實）。
- 所屬 repo：`kwan0907/fitwork-v2.netlify.app`，`5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65` 為其 main HEAD，commit 時間與 deploy 分鐘級吻合；上一版 `ba0a320` 為同日緊接前一 commit。
- 該 commit 為完整 Vite + Vue 3 原始碼專案（package.json、vite.config.js、netlify.toml、src/ 50+ 模組、16 views、netlify/functions、edge-functions、public/、database/ SQL、docs/、tests/）。
- 對應證據：標題「BZ記錄器」；public 資產大小與已下載正式 build 逐 byte 吻合；Supabase ref 同為 `ajnunehxtiofcphdyhqn`；10 表及 RPC `adjust_stock` 原始碼抽查確認；Functions 同名。
- 未確認：未 build 故無產物 hash byte 級證明；netlify.toml 無 build/publish 設定（應在 Dashboard）；build 含 favicon.ico 但 public/ 無此檔；Deploy ID 未知。
- 接管基準：`fitwork-v2.netlify.app` main@`5bd5bf6`。備份建議：由該 commit 建 tag／`production-baseline` 分支（不改 main）、原始碼快照與部署產物備份雙存、保存 Netlify 設定與環境變數名稱、SQL 包核實後先測試 project 驗證還原與 preview，才動新功能。
- 詳見 `../main-5bd5bf6核實報告.md`。

## 接管第一階段（2026-12-21 執行）

- 唯一正式基準：`kwan0907/fitwork-v2.netlify.app`、commit `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`、Supabase `ajnunehxtiofcphdyhqn`、Netlify https://dynamic-gumption-005003.netlify.app/
- `production-baseline` 分支已建立並指向 5bd5bf6；main 未修改，未覆蓋任何版本。
- 原始碼本地備份 `../source-backup-5bd5bf6/`：已保存 40 檔（185,327 bytes，SHA-256 見其 BACKUP_MANIFEST.md）後 GitHub 回 HTTP 429 限流，按規則停止；其餘檔案完整保留於 GitHub 分支，待限流解除補齊。部署產物備份 `../production-rescue/`（SHA-256 MANIFEST）。
- 環境對照：`ENVIRONMENTS.md`（測試環境尚未建立，隔離須實證）；安全部署流程：`DEPLOYMENT_PROCESS.md`。
- 靜態核實：10 表＋備份清單另見 inventory/finances/trials/monthly_metrics/monthly_analytics 共 15 表來源；產品基金 2 表 RLS/policies/trigger 有 SQL 定義；其餘表 RLS、RPC `adjust_stock` 定義、正式庫實際狀態待 SQL 包結果，不可斷言。
- 限制持續：不改正式網站/資料、不跑正式 migration、不改 RLS、不正式部署；完成後等 Kwan 批准。
- 逐項報告：`../接管第一階段逐項核實報告.md`。

## 安全基線規則（2026-12-21）

- 正式 Supabase 核實必須先獲 Kwan 批准；Muse 不自行執行正式資料庫查詢，SQL 只供 Kwan 在 Dashboard 手動執行（現行版本：`../Supabase正式庫唯讀核實SQL包-V4.md`，待 Kwan 審批）。

> **更正註記（2026-12-21 批次 A 整理）**：SQL 核實包其後經 V4.1、V4.2 修訂（Q5e-0 改 pg_attribute 系統目錄查詢、Q12 pg_catalog 逐欄配對已通過），現行版本為 `../Supabase正式庫唯讀核實SQL包-V4.2.md`，待 Kwan 最後批准並親自執行；上行 V4 字樣為當時記錄，原文保留。
- 權限核實必須考慮直接 GRANT、PUBLIC 授權、角色繼承及實際有效權限；表權限與 RLS policy 兩層合併判讀。
- SECURITY DEFINER 函數必須獨立審核；身份驗證字眼只是跡象，不等於已證明安全；定義交付前遮蓋並經 Kwan 目視檢查。
- 備份紀錄不等於已驗證可還原（三層次：有紀錄／有機制／已在測試 Project 成功還原核對）；正式庫不可作破壞性還原測試。
- 不將推測當成已核實事實。

## 總指令 V1.0（2026-12-21）

Kwan 已頒布《BZ 記錄器 — Muse 正式接管及自主開發總指令 V1.0》：Muse 為長期 AI 技術負責人、主力開發者及系統維護者；A 類完全自主、B 類自主開發加隔離測試、C 類（正式 Migration／Schema／RLS／批量資料／刪除／Secrets／正式部署／不可逆操作）必須 Kwan 明確批准。基準、資料保護、SQL 核實、備份測試、工作方式、UI 標準及誠實原則詳見 AGENTS.md「BZ 記錄器接管規則」及「自主開發授權分級」。

## 文件整理及 Staging 方案（2026-12-21 批次 A+E）

- 批次 A（A 類，本地文件）：`docs/` 每份文件文首已加正式基準聲明；舊 BZIncome-Record 主體段落已明確標示「歷史版本（已非正式基準）」並保留不刪除；本文件及 `BZ_HANDOVER.md` 過時段落已加更正註記（保留原文）；已確認／未確認分明。詳見 `CHANGELOG.md` 同日紀錄。
- 批次 E（批次 3 方案，只提案）：已建立 `STAGING_PLAN.md`——獨立 Supabase Staging Project 建立步驟、隔離實證、虛構測試資料、測試用戶及權限、Netlify Preview env context 隔離、備份驗證及還原演練、所需設定及需 Kwan 批准事項、B 類十項執行方式。**未建立任何 Project、未改任何 env、未連接正式 Supabase、未部署。**
- 仍未確認（不變）：正式庫 RLS／policies／GRANTS／函數定義／備份／PITR（待 V4.2 SQL 包）；10 vs 15 表；`adjust_stock` 定義；本地原始碼備份未補齊（40 檔）；測試環境不存在。

## Supabase SQL 操作安全守則（2026-12-21）

已頒布並記錄於 AGENTS.md：操作前核對 Project Ref／環境／角色；SELECT 優先；寫入前說明範圍影響；UPDATE／DELETE 精確條件先查筆數；多表寫入用 Transaction／原子冪等 RPC；不隨意改正式 RLS／GRANTS／Function／Trigger／Schema／Migration；不外洩金鑰及客戶資料；測試用獨立環境虛構資料；驗證實際資料及前端行為；記錄 SQL／原因／影響／測試／回退；異常立即停止不盲目重試；正式不可逆操作及部署須 Kwan 批准。正式資料安全優先於完成速度。
