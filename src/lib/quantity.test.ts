import { describe, expect, it } from 'vitest'
import { formatQuantity, roundQuantity } from './quantity'

describe('roundQuantity', () => {
  it('removes floating-point noise from a derived quantity', () => {
    expect(roundQuantity(0.3 - 0.1)).toBe(0.2)
    expect(roundQuantity(10 - 7.7)).toBe(2.3)
  })

  it('leaves whole and negative quantities alone', () => {
    expect(roundQuantity(12)).toBe(12)
    expect(roundQuantity(-2)).toBe(-2)
  })
})

describe('formatQuantity', () => {
  it('shows at most three decimals and drops trailing zeros', () => {
    expect(formatQuantity(2.5)).toBe(new Intl.NumberFormat(undefined).format(2.5))
    expect(formatQuantity(0.1 + 0.2)).toBe(new Intl.NumberFormat(undefined).format(0.3))
    expect(formatQuantity(1 / 3)).toBe(new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(0.333))
  })
})
