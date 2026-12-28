import assert from 'node:assert/strict'
import test from 'node:test'
import { fingering } from '../src/fingering.ts'

test('each unshifted key uses its touch typing finger', () => {
  const rows = [
    ['`1234567890-=', 'AASDFFJJKL;;;'],
    ['qwertyuiop[]\\', 'ASDFFJJKL;;;;'],
    ["asdfghjkl;'", 'ASDFFJJKL;;'],
    ['zxcvbnm,./', 'ASDFFJJKL;'],
  ]
  for (const [keys, homes] of rows) {
    for (const [i, key] of [...keys].entries()) {
      const hint = fingering(key)
      assert.equal(hint?.key, key.toUpperCase(), key)
      assert.equal(hint.finger.home, homes[i], key)
      assert.equal(hint.shift, undefined, key)
    }
  }
  assert.equal(fingering(' ')?.finger.name, '右拇指')
  assert.equal(fingering(' ')?.key, 'Space')
})

test('capitals and symbols use the base key and the opposite Shift', () => {
  const symbols = '~!@#$%^&*()_+{}|:"<>?'
  const bases = "`1234567890-=[]\\;',./"
  for (const [i, char] of [...symbols + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].entries()) {
    const base = fingering(bases[i] ?? char.toLowerCase())
    assert.ok(base)
    const shift = base.finger.side === 'left' ? 'ShiftRight' : 'ShiftLeft'
    assert.deepEqual(fingering(char), { ...base, shift }, char)
  }
})

test('hidden, completed and unsupported targets have no finger hint', () => {
  for (const target of [undefined, '', 'Enter', '。', '\n']) {
    assert.equal(fingering(target), undefined)
  }
})
