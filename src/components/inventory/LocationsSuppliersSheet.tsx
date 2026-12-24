import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { MapPin, Truck } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../ui/sheet'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import {
  LocationInputSchema,
  SupplierInputSchema,
  type LocationInput,
  type SupplierInput,
} from '../../types/inventory'
import {
  useCreateLocation,
  useCreateSupplier,
  useInventoryLocations,
  useSuppliers,
} from '../../hooks/useInventoryData'
import { showToast } from '../../lib/toast'
import { useTranslation } from 'react-i18next'

interface LocationsSuppliersSheetProps {
  onClose: () => void
}

const LOCATION_KINDS = [
  { value: 'warehouse', label: 'inventoryForm.locationKinds.warehouse' },
  { value: 'site', label: 'inventoryForm.locationKinds.site' },
  { value: 'vehicle', label: 'inventoryForm.locationKinds.vehicle' },
  { value: 'other', label: 'inventoryForm.locationKinds.other' },
] as const

function LocationsSection() {
  const { t } = useTranslation()
  const { data: locations = [] } = useInventoryLocations()
  const createLocation = useCreateLocation()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<LocationInput>({
    resolver: zodResolver(LocationInputSchema),
    defaultValues: { name: '', kind: 'warehouse', address: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createLocation.mutateAsync(values)
      showToast('success', t('inventoryForm.locationAdded'))
      reset({ name: '', kind: values.kind, address: '' })
    } catch {
      showToast('error', t('inventoryForm.locationFailed'))
    }
  })

  return (
    <section className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-center gap-2">
        <MapPin size={15} strokeWidth={2} className="text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-900">{t('inventoryForm.locations')}</h3>
      </div>
      <p className="text-xs text-slate-400">
        {t('inventoryForm.locationsHint')}
      </p>

      {locations.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {locations.map((location) => (
            <li key={location.id} className="rounded-xl border border-line px-3 py-2">
              <p className="text-sm text-slate-900">{location.name}</p>
              <p className="text-xs text-slate-400 capitalize">
                {[location.kind, location.address].filter(Boolean).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{t('projectForm.name')}</Label>
            <Input {...register('name')} className="mt-1" placeholder="Main warehouse" />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{t(errors.name.message ?? '')}</p>}
          </div>
          <div>
            <Label>{t('inventoryForm.kind')}</Label>
            <Select value={watch('kind')} onValueChange={(value) => setValue('kind', value as LocationInput['kind'])}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LOCATION_KINDS.map((kind) => (
                  <SelectItem key={kind.value} value={kind.value}>
                    {t(kind.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>{t('inventoryForm.address')}</Label>
          <Input {...register('address')} className="mt-1" placeholder="Optional" />
        </div>
        <Button type="submit" size="sm" loading={createLocation.isPending} disabled={createLocation.isPending}>
          {t('inventoryForm.addLocation')}
        </Button>
      </form>
    </section>
  )
}

function SuppliersSection() {
  const { t } = useTranslation()
  const { data: suppliers = [] } = useSuppliers()
  const createSupplier = useCreateSupplier()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SupplierInput>({
    resolver: zodResolver(SupplierInputSchema),
    defaultValues: { name: '', email: '', phone: '', notes: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createSupplier.mutateAsync(values)
      showToast('success', t('inventoryForm.supplierAdded'))
      reset({ name: '', email: '', phone: '', notes: '' })
    } catch {
      showToast('error', t('inventoryForm.supplierFailed'))
    }
  })

  return (
    <section className="flex flex-col gap-3 border-t border-line px-5 py-4">
      <div className="flex items-center gap-2">
        <Truck size={15} strokeWidth={2} className="text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-900">{t('inventoryForm.suppliers')}</h3>
      </div>
      <p className="text-xs text-slate-400">{t('inventoryForm.suppliersHint')}</p>

      {suppliers.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {suppliers.map((supplier) => (
            <li key={supplier.id} className="rounded-xl border border-line px-3 py-2">
              <p className="text-sm text-slate-900">{supplier.name}</p>
              <p className="text-xs text-slate-400">
                {[supplier.email, supplier.phone].filter(Boolean).join(' · ') || t('inventoryForm.noContact')}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3">
        <div>
          <Label>{t('projectForm.name')}</Label>
          <Input {...register('name')} className="mt-1" placeholder="Acme Supplies" />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{t(errors.name.message ?? '')}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{t('auth.email')}</Label>
            <Input {...register('email')} type="email" className="mt-1" placeholder="orders@acme.com" />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{t(errors.email.message ?? '')}</p>}
          </div>
          <div>
            <Label>{t('inventoryForm.phone')}</Label>
            <Input {...register('phone')} className="mt-1" placeholder="+31 20 000 0000" />
          </div>
        </div>
        <Button type="submit" size="sm" loading={createSupplier.isPending} disabled={createSupplier.isPending}>
          {t('inventoryForm.addSupplier')}
        </Button>
      </form>
    </section>
  )
}

/**
 * Locations and suppliers in one panel.
 *
 * Both are small reference lists that only exist to be picked from elsewhere,
 * so they get one side sheet rather than two pages in the nav - and keeping the
 * add form inline means someone who discovers mid-transfer that they need a
 * second location can create it without losing their place.
 */
export function LocationsSuppliersSheet({ onClose }: LocationsSuppliersSheetProps) {
  const { t } = useTranslation()
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-line px-5 py-4">
          <SheetTitle className="text-base font-semibold text-slate-900">{t('inventory.menu.locationsSuppliers')}</SheetTitle>
          <SheetDescription className="text-xs text-slate-400">
            {t('inventoryForm.sheetHint')}
          </SheetDescription>
        </SheetHeader>

        <LocationsSection />
        <SuppliersSection />
      </SheetContent>
    </Sheet>
  )
}
