import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { languages } from '../i18n/index.js'

const shape = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? shape(v).map((x) => `${k}.${x}`) : [`${k}:${typeof v}:${v.length > 0 || typeof v === 'function'}`])).sort()

test('every language has every text, and takes the same values', () => {
  for (const [code, texts] of Object.entries(languages)) {
    assert.deepEqual(shape(texts), shape(languages.en), code)
    for (const [key, text] of Object.entries(texts)) if (typeof text === 'function') assert.equal(text.length, languages.en[key].length, `${code}: ${key}`)
  }
})

test('every text is used by the app', async () => {
  const app = await readFile(new URL('../app.js', import.meta.url), 'utf8')
  for (const key of Object.keys(languages.en)) assert.ok(new RegExp(`(t|l)\\.${key}\\b|t\\[`).test(app) && (app.includes(`.${key}`) || ['base', 'middle', 'top'].includes(key)), key)
})

test('the offline copy holds every file of the app', async () => {
  const worker = await readFile(new URL('../sw.js', import.meta.url), 'utf8')
  for (const file of await readdir(new URL('../i18n', import.meta.url))) assert.ok(worker.includes(`i18n/${file}`), file)
  const app = await readFile(new URL('../app.js', import.meta.url), 'utf8')
  for (const [, file] of app.matchAll(/from '\.\/(.+?)'/g)) assert.ok(worker.includes(file), file)
})
