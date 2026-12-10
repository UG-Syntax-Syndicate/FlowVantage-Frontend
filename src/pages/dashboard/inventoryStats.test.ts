import { describe, expect, it } from 'vitest'
import type { InventoryItem } from '../../types/inventory'
import { inventoryCardStats } from './inventoryStats'

const ALL = 'All categories'

function item(overrides: Partial<InventoryItem>): InventoryItem {
  return {
    id: 'i',
    workspaceId: 'w',
    sku: null,
    name: 'Item',
    description: null,
    unit: 'pcs',
    unitCostMinor: 100,
    currency: 'GHS',
    category: null,
    condition: 'new',
    reorderThreshold: null,
    supplierId: null,
    archivedAt: null,
    createdAt: '2026-01-01T00:00:00Z',
    onHand: 0,
    allocated: 0,
    available: 0,
    lowStock: false,
    ...overrides,
  }
}

const cable = item({ id: 'a', category: 'Electricals', lowStock: true })
const plug = item({ id: 'b', category: 'Electricals' })
const oldFuse = item({ id: 'c', category: 'Electricals', lowStock: true, archivedAt: '2026-02-01T00:00:00Z' })
const pipe = item({ id: 'd', category: 'Plumbing', lowStock: true })

describe('inventoryCardStats', () => {
  it('uses the whole catalogue and the server low-stock list when nothing is filtered', () => {
    const stats = inventoryCardStats([cable, plug, pipe], [cable, pipe], ALL, ALL, '  ')
    expect(stats).toEqual({ isFiltered: false, itemCount: 3, lowStockCount: 2 })
  })

  it('counts only matching, non-archived items when a category is chosen', () => {
    const stats = inventoryCardStats([cable, plug, oldFuse], [cable, pipe], 'Electricals', ALL, '')
    expect(stats).toEqual({ isFiltered: true, itemCount: 2, lowStockCount: 1 })
  })

  it('treats a search query as a filter', () => {
    const stats = inventoryCardStats([pipe], [cable, pipe], ALL, ALL, 'pipe')
    expect(stats).toEqual({ isFiltered: true, itemCount: 1, lowStockCount: 1 })
  })
})

describe('inventoryCardStats with a condition filter', () => {
  it('counts only matching items when another filter such as condition is active', () => {
    const used = item({ id: 'u', condition: 'used', lowStock: true })
    const stats = inventoryCardStats([used], [used, item({ id: 'x', lowStock: true })], ALL, ALL, '', true)
    expect(stats).toEqual({ isFiltered: true, itemCount: 1, lowStockCount: 1 })
  })
})
