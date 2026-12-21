# BZ 記錄器 — 測試（TESTING）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 建立：2026-12-21（自主開發計劃批次 1，A 類）
> 基準：`kwan0907/fitwork-v2.netlify.app` commit `5bd5bf6`
> 誠實聲明：本文件記錄測試現況與缺口。**未執行任何測試**；未讀內容不寫成已覆蓋；未通過不寫已通過。

## 1. 現有測試資產（已知）

| 資產 | 狀態 |
|---|---|
| `tests/` 23 個檔案 | 只知存在及數量；本地備份未保存、**未讀內容、未執行**，覆蓋範圍未知 |
| package.json test script | 存在（`node --test`，package.json 已讀）；實際指令細節以 repo 為準 |
| `database/product-fund-tests.sql` | 存在（database SQL 已讀範圍）；未執行 |
| `database/product-fund.sql` | 產品基金 schema/RLS/trigger 定義已讀 |
| GitHub workflow | 只有 keep-alive；**無 test workflow 證據**（CI 未跑測試） |
| E2E / 手機版自動測試 | 無證據存在 |

不可聲稱：tests 覆蓋邊啲模組、是否通過、是否與現行 5bd5bf6 行為一致——全部待本地備份補齊後逐檔登記及在隔離環境執行才可結論。

## 2. 測試缺口（盤點結論）

1. **無獨立測試環境**：無 Staging Supabase project；Netlify Preview 只讀防護（isReadOnlyPreview）不等於隔離測試環境，不能驗證寫入流程。
2. **B 類寫入流程無隔離驗證途徑**：客戶、交易、庫存、財務、基金、同步、RPC、跨表寫入、匯入匯出、權限登入，全部無法在不碰正式資料下測試。
3. **覆蓋未知**：23 個 test 檔未讀；views/stores 無測試證據；Functions/Edge Function 無測試證據。
4. **還原未演練**：備份三層次（有紀錄／有機制／已在測試 project 成功還原核對）均未實證完成。
5. **回歸基準缺失**：未有手機版逐 view 檢查清單、報表數字核對基準、歷史資料正確性基準。

## 3. B 類隔離測試十項檢查清單（總指令 V1.0）

每個 B 類批次（客戶、交易、產品、庫存、有效期批次、入貨轉移、財務、成本利潤、月報、產品基金、客戶同步、RPC、跨表寫入、匯入匯出、權限登入）交付前，必須在獨立測試環境逐項驗證並記錄結果：

- [ ] 1. 正常成功：主流程完成，資料正確寫入及讀回
- [ ] 2. 輸入錯誤：非法/缺失輸入被拒，錯誤訊息清楚，無部分寫入
- [ ] 3. 重複提交：連按/重送不重複入帳、不重複扣庫存（冪等）
- [ ] 4. 網絡中斷：中斷後狀態一致，重連後可恢復或明確失敗
- [ ] 5. 中途失敗：多步寫入中途失敗不留半成品（原子性/回滾）
- [ ] 6. 重新整理：刷新後資料與畫面一致，草稿行為正確
- [ ] 7. 同時操作：多裝置/多用戶並行無互相覆蓋，衝突有明確結果
- [ ] 8. 資料同步：Realtime/跨模組共用資料即時一致
- [ ] 9. 回滾及重新執行：失敗後可安全重跑，不重複、不遺漏
- [ ] 10. 歷史資料及報表正確性：修改/作廢後歷史月份報表、成本、利潤數字正確

每項記錄：測試日期、環境（staging ref）、步驟、預期、實際、通過/失敗。未執行寫「未執行」，不可寫已通過。

## 4. 測試環境前置條件（批次 3，需 Kwan 批准）

建立前必須齊備，缺一不可開始 B 類測試：

1. 獨立 Supabase Staging Project（新 ref、新 key），與正式 `ajnunehxtiofcphdyhqn` 完全分開——建立 project 及帳戶設定需 Kwan 批准（可能涉及 plan/費用）。
2. Schema 來源：V4.2 SQL 包核實後的正式結構（表、RLS、policies、RPC、triggers）在 staging 重建；schema 真源現時在正式庫（32 migration，repo 無 migrations 目錄），重建方式待 SQL 包結果決定。
3. 虛構測試資料：不複製真實客戶個人資料；建立測試用戶及權限（anon/authenticated/不同帳戶隔離）。
4. Netlify Preview/branch deploy 環境變數隔離：preview context 指向 staging ref/key，Functions 用假值 env；env 設定變更需 Kwan 批准。
5. 隔離實證方法：staging build 的 Supabase ref ≠ 正式 ref；測試寫入後正式庫記錄數不變；Auth/Storage/Functions 逐項對照 ENVIRONMENTS.md。
6. 還原演練（批次 4）：在 staging 還原備份並核對客戶/交易/庫存/帳目完整性；正式庫絕不作破壞性還原測試。

> 落地步驟、隔離實證清單、虛構資料方案及需 Kwan 批准事項：見 `STAGING_PLAN.md`（只提案，未建立）。

## 5. A 類工作測試要求

- UI/CSS/手機版/搜尋篩選/表格/排序等 A 類修改：獨立分支＋Netlify Deploy Preview 對照（手機版逐 view 檢查），附變更摘要；不合併 main（合併=正式部署，C 類需批准）。
- 文件類批次：與程式碼證據一致性核對、無秘密金鑰、正式站零改動。

## 6. 待補完

1. 本地備份補齊後逐檔登記 tests/ 23 檔：覆蓋模組、執行方式、在隔離環境首次執行結果。
2. 建立 CI test workflow 方案（屬 repo 設定變更，按分類申請）。
3. 逐 view 手機版/狀態（Loading/Error/Empty）檢查清單（批次 2）。
