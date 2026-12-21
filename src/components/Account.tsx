import { useEffect, useState } from 'react'
import { Cloud, Github, LogOut, RefreshCw } from 'lucide-react'
import { accountKey, guestKey, results, type ProgressStore } from '../services/progress'
import type { connect } from '../services/supabase'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
const configured = !!(url && key)
type Cloud = ReturnType<typeof connect>
export interface Account {
  key: string
  cloud?: Cloud
  user?: { id: string, name: string }
  error?: string
  loading?: boolean
}

export function useAccount() {
  const [account, setAccount] = useState<Account>({ key: guestKey, loading: configured })
  useEffect(() => {
    if (!configured) return
    let stopped = false
    let unsubscribe: (() => void) | undefined
    const params = new URLSearchParams(location.search)
    const callback = params.has('code') || params.has('error') || location.hash.includes('error=')
    import('../services/supabase').then(({ connect }) => {
      if (stopped) return
      const cloud = connect(url, key)
      const { data } = cloud.auth.onAuthStateChange((event, session) => {
        if (stopped) return
        const user = session?.user
        const failed = callback && !user && event === 'INITIAL_SESSION'
        if (callback && event === 'INITIAL_SESSION') history.replaceState(null, '', location.pathname)
        setAccount({
          key: user ? accountKey(url, user.id) : guestKey,
          cloud,
          user: user && { id: user.id, name: String(user.user_metadata?.user_name ?? user.email ?? 'GitHub') },
          error: failed ? '登录未完成，请重试。' : undefined,
        })
      })
      unsubscribe = () => data.subscription.unsubscribe()
    }).catch(() => setAccount({ key: guestKey, error: '云同步暂不可用，请检查配置或刷新重试。' }))
    return () => {
      stopped = true
      unsubscribe?.()
    }
  }, [])
  return account
}

const labels = {
  idle: '准备同步', pending: '待同步', syncing: '同步中…', synced: '已同步',
  failed: '同步失败', conflict: '进度冲突', invalid: '暂停同步',
}

export function AccountButton({ account, store, open }: {
  account: Account, store: ProgressStore, open: () => void
}) {
  if (!configured) return (
    <span className="local">
      <i className={store.storageFailed ? 'warn' : ''} />
      {store.storageFailed ? '本地保存失败' : '本地学习空间'}
    </span>
  )
  const warn = store.storageFailed || account.error || ['failed', 'conflict', 'invalid'].includes(store.status)
  return (
    <button className={'local account-button' + (warn ? ' warning' : '')}
      aria-haspopup="dialog" onClick={open}>
      {account.user ? <Cloud size={16} /> : <Github size={16} />}
      {store.storageFailed ? '本地保存失败' : account.user ? labels[store.status]
        : account.loading ? '连接中…' : 'GitHub 登录'}
    </button>
  )
}

export function AccountPanel({ account, store, backup }: {
  account: Account, store: ProgressStore, backup: (cloud?: boolean) => void
}) {
  const [error, setError] = useState('')
  const [waiting, setWaiting] = useState(false)
  const { user, cloud } = account
  const busy = waiting || store.status === 'syncing'
  const localCount = Object.keys(store.current.completed).filter(id => store.ids.has(id)).length
  const conflict = store.conflict
  const offerGuest = store.guest && JSON.stringify(store.guest) !== JSON.stringify(results(store.current, store.ids))
  async function authenticate() {
    if (!cloud) return
    setWaiting(true)
    try {
      if (user) {
        if (store.dirty) await store.sync()
        if (store.dirty && !confirm('还有未同步的进度。退出后请在此浏览器重新登录并同步。继续退出？')) {
          setWaiting(false)
          return
        }
        await cloud.logout()
      } else await cloud.login()
    } catch {
      setError(user ? '退出失败，请联网后重试。' : '登录失败，请刷新后重试。')
      setWaiting(false)
    }
  }

  return (
    <section className="account-panel">
      {user && <strong>{user.name} · <span role="status">{labels[store.status]}</span></strong>}
      <p>登录后同步内置练习的完成记录、准确率、复习时间和回忆记录。无需授权访问 GitHub 仓库。</p>
      <p>输入草稿、自定义歌曲、设置、专注时间和易错统计只保存在此浏览器。访客与账号分别保存，退出后会保留本地副本。</p>
      {store.storageFailed && <p role="alert">本地保存失败，请先导出备份。</p>}
      {(error || account.error) && <p role="alert">{error || account.error}</p>}
      {!user ? (
        <button className="primary" disabled={waiting || !cloud} onClick={authenticate}>
          <Github size={16} /> 使用 GitHub 登录
        </button>
      ) : <>
        {store.status === 'failed' && <p role="alert">无法连接云端或写入进度。请检查网络和服务配置，稍后重试。</p>}
        {store.status === 'invalid' && <p role="alert">进度格式或题库版本不兼容。请更新应用并检查备份。</p>}
        {conflict ? <div className="account-choice">
          <strong>请选择要保留的版本</strong>
          <p>本机完成 {localCount} 句，回忆 {store.current.learning.history.filter(e => store.ids.has(e.id)).length} 次。
            云端完成 {Object.keys(conflict.data.completed).length} 句，回忆 {conflict.data.history.length} 次。</p>
          <p>两份进度不同，已暂停同步。建议先分别导出备份。</p>
          <div className="backup">
            <button onClick={() => backup()}>导出本机</button>
            <button onClick={() => backup(true)}>导出云端</button>
          </div>
          <div className="backup">
            <button onClick={() => {
              if (confirm('用本机进度替换云端进度？')) void store.resolve(false)
            }}>保留本机</button>
            <button onClick={() => {
              if (confirm('用云端进度替换本机账号进度？')) void store.resolve(true)
            }}>保留云端</button>
          </div>
        </div> : <>
          <div className="backup">
            <button disabled={busy || store.status === 'invalid'} onClick={() => void store.sync()}>
              <RefreshCw size={15} /> 立即同步
            </button>
            <button onClick={() => backup()}>导出本机备份</button>
          </div>
          {offerGuest && store.guest && <div className="account-choice">
            <strong>导入访客进度？</strong>
            <p>访客完成 {Object.keys(store.guest.completed).length} 句，账号完成 {localCount} 句。导入会替换账号中的内置练习记录，访客副本会保留。</p>
            <button className="primary" disabled={busy || store.status !== 'synced'} onClick={() => {
              if (confirm('确认用访客进度替换账号的内置练习记录并同步到云端？')) void store.importGuest()
            }}>导入访客进度</button>
          </div>}
        </>}
        <div className="section-line">
          <button disabled={busy} onClick={authenticate}><LogOut size={16} /> 退出登录</button>
          {store.canRemove && <button className="warning" onClick={() => {
            if (confirm('删除云端及此账号的内置练习记录？其他设备同步后也会清除。此操作无法撤销。'))
              void store.remove()
          }}>删除云端进度</button>}
        </div>
      </>}
    </section>
  )
}
