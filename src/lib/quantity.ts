import { currentLocale } from '../i18n'

/**
 * Stock quantities can be fractional (metres of cable, kilos of cement), and
 * the backend stores them as exact decimals. Anything the browser derives
 * from two of them - available = on hand - reserved - goes through floating
 * point, so it is rounded back before display: 0.3 - 0.1 is otherwise
 * 0.19999999999999998.
 */
export function roundQuantity(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

/** A quantity for display: up to three decimals, thousands separated, no trailing zeros. */
export function formatQuantity(value: number): string {
  return new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 3 }).format(roundQuantity(value))
}
