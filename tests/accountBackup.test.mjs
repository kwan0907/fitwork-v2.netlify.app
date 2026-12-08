import test from 'node:test'
import assert from 'node:assert/strict'
import { collectAccountBackup } from '../src/accountBackupData.js'

function fakeBackupClient({ rows = {}, failTable = '', identityChanges = false } = {}) {
  const queries = []
  let identityReads = 0
  return {
    queries,
    auth: { async getUser() { identityReads++; return { data:{ user:{id:identityChanges && identityReads>1 ? 'other-owner' : 'owner',email:'owner@example.invalid'} },error:null } } },
    from(table) {
      const query = { table, filters:[], start:0, end:499, order:[] };queries.push(query)
      return {
        select(){return this},range(start,end){query.start=start;query.end=end;return this},
        eq(column,value){query.filters.push([column,value]);return this},order(column){query.order.push(column);return this},
        then(resolve,reject){const all=rows[table] || [];return Promise.resolve({data:all.slice(query.start,query.end+1),count:all.length,error:table===failTable ? {message:'read failed'} : null}).then(resolve,reject)}
      }
    }
  }
}

test('account backup includes all product reserve settings, monthly records and void history under owner scope', async()=>{
  const history = Array.from({length:501},(_,id)=>({id,kind:id===500?'marketing':'refill',voided_at:id===0?'2026-12-08':null}))
  const client = fakeBackupClient({ rows:{ bz_product_fund_settings:[{id:'config',opening_reserve:1000}], bz_product_fund_entries:history } })
  const backup = await collectAccountBackup(client)
  assert.equal(backup.counts.bz_product_fund_entries,501)
  assert.equal(backup.tables.bz_product_fund_entries[0].voided_at,'2026-12-08')
  assert.equal(backup.tables.bz_product_fund_entries[500].kind,'marketing')
  assert.equal(backup.tables.bz_product_fund_settings[0].opening_reserve,1000)
  const fundQueries = client.queries.filter(q=>q.table.startsWith('bz_product_fund_'))
  assert.equal(fundQueries.length,3)
  for(const query of fundQueries) assert.deepEqual(query.filters,[['user_id','owner']])
  assert.deepEqual(fundQueries.filter(q=>q.table.endsWith('entries')).map(q=>q.start),[0,500])
})
test('backup stops on unreadable new records or a changed account rather than returning an incomplete export', async()=>{
  await assert.rejects(collectAccountBackup(fakeBackupClient({failTable:'bz_product_fund_entries'})),/bz_product_fund_entries 匯出失敗/)
  await assert.rejects(collectAccountBackup(fakeBackupClient({identityChanges:true})),/登入帳戶改變/)
})
