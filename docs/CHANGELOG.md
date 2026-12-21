# BZ 記錄器 — 變更紀錄（CHANGELOG）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 建立：2026-12-21（自主開發計劃批次 1，A 類）
> 記錄起點：接管基準 commit `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`（`kwan0907/fitwork-v2.netlify.app`，分支 `production-baseline`）
> 規則：每批工作完成後在此追加一節（日期、批次、分類、變更、驗證、部署狀態）。未部署不寫已上線；未執行測試不寫已通過；正式部署必須經 Kwan 批准（C 類）並記錄 commit。

## 基準（2026-12-08）

- 正式基準版本：main@`5bd5bf6`（2026-12-08 20:11 HKT commit；Netlify Production Deploy 同日 20:11 HKT，上一版 `ba0a320`）。
- Commit 主題：Preserve account-scoped client and checkout drafts and collapse quick add。
- 此前歷史不在本紀錄範圍；舊 repo（BZIncome-Record）、舊 commit（97f4780/cc96c9c）與正式版無直接關係。

## 2026-12-21 — 接管里程碑（無程式變更）

分類：唯讀審核／文件。正式網站、正式資料庫零改動；無部署。

- 完成 A–G 全面唯讀審核、第二階段版本核實、正式版本搶救（部署產物完整下載備份，SHA-256 MANIFEST）。
- 確認正式版原始碼在 `kwan0907/fitwork-v2.netlify.app`，main HEAD＝`5bd5bf6`，與 Netlify Production Deploy 對應；Supabase 正式 project `ajnunehxtiofcphdyhqn`。
- 經 Kwan 批准建立 `production-baseline` 分支指向 `5bd5bf6`（main 未修改）。
- 原始碼本地備份 40 檔（其後 GitHub 429 限流停止，其餘保留於 GitHub 分支，待補齊）。
- 秘密掃描通過：僅 publishable key，無 service_role/sb_secret/私鑰。
- 建立永久技術文件：MASTER_GUIDE.md、BZ_HANDOVER.md、ARCHITECTURE.md、DATA_MODEL.md、SYNC_FLOWS.md（舊版記錄）、DEPLOYMENT.md、DEPLOYMENT_PROCESS.md、ENVIRONMENTS.md、PERMISSIONS.md；安全規則寫入 AGENTS.md。
- Supabase 唯讀核實 SQL 包經 V2→V3→V4→V4.1→V4.2 審核修訂（Q5e-0 pg_attribute 查詢、Q12 pg_catalog 外鍵配對已通過）；待 Kwan 最後批准並親自在 Dashboard 執行。未執行任何正式 SQL。
- Kwan 頒布《正式接管及自主開發總指令 V1.0》：A 類完全自主、B 類自主＋隔離測試、C 類必須明確批准。
- 完成接手核對、全面系統盤點（系統盤點報告.md）、自主開發計劃（自主開發計劃.md，批次 1–10）。
- 已知小差異記錄：部署產物含 favicon.ico 而 public/ 無此檔，來源未明（KNOWN_ISSUES KI-15）；netlify.toml 無 build 設定，Dashboard 設定未記錄（KI-11）。

## 2026-12-21 — 批次 1（A 類）：文件補完

分類：A 類（文件）。只做本地文件工作：無 GitHub 寫入、無程式碼修改、無正式 Supabase 連接、無部署。

- 建立 DATA_FLOW.md：正式版資料流程（讀寫路徑、模組共用、同步、刪除/作廢、報表、交易/成本/利潤），未確認處標明待 SQL 包/原始碼補完。
- 建立 TESTING.md：現有 tests 現況（23 檔只知名稱，未讀未執行）、測試缺口、B 類十項檢查清單、測試環境前置條件。
- 建立 KNOWN_ISSUES.md：Bug/風險清單 KI-01 至 KI-17（證據/推測分明、優先級、A/B/C 分類），含 favicon.ico 來源未明（KI-15）。
- 建立本 CHANGELOG.md。
- 驗證：文件內容與盤點報告/接手報告證據一致；無秘密金鑰；正式站零改動。未執行任何測試。

## 2026-12-21 — 批次 A+E（A 類）：文件整理及 Staging 方案

分類：A 類（本地文件 only）。無 GitHub 存取／寫入、無程式碼修改、無正式 Supabase 連接、無正式 SQL 執行、無部署、無 Staging Project 建立、無 env 變更。

- 批次 A 文件整理：`docs/` 全部文件（ARCHITECTURE、DATA_MODEL、SYNC_FLOWS、DEPLOYMENT、DEPLOYMENT_PROCESS、ENVIRONMENTS、MASTER_GUIDE、PERMISSIONS、BZ_HANDOVER、DATA_FLOW、TESTING、KNOWN_ISSUES、本 CHANGELOG，及新增 STAGING_PLAN）文首統一加入正式基準聲明（`fitwork-v2.netlify.app`、`production-baseline`@`5bd5bf6`、Netlify 正式站、Supabase `ajnunehxtiofcphdyhqn`；舊 repo／舊 commit／舊 ref 為歷史版本）。
- 舊 BZIncome-Record 主體段落（ARCHITECTURE、DATA_MODEL、SYNC_FLOWS、DEPLOYMENT、PERMISSIONS）明確標示「歷史版本（已非正式基準）」並保留原文不刪除；各文件併入「現行正式版（已確認／未確認）」節，已確認與未確認分明。
- MASTER_GUIDE／BZ_HANDOVER 過時段落加更正註記（保留原文加註，不刪歷史）：原始碼已找回、production-baseline 已建立、SQL 包現行 V4.2、總指令 V1.0 取代初期邊界、待辦逐項現況等。
- KNOWN_ISSUES KI-14 狀態更新（文件整理已處理，原文保留屬預期）；ENVIRONMENTS／TESTING／DEPLOYMENT_PROCESS 加入 STAGING_PLAN 連結及「只讀防護不等於隔離」提醒。
- 批次 E：建立 `STAGING_PLAN.md`（批次 3 方案，只提案不建立）——獨立 Supabase Staging Project 建立步驟、與 Production 隔離實證（ref 不同、env 分流、連接字串只核對 host/ref、唯讀核實查詢清單、build 產物搜尋、哨兵寫入、Auth/Storage/Functions 對照）、虛構測試資料方案（不複製真實客戶資料）、測試用戶及權限、Netlify Preview env context 隔離（及只讀保護不等於隔離說明、`supabase.js` 連接方式未核實的改造預案）、備份來源驗證及只在 staging 的還原演練、所需設定清單、需 Kwan 批准事項、B 類十項執行方式。
- 驗證：文件與接手報告／系統盤點報告／自主開發計劃證據一致；未確認事項（正式庫 RLS／備份、10 vs 15 表、`adjust_stock` 定義、`supabase.js` 是否 env 驅動、費用／plan）均標明未確認；無秘密金鑰；正式站零改動。未執行任何測試。

## 待辦（下一批預告，不屬已完成）

- 批次 2（A 類）：本地原始碼備份補齊、逐 view 手機版/狀態盤點。
- 批次 3（需批准）：Staging 方案已提案（`STAGING_PLAN.md`）；獨立 Staging Supabase Project＋Netlify Preview 環境變數隔離的建立及設定，待 Kwan 逐項批准（建 Project、費用／plan、帳戶及 env 設定等，見 STAGING_PLAN 第 10 節）。
- V4.2 SQL 包：等 Kwan 最後批准並執行，結果寫入安全基線。

## 2026-12-21 — 批次 C+F（A 類）：逐模組盤點及第一批改善

分類：A 類（本地工作 only）。無 GitHub 寫入、無正式 Supabase 連接、無正式 SQL、無部署；原始備份未動，改善在本地 `dev-work/` 副本實施，供主代理推獨立開發分支開 PR（不合併 main）。

- 批次 C：完成逐模組盤點（`逐模組盤點.md`）——16 views、7 components、2 stores、約 50 src 模組、13 styles、23 tests 逐一登記用途/依賴表/RPC/Bug 證據/資料風險/手機問題/測試覆蓋，已證實與推測分明。READING_NOTES 12 線索核實：隱藏 RPC patch_owned_* 已證實、owner_email/user_id/own_email/user_email 四軌、3 處硬刪（Herbalife 無 DB delete，更正）、跨表非交易已證實寫法、smartPaste innerHTML 未 escape 已證實、CDN 未鎖版本、死碼清單、limit 500 有自動 loadAll 緩解、Vercel preview 防護覆蓋不全、無 Supabase Realtime（更正 KI-09）、supabase.js 硬編碼連接定案。
- 批次 F 第一批 A 類改善（詳見 `dev-work/CHANGES.md`）：全域搜尋電話格式容忍＋真實計數（抽 `globalSearch.js`）、智能貼上 XSS escape（`escapeHtml.js`）、mainStore localStorage 損壞防白屏＋console 移除 email（`safeStorage.js`）、BaseModal Escape/aria/100dvh/觸控尺寸、ProductsView 排序/清除/空狀態/aria、index.html 移除禁縮放＋charset 次序；新增 3 個 test 檔。
- 測試：本地跑無 npm 依賴的 23 個 test 檔共 92 tests 全數通過（含新增）；3 檔需依賴（vue/@netlify/blobs/@supabase/supabase-js）未跑，未安裝套件；未 build、未 Preview 實機，不聲稱已通過，列入 PR 驗收。
- KNOWN_ISSUES 新增 KI-18 至 KI-23 及批次 C+F 狀態更新。
- 待批准：PR 合併/正式部署（C 類）、V4.2 SQL 包執行、previewSafety 擴充（B 類）、staging 建立。
