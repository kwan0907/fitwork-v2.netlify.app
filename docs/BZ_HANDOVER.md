# BZ 記錄器 — BZ_HANDOVER（接管記錄）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

最後更新：2026-12-21

## 接管安排

- 2026-12-21：Kwan 正式安排 Muse 長期接管 BZ 記錄器，成為長期主力開發者；首次只做唯讀審核及永久技術文件，完成後等 Kwan 確認接管基準。
- 安全邊界：不修改正式資料、不刪除或重建資料表、不直接修改正式版本、不將秘密金鑰寫入文件、不假設測試環境已隔離（須實證）。
- 《BZ 記錄器 — Muse 長期接管協議 V1.0》全文尚未收到，暫按 Kwan 對話明示邊界執行，待補充。

> **更正註記（2026-12-21 批次 A 整理）**：運作依據其後已由 Kwan 頒布的《正式接管及自主開發總指令 V1.0》（A/B/C 授權分級）及 AGENTS.md 接管規則取代「暫按對話邊界」狀態；《長期接管協議 V1.0》全文是否仍未收到／仍需補，**未確認**，待 Kwan 確認。原文保留。

## 階段進度

### 第一階段：A–G 唯讀審核（2026-12-21 完成）
- GitHub 已連接（kwan0907，全部 repositories 授權，存取已實證）。
- Repo 確認為 `kwan0907/BZIncome-Record`，只有 index.html + README。
- 發現 HEAD 損壞（截斷、無法登入）；完整版只在歷史 commit `97f4780`。
- 最高風險：RLS 未確認 + public repo + anon key 公開；跨表寫入非交易。
- 報告：`../A-G全面審核報告.md`

> **歷史註記（2026-12-21 批次 A 整理）**：上節第一階段所指 repo `kwan0907/BZIncome-Record`、HEAD 損壞及 `97f4780` 均為**歷史版本（已非正式基準）**；現行唯一正式基準見文首基準聲明。原文保留作審核脈絡。

### 第二階段：正式環境及版本核實（2026-12-21 完成）
- 公開層面查不到部署（GitHub Pages 404、無部署紀錄）；Kwan 提供正式網址 https://dynamic-gumption-005003.netlify.app/（Netlify）。
- 實地核實：正式運行第三個版本（「BZ記錄器」，登入／註冊／驗證碼介面完整），既非 HEAD，亦非 `97f4780`；原始碼不在 repo main 歷史內。
- `97f4780` 實證完整自洽、為歷史最後可運作版；其後 5 個 commit 逐步破壞至 HEAD。
- RLS／備份／記錄數未確認，已備唯讀 SQL 包 Q1–Q10 供 Kwan 在 Supabase Dashboard 執行貼回。
- 報告：`../第二階段核實報告.md`、`../Supabase唯讀核實SQL包.md`

### 第三階段預備：搶救正式版本（進行中）
- 下載正式部署完整檔案、SHA-256 備份、秘密掃描、正式版分析、三版本比較。
- 只讀／下載／備份／分析；不重新部署、不改正式站／資料庫、不覆蓋 main。

> **更正註記（2026-12-21 批次 A 整理）**：上節「第三階段預備（進行中）」其後已完成：部署產物已下載備份（SHA-256）、秘密掃描通過；完整原始碼已找回並核實為 `kwan0907/fitwork-v2.netlify.app` main@`5bd5bf6`；`production-baseline` 分支已建立（main 未改）。「不重新部署、不改正式站／資料庫」底線仍然成立（正式部署屬 C 類）。原文保留。

## 最終接管方向（Kwan 於 2026-12-21 正式指定）

- Netlify 正式版本為唯一現行接管基準，保留介面及所有現有功能。
- 不要恢復 `97f4780`；不要以損壞 main 為開發基礎；不要重新設計或重寫。
- 先找回完整正式原始碼及資產，納入 GitHub 版本控制；保留正式網站不中斷。
- 核實 Supabase 資料庫及關聯；完成備份及測試環境後，才開始新功能修改。
- 無法取得完整原始碼時，先告知 Kwan 需在 Netlify 哪裡操作，不用舊版拼湊。
- 目前只做版本保存及核實；完成後等 Kwan 批准。

## 待補充／待確認

- Netlify Dashboard：部署紀錄、Production Deploy commit/branch、連接 repo、其他 sites（截圖）
- Supabase SQL 包 Q1–Q10 結果；備份／還原狀態；正式／測試分隔
- 《接管協議 V1.0》全文
- 正式版原始碼來源（手動上載或其他 repo）

> **更正註記（2026-12-21 批次 A 整理）**：上列「待補充／待確認」逐項現況——Netlify Production Deploy branch／commit：已確認（main@`5bd5bf6`，2026-12-08 20:11 HKT）；正式版原始碼來源：已確認（`fitwork-v2.netlify.app`）；Supabase SQL 包：已修訂至 V4.2，待 Kwan 最後批准並親自執行，結果**未確認**；備份／還原及正式／測試分隔：仍**未確認**（測試環境尚未建立，方案見 `STAGING_PLAN.md`）；《接管協議 V1.0》全文：仍未收到／是否需補待 Kwan 確認；Netlify Dashboard 其餘資料（Deploy ID、build 設定、env context、其他 sites）：仍待截圖核實。原文保留。

### 接管第一階段（2026-12-21）
- Kwan 確認核實結果，正式進入接管第一階段；唯一基準 fitwork-v2.netlify.app@5bd5bf6、Supabase ajnunehxtiofcphdyhqn。
- production-baseline 分支已建立指向 5bd5bf6，main 未改。
- 原始碼本地備份部分完成（40 檔，GitHub 429 限流停止，其餘保留於 GitHub 分支）；部署產物備份完整（production-rescue，SHA-256）。
- 新增 ENVIRONMENTS.md、DEPLOYMENT_PROCESS.md；靜態核實與備份/還原檢查完成（正式庫實際狀態待 SQL 包）。
- 報告：../接管第一階段逐項核實報告.md。等 Kwan 批准下一步。

## 第二階段進度（2026-12-21）

- Kwan 批准第二階段：正式環境安全核實及測試環境準備；優先問題為正式庫還原能力，未有答案前不加功能。
- SQL 核實包經 V2 → V3（Kwan 審核修訂）→ V4 最終執行版（`../Supabase正式庫唯讀核實SQL包-V4.md`）：完整權限核實（直接/PUBLIC/繼承/有效）、全函數 EXECUTE 含 PUBLIC 及預設標示、SECURITY DEFINER 獨立審核、定義遮蓋強制目視、Q11 以 Q1 清單為準及錯誤分類、備份三層次。等 Kwan 最後審批，Muse 不自行執行。
- 安全規則已寫入 AGENTS.md、MASTER_GUIDE.md 及本文件。
- 待辦：Kwan 執行 SQL 包及 Dashboard 備份核實；GitHub 限流解除後補齊原始碼本地備份；測試環境方案提案（獨立 Test Project、Netlify Preview 環境變數隔離、虛構資料）；《接管協議 V1.0》全文仍待 Kwan 提供。

> **更正註記（2026-12-21 批次 A 整理）**：上節 SQL 包版本其後已修訂至 V4.2（`../Supabase正式庫唯讀核實SQL包-V4.2.md`），待 Kwan 最後批准並執行；測試環境方案提案已於批次 E 完成（`STAGING_PLAN.md`，只提案、未建立）；其餘待辦不變。原文保留。

## 文件整理及 Staging 方案（2026-12-21 批次 A+E）

- 批次 A（A 類，本地文件 only）：`docs/` 每份文件文首加正式基準聲明；舊 BZIncome-Record 主體段落標示「歷史版本（已非正式基準）」並保留不刪除；`MASTER_GUIDE.md` 及本文件過時段落加更正註記（保留原文加註）；已確認／未確認分明；`CHANGELOG.md` 已記錄。
- 批次 E（批次 3 方案，只提案不建立）：新增 `STAGING_PLAN.md`，涵蓋獨立 Staging Project 建立步驟、隔離實證、虛構測試資料、測試用戶及權限、Netlify Preview env 隔離（及只讀保護不等於隔離的說明）、備份驗證及還原演練、所需設定、需 Kwan 批准事項、B 類十項執行方式。
- 本批未做：GitHub 存取／寫入、程式碼修改、正式 Supabase 連接、正式 SQL 執行、部署、Staging Project 建立、env 變更。
- 等 Kwan：V4.2 SQL 包最後批准及執行結果；`STAGING_PLAN.md` 批准事項（建 Project、費用／plan、帳戶及 env 設定等）逐項決定。
