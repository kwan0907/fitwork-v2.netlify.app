# BZ 記錄器 — 環境對照（ENVIRONMENTS）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

最後更新：2026-12-21。原則：測試環境**尚未建立**，不可假設存在或已隔離；隔離須實證。

## 正式版（已確認）

| 項目 | 內容 | 證據 |
|---|---|---|
| 網站 | https://dynamic-gumption-005003.netlify.app/ | Kwan 提供，實地唯讀核實 |
| 平台 | Netlify Production Deploy | Kwan Activity 資料 |
| Repo／分支／Commit | `kwan0907/fitwork-v2.netlify.app`、main、`5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65` | commit 時間 2026-12-08 20:11 HKT 與 deploy 吻合 |
| 保護分支 | `production-baseline` 指向 5bd5bf6（2026-12-21 建立，main 未改） | 主代理執行 |
| Supabase | project ref `ajnunehxtiofcphdyhqn`；publishable key 存在（不記內容）；無 service_role/sb_secret 字樣 | 原始碼靜態核實 |
| Netlify Functions | `monitor-customers`、`monitor-attendance`、`classes`；Edge Function `classes` | 原始碼 |
| 環境變數（只記名稱） | `BZ_TIMETABLE_USER`、`BZ_TIMETABLE_PASSWORD`、`BZ_MONITOR_ALLOWED_USER_IDS`；repo docs 指課表憑證只在 deploy-preview context 有值、production 為空（待 Dashboard 確認現況） | 原始碼＋repo docs |
| Build 設定 | `netlify.toml` 無 build command/publish dir，應在 Dashboard（待截圖） | 原始碼 |
| Deploy ID | 未知 | 待 Dashboard |

## 測試版（尚未建立）

現況：無獨立測試 Supabase project 證據；repo docs 明言「現無 Supabase 測試分支」「要測試寫入仍需隔離 staging 專案」。Deploy Preview 屬只讀防護（攔截寫入正式庫），**不等於測試環境**。

> 建立方案（批次 3，只提案、未建立，需 Kwan 批准）：見 `STAGING_PLAN.md`（隔離實證、虛構資料、Netlify env context、還原演練、B 類十項執行方式及批准清單）。

需建立項目：
1. 獨立 Supabase 測試 project（不同 ref、不同 key、測試 Auth 用戶、假資料）。
2. Schema 同步方式：由正式庫結構定義（migration/SQL 包核實後）重建，禁止複製正式業務資料入測試（或須匿名化並經批准）。
3. Netlify branch deploy／Deploy Preview 連測試 project：環境變數按 context 分隔，preview 禁止指向正式 ref。
4. 測試專用 Netlify Functions 環境變數（假值），課表憑證不得共用正式值。
5. 還原演練：在測試 project 驗證備份還原與 preview 部署。

隔離驗證方法（實證，不假設）：
- 測試 build 產物內 Supabase ref ≠ `ajnunehxtiofcphdyhqn`，且等於測試 ref。
- 測試寫入後查正式庫記錄數不變（SQL 包計數對照）。
- Auth 用戶、Storage bucket、Functions env 逐項對照清單簽核。
- 任何一項未驗證前，測試環境視為未隔離，禁止寫入測試。

## 未確認
- Netlify 其他 sites、branch deploy 設定、環境變數現值分佈（只查名稱）。
- Supabase 正式庫實際 RLS/policies/備份（待 SQL 包結果）。
