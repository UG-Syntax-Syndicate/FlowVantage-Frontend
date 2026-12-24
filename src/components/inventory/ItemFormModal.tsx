import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Textarea } from '../ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import {
  ITEM_CONDITIONS,
  ITEM_CONDITION_LABELS,
  InventoryItemInputSchema,
  type InventoryItem,
  type InventoryItemInput,
  type ItemCondition,
} from '../../types/inventory'
import {
  useCreateInventoryItem,
  useInventoryLocations,
  useSuppliers,
  useUpdateInventoryItem,
} from '../../hooks/useInventoryData'
import { fromMinorUnits } from '../../lib/money'
import { formatQuantity } from '../../lib/quantity'
import { showToast } from '../../lib/toast'
import { useTranslation } from 'react-i18next'
import { Trans } from 'react-i18next'

interface ItemFormModalProps {
  /** Null means "create"; an item means "edit that item". */
  item: InventoryItem | null
  onClose: () => void
}

const NO_SUPPLIER = 'none'
const NO_LOCATION = 'none'

/**
 * Add or edit a catalogue item.
 *
 * Stock only ever changes through the ledger, which is why the figures on the
 * inventory page can be trusted. Adding an item may still say how many are
 * already in hand: that opening quantity is sent with the item and recorded
 * as a receipt in the same request, so it shows in the item's history like
 * any other movement. Editing shows the current figures but cannot change
 * them - a correction is a stock movement.
 */
export function ItemFormModal({ item, onClose }: ItemFormModalProps) {
  const { t } = useTranslation()
  const createItem = useCreateInventoryItem()
  const updateItem = useUpdateInventoryItem()
  const { data: suppliers = [] } = useSuppliers()
  const { data: locations = [] } = useInventoryLocations()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<InventoryItemInput>({
    resolver: zodResolver(InventoryItemInputSchema),
    defaultValues: {
      name: item?.name ?? '',
      sku: item?.sku ?? '',
      category: item?.category ?? '',
      unit: item?.unit ?? 'each',
      description: item?.description ?? '',
      // Minor units on the wire, major units in the field: nobody types "1250"
      // meaning €12.50.
      unitCost: item ? fromMinorUnits(item.unitCostMinor) : 0,
      currency: item?.currency ?? 'EUR',
      reorderThreshold: item?.reorderThreshold ?? '',
      supplierId: item?.supplierId ?? '',
      condition: item?.condition ?? 'new',
      openingQuantity: '',
      openingLocationId: '',
    },
  })

  const pending = createItem.isPending || updateItem.isPending
  const selectedSupplier = watch('supplierId')
  const selectedCondition = watch('condition')
  const selectedLocation = watch('openingLocationId')
  const unit = watch('unit')

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (item) {
        await updateItem.mutateAsync({ itemId: item.id, input: values })
        showToast('success', t('inventoryForm.updated'))
      } else {
        await createItem.mutateAsync(values)
        showToast('success', t('inventoryForm.added'))
      }
      onClose()
    } catch (error) {
      // The backend returns a specific message for a duplicate SKU, which is
      // far more useful than "could not save".
      showToast('error', error instanceof Error ? error.message : t('inventoryForm.saveFailed'))
    }
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? t('inventory.rowActions.editItem') : t('inventory.addItem')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <Label>{t('projectForm.name')}</Label>
            <Input {...register('name')} className="mt-1" placeholder="Scaffold board" autoFocus />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{t(errors.name.message ?? '')}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label>{t('inventory.columns.sku')}</Label>
              <Input {...register('sku')} className="mt-1" placeholder="SCF-225" />
              <p className="mt-1 text-xs text-slate-400">Optional, but unique within the workspace.</p>
            </div>
            <div>
              <Label>{t('inventory.columns.category')}</Label>
              <Input {...register('category')} className="mt-1" placeholder="Materials" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <Label>{t('inventoryForm.unit')}</Label>
              <Input {...register('unit')} className="mt-1" placeholder="each" />
              {errors.unit && <p className="mt-1 text-xs text-rose-600">{t(errors.unit.message ?? '')}</p>}
            </div>
            <div>
              <Label>{t('inventory.columns.unitCost')}</Label>
              <Input {...register('unitCost')} type="number" step="0.01" min="0" className="mt-1" />
              {errors.unitCost && <p className="mt-1 text-xs text-rose-600">{t(errors.unitCost.message ?? '')}</p>}
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label>{t('inventoryForm.currency')}</Label>
              <Input {...register('currency')} className="mt-1" placeholder="EUR" maxLength={3} />
              {errors.currency && <p className="mt-1 text-xs text-rose-600">{t(errors.currency.message ?? '')}</p>}
            </div>
          </div>

          {item ? (
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm sm:grid-cols-[1fr_1fr_auto] sm:items-center">
              <div>
                <p className="text-xs text-slate-500">{t('inventoryForm.quantityInHand')}</p>
                <p className="font-semibold text-slate-900">
                  {formatQuantity(item.onHand)} {item.unit}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{t('inventory.columns.available')}</p>
                <p className="font-semibold text-slate-900">
                  {formatQuantity(item.available)} {item.unit}
                </p>
              </div>
              <p className="text-xs text-slate-500 sm:max-w-[11rem]">
                <Trans i18nKey="inventoryForm.changeStock" components={{ strong: <span className="font-medium" /> }} />
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="opening-quantity">{t('inventoryForm.quantityInHand')}</Label>
                <Input
                  id="opening-quantity"
                  {...register('openingQuantity')}
                  type="number"
                  step="any"
                  min="0"
                  inputMode="decimal"
                  className="mt-1"
                  placeholder="0"
                />
                {errors.openingQuantity ? (
                  <p className="mt-1 text-xs text-rose-600">{t(errors.openingQuantity.message ?? '')}</p>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">
                    {t('inventoryForm.openingHint', { unit: unit?.trim() || t('inventoryForm.units') })}
                  </p>
                )}
              </div>
              <div>
                <Label>{t('inventoryForm.storedAt')}</Label>
                <Select
                  value={selectedLocation || NO_LOCATION}
                  onValueChange={(value) => setValue('openingLocationId', value === NO_LOCATION ? '' : value)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_LOCATION}>{t('inventoryForm.noLocation')}</SelectItem>
                    {locations.map((location) => (
                      <SelectItem key={location.id} value={location.id}>
                        {location.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label>{t('inventory.columns.condition')}</Label>
              <Select
                value={selectedCondition}
                onValueChange={(value) => setValue('condition', value as ItemCondition, { shouldDirty: true })}
              >
                <SelectTrigger className="mt-1" aria-label="Condition">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ITEM_CONDITIONS.map((condition) => (
                    <SelectItem key={condition} value={condition}>
                      {ITEM_CONDITION_LABELS[condition]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('inventoryForm.reorderThreshold')}</Label>
              <Input {...register('reorderThreshold')} type="number" step="any" min="0" className="mt-1" placeholder="—" />
              <p className="mt-1 text-xs text-slate-400">Leave empty to not track stock levels for this item.</p>
            </div>
            <div className="sm:col-span-2">
              <Label>{t('inventoryForm.supplier')}</Label>
              <Select
                value={selectedSupplier || NO_SUPPLIER}
                onValueChange={(value) => setValue('supplierId', value === NO_SUPPLIER ? '' : value)}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_SUPPLIER}>{t('inventoryForm.noSupplier')}</SelectItem>
                  {suppliers.map((supplier) => (
                    <SelectItem key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>{t('projectForm.description')}</Label>
            <Textarea {...register('description')} rows={2} className="mt-1 resize-none" placeholder="Anything worth knowing…" />
          </div>

          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={pending} disabled={pending}>
              {item ? t('common.saveChanges') : t('inventory.addItem')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
