# BZ 記錄器 — 資料同步流程（SYNC_FLOWS）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 初版，2026-12-21。建基於歷史完整版（commit `97f4780`）；HEAD 版無任何資料讀寫。

## 現行正式版（已確認／未確認）

- 本文件主體描述歷史單檔版同步方式，**不適用於現行正式版**。現行正式版資料流程（讀寫路徑、模組共用、同步、刪除／作廢、報表、交易／成本／利潤）見 `DATA_FLOW.md`，該文件已確認與未確認分明標示。
- 已確認：正式版有 Supabase Realtime 綁定（部署產物分析）、account-scoped client／checkout drafts、帳戶備份匯出分頁＋筆數校验。
- 未確認：Realtime 訂閱範圍與衝突策略、多裝置並行行為、一般查詢分頁／error 處理、跨表寫入是否原子（views／stores 未讀，待原始碼補完及隔離測試，見 `KNOWN_ISSUES.md` KI-06、KI-09）。

## 歷史版本（已非正式基準）— 以下原文保留，僅作歷史記錄

> 以下內容描述舊單檔版／舊 repo，**已非正式基準**，與現行正式版（見文首基準聲明及下文「現行正式版」節）無直接關係。保留原文不刪除，以免遺失審核脈絡；閱讀時不得以此推斷現行系統行為。

## 載入

1. `onAuthStateChange` 取得 session → 設定 `currentUser`／`userId`。
2. `loadAll()` 以 `Promise.all` 並行查詢 7 張表：`select('*').eq('user_id', userId)`（部分按 date 降序、customers 按 name）。
3. 結果存入記憶體 `D`；`user_settings` 不存在時自動 insert 一列並用預設類別。
4. 之後所有畫面以 `D` 渲染；無 realtime 訂閱、無定期刷新、無重新查詢。
5. 已知限制：無分頁，超過 PostgREST 預設列上限會靜默截斷；查詢 error 不檢查，失敗以空資料繼續。

## 寫入（即時直寫＋本地同步）

- 新增：`insert(...).select().single()` → 取回列 unshift/push 入 `D` → 重渲染。
- 修改：`update(data).eq('id', id)` → `Object.assign` 本地物件 → 重渲染。
- 刪除：`delete().eq('id', id)` → 本地 filter → 重渲染。
- 多處不檢查 error 即顯示成功（已知缺陷，見審核報告 E-07）。

## 跨表副作用（前端編排，非資料庫交易）

| 操作 | 副作用 |
|---|---|
| 新增運動銷售 | 自動 insert `incomes`（類別「運動課堂」，金額=營業額） |
| 新增產品零售 | 自動 insert `incomes`（類別「產品零售」）；逐項扣減 `inventory.qty` |
| 刪除銷售 | **不**沖銷收入、**不**回補庫存（已知缺陷 E-08） |
| 批量入貨 | `upsertInv`：有列則 update qty，無列則 insert |
| 類別增刪 | 整個陣列 update 回 `user_settings` |

風險：多步寫入非原子，中途失敗或重試會造成重複入帳／帳目不一致；無冪等鍵。

## 衝突與離線

- 無離線佇列、無快取副本、無樂觀鎖／版本欄位。
- 多裝置並行：最後寫入者勝；庫存以本地副本計算覆寫，會互相覆蓋。
- 其他寫入者（其他 app／自動化）：**未確認**。
