const PREFIX = 'bz_form_drafts_v1:'
const keyFor = (owner, kind) => `${PREFIX}${encodeURIComponent(owner)}:${kind}`
const validKinds = new Set(['client', 'movement', 'retail'])

export function readFormDrafts(storage, owner, kind) {
  if (!owner || !validKinds.has(kind)) return []
  const saved = JSON.parse(storage.getItem(keyFor(owner, kind)) || '[]')
  if (!Array.isArray(saved)) throw new Error('草稿格式無效，原資料仍然保留。')
  return saved.filter(row => row.owner === owner && row.kind === kind && typeof row.id === 'string' && row.data && typeof row.data === 'object')
    .sort((a,b) => String(b.saved_at).localeCompare(String(a.saved_at)))
}

export function saveFormDraft(storage, owner, kind, draft) {
  if (!owner || !validKinds.has(kind)) throw new Error('未能辨認草稿帳戶。')
  const rows = readFormDrafts(storage, owner, kind)
  if (rows.length >= 30 && !rows.some(row => row.id === draft.id)) throw new Error('未完成草稿已有 30 筆，請先處理部分草稿；舊草稿冇被刪除。')
  const record = { ...draft, owner, kind }
  storage.setItem(keyFor(owner, kind), JSON.stringify([record, ...rows.filter(row => row.id !== draft.id)]))
  return record
}

export function removeFormDraft(storage, owner, kind, id) {
  const remaining = readFormDrafts(storage, owner, kind).filter(row => row.id !== id)
  storage.setItem(keyFor(owner, kind), JSON.stringify(remaining))
}

// Persist references and user choices, not catalogue prices/costs or client rows.
export function retailDraftItems(cart) {
  return (cart || []).map(item => ({ id:item.id, name:item.name, qty:item.qty, isCombo:Boolean(item.isCombo),
    selectedFlavor:item.selectedFlavor || '', shakeFlavor:item.shakeFlavor || null, aloeFlavor:item.aloeFlavor || null,
    customUnitPrice:item.customUnitPrice ?? null }))
}

export function restoreRetailDraftItems(items, products, combos, shakeFlavors = [], aloeFlavors = []) {
  if (!Array.isArray(items) || items.length > 300) throw new Error('購物車草稿內容無效，請核對原草稿。')
  return items.map(saved => {
    const qty = Number(saved.qty)
    if (!Number.isInteger(qty) || qty < 1 || qty > 9999) throw new Error('草稿商品數量無效，請核對後再繼續。')
    if (saved.isCombo) {
      const combo = combos.find(row => String(saved.id).startsWith(`${row.id}_`))
      if (combo) return { ...combo, id:saved.id, isCombo:true, qty,
        shakeFlavor:saved.shakeFlavor, aloeFlavor:saved.aloeFlavor,
        draftUnavailable:(combo.needsShake && !shakeFlavors.includes(saved.shakeFlavor)) || (combo.needsAloe && !aloeFlavors.includes(saved.aloeFlavor)) }
    } else {
      const product = products.find(row => String(row.id) === String(saved.id))
      if (product) {
        const custom = saved.customUnitPrice == null ? null : Number(saved.customUnitPrice)
        if (custom !== null && (!Number.isFinite(custom) || custom < 0 || custom > 1000000)) throw new Error('草稿手動售價無效，請核對。')
        return { ...product, qty, selectedFlavor:saved.selectedFlavor || '', customUnitPrice:custom, isCombo:false,
          draftUnavailable:Boolean(saved.selectedFlavor && Array.isArray(product.flavors) && !product.flavors.includes(saved.selectedFlavor)) }
      }
    }
    return { id:saved.id, name:saved.name || '未能配對產品', qty, isCombo:false, cost:null, price_standard:null, draftUnavailable:true }
  })
}
