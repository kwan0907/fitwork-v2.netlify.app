# BZ 記錄器 — 部署（DEPLOYMENT）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 初版，2026-12-21。部署現況大部分**未確認**，本文件記錄證據與待確認事項。

## 現行正式版部署（已確認，2026-12-21 整理時併入）

- 平台：Netlify；正式站 https://dynamic-gumption-005003.netlify.app/ 。
- 來源：repo `kwan0907/fitwork-v2.netlify.app`，Production Deploy branch `main`、commit `5bd5bf6`（2026-12-08 20:11 HKT，上一版 `ba0a320`）；`production-baseline` 分支指向同一 commit（2026-12-21 經 Kwan 批准建立，main 未改）。
- 合併入 main = 觸發正式部署，屬 C 類，須 Kwan 事前批准；流程、批准閘門及 rollback 見 `DEPLOYMENT_PROCESS.md`；環境對照見 `ENVIRONMENTS.md`；測試環境方案（只提案）見 `STAGING_PLAN.md`。
- 未確認：build command／publish dir（`netlify.toml` 無此設定，應在 Dashboard，未記錄）；Deploy ID；env context 現值分佈（只記名稱）；branch protection 是否存在；favicon.ico 來源（部署產物有、public/ 無）。

## 歷史版本（已非正式基準）— 以下原文保留，僅作歷史記錄

> 以下內容描述舊單檔版／舊 repo，**已非正式基準**，與現行正式版（見文首基準聲明及下文「現行正式版」節）無直接關係。保留原文不刪除，以免遺失審核脈絡；閱讀時不得以此推斷現行系統行為。

> 注意：下文「已確認事實」是 2026-12-21 初版審核時對**舊 repo** 的確認，現已非正式部署依據；「未確認（待 Kwan 提供）」清單中正式網址、平台、版本等項目其後已確認，見上文及文末修訂節。

## 已確認事實

- Repo `kwan0907/BZIncome-Record` 為 public，main 分支，13 個 commit（2026-04-16 至 04-17），無分支／PR／CI 紀錄。
- Repo 內無部署設定檔：無 `netlify.toml`、`vercel.json`、`_headers`、`.github/`、`CNAME`。
- README 只有標題一行，無部署說明。
- 程式碼內無 canonical URL、無部署平台字眼。
- HEAD（`cc96c9c`）為損壞版本；歷史完整版為 `97f4780`。

## 未確認（待 Kwan 提供）

- [ ] 正式網址
- [ ] 部署平台（GitHub Pages／Netlify／Vercel／其他）
- [ ] 部署方式（push main 自動部署／手動上載）
- [ ] 正式環境運行版本是否等於 HEAD
- [ ] 測試／預覽環境是否存在
- [ ] Supabase 正式／測試 project 分隔
- [ ] 備份與回滾現況

## 建議部署流程（待批准，未實施）

1. `main` 保護分支，變更經 PR 合併。
2. PR 自動部署預覽，連接測試 Supabase project（與正式隔離）。
3. 正式發布須 Kwan 事前批准，附變更摘要、風險、回滾步驟；版本打 tag。
4. 回滾：revert commit 或重新部署上一 tag；資料靠 Supabase 備份／PITR（先確認是否啟用）。
5. 第一優先決策：回復歷史完整版，或完成 HEAD 重新設計版——先確認正式環境現況，避免覆寫仍在運作的版本。

## 修訂（2026-12-21）
正式部署已確認：Netlify，repo `kwan0907/fitwork-v2.netlify.app` main@`5bd5bf6`，2026-12-08 20:11 HKT，https://dynamic-gumption-005003.netlify.app/；`production-baseline` 分支指向同一 commit。build command/publish dir 應在 Dashboard（netlify.toml 無此設定），Deploy ID 未知。流程見 DEPLOYMENT_PROCESS.md，環境見 ENVIRONMENTS.md。
