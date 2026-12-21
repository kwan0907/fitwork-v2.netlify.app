# BZ 記錄器 — Staging 測試環境方案（STAGING_PLAN，批次 3）

> **正式基準聲明（2026-12-21 批次 A 文件整理統一加入）**
> 唯一正式基準：repo `kwan0907/fitwork-v2.netlify.app`、分支 `production-baseline` @ commit `5bd5bf6`（完整 `5bd5bf6f7c7402b83ec60b242acfa7554e3a9f65`）、Netlify 正式站 https://dynamic-gumption-005003.netlify.app/ 、Supabase project `ajnunehxtiofcphdyhqn`。
> 舊 repo `kwan0907/BZIncome-Record`、舊 commit `97f4780`／`cc96c9c`、舊 Supabase ref `ywsvurcdilrzguxmkmws` 均為**歷史版本（已非正式基準）**：本文件內相關段落保留僅作歷史記錄，不得作為開發、部署或核實依據。
> 已確認與未確認分明標示：正式庫實際狀態（RLS／policies／GRANTS／函數定義／備份／PITR）**未確認**，待 V4.2 SQL 包由 Kwan 親自執行並貼回結果後才可結論；未確認事項不得當作已核實事實。

> 建立：2026-12-21（批次 E，A 類文件工作；內容屬自主開發計劃批次 3 方案）
> **狀態：只提案，未建立。** 本文件不構成建立授權；未建立任何 Supabase Project、未改任何 Netlify env、未連接正式 Supabase、未執行任何 SQL、未部署。建立及各項設定須 Kwan 逐項批准（見第 10 節）。
> 相關文件：`ENVIRONMENTS.md`（環境對照）、`TESTING.md`（B 類十項）、`DEPLOYMENT_PROCESS.md`（批准閘門）、`KNOWN_ISSUES.md`（KI-02、KI-03）、`DATA_MODEL.md`／`DATA_FLOW.md`（表及流程，含未確認項）。

## 1. 目的及成功標準

目的：建立與正式環境完全隔離的測試環境，令 B 類工作（客戶、交易、產品、庫存、有效期批次、入貨轉移、財務、成本利潤、月報、產品基金、客戶同步、RPC、跨表寫入、匯入匯出、權限登入）可以在**不碰正式資料**下完整驗證，並可安全做備份還原演練（批次 4）。

成功標準（全部達成才可開始 B 類寫入測試，缺一不可）：

1. 獨立 Supabase Staging Project 存在，ref ≠ 正式 `ajnunehxtiofcphdyhqn`，Auth／資料庫／Storage（若用）／Realtime 均屬該 project。
2. Staging schema 與正式結構對照一致（表、欄位、約束、RLS、policies、GRANTS、RPC、triggers），差異逐項有書面記錄及理由。
3. Netlify Preview／branch deploy 只連 staging，build 產物及實際網絡請求均實證指向 staging ref（第 4 節隔離實證全過）。
4. 測試資料全屬虛構（第 5 節），測試用戶及權限齊備（第 6 節），可重置重跑。
5. 還原演練在 staging 完成一次並核對完整性（第 8 節），或至少排定並在 B 類涉及資料結構的批次前完成。

未達成以上任何一項前：測試環境視為**未隔離**，禁止寫入測試，B 類批次不得以「已隔離測試」交付。

## 2. 現況及前置條件（已確認／未確認）

已確認：
- 無獨立測試 Supabase project；Deploy Preview 只有只讀防護（`isReadOnlyPreview`）及 demo 模式，**不等於測試環境**（`ENVIRONMENTS.md`）。
- 正式版前端確認 10 表＋帳戶備份來源另列 5 表（共 15 表來源）；產品基金 2 表有完整 repo SQL（RLS／policy／trigger）；RPC `adjust_stock` 定義不在 repo；schema 真源在正式庫（32 migration 記錄，repo 無 migrations 目錄）。
- Netlify Functions env 名稱（只記名稱）：`BZ_TIMETABLE_USER`、`BZ_TIMETABLE_PASSWORD`、`BZ_MONITOR_ALLOWED_USER_IDS`；repo docs 指課表憑證只在 deploy-preview context 有值、production 為空（**待 Dashboard 確認現況**）。
- 本地原始碼備份只保存 40 檔；`src/supabase.js` 未在本地備份內，其內容（ref／publishable key／`isReadOnlyPreview` 存在）只知結構層面。

未確認（影響本方案落地方式，必須先核實，不可假設）：
- **`src/supabase.js` 是否以環境變數決定 Supabase URL／key**：本地已讀檔案中未見 `VITE_SUPABASE_*` 一類 env 名稱（只見 `import.meta.env.DEV` 及 Functions 的 `BZ_*` env）。若 URL／key 為硬編碼，**只改 Netlify env 並不能令 Preview 改連 staging**，須先在開發分支改為 env 驅動並加防呆（見 7.2），該改動合併 main 前屬 C 類正式部署閘門。落地第一步須先讀 `src/supabase.js` 全文核實（由 `production-baseline` 取得，屬唯讀）。
- 正式庫實際表清單（10 vs 15）、RLS／policies／GRANTS、函數定義、Auth 設定、Storage buckets、備份／PITR／plan：待 V4.2 SQL 包結果及 Dashboard 資料。
- Netlify build command／publish dir、Deploy ID、env context 現值分佈、branch deploy 設定：待 Dashboard 截圖核實。

前置次序建議（誠實原則）：
1. 先完成 V4.2 SQL 包核實（Kwan 執行），取得正式結構真相，staging schema 才有重建依據。
2. 若 Kwan 希望先行建立空 project 佔位，可先建 project 及做隔離實證框架，但 schema／RLS／RPC 未對照前，staging **只可作連通性測試，不可作 B 類驗收依據**，文件及報告必須如此標示，不可寫成已具備完整測試環境。

## 3. 獨立 Supabase Staging Project 建立步驟（提案，待批准後執行）

分工原則：帳戶層面操作（建 project、plan／費用、邀請成員、取得 key）由 Kwan 在 Supabase Dashboard 親自完成；Muse 不索取、不接收、不記錄 Service Role Key、資料庫密碼或其他敏感憑證。publishable／anon key 只記錄「存在與類型」，不寫入文件或聊天全文；如需 Muse 在 staging 執行結構 SQL，方式須另行議定安全途徑並經 Kwan 批准（例如 Kwan 在 Dashboard SQL Editor 貼上經審核的 SQL 執行，或受限的 staging 專用存取），正式庫永遠不以此方式操作。

建議步驟（批准後）：
1. **建 Project**：在與正式 project 相同的 Supabase 組織（或 Kwan 指定組織）新建 project，名稱建議含 `bz-staging` 字樣以防混淆；region 建議與正式相同或就近（正式 region 未確認，建前由 Kwan 在 Dashboard 對照）；資料庫密碼由 Kwan 設定及保管，不經聊天傳送。
2. **記錄身份**：記錄 staging ref（新 ref，≠ `ajnunehxtiofcphdyhqn`）、建立日期、plan、region 入 `ENVIRONMENTS.md`；key 只記類型（publishable／anon）及存放位置（Netlify env context 名稱），不記內容。
3. **Auth 設定**：按正式 Auth 設定對照（電郵密碼＋OTP；公開註冊、電郵確認、密碼政策、redirect URL 指向 Preview 網域）——正式設定未確認，須待核實後對照，不可憑猜測設定後聲稱一致。測試期間建議關閉公開註冊或限制註冊電郵網域，避免外人註冊入 staging（是否關閉由 Kwan 決定，記錄差異）。
4. **Schema 重建**：以 V4.2 核實結果為準，在 staging 依序建立：表及欄位、型別／預設值、外鍵／唯一約束／索引、RLS 啟用及 policies、GRANTS（含 PUBLIC／角色繼承判讀）、RPC `adjust_stock`（定義經遮蓋目視檢查後重建）、triggers（包括產品基金 `bz_validate_product_fund_entry`）、Realtime publication（若正式有啟用）、Storage buckets 及 policies（若正式有使用，未確認前不假設）。每步 SQL 先經審核、只在 staging 執行、執行結果記錄；**禁止**將正式業務資料複製入 staging（見第 5 節）。
   - 產品基金 2 表可直接以 repo `database/product-fund.sql` 為起點，但須與 V4.2 核實到的正式定義對照，差異以正式為準並記錄。
   - 10 vs 15 表未定案前，5 張僅見備份來源的表（`inventory`、`finances`、`trials`、`monthly_metrics`、`monthly_analytics`）是否建立，待 SQL 包 Q1／Q11 結果決定，不預先猜測建立或省略。
5. **種子資料及測試用戶**：按第 5、6 節建立虛構資料及測試用戶。
6. **連接 Preview**：按第 7 節設定 Netlify env context，指向 staging。
7. **隔離實證**：按第 4 節逐項驗證並簽核；全過後更新 `ENVIRONMENTS.md` 及 `KNOWN_ISSUES.md` KI-03 狀態。
8. **還原演練**：按第 8 節在 staging 完成一次（批次 4）。

費用提示（未確認）：新 project 是否涉及 plan 升級或額外費用，取決於現行 Supabase plan 及 project 數量上限，**未核實**；建立前由 Kwan 在 Dashboard 確認 plan 及費用影響，Muse 不作費用承諾。

## 4. 與 Production 隔離實證方法

原則：隔離須實證，不可假設；任何一項未驗證，視為未隔離。實證分四層，逐項記錄日期、執行者、證據及結果：

### 4.1 身份層（ref 及連接字串核對）
- [ ] Staging ref ≠ `ajnunehxtiofcphdyhqn`，兩 ref 並列記錄於 `ENVIRONMENTS.md`；Dashboard 截圖或 project 設定頁核對名稱／ref 對應無誤。
- [ ] 連接字串核對：只核對 host／ref 部分（例如 `https://<ref>.supabase.co` 的 `<ref>` 及資料庫 host 中的 project 標識），**不記錄、不傳送密碼或 key 全文**；核對結果只寫「host ref = staging ref，≠ 正式 ref」。
- [ ] Netlify env context 對照表：production context 指向正式 ref、deploy-preview／branch-deploy context 指向 staging ref；逐個 env 名稱記錄所在 context（只記名稱及指向的 ref，不記值）。

### 4.2 Build 產物層
- [ ] 下載或檢視 Preview build 產物，搜尋 Supabase ref 字串：只應出現 staging ref，**不得出現 `ajnunehxtiofcphdyhqn`**；搜尋結果記錄（出現次數／位置）。
- [ ] 同法抽查正式站 build 產物只含正式 ref（唯讀，與 production-rescue 備份對照即可，不需重新部署）。
- [ ] 若 `supabase.js` 為硬編碼（見 2 節未確認項），此層在 env 驅動改造完成前必然不合格，必須如實記錄，不可以只讀防護代替。

### 4.3 運行層（實際請求及寫入哨兵）
- [ ] 開啟 Preview，瀏覽器網絡請求 host 全部為 staging ref（Auth、PostgREST、Realtime websocket 逐項檢查），無任何請求指向正式 ref；Functions 請求所連 Supabase 同樣核對。
- [ ] 哨兵寫入：在 staging 以測試用戶新增一筆可識別的虛構記錄（例如客戶名含 `TEST_SENTINEL_<日期>`），確認 staging 查詢可見；同時由 Kwan 以唯讀方式核對正式庫對應表記錄數（或搜尋哨兵字串）**無變化／不存在**，結果記錄。正式庫核對只做唯讀計數，Muse 不自行查詢正式庫。
- [ ] Auth 隔離：staging 測試用戶不能登入正式站；正式帳戶不能登入 staging（各試一次，記錄失敗結果）。注意：此項只用測試帳戶及 Kwan 本人帳戶自願嘗試，不索取他人憑證。
- [ ] Storage（若使用）：bucket 清單 staging 與正式分開核對；staging 上載測試檔後正式 bucket 無該檔（唯讀核對）。
- [ ] Functions env：Preview context 的 `BZ_TIMETABLE_*`、`BZ_MONITOR_ALLOWED_USER_IDS` 為假值／測試值，與 production 值不同（只核對「是否已設定及是否為測試值」由 Kwan 確認，不記錄值）。

### 4.4 結構層（唯讀核實查詢清單，staging 執行）
以下查詢只在 **staging** 執行（經 Kwan 批准的途徑），結果與 V4.2 正式核實結果對照；正式庫對照數據只來自 Kwan 執行 V4.2 的貼回結果，Muse 不自行查正式庫：
- [ ] 表清單：public schema 全部表及 view（名稱、RLS 是否啟用 `relrowsecurity`／`relforcerowsecurity`）。
- [ ] 欄位清單：每表欄位名、型別、nullable、預設值存在與否（不輸出敏感預設內容）。
- [ ] 約束及索引：主鍵、外鍵（逐欄配對）、唯一約束、check 約束、索引清單。
- [ ] Policies：每表 policy 名、cmd、roles、qual／with_check 摘要。
- [ ] GRANTS 及有效權限：表／sequence／schema 層授權，含 PUBLIC、角色繼承及 `has_table_privilege` 等有效權限判讀（沿用 V4.2 原則，不只看 `role_table_grants`）。
- [ ] 函數清單：全部函數、SECURITY DEFINER 與否、owner、search_path 設定、EXECUTE 授權（含 PUBLIC）；定義內容交付前遮蓋並經 Kwan 目視檢查（沿用正式庫同一規則，staging 亦然，以防誤貼正式定義）。
- [ ] Triggers 清單：表、時機、函數。
- [ ] Realtime publication 包含的表；Storage buckets 及 policies（若有）。
- [ ] 行數快照：每表記錄數（staging 種子資料基準，供重置及還原核對）。
- [ ] Auth 用戶數及測試用戶清單（只記電郵假名及角色，不記密碼）。

簽核：四層全過後，在 `ENVIRONMENTS.md` 記錄「staging 隔離已實證」及日期；其後每次 env／schema／連接方式變更，須重跑受影響層次的實證。

## 5. 虛構測試資料方案（不複製真實客戶資料）

原則：
- **絕不複製真實客戶個人資料入 staging**：不複製姓名、電話、電郵、交易明細等真實記錄；不以「匿名化正式資料」為預設方案（如日後確需，須另行申請批准並說明匿名化方法，屬 C 類審慎處理）。
- 全部資料虛構且可識別：名稱加 `TEST_` 前綴、電話用明顯假號碼格式、電郵用測試專用網域或 `example` 類假電郵（須配合 Auth 設定，避免寄往真實信箱）。
- 可重置：種子資料有固定清單及筆數基準；重置程序（清空 staging 業務表後重新種子）只在 staging 執行，執行前再次核對 ref，重置腳本／SQL 須有 ref 防呆檢查（例如先查詢並人工確認 project 身份才繼續），禁止對正式庫執行。
- 時間相對化：到期日、交易日期以「執行當日 ± N 日」生成，避免種子資料隨時間失效；跨月報表測試另備固定歷史月份資料。

建議種子內容（按表，實際欄位待 schema 核實後定稿）：
- 產品目錄（`products`，共用表）：少量虛構產品，涵蓋不同類別、價格／成本組合、停用／缺貨狀態（如有此欄位）。
- 客戶（`clients`）：至少兩名測試用戶各自擁有的客戶（驗證帳戶隔離）、同名客戶、缺電話／缺電郵、轉介紹關係（如正式有此欄位）、已到期／即將到期套票客戶。
- 交易（`transactions`）：正常零售、運動套票、折扣、作廢／更正前後、跨月交易（歷史報表核對）、大額／零元／負數邊界（應被拒或正確處理，視業務規則）。
- 庫存（`stock` 及有效期批次）：充足、低庫存、零庫存、已過期／即將到期批次、入貨轉移前後狀態；`adjust_stock` 扣減至零及超扣情境。
- 推廣／套票設定（`promotions`、`movement_package_settings`，`owner_email` 歸屬）：兩名測試用戶各自設定，驗證以電郵歸屬的隔離行為。
- 產品基金（`bz_product_fund_entries`／`settings`）：正常提撥、作廢保留原文、trigger 應拒絕的非法紀錄。
- 內容表（`herbalife_stats`、`herbalife_images`，無歸屬）：少量虛構內容，驗證共用表讀寫權限邊界。
- 備份來源 5 表（`inventory` 等）：待確認存在及用途後才設計種子，不預先假設。
- 匯入匯出樣本：虛構 CSV／Excel 樣本檔（正常、欄位錯誤、重複資料、空檔），存放位置及命名在落地時定，不含真實資料。

種子建立方式（落地時選定，經批准後執行）：經 app 介面以測試用戶逐筆建立（最接近真實路徑，但慢）、或經審核 SQL／腳本批次寫入 staging（快，但須確保不繞過 RLS 驗證目的——權限測試仍須經 app 路徑）。建議兩者並用：基礎種子用腳本、權限及流程驗證用 app。

## 6. 測試用戶及權限

建議測試帳戶（電郵全屬假名，密碼由 Kwan 設定保管，不寫入文件／聊天；Muse 如需登入 staging 測試，登入方式經安全途徑另議，不經聊天傳密碼）：

| 帳戶 | 用途 |
|---|---|
| 測試用戶 A | 主測試帳戶：擁有自己的客戶／交易／庫存／基金資料 |
| 測試用戶 B | 隔離對照：驗證 A 不能讀寫 B 的資料（RLS 核心驗證），反之亦然 |
| 測試用戶 C（可選） | `owner_email` 歸屬表專用／新註冊空帳戶狀態（Empty State、首次登入） |
| 未登入（anon） | 驗證未登入不能讀寫業務表、公開註冊邊界 |

權限驗證重點：
- authenticated 限本人（`user_id` 表）、`owner_email` 表以電郵判讀、無歸屬共用表（`products`、`herbalife_*`）的讀寫邊界，逐表以 A／B／anon 三方實測並記錄（對照 V4.2 policies 結果，差異即風險記錄）。
- 產品基金無 delete grant、作廢保留、trigger 校验實測。
- `adjust_stock` EXECUTE 授權：anon／authenticated／PUBLIC 邊界實測。
- Functions：`BZ_MONITOR_ALLOWED_USER_IDS` 只含測試用戶 ID（假值配置）；非名單用戶呼叫 monitor Functions 應被拒。
- Service Role Key 永不放入前端、Preview env 或文件；staging 亦然。若還原／種子需高權限操作，由 Kwan 在 Dashboard 執行經審核 SQL，不交出 key。

## 7. Netlify Preview 環境變數隔離

### 7.1 Context 分流（提案）
Netlify 環境變數按 context 分隔，建議對照（名稱待 `supabase.js` 核實後定稿；以下為原則，不是現況宣稱）：

| Context | Supabase 指向 | Functions env | 用途 |
|---|---|---|---|
| production | 正式 `ajnunehxtiofcphdyhqn` | 正式值（現況待確認） | 正式站，變更屬 C 類 |
| deploy-preview | staging ref | 假值／測試值 | PR Preview，B 類測試主場 |
| branch-deploy | staging ref | 假值／測試值 | 開發分支部署 |

- 每個 env 變數記錄：名稱、所在 context、指向 ref（Supabase 類）或「正式值／測試值」標示（Secret 類），不記錄值本身；清單維護於 `ENVIRONMENTS.md`。
- Preview／branch deploy 的 env 變更屬帳戶設定變更，須 Kwan 批准後由 Kwan 或經批准途徑在 Dashboard 設定；production context 任何變更屬 C 類，逐次批准。
- 課表憑證（`BZ_TIMETABLE_USER`／`BZ_TIMETABLE_PASSWORD`）：Preview 只可用假值或專用測試帳戶值，**不得共用正式值**；現況 repo docs 指 production 為空、deploy-preview 有值，落地前須 Dashboard 核實並記錄，避免誤以為已隔離。

### 7.2 前端連接方式改造（視乎核實結果）
- 若 `supabase.js` 已讀 env：只需按 7.1 設定 context 值並做第 4 節實證。
- 若為硬編碼正式 ref／key：須在開發分支改造為 env 驅動（例如 `VITE_SUPABASE_URL`／`VITE_SUPABASE_PUBLISHABLE_KEY`，實際命名落地時定），並加防呆：Preview／branch 環境若偵測到正式 ref 或缺 env，**fail-closed**（顯示明確錯誤並停止連接），不得靜默回退正式庫；production 缺 env 時行為亦須明確定義，避免正式站故障。改造屬程式變更：開發分支＋Preview 驗證可自主推進（A/B 類視影響），**合併 main＝正式部署，屬 C 類須批准**，合併前須在 production context 預先備妥正確 env 並附回退方案。
- 只讀防護（`isReadOnlyPreview`）在 staging 連通後應如何處理（保留作第二道防線、或只在指向正式時啟用），落地時設計並記錄；不得在未隔離實證前移除只讀防護。

### 7.3 Preview 只讀保護不等於隔離（重要說明）
現行 Preview 只讀防護是**前端攔截**：它嘗試阻止 Preview 介面寫入，但 Preview build 仍然連接正式 Supabase（讀取正式資料、Auth 指向正式 project），因此：
- 不能驗證任何寫入流程（B 類十項大部分無法執行）；
- 攔截完整性未逐項驗證（Functions、RPC、直接 API 呼叫是否全被攔截，未確認），不能當作資料保護保證；
- 測試人員在 Preview 看到的是正式資料，有誤操作及私隱風險；
- demo 模式只是本機假資料展示，不連任何後端，更不是測試環境。
故只讀保護只是過渡防線；真正隔離必須完成本方案第 3、4、7.1／7.2 節並實證。

## 8. 備份來源驗證及還原演練步驟（只在 Staging）

背景：備份三層次（有備份紀錄／有還原機制／已在獨立測試 Project 成功還原核對）現均未實證；正式庫絕不作破壞性還原測試（KI-02）。本節為批次 4 演練方案，依賴 staging 建立及正式備份現況核實。

### 8.1 備份來源驗證（先核實，後演練）
- [ ] Kwan 在 Supabase Dashboard 核實正式 project：plan、平台備份紀錄（最近備份時間／保留期）、PITR 是否啟用及還原點範圍；結果記錄（只記狀態，不記憑證）。
- [ ] 確認可取得的備份形態：平台備份還原（還原至新 project／原地還原的分別）、邏輯匯出（`pg_dump` 類，含 schema／data／roles 的範圍）、app 內帳戶 JSON 匯出（明言不等於完整備份：無 Auth／Storage／日誌，只能作部分資料救回途徑）。
- [ ] 備份檔案完整性：檔案大小、SHA-256、產生時間、來源 ref 記錄；來源 ref 必須核對為正式 ref 才可作「正式備份」演練材料，核對過程不記錄連接密碼。
- [ ] 私隱邊界：若演練使用含真實資料的正式備份還原入 staging，該 staging 即載有真實客戶資料，須經 Kwan 明確批准、限制存取、演練後徹底清除並記錄清除結果；**預設方案是先以虛構資料備份演練流程**，真實備份演練另行申請。兩者不可混為一談，報告須分明標示用了哪種來源。

### 8.2 還原演練步驟（staging 內，提案）
1. 演練前快照：記錄 staging 現況（表清單、每表行數、測試用戶數），並確認目標 ref 為 staging（人工雙重核對，記錄核對者）。
2. 選定還原來源及方式（虛構資料備份優先）：例如將 staging 種子資料的邏輯匯出還原至清空後的 staging，或還原至另一個臨時 project（如費用／plan 允許，須批准）。
3. 執行還原：只在 staging／臨時 project 執行；步驟、工具、耗時、錯誤逐項記錄；失敗即停，不對正式庫作任何補救式操作。
4. 完整性核對（見 8.3），逐表對照還原前基準。
5. app 層驗證：Preview 連還原後的 staging，以測試用戶登入，抽查客戶／交易／庫存／帳目畫面與資料一致，關鍵流程（查詢、新增一筆虛構交易）可運作。
6. 清除及復原：演練資料按 8.1 私隱邊界清除或重置回種子基準；記錄清除結果。
7. 報告：還原是否成功、完整性核對結果、耗時、缺口（例如 Auth 用戶、Storage、Realtime、RLS 是否隨還原恢復），寫入 `ENVIRONMENTS.md`／`KNOWN_ISSUES.md` KI-02 狀態更新；未達第三層次前不得聲稱具備經驗證完整還原能力。

### 8.3 完整性核對方法
- 結構：表／欄位／約束／索引／RLS／policies／GRANTS／函數／triggers 清單與還原前基準逐項對照（沿用 4.4 查詢清單）。
- 資料：每表行數對照；關鍵表抽樣核對（客戶、交易、庫存、產品基金、帳目相關表）；金額類欄位加總對照（例如交易總額、基金餘額類彙總），差異逐項解釋。
- 關聯：外鍵完整性（孤兒記錄查詢）、`user_id`／`owner_email` 歸屬分佈對照。
- Auth／Storage：用戶數、bucket 及檔案數對照（若還原方式不涵蓋，明確記錄為缺口，不可假設已恢復）。
- 權限實測：還原後以 A／B／anon 重跑第 6 節核心隔離測試，確認 RLS 隨還原有效。

## 9. 所需設定清單（落地時逐項勾選）

Supabase（staging project）：
- [ ] Project 建立（名稱、region、plan、ref 記錄）；資料庫密碼由 Kwan 保管
- [ ] Auth：電郵密碼＋OTP、註冊政策、電郵確認、密碼政策、redirect URL（Preview 網域）
- [ ] Schema：表／欄位／約束／索引（以 V4.2 結果為準）
- [ ] RLS 啟用、policies、GRANTS（含 PUBLIC／繼承判讀）
- [ ] RPC `adjust_stock`、triggers（產品基金 trigger 等）
- [ ] Realtime publication（若正式有啟用）；Storage buckets 及 policies（若正式有使用）
- [ ] 測試用戶 A／B／（C）及種子資料（第 5、6 節）
- [ ] 備份設定：staging 自身備份／保留（供重置及演練，plan 影響待確認）

Netlify：
- [ ] Env context 分流（production／deploy-preview／branch-deploy）及 env 名稱清單（7.1）
- [ ] 前端 Supabase 連接 env 化（如需，7.2）及 fail-closed 防呆
- [ ] Functions env 假值（`BZ_TIMETABLE_*`、`BZ_MONITOR_ALLOWED_USER_IDS` 只含測試 ID）
- [ ] Branch deploy／Deploy Preview 啟用範圍、Preview 網域記錄
- [ ] Build command／publish dir 現值記錄（Dashboard 核實，避免改動行為）

文件及流程：
- [ ] `ENVIRONMENTS.md` 更新 staging 身份、env 對照、隔離實證簽核
- [ ] 種子資料清單及重置程序文件化；測試紀錄格式（日期、staging ref、步驟、預期、實際、通過／失敗）
- [ ] 還原演練報告（批次 4）及 KI-02／KI-03 狀態更新

## 10. 需 Kwan 批准事項清單

以下事項未獲批准前一律不執行；批准須逐項明確，一般開發授權不等於正式環境或帳戶設定授權：

1. **建立 Supabase Staging Project**（組織、名稱、region）及接受相關 **plan／費用**影響（費用現況未核實，建立前先在 Dashboard 確認）。
2. **帳戶設定**：Supabase 組織成員／邀請、Auth 註冊政策（公開註冊開關）、redirect URL 設定。
3. **Schema 重建方式及執行途徑**：以 V4.2 結果為準的結構 SQL 審核，及由誰、用何途徑在 staging 執行（Muse 不接收 Service Role Key／資料庫密碼）。
4. **Netlify env context 設定變更**：deploy-preview／branch-deploy 指向 staging、Functions 假值設定；production context 任何變更另屬 C 類逐次批准。
5. **前端連接 env 化改造合併 main**（如需）：屬正式部署，C 類，附 production env 預備及回退方案。
6. **測試用戶建立方式及登入安排**：帳戶電郵、密碼保管、Muse 測試登入的安全途徑。
7. **還原演練來源**：用虛構備份或真實正式備份（後者含真實資料入 staging，須明確批准存取限制及演練後清除）；臨時還原 project 的建立及費用（如需）。
8. **正式備份／PITR／plan 變更**（如核實後發現不足而需升級）：C 類，費用及影響另行呈報。
9. **課表憑證正式 context 設定**（與 staging 無直接關係，但同屬 env Secret）：C 類，逐次批准。

不需逐次批准（批准本方案落地後，屬 A/B 類自主範圍）：staging 內虛構種子資料增刪及重置、測試用戶之間的權限實測、Preview 部署及 B 類十項測試執行、測試報告及文件更新；但每次涉及正式庫唯讀核對（例如哨兵寫入後的正式記錄數核對）仍由 Kwan 執行或明確授權方式。

## 11. B 類測試十項如何在此環境執行

前置：隔離實證（第 4 節）全過、種子資料及測試用戶就緒（第 5、6 節）。每個 B 類批次逐項執行並記錄（日期、staging ref、分支／Preview 連結、步驟、預期、實際、通過／失敗）；未執行寫「未執行」，不可寫已通過。執行方式對照（以交易／庫存類批次為例，其他模組類推）：

| # | 項目 | 在 staging 的執行方式 |
|---|---|---|
| 1 | 正常成功 | 以測試用戶 A 經 Preview 完成主流程（例如新增客戶→零售交易→扣庫存），讀回資料核對金額／庫存／基金連鎖結果與預期一致 |
| 2 | 輸入錯誤 | 提交非法／缺失輸入（空客戶、負數量、超庫存、格式錯誤 CSV），確認被拒、錯誤訊息清楚、無部分寫入（查 staging 對應表無殘留） |
| 3 | 重複提交 | 連按提交／重送同一請求，確認不重複入帳、不重複扣庫存；檢查冪等機制（如有）實際生效 |
| 4 | 網絡中斷 | 提交中途斷網（瀏覽器離線模式）後重連，確認狀態一致：或完整成功或明確失敗，無半成品；草稿行為正確 |
| 5 | 中途失敗 | 設計多步寫入中途失敗情境（例如第二步違反約束），確認原子性／回滾，不留孤兒收入或已扣未記帳狀態 |
| 6 | 重新整理 | 操作後刷新及重新登入，確認資料與畫面一致、account-scoped 草稿正確保留／清除 |
| 7 | 同時操作 | A、B 兩帳戶及同一帳戶雙裝置／雙分頁並行操作同一客戶／庫存，確認無互相覆蓋、衝突結果明確；A 不能存取 B 資料 |
| 8 | 資料同步 | 一端寫入後另一端（Realtime／重新查詢）即時一致；跨模組共用表（交易↔報表、庫存↔零售）數字一致 |
| 9 | 回滾及重新執行 | 失敗後按程序重跑同一操作，確認不重複、不遺漏；種子重置後重跑整套情境結果可重現 |
| 10 | 歷史資料及報表正確性 | 修改／作廢歷史月份交易後，核對月報、成本、利潤、基金數字按業務規則正確（或正確保留歷史快照）；與種子基準加總對照 |

補充要求：
- 權限登入類批次另加第 6 節 A／B／anon 三方實測；匯入匯出類另用第 5 節虛構樣本檔（含錯誤樣本）；RPC 類另測 `adjust_stock` 邊界（扣至零、超扣、並行扣減、anon 呼叫應拒）。
- 手機版檢查在 Preview 以手機尺寸逐 view 執行（批次 2 盤點清單），與寫入測試分開記錄。
- 測試中發現的正式版既有問題記錄入 `KNOWN_ISSUES.md`（證據／推測分明），不因在 staging 發現而直接改正式庫或正式部署；修正合併 main 仍屬 C 類閘門。
- 每批交付附測試報告：十項逐項結果、未執行項及原因、staging ref、種子基準版本；無報告或十項未齊，不得聲稱 B 類驗證完成。

## 12. 風險及未確認事項彙總

- Schema 真源在正式庫、V4.2 未執行：staging 結構重建依據未齊，過早建立只能作連通性測試（見第 2 節）。
- `supabase.js` 連接方式未核實：可能需程式改造才可分流，時程及合併風險待核實後評估。
- 費用／plan 未核實：新 project、PITR、臨時還原 project 均可能涉及費用，不作承諾。
- 真實備份入 staging 的私隱風險：預設不用；如用，須批准、限存取、演練後清除並記錄。
- Env 設定誤指正式庫是最大操作風險：以 build 產物搜尋、網絡 host 檢查、哨兵寫入、fail-closed 防呆四重把關；任何一項異常即停並匯報，不繼續寫入測試。
- 本方案所有「建議／提案」內容在 Kwan 批准及落地實證前，均不代表現況；現況只有一項已確認：**測試環境尚未建立，正式庫實際狀態未確認。**
