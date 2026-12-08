import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase, isReadOnlyPreview } from '../supabase'
import { validateFundEntry } from '../productFundMath'
import { hkDay } from '../reportMath'

export const useProductFundStore = defineStore('productFund', () => {
  const settings = ref([]), entries = ref([]), loading = ref(false), loaded = ref(false), error = ref('')
  let ownerId = '', generation = 0, pending = null
  function reset() { generation++; ownerId = ''; settings.value = []; entries.value = []; loaded.value = false; error.value = ''; loading.value = false; pending = null }
  const demoMode = () => (isReadOnlyPreview && new URLSearchParams(globalThis.location?.search).has('demo')) ||
    (import.meta.env.DEV && new URLSearchParams(globalThis.location?.search).has('bz-preview'))
  async function identity(write = false) {
    if (write && (isReadOnlyPreview || demoMode())) throw new Error('示範模式只供查看。')
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user?.id) throw new Error('請重新登入後再試。')
    return user
  }
  async function load(force = false) {
    if (demoMode()) {
      const today = hkDay(new Date()), previous = new Date(`${today.slice(0,7)}-01T00:00:00Z`); previous.setUTCDate(0)
      const prevDay = previous.toISOString().slice(0,10)
      settings.value = [{ branch:'觀塘', start_date:`${today.slice(0,7)}-01`, opening_reserve:6200, points_per_cup:2, estimated_cost_per_cup:27, refill_cups:200 }]
      entries.value = [
        { id:'demo-refill',branch:'觀塘',kind:'refill',record_date:today,cups:200,amount:5200,vp:200,note:'示範補貨，並非真實帳目' },
        { id:'demo-snapshot',branch:'觀塘',kind:'snapshot',record_date:today,customer_points:640,stock_cups:180,backend_cups:70 },
        { id:'demo-usage',branch:'觀塘',kind:'usage',record_date:prevDay,period_month:`${prevDay.slice(0,7)}-01`,cups:240 },
        { id:'demo-ad',branch:'觀塘',kind:'marketing',record_date:today,period_month:`${today.slice(0,7)}-01`,amount:2800,inquiries:35,note:'示範月度概算' }
      ]; loaded.value = true; error.value = ''; return
    }
    if (pending) { await pending; if (force) return load(true); return }
    if (loaded.value && !force) return
    const stamp = generation
    pending = (async () => {
      loading.value = true; error.value = ''
      try {
        const user = await identity()
        if (stamp !== generation) return
        if (ownerId && ownerId !== user.id) { settings.value = []; entries.value = []; loaded.value = false }
        ownerId = user.id
        const config = await supabase.from('bz_product_fund_settings').select('*').eq('user_id', user.id)
        if (config.error) throw config.error
        const all = []
        for (let offset = 0; ; offset += 500) {
          const page = await supabase.from('bz_product_fund_entries').select('*').eq('user_id', user.id).order('record_date', { ascending: false }).order('id').range(offset, offset + 499)
          if (page.error) throw page.error
          all.push(...page.data)
          if (page.data.length < 500) break
        }
        if (stamp !== generation || ownerId !== user.id) return
        settings.value = config.data; entries.value = all; loaded.value = true
      } catch (err) { if (stamp === generation) { error.value = err.message || '產品資金讀取失敗'; loaded.value = false } }
      finally { if (stamp === generation) { loading.value = false; pending = null } }
    })()
    return pending
  }
  async function saveSettings(row) {
    const user = await identity(true)
    const { error } = await supabase.from('bz_product_fund_settings').upsert({ ...row, user_id: user.id }, { onConflict: 'user_id,branch' })
    if (error) throw error
    await load(true)
    if (!loaded.value) throw new Error('設定已送出，但重新讀取未完成；請按重新讀取核對。')
  }
  async function addEntry(row) {
    validateFundEntry(row)
    const user = await identity(true)
    const payload = { ...row, user_id: user.id }
    const result = await supabase.from('bz_product_fund_entries').insert(payload).select().single()
    if (result.error) {
      // A stable client-generated id makes a retry after a lost response safe.
      if (result.error.code !== '23505') throw result.error
      const existing = await supabase.from('bz_product_fund_entries').select('*').eq('id', row.id).eq('user_id', user.id).maybeSingle()
      if (!existing.data || Object.keys(payload).some(key => String(existing.data[key] ?? '') !== String(payload[key] ?? ''))) throw new Error('呢個月份或原交易已經記錄過，請先核對現有紀錄。')
    }
    await load(true)
    if (!loaded.value) throw new Error('紀錄已送出，但重新讀取未完成；請重新讀取核對，勿重複新增。')
  }
  async function voidEntry(row, reason) {
    const user = await identity(true)
    if (!reason.trim()) throw new Error('請填作廢原因。')
    const { data, error } = await supabase.from('bz_product_fund_entries').update({ voided_at: new Date().toISOString(), void_reason: reason.trim() }).eq('id', row.id).eq('user_id', user.id).is('voided_at', null).select('id')
    if (error) throw error
    if (!data.length) throw new Error('紀錄可能已作廢，請重新讀取。')
    await load(true)
  }
  return { settings, entries, loading, loaded, error, load, reset, saveSettings, addEntry, voidEntry }
})
