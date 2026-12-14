import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BACKEND_SESSION_STORAGE_KEY,
  clearBackendSessionToken,
  readBackendSessionToken,
  storeBackendSessionToken,
} from './backendSession'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  }
}

/**
 * The session marker must die with the tab: it lives in sessionStorage, and a
 * token an older build left in localStorage is discarded rather than reused.
 */
describe('backend session storage', () => {
  let local: Storage
  let session: Storage

  beforeEach(() => {
    local = memoryStorage()
    session = memoryStorage()
    vi.stubGlobal('window', { localStorage: local, sessionStorage: session })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stores the session in sessionStorage, never localStorage', () => {
    storeBackendSessionToken('cookie-session')
    expect(session.getItem(BACKEND_SESSION_STORAGE_KEY)).toBe('cookie-session')
    expect(local.getItem(BACKEND_SESSION_STORAGE_KEY)).toBeNull()
    expect(readBackendSessionToken()).toBe('cookie-session')
  })

  it('drops a legacy localStorage token instead of reusing it', () => {
    local.setItem(BACKEND_SESSION_STORAGE_KEY, 'old-long-lived-token')
    expect(readBackendSessionToken()).toBeNull()
    expect(local.getItem(BACKEND_SESSION_STORAGE_KEY)).toBeNull()
  })

  it('clears both storages', () => {
    storeBackendSessionToken('t')
    local.setItem(BACKEND_SESSION_STORAGE_KEY, 'legacy')
    clearBackendSessionToken()
    expect(session.getItem(BACKEND_SESSION_STORAGE_KEY)).toBeNull()
    expect(local.getItem(BACKEND_SESSION_STORAGE_KEY)).toBeNull()
  })
})
