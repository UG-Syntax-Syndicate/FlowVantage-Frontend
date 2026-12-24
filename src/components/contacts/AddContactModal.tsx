import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ContactInputSchema, type Contact, type ContactInput, type ContactVisibility } from '../../types/project'
import { useCreateContact, useUpdateContact } from '../../features/contacts/hooks'
import { useProjects } from '../../features/projects/hooks'
import { useWorkspace } from '../../hooks/useWorkspace'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Label } from '../ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { showToast } from '../../lib/toast'
import { useTranslation } from 'react-i18next'

interface AddContactModalProps {
  /** Omit to add a new contact; pass one to edit it in place. */
  contact?: Contact
  onClose: () => void
}

/**
 * The contact form, for both adding and editing. Contact stores a single
 * `contactName` while the form collects first/last separately, so an edit
 * splits it back apart on the first space - the same split the backend's
 * first_name/last_name columns imply.
 */
export function AddContactModal({ contact, onClose }: AddContactModalProps) {
  const { t } = useTranslation()
  const createContact = useCreateContact()
  const updateContact = useUpdateContact()
  const { data: projects = [] } = useProjects()
  const { activeWorkspace } = useWorkspace()
  const isEditing = Boolean(contact)
  const isPending = createContact.isPending || updateContact.isPending

  const [existingFirstName, ...existingLastNameParts] = (contact?.contactName ?? '').split(' ')

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ContactInput>({
    resolver: zodResolver(ContactInputSchema),
    defaultValues: {
      firstName: existingFirstName ?? '',
      lastName: existingLastNameParts.join(' '),
      email: contact?.email ?? '',
      phone: contact?.phone ?? '',
      company: contact?.company ?? '',
      role: contact?.role ?? '',
      niche: contact?.niche ?? '',
      notes: contact?.notes ?? '',
      workspaceId: contact?.workspaceId ?? activeWorkspace?.id,
      visibility: contact?.visibility ?? 'private',
      projectId: contact?.projectId ?? null,
    },
  })

  const selectedProjectId = watch('projectId')
  const selectedVisibility = watch('visibility')

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (contact) {
        await updateContact.mutateAsync({ contactId: contact.id, input: values })
        showToast('success', t('contactForm.updated'))
      } else {
        await createContact.mutateAsync(values)
        showToast('success', t('contactForm.added'))
      }
      onClose()
    } catch {
      showToast('error', contact ? t('contactForm.saveFailed') : t('contactForm.addFailed'))
    }
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? t('contactForm.editTitle') : t('contactForm.addTitle')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t('contactForm.firstName')}</Label>
              <Input {...register('firstName')} className="mt-1" placeholder="Jane" />
              {errors.firstName && <p className="mt-1 text-xs text-rose-600">{t(errors.firstName.message ?? '')}</p>}
            </div>
            <div>
              <Label>{t('contactForm.lastName')}</Label>
              <Input {...register('lastName')} className="mt-1" placeholder="Doe" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t('auth.email')}</Label>
              <Input {...register('email')} type="email" className="mt-1" placeholder="jane@example.com" />
            </div>
            <div>
              <Label>{t('inventoryForm.phone')}</Label>
              <Input {...register('phone')} className="mt-1" placeholder="+1 555 000 0000" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t('contactForm.company')}</Label>
              <Input {...register('company')} className="mt-1" placeholder="Acme Inc." />
            </div>
            <div>
              <Label>{t('members.role')}</Label>
              <Input {...register('role')} className="mt-1" placeholder="Marketing Lead" />
            </div>
          </div>

          <div>
            <Label>{t('nav.notes')}</Label>
            <Textarea {...register('notes')} rows={3} className="mt-1 resize-none" placeholder="Anything worth remembering…" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t('contactForm.tagProject')}</Label>
              <Select
                value={selectedProjectId ?? 'none'}
                onValueChange={(value) => setValue('projectId', value === 'none' ? null : value)}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('inventoryForm.noProject')}</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {activeWorkspace && !activeWorkspace.isPersonal && (
              <div>
                <Label>{t('projectForm.visibility')}</Label>
                <Select
                  value={selectedVisibility ?? 'private'}
                  onValueChange={(v) => setValue('visibility', v as ContactVisibility)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="private">{t('projectForm.onlyMe')}</SelectItem>
                    <SelectItem value="shared">{t('contactForm.shared')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={isPending} disabled={isPending}>
              {isPending ? t('common.saving') : isEditing ? t('common.saveChanges') : t('contactForm.addTitle')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
