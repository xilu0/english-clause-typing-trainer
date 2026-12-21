import test from 'node:test'
import assert from 'node:assert/strict'
import { createRound } from '../src/learning.ts'
import { freshDraft, initial, input, parseBackup, songItems, type Item, type State } from '../src/model.ts'
import { accountKey, guestKey, ProgressStore, results, type Remote, type RemoteRow } from '../src/services/progress.ts'

const items: Item[] = ['a', 'b'].map(id => ({
  id, text: 'Go.', chunks: [{ phrase: 'Go.', note: '' }], meaning: '', contextTag: '', recallBlanks: ['go'],
}))
const key = accountKey('test', 'learner')
function device() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
  }
}
function cloud() {
  let row: RemoteRow | null = null
  let writes = 0
  const remote: Remote = {
    async read(known) {
      return known && row?.revision === known ? undefined : row
    },
    async write(expected, payload) {
      if ((row?.revision ?? null) !== expected) return null
      row = { revision: String(++writes), schema_version: 1, payload }
      return row.revision
    },
    async remove(expected) {
      if (row?.revision !== expected) return false
      row = null
      return true
    },
  }
  return { remote, row: () => row, writes: () => writes }
}
function finish(s: State, item = items[0]): State {
  let next: State = { ...s, settings: { ...s.settings, mode: 'recall' }, draft: freshDraft(item.id) }
  for (const char of item.text) next = input(next, item, char, false, 1797811200000)
  return next
}

test('guest import requires a choice and keeps guest and account caches separate', async () => {
  const storage = device()
  const guest = new ProgressStore(items, storage)
  guest.save(finish(guest.current))
  const backup = storage.getItem(guestKey)!
  assert.deepEqual(parseBackup(backup, items).completed, guest.current.completed)
  const { remote, writes } = cloud()
  const user = new ProgressStore(items, storage, key, remote)
  await user.sync()
  assert.ok(user.firstLogin && user.guest)
  assert.equal(writes(), 0)
  assert.deepEqual(user.current.completed, {})
  await user.importGuest()
  assert.equal(writes(), 1)
  assert.equal(storage.getItem(guestKey), backup)
  const other = new ProgressStore(items, storage, accountKey('test', 'other'), cloud().remote)
  assert.deepEqual(other.current.completed, {})
  assert.equal(new ProgressStore(items, storage, key, remote).firstLogin, false)
})

test('only built-in result fields leave the device and a pull preserves songs and drafts', async () => {
  const { remote, row } = cloud()
  const user = new ProgressStore(items, device(), key, remote)
  const song = { id: 'song-test', title: 'Personal', lyrics: 'Secret lyrics' }
  const local = finish({ ...user.current, songs: [song] }, songItems(song)[0])
  user.save(local)
  assert.equal(user.dirty, false)
  const next = finish(local)
  Object.assign(next.completed.a, { private: 'secret' })
  Object.assign(next.learning.history[1], { private: 'secret' })
  user.save(next)
  await user.sync()
  const payload = row()!.payload
  assert.deepEqual(Object.keys(payload).sort(), ['completed', 'history', 'memory'])
  assert.deepEqual(Object.keys(payload.completed), ['a'])
  assert.equal(payload.history.length, 1)
  assert.doesNotMatch(JSON.stringify(payload), /secret|song-test|lyrics|Personal/i)
  const other = new ProgressStore(items, device(), key, remote)
  other.save({ ...local, draft: freshDraft('b') })
  const draft = input(other.current, items[1], 'G')
  other.save(draft)
  await other.sync()
  assert.deepEqual(other.current.draft, draft.draft)
  assert.deepEqual(other.current.songs, [song])
  assert.equal(other.current.learning.history.length, 2)
  assert.deepEqual(other.current.learning.memory.a, next.learning.memory.a)
  parseBackup(JSON.stringify(other.current), items)
})

test('offline progress survives a reload and uploads once after reconnecting', async () => {
  const storage = device()
  const { remote, writes } = cloud()
  const offline = new ProgressStore(items, storage, key, {
    ...remote, read: async () => { throw Error('offline') },
  })
  offline.save(finish(offline.current))
  await offline.sync()
  assert.equal(offline.status, 'failed')
  const back = new ProgressStore(items, storage, key, remote)
  assert.ok(back.dirty)
  await back.sync()
  await back.sync()
  assert.equal(back.status, 'synced')
  assert.equal(writes(), 1)
})

test('two devices keep conflicting results until the learner selects a copy', async () => {
  const { remote, writes, row } = cloud()
  const one = new ProgressStore(items, device(), key, remote)
  const two = new ProgressStore(items, device(), key, remote)
  one.save(finish(one.current))
  two.save(finish(two.current, items[1]))
  await Promise.all([one.sync(), two.sync()])
  assert.equal(two.status, 'conflict')
  assert.deepEqual(Object.keys(two.current.completed), ['b'])
  assert.deepEqual(Object.keys(two.conflict!.data.completed), ['a'])
  await two.sync()
  assert.equal(writes(), 1)
  await two.resolve(true)
  assert.deepEqual(two.current.completed, one.current.completed)
  parseBackup(JSON.stringify(two.current), items)
  one.save(finish(one.current))
  await one.sync()
  two.save(finish(two.current, items[1]))
  await two.sync()
  assert.equal(two.status, 'conflict')
  await two.resolve(false)
  assert.equal(writes(), 3)
  assert.deepEqual(row()!.payload.completed, two.current.completed)
})

test('a completion during upload stays pending for the next sync', async () => {
  const { remote, row } = cloud()
  const user = new ProgressStore(items, device(), key, {
    ...remote,
    async write(expected, payload) {
      user.save(finish(user.current, items[1]))
      return remote.write(expected, payload)
    },
  })
  user.save(finish(user.current))
  await user.sync()
  assert.equal(user.status, 'pending')
  assert.ok(user.dirty)
  assert.deepEqual(Object.keys(row()!.payload.completed), ['a'])
})

test('a late read after sign-out cannot write or replace cached progress', async () => {
  const storage = device()
  const { remote, writes } = cloud()
  const user = new ProgressStore(items, storage, key, remote)
  user.save(finish(user.current))
  const pending = user.sync()
  user.stop()
  await pending
  assert.equal(writes(), 0)
  assert.ok(new ProgressStore(items, storage, key, remote).dirty)
})

test('a newer curriculum or invalid cloud payload blocks writes without losing local progress', async () => {
  const { remote, writes } = cloud()
  const payload = results(finish(initial('a')), new Set(['a']))
  for (const value of [{ ...payload, completed: { unknown: payload.completed.a } },
    { ...payload, memory: null }, { ...payload, history: [{ id: 'b' }] }]) {
    const user = new ProgressStore(items, device(), key, {
      ...remote, read: async () => ({ revision: '1', schema_version: 1, payload: value as typeof payload }),
    })
    user.save(finish(user.current, items[1]))
    await user.sync()
    assert.equal(user.status, 'invalid')
    assert.deepEqual(Object.keys(user.current.completed), ['b'])
  }
  assert.equal(writes(), 0)
})

test('deleting results clears clean copies and conflicts with offline work', async () => {
  const { remote, row } = cloud()
  const users = [1, 2, 3].map(() => new ProgressStore(items, device(), key, remote))
  users[0].save(finish(users[0].current))
  for (const user of users) await user.sync()
  users[2].save(finish(users[2].current, items[1]))
  await users[0].remove()
  assert.equal(row(), null)
  for (const user of users) await user.sync()
  assert.deepEqual(users[1].current.completed, {})
  assert.equal(users[2].status, 'conflict')
  assert.equal(row(), null)
})

test('a smart round queues completed results and uploads at the summary', async () => {
  const { remote, writes } = cloud()
  const user = new ProgressStore(items, device(), key, remote)
  const state = user.current
  state.settings.mode = 'smart'
  state.learning.round = createRound(state, ['a'], 'a', ['a'])
  for (const char of items[0].text) user.save(input(user.current, items[0], char))
  assert.ok(user.dirty)
  assert.equal(writes(), 0)
  const learning = user.current.learning
  user.save({ ...user.current, learning: { ...learning, round: { ...learning.round!, finished: true } } })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(writes(), 1)
  assert.equal(user.status, 'synced')
})

test('a lost server reply does not duplicate results or cause a false conflict', async () => {
  const { remote, writes } = cloud()
  const user = new ProgressStore(items, device(), key, {
    ...remote,
    async write(expected, payload) {
      await remote.write(expected, payload)
      throw Error('connection lost')
    },
  })
  user.save(finish(user.current))
  await user.sync()
  assert.equal(user.status, 'failed')
  await user.sync()
  assert.equal(user.status, 'synced')
  assert.equal(writes(), 1)
  assert.equal(user.current.learning.history.length, 1)
})
