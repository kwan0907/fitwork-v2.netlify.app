# BZ 記錄器 — 安全部署流程（DEPLOYMENT_PROCESS）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

最後更新：2026-12-21。只定流程，未改任何 Netlify/Supabase 設定；正式部署須 Kwan 批准。

## 分支策略
- `production-baseline`：保護基準，指向正式 commit `5bd5bf6`，禁止直接提交、禁止 force push、禁止刪除；每次正式發布後更新指向新正式 commit 並記錄。
- `main`：正式部署來源（Netlify Production Deploy 連 main）。合併入 main = 觸發正式部署，屬 L3 正式發布，須 Kwan 事前批准。
- 開發分支：由 `production-baseline` 或最新 main 開 `feature/*`、`fix/*`；經 PR 合併，禁止直接 push main。
- 回退分支：`rollback/*` 由 main 開出，以 revert 或還原至 baseline/tag 方式提交 PR，保留歷史，不 force push（沿用 repo `docs/BZ_ROLLBACK_20261118.md` 做法）。

## 環境與預覽
- PR／開發分支用 Netlify Deploy Preview 或 branch deploy；預覽必須連**測試** Supabase project（建立後），或維持現行只讀防護；禁止預覽寫入正式庫。
- 環境變數按 Netlify context（production / deploy-preview / branch-deploy）分隔；變更只記錄名稱與 context，不記錄值；課表憑證等 Secret 變更須批准。
- Supabase schema 變更：先在測試 project 執行 migration 並驗證，正式 migration 須批准、附備份還原點與回退 SQL；禁止直接改正式 RLS 未經批准。

> 測試環境現況（已確認）：獨立 Staging Supabase Project **尚未建立**；建立方案只提案、未建立，見 `STAGING_PLAN.md`。在隔離實證完成前，Preview 只讀防護不等於隔離，禁止以 Preview 驗證寫入流程。

## 部署前檢查清單
- [ ] 變更摘要、影響範圍、風險、回退步驟已書面列明
- [ ] 測試通過（`npm test`，tests/）並在測試環境驗證寫入流程
- [ ] 正式庫最新還原點已確認（Dashboard），帳戶 JSON 匯出已保存（如適用）
- [ ] 無秘密金鑰入 repo/文件；env 名稱清單已更新
- [ ] Kwan 批准（正式部署閘門）

## 批准閘門
| 操作 | 批准 |
|---|---|
| 唯讀核實、文件、開發分支、預覽部署（測試庫） | 免逐次，事後匯報 |
| 合併 main／正式部署、正式 migration | Kwan 事前批准 |
| 改 RLS/Auth、刪資料、輪換 key、改正式 env Secret | Kwan 逐次明確批准 |

## Rollback 程序
1. 前端問題：Netlify Dashboard 將上一 Production Deploy 重新發布（deploy rollback），或開 `rollback/*` PR revert 至上一正式 commit 後合併部署；兩者擇一並記錄 Deploy ID/commit。
2. 資料問題：停止寫入來源後，按 Supabase 備份/PITR 還原點評估；還原屬敏感操作，須 Kwan 逐次批准；部署回退不會倒轉期間業務資料，須逐項對帳。
3. 回退後核對：網站標題/登入、客戶與交易記錄數（唯讀查詢）、Functions 狀態；更新 MASTER_GUIDE/BZ_HANDOVER 記錄。
