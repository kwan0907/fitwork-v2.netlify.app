import { supabase } from './supabase'
import { collectAccountBackup } from './accountBackupData'

export async function downloadAccountBackup() {
  const backup = await collectAccountBackup(supabase)

  const date = new Date().toISOString().slice(0, 10)
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `BZ記錄器-帳戶資料-${date}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  return backup.counts
}
