# BZ 記錄器 — 資料模型（DATA_MODEL）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 初版，2026-12-21。欄位由歷史完整版（commit `97f4780`）client code **推斷**；實際 schema／型別／約束／RLS 必須 server 端核實，現時全部列為未確認。
> 不記錄任何 key 內容。嵌入 key 類型：anon JWT（role 已核實）。

## 現行正式版資料模型（靜態核實，2026-12-21 整理時併入）

已確認（前端／build／原始碼證據）：
- 正式 Supabase project `ajnunehxtiofcphdyhqn`；前端／build 確認 10 表：`clients`、`transactions`、`stock`、`products`、`promotions`、`movement_package_settings`、`bz_product_fund_entries`、`bz_product_fund_settings`、`herbalife_stats`、`herbalife_images`；RPC `adjust_stock`（定義不在 repo）。
- 歸屬欄位（accountBackupData.js 實證）：`clients`／`transactions`／`stock`／`bz_product_fund_*` 為 `user_id`；`promotions`／`movement_package_settings` 為 `owner_email`；`products`／`herbalife_stats`／`herbalife_images` 無歸屬欄位（共用目錄／內容，判讀 RLS 時須特別核對）。
- 產品基金 2 表有完整 repo SQL：RLS 啟用、authenticated 限本人（`auth.uid()=user_id`）select／insert／update、無 delete grant、trigger `bz_validate_product_fund_entry`（security invoker）、作廢保留原文。

未確認（待 V4.2 SQL 包由 Kwan 執行後結論）：
- 帳戶備份來源另列 5 表 `inventory`、`finances`、`trials`、`monthly_metrics`、`monthly_analytics`（共 15 表來源）實際存在與否、用途及與 `stock` 等表關係。
- 其餘表 RLS 是否啟用、policies、GRANTS（含 PUBLIC／角色繼承／有效權限）、外鍵、唯一約束、索引、triggers。
- `adjust_stock` 定義、SECURITY DEFINER 與否、原子性／負庫存防護／冪等性（定義交付前須遮蓋並經 Kwan 目視檢查）。
- Schema 真源在正式庫（32 migration 記錄，repo 無 migrations 目錄）；Auth 設定、Storage、備份／PITR 狀態。

## 歷史版本（已非正式基準）— 以下原文保留，僅作歷史記錄

> 以下內容描述舊單檔版／舊 repo，**已非正式基準**，與現行正式版（見文首基準聲明及下文「現行正式版」節）無直接關係。保留原文不刪除，以免遺失審核脈絡；閱讀時不得以此推斷現行系統行為。

## Supabase Project

- Ref：`ywsvurcdilrzguxmkmws`
- 正式／測試分隔：**未確認**（程式碼只有單一 URL）

## 資料表（推斷）

### customers
`id, user_id, name, phone, branch, source, referral_by, referral_by_id, discount_tier, marathon, marathon_active`
- `referral_by_id` 自我參照（轉介紹代數鏈）；`discount_tier` 為 0–5 索引，對應前端 `DISCOUNT_TIERS`。

### exercise_sales
`id, user_id, customer_id, customer_name, type, amount, shop_cost, product_cost, ref_cost, profit, is_ref, is_new, date, branch, person, expiry_date`
- `type`：trial／10pt／35pt；`customer_name` 為反正規化快照。

### product_sales
`id, user_id, customer_id, customer_name, items, total_amount, total_cost, profit, date, branch, person`
- `items` 為 JSON 陣列：`{pid, name, qty, price, subtotal, cost}`。

### incomes / expenses
`id, user_id, category, description, amount, date, person`

### inventory
`id, user_id, branch, product_id, qty`
- `product_id` 對應前端硬編碼 `PRODUCTS.id`，無資料庫產品表。

### user_settings
`user_id, name, income_categories, expense_categories`
- 類別為陣列欄位；不存在時前端自動建立一列。

## RPC（server 端函數）

- `delete_user_account`：刪除帳號時呼叫。定義、SECURITY DEFINER 與否、刪除範圍：**未確認**（不在 repo）。

## 關聯（推斷）

- 全部業務表以 `user_id` 歸屬 Supabase Auth 用戶。
- `exercise_sales.customer_id`、`product_sales.customer_id` → `customers.id`。
- `customers.referral_by_id` → `customers.id`。

## 待 server 端核實清單

- [ ] 每表 RLS 是否啟用及 policy 內容（最高優先）
- [ ] 外鍵、唯一約束（尤其 inventory: user_id+branch+product_id）、欄位型別／預設值／索引
- [ ] `delete_user_account` 定義與授權
- [ ] 觸發器、Edge Functions、Storage buckets、Realtime 設定
- [ ] Auth 設定（公開註冊、電郵確認、密碼政策）
- [ ] 備份／PITR 是否啟用
- [ ] 正式／測試 project 分隔

## 修訂（2026-12-21，正式版靜態核實）
正式 Supabase `ajnunehxtiofcphdyhqn`。前端/build 確認 10 表：clients、transactions、stock、products、promotions、movement_package_settings、bz_product_fund_entries、bz_product_fund_settings、herbalife_stats、herbalife_images；帳戶備份來源另列 inventory、finances、trials、monthly_metrics、monthly_analytics（共 15 表來源，實際存在與否待 SQL 包）。RPC `adjust_stock`（定義不在 repo，待核實）。產品基金 2 表有完整 SQL：RLS 啟用、authenticated 限本人（auth.uid()=user_id）select/insert/update、無 delete grant、trigger `bz_validate_product_fund_entry`（security invoker）。其餘表 RLS/policies/約束：原始碼無定義，正式庫實際狀態未確認，待 SQL 包 Q1–Q10。
