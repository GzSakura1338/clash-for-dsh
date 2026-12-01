/**
 * Offline test for the profile store and the enhance pipeline.
 *
 * Runs without mihomo, without DSH and without touching a live profile: the
 * store is pointed at a temp directory, so `node --test test/` is a safe gate
 * for both modules.
 */

import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { enhance, mergeDeep, applySequence, appendProxiesToSelector, runScript, enforceControlPlane } from '../lib/enhance.js'
import { ProfileStore, ProfileStoreError, publicItem } from '../lib/profile-store.js'

async function tempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'clash-profile-'))
  return { dir, store: await new ProfileStore({ dir }).load() }
}

test('store creates, persists, and restores items', async () => {
  const { dir, store } = await tempStore()
  const remote = await store.create({ type: 'remote', name: 'Sub', url: 'https://sub.example.com/link?token=secret' })
  await store.writeFile(remote.uid, 'proxies: []\n')

  const reopened = await new ProfileStore({ dir }).load()
  assert.equal(reopened.list().length, 1)
  assert.equal(reopened.list()[0].name, 'Sub')
  assert.equal(reopened.list()[0].url, 'https://sub.example.com/link?token=secret')
  assert.equal(publicItem(reopened.list()[0]).url, undefined)
  assert.equal(publicItem(reopened.list()[0]).urlHost, 'sub.example.com')
})

test('store rejects bad uids, types, and non-current pointers', async () => {
  const { store } = await tempStore()
  assert.throws(() => store.get('../../etc/passwd'), ProfileStoreError)
  await assert.rejects(() => store.create({ type: 'tun', name: 'x' }), ProfileStoreError)
  const merge = await store.create({ type: 'merge', name: 'm' })
  await assert.rejects(() => store.setCurrent(merge.uid), ProfileStoreError)
})

test('store clears the current pointer when the current item is removed', async () => {
  const { store } = await tempStore()
  const local = await store.create({ type: 'local', name: 'Local', content: 'proxies: []\n' })
  await store.setCurrent(local.uid)
  assert.equal(store.currentItem().name, 'Local')
  await store.remove(local.uid)
  assert.equal(store.currentItem(), null)
})

test('mergeDeep recurses mappings and replaces arrays', () => {
  const merged = mergeDeep({ a: { x: 1, list: [1, 2] }, b: 1 }, { a: { y: 2, list: [3] }, c: 3 })
  assert.deepEqual(merged, { a: { x: 1, list: [3], y: 2 }, b: 1, c: 3 })
})

test('applySequence prepends, appends, and deletes by name', () => {
  const config = { proxies: [{ name: 'old' }, { name: 'keep' }] }
  const next = applySequence(config, 'proxies', { prepend: [{ name: 'new' }], delete: ['old'] })
  assert.deepEqual(next.proxies.map(p => p.name), ['new', 'keep'])
})

test('appendProxiesToSelector only extends select groups', () => {
  const config = {
    proxies: [{ name: 'n1' }],
    'proxy-groups': [{ name: 'G', type: 'select', proxies: ['DIRECT'] }, { name: 'U', type: 'url-test', proxies: [] }],
  }
  const next = appendProxiesToSelector(config, ['n1'])
  assert.deepEqual(next['proxy-groups'][0].proxies, ['DIRECT', 'n1'])
  assert.deepEqual(next['proxy-groups'][1].proxies, [])
})

test('runScript reports a missing main and a thrown error without losing config', () => {
  assert.equal(runScript('const x = 1', { a: 1 }).ok, false)
  assert.equal(runScript('function main() { throw new Error("boom") }', { a: 1 }).ok, false)
  const ok = runScript('function main(c) { c.added = 1; return c }', { a: 1 })
  assert.equal(ok.ok, true)
  assert.deepEqual(ok.config, { a: 1, added: 1 })
})

test('enforceControlPlane keeps unset settings untouched', () => {
  const out = enforceControlPlane({ 'mixed-port': 7890, mode: 'rule' }, { mixedPort: 39187 })
  assert.equal(out['mixed-port'], 39187)
  assert.equal(out.mode, 'rule')
})

test('enhance applies profile, sequence, merge, script, then enforces the control plane', async () => {
  const { store } = await tempStore()

  const base = await store.create({ type: 'local', name: 'Base', content: `
mixed-port: 7890
mode: rule
proxies:
  - {name: node-a, type: ss, server: 1.2.3.4, port: 8388, cipher: aes-128-gcm, password: pw}
proxy-groups:
  - {name: G, type: select, proxies: [node-a, DIRECT]}
rules:
  - MATCH,DIRECT
` })
  await store.setCurrent(base.uid)

  const seq = await store.create({ type: 'proxies', name: 'Nodes', content: `
append:
  - {name: node-b, type: ss, server: 5.6.7.8, port: 8388, cipher: aes-128-gcm, password: pw}
` })
  const merge = await store.create({ type: 'merge', name: 'Global merge', content: 'log-level: debug\n' })
  const script = await store.create({ type: 'script', name: 'Script', content:
    'function main(c) { c.rules.unshift("DOMAIN-SUFFIX,example.com,G"); return c }' })
  assert.ok(seq.uid && merge.uid && script.uid)

  const result = await enhance({ store, settings: { mixedPort: 39187, externalController: '127.0.0.1:41385', mode: 'global' } })

  assert.equal(result.config['mixed-port'], 39187)
  assert.equal(result.config['external-controller'], '127.0.0.1:41385')
  assert.equal(result.config.mode, 'global')
  assert.equal(result.config['log-level'], 'debug')
  assert.deepEqual(result.config.proxies.map(p => p.name), ['node-a', 'node-b'])
  assert.deepEqual(result.config['proxy-groups'][0].proxies, ['node-a', 'DIRECT', 'node-b'])
  assert.equal(result.config.rules[0], 'DOMAIN-SUFFIX,example.com,G')
  assert.deepEqual(result.errors, [])
  assert.equal(result.applied.merges.length, 1)
  assert.equal(result.applied.scripts.length, 1)
  assert.ok(result.notes.some(note => note.includes('overrode mixed-port')))
})

test('enhance reports a broken script but still returns a usable config', async () => {
  const { store } = await tempStore()
  const local = await store.create({ type: 'local', name: 'Base', content: 'proxies: []\n' })
  await store.setCurrent(local.uid)
  const script = await store.create({ type: 'script', name: 'Bad', content: 'function main() { throw new Error("boom") }' })
  const result = await enhance({ store, settings: { mixedPort: 39187 } })
  assert.equal(result.errors.length, 1)
  assert.equal(result.errors[0].stage, `script:${script.uid}`)
  assert.equal(result.config['mixed-port'], 39187)
})
