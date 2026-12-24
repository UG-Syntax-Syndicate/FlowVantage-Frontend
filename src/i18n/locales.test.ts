import { describe, expect, it } from 'vitest'
import de from './locales/de.json'
import en from './locales/en.json'
import es from './locales/es.json'
import fr from './locales/fr.json'
import nl from './locales/nl.json'

type Tree = { [key: string]: string | Tree }

const LOCALES: Record<string, Tree> = { en, nl, es, fr, de }
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/

function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>()
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') out.set(path, value)
    else for (const [k, v] of flatten(value, path)) out.set(k, v)
  }
  return out
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((match) => match[1]).sort()
}

function tags(value: string): string[] {
  return [...value.matchAll(/<\/?(\w+)>/g)].map((match) => match[0]).sort()
}

const flat = Object.fromEntries(Object.entries(LOCALES).map(([lang, tree]) => [lang, flatten(tree)]))
const english = flat.en

describe('locale files', () => {
  for (const lang of Object.keys(LOCALES).filter((l) => l !== 'en')) {
    describe(lang, () => {
      it('has exactly the same keys as English', () => {
        const keys = flat[lang]
        expect([...english.keys()].filter((key) => !keys.has(key))).toEqual([])
        expect([...keys.keys()].filter((key) => !english.has(key))).toEqual([])
      })

      it('uses the same interpolation placeholders and markup tags as English', () => {
        const mismatches: string[] = []
        for (const [key, value] of flat[lang]) {
          const source = english.get(key)
          if (source === undefined) continue
          // A plural form may drop {{count}} (e.g. "one item" spelled out), but never invent one.
          const expected = placeholders(source)
          const actual = placeholders(value)
          const placeholdersOk = PLURAL_SUFFIX.test(key)
            ? actual.every((name) => expected.includes(name))
            : actual.join() === expected.join()
          if (!placeholdersOk || tags(value).join() !== tags(source).join()) mismatches.push(key)
        }
        expect(mismatches).toEqual([])
      })
    })
  }

  it('pairs every plural key with an _other form', () => {
    for (const keys of Object.values(flat)) {
      const missing = [...keys.keys()]
        .filter((key) => key.endsWith('_one'))
        .filter((key) => !keys.has(key.replace(/_one$/, '_other')))
      expect(missing).toEqual([])
    }
  })

  it('contains no encoding damage', () => {
    // A "?" glued between letters is what a lost accented character looked like (e.g. "T?ches").
    const damaged: string[] = []
    for (const [lang, keys] of Object.entries(flat)) {
      for (const [key, value] of keys) {
        if (/\p{L}\?\p{L}/u.test(value) || value.includes('�')) damaged.push(`${lang}:${key}`)
      }
    }
    expect(damaged).toEqual([])
  })
})

describe('translation keys used in the source', () => {
  // Every app source file's text, keyed by path; tests and the locale files themselves are left out.
  const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!./locales/**'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })

  // Not translation keys: audit-event and WhatsApp event names that happen to share a namespace.
  const NOT_KEYS = new Set(['auth.sessionExchange', 'auth.sessionRefresh', 'inventory.low_stock'])

  it('all exist in English', () => {
    const known = new Set([...english.keys()].map((key) => key.replace(PLURAL_SUFFIX, '')))
    // A literal may also name a group that is completed at runtime, e.g. t(`status.task.${status}`).
    const isGroup = (literal: string) => [...known].some((key) => key.startsWith(`${literal}.`))
    const namespaces = Object.keys(en).join('|')
    // Every quoted "namespace.key" string, whether passed to t() directly or kept in a constant.
    const literal = new RegExp(`['"]((?:${namespaces})\\.[\\w.]+)['"]`, 'g')
    const missing: string[] = []
    expect(Object.keys(sources).length).toBeGreaterThan(100)
    for (const [file, text] of Object.entries(sources)) {
      for (const match of text.matchAll(literal)) {
        const key = match[1]
        if (!known.has(key) && !NOT_KEYS.has(key) && !isGroup(key)) missing.push(`${key} (${file})`)
      }
    }
    expect(missing).toEqual([])
  })
})
