import { describe, expect, it } from 'vitest'
import { InventoryItemInputSchema } from './inventory'

const base = { name: 'Drill', unit: 'each', unitCost: '10', currency: 'GHS', condition: 'new' as const }

describe('InventoryItemInputSchema', () => {
  it('keeps an empty reorder threshold empty, meaning "do not track"', () => {
    expect(InventoryItemInputSchema.parse({ ...base, reorderThreshold: '' }).reorderThreshold).toBe('')
  })

  it('still accepts a threshold of zero and other numbers', () => {
    expect(InventoryItemInputSchema.parse({ ...base, reorderThreshold: '0' }).reorderThreshold).toBe(0)
    expect(InventoryItemInputSchema.parse({ ...base, reorderThreshold: '5' }).reorderThreshold).toBe(5)
  })

  it('treats an empty opening quantity as none and rejects a negative one', () => {
    expect(InventoryItemInputSchema.parse({ ...base, openingQuantity: '' }).openingQuantity).toBe('')
    expect(InventoryItemInputSchema.parse({ ...base, openingQuantity: '10.5' }).openingQuantity).toBe(10.5)
    expect(InventoryItemInputSchema.safeParse({ ...base, openingQuantity: '-1' }).success).toBe(false)
  })

  it('accepts only the known conditions', () => {
    expect(InventoryItemInputSchema.safeParse({ ...base, condition: 'fairly_used' }).success).toBe(true)
    expect(InventoryItemInputSchema.safeParse({ ...base, condition: 'mint' }).success).toBe(false)
  })
})
