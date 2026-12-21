import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../supabase'
import { isPlainObject, readStoredJson } from '../safeStorage'

export const useMainStore = defineStore('main', () => {
  // --- 狀態定義 (State) ---
  const view = ref('home')
  const session = ref(null)
  const clients = ref([])
  const transactions = ref([])
  const products = ref([])
  const monitorProfiles = ref([])
  const displayTxnCount = ref(50) 

  const stock = ref({}) 
  const stockExpiry = ref({}) 
  const promotions = ref([]) 
  const isInitialLoading = ref(true)
  const isSyncing = ref(false)
  let syncPromise = null
  
  // Corrupted/legacy localStorage values must not crash store creation
  // (that would blank the app); fall back to defaults instead.
  const storedSettings = readStoredJson(localStorage, 'fitwork_settings', { payees: [] }, isPlainObject)
  if (!Array.isArray(storedSettings.payees)) storedSettings.payees = []
  const settings = ref(storedSettings)
  const deviceUsers = ref(readStoredJson(localStorage, 'fitwork_deviceUsers', [], Array.isArray))
  const currentUser = ref(localStorage.getItem('fitwork_currentUser') || '')

  // 🚀 用來暫存「再來一套」的複刻訂單資料，作為頁面間的溝通橋樑
  const pendingRepeatOrder = ref(null)
  const quickActionClient = ref(null) // 🚀 用來暫存快捷鍵選中的客戶
  const pendingQuickEntry = ref(null)
  const pendingSearch = ref(null)
  const pendingClientTask = ref(null)
  const pendingOpenPurchaseImport = ref(false)

  // 🚀 新增：控制分批載入與舊資料狀態
  const isFetchingMore = ref(false) 
  const hasMoreTxn = ref(true) 
  const transactionsLoadError = ref('')
  const clientsLoadError = ref('')
  let nextTxnOffset = 0
  let loadedOwnerEmail = ''

  // --- 同步資料邏輯 (Actions) ---
  async function syncAll() {
    // App 啟動時 getSession 與 onAuthStateChange 可能幾乎同時觸發。
    // 共用同一個 Promise，避免重複向 Supabase 抓完全相同的一批資料。
    if (syncPromise) return syncPromise

    syncPromise = (async () => {
      console.log('🚀 開始從 Supabase 同步資料...')
      isSyncing.value = true
      
      try {
        // 💡 1. 取得當前登入者的 Email
        const { data: { session } } = await supabase.auth.getSession()
        const userEmail = session?.user?.email

        if (!userEmail) {
          console.error('❌ 尚未登入，停止同步')
          return
        }

        if (loadedOwnerEmail && loadedOwnerEmail !== userEmail) {
          clients.value = []
          transactions.value = []
          products.value = []
          monitorProfiles.value = []
          stock.value = {}
          promotions.value = []
          nextTxnOffset = 0
          isInitialLoading.value = true
        }
        loadedOwnerEmail = userEmail

        // 💡 2. 先抓啟動畫面最重要的資料：客戶 + 最近交易。
        // 這兩組完成後即可解除首次 Skeleton，產品 / 庫存 / 宣傳繼續在後段同步。
        const [c, t] = await Promise.all([
          supabase.from('clients').select('*').eq('owner_email', userEmail).order('created_at', { ascending: false }),
          supabase.from('transactions').select('*').eq('owner_email', userEmail).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(500)
        ])

        // 1. 處理客戶資料
        if (c.error) {
          clientsLoadError.value = c.error.message || '客戶資料讀取失敗'
          console.error('❌ 客戶抓取失敗:', c.error)
        } else {
          clients.value = c.data || []
          clientsLoadError.value = ''
        }

        // 2. 處理交易資料
        if (t.error) {
          transactionsLoadError.value = t.error.message || '交易資料讀取失敗'
          hasMoreTxn.value = true
          console.error('❌ 交易抓取失敗:', t.error)
        }
        else {
          transactions.value = t.data || []
          nextTxnOffset = transactions.value.length
          transactionsLoadError.value = ''
          // 🚀 如果剛好抓到 500 筆，代表可能還有舊帳未顯示
          hasMoreTxn.value = (t.data?.length === 500)
        }

        // 核心資料已可用，首次進入 App 不需要再等較次要的資料集。
        isInitialLoading.value = false

        // 💡 3. 次要資料仍然並行同步，不改任何查詢條件或業務邏輯。
        const [p, s, pr] = await Promise.all([
          supabase.from('products').select('*').order('name'),
          supabase.from('stock').select('*').eq('owner_email', userEmail),
          supabase.from('promotions').select('*').eq('owner_email', userEmail).order('created_at', { ascending: false }) 
        ])

        // 3. 處理產品資料
        if (p.error) console.error('❌ 產品抓取失敗:', p.error)
        else {
          products.value = p.data || []
          console.log('📦 產品同步成功，共:', p.data?.length, '筆')
        }

        // 4. 處理庫存資料
        if (s.error) console.error('❌ 庫存抓取失敗:', s.error)
        else {
          const m = {}
          const e = {}
          const stockData = s.data || []
          stockData.forEach(i => {
            const key = `${i.prod_name}_${i.branch || '觀塘'}` 
            m[key] = i.quantity
            if (i.updated_at) e[key] = i.updated_at
          })
          stock.value = m
          stockExpiry.value = e
          console.log('📦 庫存映射(Mapping)成功，共:', Object.keys(m).length, '個庫存項目')
        }

        // 5. 處理宣傳活動資料
        if (pr.error) console.error('❌ 宣傳活動抓取失敗:', pr.error)
        else promotions.value = pr.data || []

        // Do not log the account email to the production console.
        console.log('✅ 資料庫全部同步完成', {
          客戶: clients.value.length,
          產品: products.value.length, 
          交易: transactions.value.length,
          庫存項目: Object.keys(stock.value).length
        })

      } catch (err) {
        console.error('💥 同步過程中發生未知錯誤:', err)
      } finally {
        isSyncing.value = false
        isInitialLoading.value = false
      }
    })()

    try {
      return await syncPromise
    } finally {
      syncPromise = null
    }
  }

  function setDeviceUsers(namesStr) {
    const names = namesStr.split(/[,，]/).map(n => n.trim()).filter(n => n)
    if (names.length === 0) return

    deviceUsers.value = names
    currentUser.value = names[0] 
    
    localStorage.setItem('fitwork_deviceUsers', JSON.stringify(names))
    localStorage.setItem('fitwork_currentUser', currentUser.value) 
    
    settings.value.payees = names
    localStorage.setItem('fitwork_settings', JSON.stringify(settings.value))
  }

  function switchUser() {
    if (deviceUsers.value.length <= 1) return
    const currentIndex = deviceUsers.value.indexOf(currentUser.value)
    const nextIndex = (currentIndex + 1) % deviceUsers.value.length
    currentUser.value = deviceUsers.value[nextIndex]
    localStorage.setItem('fitwork_currentUser', currentUser.value)
  }

  // 🚀 新增 1：載入更舊交易紀錄 (給記帳頁面無限載入用)
  async function loadMoreTransactions() {
    if (isFetchingMore.value || !hasMoreTxn.value) return false
    isFetchingMore.value = true
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.email) return false
      const { data, error } = await supabase.from('transactions')
        .select('*').eq('owner_email', session.user.email)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(nextTxnOffset, nextTxnOffset + 499)

      if (error) throw error
      if (data) {
        nextTxnOffset += data.length
        const rows = new Map(transactions.value.map(row => [row.id, row]))
        data.forEach(row => rows.set(row.id, row))
        transactions.value = [...rows.values()].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        if (data.length < 500) hasMoreTxn.value = false
        transactionsLoadError.value = ''
      }
      return true
    } catch (err) {
      transactionsLoadError.value = err?.message || '載入舊紀錄失敗'
      console.error('載入舊資料失敗:', err)
      return false
    }
    finally { isFetchingMore.value = false }
  }

  async function loadAllTransactions() {
    let pages = 0
    while (hasMoreTxn.value && pages < 100) {
      if (!(await loadMoreTransactions())) break
      pages += 1
    }
  }

  // 🚀 新增 2：智能按需抓取 (給 Dashboard 自訂區間查舊帳用)
  async function fetchTransactionsByDateRange(startDate, endDate) {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.email) return
      const { data, error } = await supabase.from('transactions')
        .select('*').eq('owner_email', session.user.email)
        .gte('created_at', startDate + 'T00:00:00')
        .lte('created_at', endDate + 'T23:59:59')

      if (error) throw error
      if (data && data.length > 0) {
        // 使用 Map 合併新舊資料並去重複
        const newMap = new Map()
        transactions.value.forEach(t => newMap.set(t.id, t))
        data.forEach(t => newMap.set(t.id, t))
        transactions.value = Array.from(newMap.values()).sort((a, b) => 
          String(b.created_at).localeCompare(String(a.created_at))
        )
      }
    } catch (err) { console.error('抓取區間資料失敗:', err) }
  }

  // 👇 檔案最後唯一的一個 return
  return { 
    view, session, clients, transactions, products, monitorProfiles, stock, stockExpiry,
    promotions, settings, displayTxnCount, syncAll,
    deviceUsers, currentUser, setDeviceUsers, switchUser,
    pendingRepeatOrder, quickActionClient, pendingQuickEntry, pendingSearch, pendingClientTask, pendingOpenPurchaseImport,
    isInitialLoading, isSyncing,
    isFetchingMore, hasMoreTxn, transactionsLoadError, clientsLoadError, loadMoreTransactions, loadAllTransactions, fetchTransactionsByDateRange
  }
})
