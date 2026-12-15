import assert from 'node:assert/strict'
import test from 'node:test'
import { shareLinks } from '../src/services/share.ts'

test('sharing keeps the site path and removes query parameters and fragments', () => {
  const links = shareLinks('https://example.org:8443/studio/?source=test#stats', '句练')
  assert.equal(links.url, 'https://example.org:8443/studio/')
  assert.equal(new URL(links.x).searchParams.get('url'), links.url)
  assert.equal(new URL(links.facebook).searchParams.get('u'), links.url)
})

test('share links preserve Chinese titles and special characters in site paths', () => {
  const title = '句练 · English & Chinese'
  const site = 'https://example.org/a+b&c/'
  const links = shareLinks(site, title)
  const x = new URL(links.x)
  const facebook = new URL(links.facebook)
  assert.equal(x.origin + x.pathname, 'https://x.com/intent/tweet')
  assert.deepEqual(Object.fromEntries(x.searchParams), { text: title, url: site })
  assert.equal(facebook.origin + facebook.pathname, 'https://www.facebook.com/sharer/sharer.php')
  assert.deepEqual(Object.fromEntries(facebook.searchParams), { u: site })
})
