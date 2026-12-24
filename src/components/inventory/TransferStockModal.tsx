import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Textarea } from '../ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { Alert } from '../common/Alert'
import { TransferInputSchema, type InventoryItem, type TransferInput } from '../../types/inventory'
import { useInventoryLocations, useTransferStock } from '../../hooks/useInventoryData'
import { formatQuantity } from '../../lib/quantity'
import { showToast } from '../../lib/toast'
import { useTranslation } from 'react-i18next'

interface TransferStockModalProps {
  items: InventoryItem[]
  initialItemId?: string
  onClose: () => void
}

/**
 * Moves stock between locations.
 *
 * A transfer is two ledger rows written in one transaction, so it cannot
 * half-happen - which is why it has its own endpoint rather than being two
 * movements the client fires in sequence.
 */
export function TransferStockModal({ items, initialItemId, onClose }: TransferStockModalProps) {
  const { t } = useTranslation()
  const transferStock = useTransferStock()
  const { data: locations = [] } = useInventoryLocations()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TransferInput>({
    resolver: zodResolver(TransferInputSchema),
    defaultValues: {
      itemId: initialItemId ?? items[0]?.id ?? '',
      fromLocationId: '',
      toLocationId: '',
      quantity: 1,
      note: '',
    },
  })

  const itemId = watch('itemId')
  const selectedItem = items.find((item) => item.id === itemId)

  const onSubmit = handleSubmit(async (values) => {
    try {
      await transferStock.mutateAsync(values)
      showToast('success', t('inventoryForm.transferred'))
      onClose()
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : t('inventoryForm.transferFailed'))
    }
  })

  // Two locations are the minimum for a transfer to mean anything, so say that
  // rather than showing a form that cannot be submitted.
  if (locations.length < 2) {
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('inventoryForm.transferTitle')}</DialogTitle>
          </DialogHeader>
          <Alert variant="info">
            {t('inventoryForm.transferNeedsTwo')}
          </Alert>
          <div className="flex justify-end">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.close')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('inventoryForm.transferTitle')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <Label>{t('inventory.columns.item')}</Label>
            <Select value={itemId} onValueChange={(value) => setValue('itemId', value)}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder={t('validation.pickItem')} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {items.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                    {item.sku ? ` · ${item.sku}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.itemId && <p className="mt-1 text-xs text-rose-600">{t(errors.itemId.message ?? '')}</p>}
            {selectedItem && (
              <p className="mt-1 text-xs text-slate-400">
                {formatQuantity(selectedItem.onHand)} {selectedItem.unit} in hand
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t('inventoryForm.from')}</Label>
              <Select value={watch('fromLocationId')} onValueChange={(value) => setValue('fromLocationId', value)}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder={t('inventoryForm.fromPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((location) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.fromLocationId && <p className="mt-1 text-xs text-rose-600">{t(errors.fromLocationId.message ?? '')}</p>}
            </div>
            <div>
              <Label>{t('inventoryForm.to')}</Label>
              <Select value={watch('toLocationId')} onValueChange={(value) => setValue('toLocationId', value)}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder={t('inventoryForm.toPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((location) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.toLocationId && <p className="mt-1 text-xs text-rose-600">{t(errors.toLocationId.message ?? '')}</p>}
            </div>
          </div>

          <div>
            <Label>{t('inventoryForm.quantity')}</Label>
            <Input {...register('quantity')} type="number" step="any" min="0" className="mt-1" />
            {errors.quantity && <p className="mt-1 text-xs text-rose-600">{t(errors.quantity.message ?? '')}</p>}
          </div>

          <div>
            <Label>{t('inventoryForm.note')}</Label>
            <Textarea {...register('note')} rows={2} className="mt-1 resize-none" placeholder="Who moved it, and why…" />
          </div>

          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={transferStock.isPending} disabled={transferStock.isPending}>
              {t('inventory.rowActions.transfer')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
