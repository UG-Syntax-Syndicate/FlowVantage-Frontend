import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowUpDown,
  ChevronDown,
  MapPin,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  Repeat,
  Search,
  TriangleAlert,
} from 'lucide-react'
import { PageHeaderBar } from '../../components/dashboard/PageHeaderBar'
import { StatCard } from '../../components/dashboard/StatCard'
import { inventoryCardStats } from './inventoryStats'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import { Button } from '../../components/ui/button'
import { Switch } from '../../components/ui/switch'
import { Label } from '../../components/ui/label'
import { TableRowsSkeleton } from '../../components/common/skeletons/TableRowsSkeleton'
import { Pagination, type PageSize } from '../../components/common/Pagination'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { ItemFormModal } from '../../components/inventory/ItemFormModal'
import { ItemDetailSheet } from '../../components/inventory/ItemDetailSheet'
import { RecordMovementModal } from '../../components/inventory/RecordMovementModal'
import { TransferStockModal } from '../../components/inventory/TransferStockModal'
import { ReserveStockModal } from '../../components/inventory/ReserveStockModal'
import { LocationsSuppliersSheet } from '../../components/inventory/LocationsSuppliersSheet'
import {
  useArchiveInventoryItem,
  useInventoryItems,
  useInventoryValuation,
  useLowStock,
} from '../../hooks/useInventoryData'
import { formatMoneyMinor } from '../../lib/money'
import { showToast } from '../../lib/toast'
import { formatQuantity } from '../../lib/quantity'
import { ITEM_CONDITIONS, ITEM_CONDITION_LABELS, type InventoryItem, type ItemCondition } from '../../types/inventory'

const ALL_CATEGORIES = '__all_categories__'
const ALL_CONDITIONS = 'all'

const CONDITION_STYLES: Record<ItemCondition, string> = {
  new: 'bg-sky-50 text-sky-700',
  like_new: 'bg-sky-50 text-sky-700',
  fairly_used: 'bg-amber-50 text-amber-700',
  used: 'bg-slate-100 text-slate-600',
  refurbished: 'bg-violet-50 text-violet-700',
  damaged: 'bg-rose-50 text-rose-600',
}

type SortField = 'name' | 'sku' | 'category' | 'condition' | 'onHand' | 'available' | 'unitCostMinor'
type SortDir = 'asc' | 'desc'

const COLUMNS: { key: SortField; labelKey: string; numeric?: boolean }[] = [
  { key: 'name', labelKey: 'inventory.columns.item' },
  { key: 'sku', labelKey: 'inventory.columns.sku' },
  { key: 'category', labelKey: 'inventory.columns.category' },
  { key: 'condition', labelKey: 'inventory.columns.condition' },
  { key: 'onHand', labelKey: 'inventory.columns.inHand', numeric: true },
  { key: 'available', labelKey: 'inventory.columns.available', numeric: true },
  { key: 'unitCostMinor', labelKey: 'inventory.columns.unitCost', numeric: true },
]

/** Which modal is open. One piece of state rather than six booleans, so two cannot open at once. */
type ActiveModal =
  | { kind: 'none' }
  | { kind: 'item'; item: InventoryItem | null }
  | { kind: 'movement'; itemId?: string }
  | { kind: 'transfer'; itemId?: string }
  | { kind: 'reserve'; itemId?: string }
  | { kind: 'references' }

function compare(a: InventoryItem, b: InventoryItem, field: SortField): number {
  const left = a[field]
  const right = b[field]
  if (typeof left === 'number' && typeof right === 'number') return left - right
  return String(left ?? '').localeCompare(String(right ?? ''))
}

export function InventoryPage() {
  const { t } = useTranslation()
  const [includeArchived, setIncludeArchived] = useState(false)
  const { data: items = [], isLoading } = useInventoryItems(includeArchived)
  const { data: lowStock = [] } = useLowStock()
  const { data: valuation = [] } = useInventoryValuation()
  const archiveItem = useArchiveInventoryItem()

  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES)
  const [conditionFilter, setConditionFilter] = useState<string>(ALL_CONDITIONS)
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [pageSize, setPageSize] = useState<PageSize>(25)
  const [page, setPage] = useState(1)
  const [viewingItemId, setViewingItemId] = useState<string | null>(null)
  const [modal, setModal] = useState<ActiveModal>({ kind: 'none' })
  const [archivingItem, setArchivingItem] = useState<InventoryItem | null>(null)

  const categories = useMemo(
    () => [
      ALL_CATEGORIES,
      ...Array.from(new Set(items.map((item) => item.category).filter(Boolean) as string[])).sort(),
    ],
    [items],
  )

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return items.filter((item) => {
      if (categoryFilter !== ALL_CATEGORIES && item.category !== categoryFilter) return false
      if (conditionFilter !== ALL_CONDITIONS && item.condition !== conditionFilter) return false
      if (!query) return true
      return `${item.name} ${item.sku ?? ''} ${item.category ?? ''} ${ITEM_CONDITION_LABELS[item.condition]}`
        .toLowerCase()
        .includes(query)
    })
  }, [items, categoryFilter, conditionFilter, searchQuery])

  // The first two cards follow the category and search filter. The valuation
  // is a server total for the whole workspace, so its label says so instead.
  const { isFiltered, itemCount, lowStockCount } = inventoryCardStats(
    filtered,
    lowStock,
    categoryFilter,
    ALL_CATEGORIES,
    searchQuery,
    conditionFilter !== ALL_CONDITIONS,
  )

  const sorted = useMemo(() => {
    if (!sortField) return filtered
    const dir = sortDir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => compare(a, b, sortField) * dir)
  }, [filtered, sortField, sortDir])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageItems = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const viewingItem = items.find((item) => item.id === viewingItemId)

  // Valuation comes back per currency, because a workspace can hold stock
  // priced in more than one. Summing across currencies would be meaningless, so
  // they are joined for display instead.
  const valuationLabel =
    valuation.length === 0
      ? formatMoneyMinor(0)
      : valuation.map((entry) => formatMoneyMinor(entry.valueMinor, entry.currency)).join(' · ')

  function updateFilters(update: () => void) {
    update()
    setPage(1)
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((direction) => (direction === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  async function confirmArchive() {
    if (!archivingItem) return
    try {
      await archiveItem.mutateAsync(archivingItem.id)
      showToast('success', t('inventory.archive.archivedToast', { name: archivingItem.name }))
      // Closing the detail sheet too: it is showing a row that has just left
      // the default list.
      setViewingItemId(null)
    } catch {
      showToast('error', t('inventory.archive.errorToast'))
    } finally {
      setArchivingItem(null)
    }
  }

  const hasNoItems = !isLoading && items.length === 0
  const allCategoriesLabel = t('inventory.allCategories')
  const categoryLabel = categoryFilter === ALL_CATEGORIES ? allCategoriesLabel : categoryFilter

  return (
    <div className="flex flex-col gap-6 p-6 sm:p-8">
      <PageHeaderBar
        title={t('inventory.title')}
        subtitle={t('inventory.subtitle')}
        showSearch={false}
      />

      <div className="flex flex-wrap gap-4">
        <StatCard
          icon={Package}
          label={isFiltered ? t('inventory.kpi.matchingItems') : t('inventory.kpi.inCatalogue')}
          value={itemCount}
          variant="primary"
          shadowClass="shadow-[0px_10px_30px_0px_rgba(236,114,29,0.28)]"
        />
        <StatCard
          icon={TriangleAlert}
          label={isFiltered ? t('inventory.kpi.matchingLowStock') : t('inventory.kpi.lowStock')}
          value={lowStockCount}
          variant="default"
          shadowClass="shadow-[0px_10px_40px_10px_rgba(152,150,163,0.16)]"
        />
        <StatCard
          icon={PackagePlus}
          label={isFiltered ? t('inventory.kpi.stockOnHandFiltered') : t('inventory.kpi.stockOnHand')}
          value={valuationLabel}
          variant="default"
          shadowClass="shadow-[0px_10px_40px_10px_rgba(152,150,163,0.16)]"
        />
      </div>

      {lowStock.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <TriangleAlert size={16} strokeWidth={2} className="shrink-0" />
          <span>
            {lowStock.length === 1
              ? t('inventory.lowStock.single', { name: lowStock[0].name })
              : t('inventory.lowStock.many', { count: lowStock.length })}
          </span>
          {lowStock.length > 1 && (
            <span className="font-medium">
              {lowStock
                .slice(0, 4)
                .map((item) => item.name)
                .join(', ')}
              {lowStock.length > 4
                ? ` ${t('inventory.lowStock.andMore', { count: lowStock.length - 4 })}`
                : ''}
            </span>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-line bg-white shadow-[0px_10px_40px_10px_rgba(152,150,163,0.16)]">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2 text-sm transition focus-within:bg-slate-200/70">
              <Search size={16} strokeWidth={1.9} className="shrink-0 text-slate-400" />
              <input
                type="search"
                aria-label={t('inventory.searchAriaLabel')}
                placeholder={t('inventory.searchPlaceholder')}
                value={searchQuery}
                onChange={(event) => updateFilters(() => setSearchQuery(event.target.value))}
                className="w-full min-w-0 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" size="sm" variant="outline" className="max-w-[12rem]">
                    <span className="truncate">{categoryLabel}</span>
                    <ChevronDown size={14} strokeWidth={2} className="shrink-0" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="max-h-72 w-52 overflow-y-auto">
                  <DropdownMenuRadioGroup
                    value={categoryFilter}
                    onValueChange={(value) => updateFilters(() => setCategoryFilter(value))}
                  >
                    {categories.map((category) => (
                      <DropdownMenuRadioItem key={category} value={category} className="px-2 py-1.5">
                        {category === ALL_CATEGORIES ? allCategoriesLabel : category}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" size="sm" variant="outline">
                    {conditionFilter === ALL_CONDITIONS
                      ? t('inventory.allConditions')
                      : ITEM_CONDITION_LABELS[conditionFilter as ItemCondition]}
                    <ChevronDown size={14} strokeWidth={2} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-44">
                  <DropdownMenuRadioGroup
                    value={conditionFilter}
                    onValueChange={(value) => updateFilters(() => setConditionFilter(value))}
                  >
                    <DropdownMenuRadioItem value={ALL_CONDITIONS} className="px-2 py-1.5">
                      {t('inventory.allConditions')}
                    </DropdownMenuRadioItem>
                    {ITEM_CONDITIONS.map((condition) => (
                      <DropdownMenuRadioItem key={condition} value={condition} className="px-2 py-1.5">
                        {ITEM_CONDITION_LABELS[condition]}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <div className="ml-auto flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" size="sm" variant="outline">
                      {t('inventory.record')}
                      <ChevronDown size={14} strokeWidth={2} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem onSelect={() => setModal({ kind: 'movement' })}>
                      <PackagePlus size={14} strokeWidth={2} />
                      {t('inventory.menu.stockMovement')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setModal({ kind: 'transfer' })}>
                      <Repeat size={14} strokeWidth={2} />
                      {t('inventory.menu.transferLocations')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setModal({ kind: 'reserve' })}>
                      <Package size={14} strokeWidth={2} />
                      {t('inventory.menu.reserveProject')}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => setModal({ kind: 'references' })}>
                      <MapPin size={14} strokeWidth={2} />
                      {t('inventory.menu.locationsSuppliers')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button type="button" size="sm" onClick={() => setModal({ kind: 'item', item: null })}>
                  <Plus size={14} strokeWidth={2} />
                  {t('inventory.addItem')}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Switch
                id="include-archived"
                checked={includeArchived}
                onCheckedChange={(checked) => updateFilters(() => setIncludeArchived(checked))}
              />
              <Label htmlFor="include-archived" className="text-xs text-slate-500">
                {t('inventory.showArchived')}
              </Label>
            </div>
            <span className="text-xs text-slate-400" aria-live="polite">
              {t('inventory.count', { count: sorted.length })}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table className="min-w-[980px]">
            <TableHeader>
              <TableRow className="border-b border-line text-left text-xs font-medium text-slate-400 hover:bg-transparent">
                {COLUMNS.map((column) => (
                  <TableHead key={column.key} className={column.numeric ? 'text-right' : undefined}>
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={`flex items-center gap-1 font-medium hover:text-slate-600 ${
                        column.numeric ? 'ml-auto' : ''
                      } ${sortField === column.key ? 'text-slate-700' : ''}`}
                    >
                      {t(column.labelKey)}
                      <ArrowUpDown size={12} strokeWidth={2} />
                    </button>
                  </TableHead>
                ))}
                <TableHead className="font-medium">{t('inventory.columns.status')}</TableHead>
                <TableHead className="font-medium">{t('inventory.columns.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRowsSkeleton rows={8} columns={9} />
              ) : (
                pageItems.map((item) => (
                  <TableRow
                    key={item.id}
                    className="cursor-pointer border-b border-line/70 text-sm hover:bg-slate-50"
                    onClick={() => setViewingItemId(item.id)}
                  >
                    <TableCell className="font-medium text-slate-900">
                      {item.name}
                      <span className="block text-xs font-normal text-slate-400">
                        {t('inventory.perUnit', { unit: item.unit })}
                      </span>
                    </TableCell>
                    <TableCell className="text-slate-500">{item.sku || '—'}</TableCell>
                    <TableCell className="text-slate-500">{item.category || '—'}</TableCell>
                    <TableCell>
                      <span
                        className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${CONDITION_STYLES[item.condition]}`}
                      >
                        {ITEM_CONDITION_LABELS[item.condition]}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-900">
                      {formatQuantity(item.onHand)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-900">
                      {formatQuantity(item.available)}
                      {item.allocated > 0 && (
                        <span className="block text-xs font-normal text-slate-400">
                          {t('inventory.reserved', { quantity: formatQuantity(item.allocated) })}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-slate-500">
                      {formatMoneyMinor(item.unitCostMinor, item.currency)}
                    </TableCell>
                    <TableCell>
                      {item.archivedAt ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                          {t('inventory.status.archived')}
                        </span>
                      ) : item.lowStock ? (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-600">
                          {t('inventory.status.lowStock')}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-600">
                          {t('inventory.status.inStock')}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {/* Stops a button/menu click bubbling up into the row's open-detail handler. */}
                      <div className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-slate-600 hover:text-slate-900"
                          onClick={() => setModal({ kind: 'item', item })}
                        >
                          <Pencil size={13} strokeWidth={2} />
                          {t('inventory.rowActions.edit')}
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 outline-none hover:bg-slate-100">
                            {t('inventory.columns.actions')}
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onSelect={() => setModal({ kind: 'movement', itemId: item.id })}>
                              {t('inventory.menu.stockMovement')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setModal({ kind: 'reserve', itemId: item.id })}>
                              {t('inventory.menu.reserveProject')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setModal({ kind: 'transfer', itemId: item.id })}>
                              {t('inventory.rowActions.transfer')}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => setModal({ kind: 'item', item })}>
                              {t('inventory.rowActions.editItem')}
                            </DropdownMenuItem>
                            {!item.archivedAt && (
                              <DropdownMenuItem onSelect={() => setArchivingItem(item)}>
                                {t('inventory.rowActions.archive')}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {hasNoItems && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-50 text-accent-600">
                <Package size={24} strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">{t('inventory.empty.title')}</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
                  {t('inventory.empty.description')}
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => setModal({ kind: 'item', item: null })}>
                <Plus size={14} strokeWidth={2} />
                {t('inventory.empty.cta')}
              </Button>
            </div>
          )}

          {!isLoading && items.length > 0 && pageItems.length === 0 && (
            <p className="py-10 text-center text-sm text-slate-400">{t('inventory.noMatches')}</p>
          )}
        </div>

        {sorted.length > 0 && (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => updateFilters(() => setPageSize(size))}
          />
        )}
      </div>

      {viewingItem && (
        <ItemDetailSheet
          item={viewingItem}
          onClose={() => setViewingItemId(null)}
          onEdit={() => setModal({ kind: 'item', item: viewingItem })}
          onArchive={() => setArchivingItem(viewingItem)}
        />
      )}

      {modal.kind === 'item' && <ItemFormModal item={modal.item} onClose={() => setModal({ kind: 'none' })} />}
      {modal.kind === 'movement' && (
        <RecordMovementModal items={items} initialItemId={modal.itemId} onClose={() => setModal({ kind: 'none' })} />
      )}
      {modal.kind === 'transfer' && (
        <TransferStockModal items={items} initialItemId={modal.itemId} onClose={() => setModal({ kind: 'none' })} />
      )}
      {modal.kind === 'reserve' && (
        <ReserveStockModal items={items} initialItemId={modal.itemId} onClose={() => setModal({ kind: 'none' })} />
      )}
      {modal.kind === 'references' && <LocationsSuppliersSheet onClose={() => setModal({ kind: 'none' })} />}

      {archivingItem && (
        <ConfirmDialog
          open
          title={t('inventory.archive.title', { name: archivingItem.name })}
          description={t('inventory.archive.description')}
          confirmLabel={t('inventory.rowActions.archive')}
          loading={archiveItem.isPending}
          onConfirm={confirmArchive}
          onCancel={() => setArchivingItem(null)}
        />
      )}
    </div>
  )
}
