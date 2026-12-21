import { initial, freshDraft, parseBackup, type Item, type State } from '../model.ts'

export type Results = {
  completed: State['completed']
  memory: State['learning']['memory']
  history: State['learning']['history']
}

export interface RemoteRow {
  revision: string
  schema_version: number
  payload: Results
}

export interface Remote {
  // undefined means the revision is unchanged. null means no row.
  read(known: string | null): Promise<RemoteRow | null | undefined>
  write(expected: string | null, payload: Results): Promise<string | null>
  remove(expected: string): Promise<boolean>
}

export const guestKey = 'clause-studio.v1'
export const accountKey = (url: string, uid: string) => guestKey + ':' + url + ':' + uid

// Imported backups can contain extra properties. Only send known result fields.
export function results(s: State, ids: Set<string>): Results {
  const completed: Results['completed'] = {}
  const memory: Results['memory'] = {}
  for (const id of ids) {
    if (Object.hasOwn(s.completed, id)) {
      const { attempts, errors } = s.completed[id]
      completed[id] = { attempts, errors }
    }
    if (Object.hasOwn(s.learning.memory, id)) {
      const { level, streak, stage, lastPracticedAt, nextReviewAt, successfulRecalls, failedRecalls, hintsUsed } =
        s.learning.memory[id]
      memory[id] = { level, streak, stage, lastPracticedAt, nextReviewAt, successfulRecalls, failedRecalls, hintsUsed }
    }
  }
  const history = s.learning.history.filter(e => ids.has(e.id))
    .map(({ id, at, gap, hint, wrong, audio }) => ({ id, at, gap, hint, wrong, audio }))
  return { completed, memory, history }
}

export function validateRow(row: RemoteRow, items: Item[]) {
  const { completed, memory, history } = row.payload
  if (row.schema_version !== 1 || typeof row.revision !== 'string' ||
    !row.revision || !memory || !history) throw Error('Invalid progress')
  const base = initial(items[0].id)
  // Reject an unfamiliar curriculum instead of dropping its exercises on the next upload.
  return parseBackup(JSON.stringify({
    ...base, completed, learning: { ...base.learning, memory, history },
  }), items)
}

export function applyResults(state: State, data: Results, ids: Set<string>): State {
  const custom = <T>(values: Record<string, T>) =>
    Object.fromEntries(Object.entries(values).filter(([id]) => !ids.has(id)))
  const completed = { ...custom(state.completed), ...data.completed }
  const learning = {
    ...state.learning,
    memory: { ...custom(state.learning.memory), ...data.memory },
    history: [...state.learning.history.filter(e => !ids.has(e.id)), ...data.history],
  }
  if (state.draft.done && !Object.hasOwn(completed, state.draft.id)) {
    learning.round = undefined
    const settings = { ...state.settings }
    if (settings.mode === 'smart') settings.mode = 'guided'
    return { ...state, completed, learning, settings, draft: freshDraft(state.draft.id), review: [] }
  }
  return { ...state, completed, learning }
}

type Status = 'idle' | 'pending' | 'syncing' | 'synced' | 'failed' | 'conflict' | 'invalid'
type StorageAccess = Pick<Storage, 'getItem' | 'setItem'>

export class ProgressStore {
  current: State
  ids: Set<string>
  guest?: Results
  firstLogin = false
  conflict?: { revision: string | null, data: Results }
  status: Status = 'idle'
  dirty = false
  storageFailed = false
  notice = ''
  notify = () => {}
  private revision: string | null = null
  private key: string
  private items: Item[]
  private storage: StorageAccess
  private remote?: Remote
  private changes = 0
  private busy = false
  private stopped = false

  constructor(items: Item[], storage: StorageAccess, key = guestKey, remote?: Remote) {
    this.key = key
    this.items = items
    this.ids = new Set(items.map(i => i.id))
    this.storage = storage
    this.remote = remote
    this.current = initial(items[0].id)
    try {
      const saved = storage.getItem(key)
      this.firstLogin = !!remote && !saved
      if (saved && remote) {
        const cache = JSON.parse(saved)
        if (typeof cache.dirty !== 'boolean' ||
          !(cache.revision === null || typeof cache.revision === 'string')) throw Error()
        this.current = parseBackup(JSON.stringify(cache.state), items)
        this.dirty = cache.dirty
        this.revision = cache.revision
      } else if (saved) {
        this.current = parseBackup(saved, items)
      }
    } catch {
      this.notice = '无法读取本地进度。请检查浏览器存储或备份。'
      this.storageFailed = true
      if (remote) this.status = 'invalid'
    }
    if (remote) {
      try {
        const guest = storage.getItem(guestKey)
        if (guest) {
          const data = results(parseBackup(guest, items), this.ids)
          if (Object.keys(data.completed).length) this.guest = data
        }
      } catch {
        this.notice = '无法读取访客进度。'
      }
    }
  }

  private persist() {
    if (this.status === 'invalid' && this.storageFailed) return
    const value = this.remote
      ? { state: this.current, revision: this.revision, dirty: this.dirty }
      : this.current
    try {
      this.storage.setItem(this.key, JSON.stringify(value))
      this.storageFailed = false
    } catch {
      this.storageFailed = true
    }
  }

  save(next: State) {
    if (this.stopped) return
    const before = this.current
    this.current = next
    // The model replaces completed on a finished sentence or a backup import.
    if (this.remote && before.completed !== next.completed &&
      JSON.stringify(results(next, this.ids)) !== JSON.stringify(results(before, this.ids))) {
      this.changes++
      this.dirty = true
      if (!this.busy && !this.conflict && this.status !== 'invalid') this.status = 'pending'
    }
    this.persist()
    this.notify()
    if (this.dirty && next.learning.round?.finished && !before.learning.round?.finished)
      void this.sync()
  }

  stop() {
    this.stopped = true
    this.notify = () => {}
  }

  async sync() {
    const remote = this.remote
    if (!remote || this.stopped || this.busy || this.conflict || this.status === 'invalid') return
    this.busy = true
    this.status = 'syncing'
    this.notify()
    try {
      const row = await remote.read(this.revision)
      if (this.stopped) return
      // A missing row means deletion only if this device saw it before.
      if (row !== undefined && (row || this.revision)) {
        this.receive(row)
        return
      }
      if (this.dirty) {
        const changes = this.changes
        const revision = await remote.write(this.revision, results(this.current, this.ids))
        if (this.stopped) return
        if (!revision) {
          // Another device committed between the read and the conditional write.
          const latest = await remote.read(null)
          if (this.stopped) return
          if (latest === undefined) throw Error()
          this.receive(latest)
          return
        }
        this.revision = revision
        this.dirty = this.changes !== changes
      }
      this.status = this.dirty ? 'pending' : 'synced'
      this.persist()
    } catch {
      this.status = 'failed'
    } finally {
      this.busy = false
      this.notify()
    }
  }

  private receive(row: RemoteRow | null) {
    let data: Results
    try {
      data = results(row ? validateRow(row, this.items) : initial(this.items[0].id), this.ids)
    } catch {
      this.status = 'invalid'
      return
    }
    const revision = row?.revision ?? null
    if (this.dirty && JSON.stringify(results(this.current, this.ids)) !== JSON.stringify(data)) {
      this.conflict = { revision, data }
      this.status = 'conflict'
      return
    }
    this.revision = revision
    this.current = applyResults(this.current, data, this.ids)
    this.dirty = false
    this.status = 'synced'
    this.persist()
  }

  async resolve(useCloud: boolean) {
    if (this.stopped || !this.conflict) return
    const { revision, data } = this.conflict
    this.conflict = undefined
    this.revision = revision
    if (useCloud) this.current = applyResults(this.current, data, this.ids)
    this.dirty = !useCloud
    this.status = this.dirty ? 'pending' : 'synced'
    this.persist()
    this.notify()
    if (this.dirty) await this.sync()
  }

  async importGuest() {
    if (!this.guest || this.status !== 'synced') return
    this.save(applyResults(this.current, this.guest, this.ids))
    this.guest = undefined
    await this.sync()
  }

  async remove() {
    if (this.stopped || !this.remote || !this.revision || this.status !== 'synced') return
    this.busy = true
    this.status = 'syncing'
    this.notify()
    try {
      if (!await this.remote.remove(this.revision)) throw Error()
      if (!this.stopped) this.receive(null)
    } catch {
      this.status = 'failed'
    } finally {
      this.busy = false
      this.notify()
    }
  }

  get canRemove() {
    return !!this.revision && this.status === 'synced'
  }
}
