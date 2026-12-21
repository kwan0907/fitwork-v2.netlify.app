# BZ 記錄器 — 權限（PERMISSIONS）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 初版，2026-12-21。現行事實與建議方案分開記錄；建議待 Kwan 批准及《長期接管協議 V1.0》全文到達後落實。

## 現行授權（已確認，2026-12-21 整理時併入，取代下文舊分級）

- Kwan 已頒布《BZ 記錄器 — Muse 正式接管及自主開發總指令 V1.0》（2026-12-21）：Muse 為長期 AI 技術負責人、主力開發者及系統維護者。
- **A 類（完全自主）**：UI/UX、CSS、手機版、操作流程、搜尋篩選、表格顯示、排序、一般 Bug、Loading/Error/Empty States、效能、前端整理、不涉及正式資料的功能改善、文件及測試補充。
- **B 類（自主開發＋隔離測試）**：客戶、交易、產品、庫存、有效期批次、入貨轉移、財務、成本利潤、月報、產品基金、客戶同步、RPC、跨表寫入、匯入匯出、權限登入；必須先在獨立測試環境驗證十項（見 `TESTING.md`、`STAGING_PLAN.md`），不可用正式資料測試。
- **C 類（必須 Kwan 明確批准）**：正式 Migration、Schema 修改、RLS/GRANTS 變更、歷史資料批量修改、刪除正式資料、清空重建、Secrets／權限變更、正式部署、不可逆操作、影響營運的正式設定變更。
- 正式 Supabase 核實必須先獲 Kwan 批准，Muse 不自行執行正式資料庫查詢；不索取 Service Role Key、資料庫密碼或其他敏感憑證。
- 未確認：《長期接管協議 V1.0》全文仍未收到（運作依據現為總指令 V1.0 及 AGENTS.md 規則；協議全文是否仍需補，待 Kwan 確認）。

## 歷史版本（已非正式基準）— 以下原文保留，僅作歷史記錄

> 下文「嚴格唯讀」「不建立 branch／PR」及 L0–L4 建議分級為接管初期邊界，**已被上文總指令 V1.0 A/B/C 分級取代**（例如 `production-baseline` 分支已於 2026-12-21 經批准建立）。保留原文不刪除，以免遺失脈絡；不得以此推斷現行授權。

## 現行事實

- Muse 已獲 GitHub 授權（帳戶 `kwan0907`，全部 repositories），存取已實證（含 private repo）。
- 現階段工作邊界：**嚴格唯讀**——不修改程式碼、資料、資料表、部署；不建立 branch／PR／issue。
- 未持有、亦不要求任何 Supabase 憑證（service_role key、資料庫密碼等）。永不經聊天傳送秘密金鑰。
- 《長期接管協議 V1.0》全文尚未收到；現按 Kwan 對話明示邊界執行。

## 建議分級權限（待批准）

| 級別 | 範圍 | 審批 |
|---|---|---|
| L0 唯讀 | 讀 repo、文件、產出報告 | 已授權 |
| L1 提案 | 開 issue、寫規格、非正式分支開發與測試 | 免逐次審批，事後匯報 |
| L2 預覽 | 部署預覽環境（測試 Supabase project） | 免逐次審批，附預覽連結與變更摘要 |
| L3 正式發布 | 合併 main、部署正式、資料表結構變更 | Kwan 事前批准 |
| L4 敏感操作 | 刪除資料、改 RLS／Auth、輪換 key | Kwan 逐次明確批准 |

## 原則

- 正式資料與正式版本永不未經批准修改。
- 測試與正式 Supabase project 必須隔離；預覽環境禁止連正式 project。
- 所有正式變更附回滾方案；破壞性 migration 須先備份。
- 秘密金鑰不寫入 repo、文件或聊天；如需 server 端核實，另議安全唯讀方式。

## 修訂（2026-12-21）
接管第一階段經 Kwan 批准建立 `production-baseline` 分支（不改 main）。其餘限制不變：不改正式網站/資料、不跑正式 migration、不改 RLS、不正式部署、未經批准不刪/覆蓋歷史。批准閘門見 DEPLOYMENT_PROCESS.md。
