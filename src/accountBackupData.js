// Read-only, account-scoped export. Include original records and void history.
export const ACCOUNT_BACKUP_SOURCES = [
  { table: 'clients', owner: 'user_id', order: ['id'] },
  { table: 'transactions', owner: 'user_id', order: ['created_at', 'id'] },
  { table: 'stock', owner: 'user_id', order: ['prod_name', 'branch'] },
  { table: 'inventory', owner: 'user_id', order: ['product_id', 'branch'] },
  { table: 'promotions', owner: 'owner_email', order: ['id'] },
  { table: 'finances', owner: 'user_id', order: ['id'] },
  { table: 'trials', owner: 'user_id', order: ['id'] },
  { table: 'monthly_metrics', owner: 'user_id', order: ['id'] },
  { table: 'monthly_analytics', owner: 'user_id', order: ['id'] },
  { table: 'herbalife_stats', owner: null, order: ['month'] },
  { table: 'movement_package_settings', owner: 'owner_email', order: ['id'] },
  { table: 'bz_product_fund_settings', owner: 'user_id', order: ['id'] },
  { table: 'bz_product_fund_entries', owner: 'user_id', order: ['record_date', 'id'] },
  { table: 'products', owner: null, order: ['id'] },
  { table: 'herbalife_images', owner: null, order: ['promo_id'] }
]

async function readAll(client, { table, owner, order }, user) {
  const rows = []
  let expected = null
  for (let start = 0; start < 100000; start += 500) {
    let query = client.from(table).select('*', { count: 'exact' }).range(start, start + 499)
    if (owner) query = query.eq(owner, owner === 'user_id' ? user.id : user.email)
    for (const column of order) query = query.order(column)
    const { data, error, count } = await query
    if (error) throw new Error(`${table} 匯出失敗：${error.message}`)
    if (expected === null) expected = count
    rows.push(...(data || []))
    if ((data || []).length < 500) break
  }
  if (rows.length !== expected) throw new Error(`${table} 筆數喺匯出期間變動，請重新匯出。`)
  return rows
}

export async function collectAccountBackup(client) {
  const { data: { user }, error } = await client.auth.getUser()
  if (error || !user?.id || !user?.email) throw new Error('請重新登入後再匯出。')
  const tables = {}
  for (const source of ACCOUNT_BACKUP_SOURCES) tables[source.table] = await readAll(client, source, user)
  const finalIdentity = await client.auth.getUser()
  if (finalIdentity.error || finalIdentity.data?.user?.id !== user.id) throw new Error('匯出期間登入帳戶改變，請重新匯出。')
  return {
    format: 'bz-account-backup-v1',
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    counts: Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.length])),
    scope: 'Current account business rows, product fund settings and history (including voided records), monthly marketing estimates, and shared product catalogue. Supabase Auth credentials, Storage objects, and server audit logs require a project-level backup.',
    tables
  }
}
