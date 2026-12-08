import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { readFormDrafts, removeFormDraft, saveFormDraft } from './formDrafts'
import { isReadOnlyPreview } from './supabase'

export function useFormDraft({ account, kind, snapshot, meaningful, title }) {
  const owner = String(account() || '')
  const enabled = Boolean(owner && owner !== 'local-demo-preview' && !isReadOnlyPreview)
  const records = ref([]), activeId = ref(''), status = ref('editing'), notice = ref(''), error = ref('')
  let paused = false, alive = true
  const storage = () => globalThis.localStorage
  const sameOwner = () => owner === String(account() || '')
  function reload() {
    if (!enabled || !sameOwner()) return
    try { records.value = readFormDrafts(storage(),owner,kind) } catch { error.value = '未能讀取本機草稿，舊草稿仍然保留。' }
  }
  function persist(force = false) {
    if (!enabled || !alive || paused) return
    if (!force && status.value!=='editing') return
    if (!sameOwner()) { error.value = '登入帳戶已改變，請重新開啟此頁。'; return }
    const data = snapshot()
    if (!meaningful(data)) return
    try {
      if (!activeId.value) activeId.value = crypto.randomUUID()
      const record = saveFormDraft(storage(),owner,kind,{ id:activeId.value, data, title:title(data), status:status.value, note:notice.value, saved_at:new Date().toISOString() })
      records.value = [record,...records.value.filter(row=>row.id!==record.id)]
      error.value = ''
    } catch { error.value = '草稿未能保存到呢部裝置，請保持畫面開啟；舊草稿冇被刪除。' }
  }
  reload()
  watch(snapshot, ()=>persist(), {deep:true,flush:'post'})
  const available = computed(()=>records.value.filter(row=>row.id!==activeId.value))
  const locked = computed(()=>status.value!=='editing')
  async function restore(record, apply) {
    if (!sameOwner()) return
    persist() // Keep the current unsaved form as a separate draft before switching.
    paused = true
    try {
      await apply(JSON.parse(JSON.stringify(record.data)))
      activeId.value=record.id;status.value=record.status || 'editing';notice.value=record.note || '已恢復草稿，請核對後先儲存。'
      error.value=''
    } catch (err) { error.value=err.message || '未能恢復草稿，原草稿仍然保留。' }
    finally { paused=false }
  }
  function startNew() { persist();activeId.value='';status.value='editing';notice.value='';error.value='';paused=false }
  function submitted(posted = false) { status.value=posted?'posted':'review';notice.value=posted?'資料已寫入，相關處理未完成；請先核對，勿再次提交。':'呢筆資料曾經送出；如操作中斷，請先核對有冇入帳，避免重複。';persist(true) }
  function complete() {
    if (enabled && activeId.value && sameOwner()) {
      try { removeFormDraft(storage(),owner,kind,activeId.value);reload() }
      catch { error.value='已儲存，但本機草稿清理未完成；請勿再提交同一筆。';status.value='posted';return false }
    }
    activeId.value='';status.value='editing';notice.value='';paused=true;return true
  }
  function discard(record) {
    if (!sameOwner()) return false
    if (!confirm('只會清除呢份未完成草稿，已儲存嘅客戶、交易及庫存唔會被刪除。確定清除？')) return false
    try { removeFormDraft(storage(),owner,kind,record.id);reload();return true }
    catch { error.value='未能清除本機草稿，請重試。';return false }
  }
  function unlock() {
    if (status.value!=='review') return
    if (confirm('請先核對客戶、流水帳及庫存。確認呢筆完全未儲存，先繼續編輯；已儲存請勿再次提交。')) {status.value='editing';notice.value='已由你核對為未儲存，請再次檢查內容。';persist()}
  }
  const beforeUnload = event => { persist();if (enabled && error.value && meaningful(snapshot())) {event.preventDefault();event.returnValue=''} }
  globalThis.addEventListener?.('beforeunload',beforeUnload)
  onBeforeUnmount(()=>{persist();alive=false;globalThis.removeEventListener?.('beforeunload',beforeUnload)})
  return reactive({ available, activeId, status, locked, notice, error, records, restore, persist, startNew, submitted, complete, discard, unlock })
}
