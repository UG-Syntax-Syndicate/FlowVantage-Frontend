import type { InventoryItem } from '../../types/inventory'

export interface InventoryCardStats {
  isFiltered: boolean
  itemCount: number
  lowStockCount: number
}

/**
 * Figures for the inventory stat cards. With a category or search filter active
 * they count only the matching, non-archived items; otherwise the item count
 * covers the catalogue and low stock comes from the server's low-stock list.
 */
export function inventoryCardStats(
  filtered: InventoryItem[],
  serverLowStock: InventoryItem[],
  categoryFilter: string,
  allCategories: string,
  searchQuery: string,
): InventoryCardStats {
  const isFiltered = categoryFilter !== allCategories || searchQuery.trim() !== ''
  const active = filtered.filter((item) => !item.archivedAt)
  return {
    isFiltered,
    itemCount: active.length,
    lowStockCount: isFiltered ? active.filter((item) => item.lowStock).length : serverLowStock.length,
  }
}
