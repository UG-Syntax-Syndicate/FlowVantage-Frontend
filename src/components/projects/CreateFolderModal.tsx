import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CreateFolderInputSchema, type CreateFolderInput, type FolderIcon } from '../../types/project'
import { useCreateFolder } from '../../features/folders/hooks'
import { useWorkspace } from '../../hooks/useWorkspace'
import { FOLDER_COLOR_PALETTE } from '../../lib/constants'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { showToast } from '../../lib/toast'
import { FOLDER_ICONS } from '../../lib/folderIcons'
import { useTranslation } from 'react-i18next'

const ICON_OPTIONS = Object.keys(FOLDER_ICONS) as FolderIcon[]

interface CreateFolderModalProps {
  onClose: () => void
}

export function CreateFolderModal({ onClose }: CreateFolderModalProps) {
  const { t } = useTranslation()
  const createFolder = useCreateFolder()
  const { activeWorkspace } = useWorkspace()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateFolderInput>({
    resolver: zodResolver(CreateFolderInputSchema),
    defaultValues: { name: '', icon: ICON_OPTIONS[0], color: FOLDER_COLOR_PALETTE[0] },
  })

  const selectedIcon = watch('icon')
  const selectedColor = watch('color')

  // Folders default to the caller's personal workspace on the backend when
  // omitted - set it explicitly once the active workspace is known, so a
  // folder created while working in a team workspace lands there instead,
  // visible to the rest of the team (matches CreateProjectModal.tsx).
  useEffect(() => {
    if (activeWorkspace) setValue('workspaceId', activeWorkspace.id)
  }, [activeWorkspace, setValue])

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createFolder.mutateAsync(values)
      showToast('success', t('folders.created'))
      onClose()
    } catch {
      showToast('error', t('folders.createFailed'))
    }
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('folders.newTitle')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <Label>{t('projectForm.name')}</Label>
            <Input {...register('name')} className="mt-1" placeholder={t('projectForm.categoryPlaceholder')} />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{t(errors.name.message ?? '')}</p>}
          </div>

          <div>
            <Label>{t('folders.icon')}</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {ICON_OPTIONS.map((icon) => {
                const Icon = FOLDER_ICONS[icon]
                return (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => setValue('icon', icon)}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                      selectedIcon === icon
                        ? 'border-primary bg-accent-50 text-primary'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <Icon size={16} strokeWidth={1.9} />
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <Label>{t('folders.color')}</Label>
            <div className="mt-2 flex gap-2">
              {FOLDER_COLOR_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setValue('color', color)}
                  style={{ backgroundColor: color }}
                  aria-label={t('folders.colorNamed', { color })}
                  className={`h-7 w-7 rounded-full transition ${
                    selectedColor === color ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={createFolder.isPending} disabled={createFolder.isPending}>
              {createFolder.isPending ? t('projectForm.creating') : t('folders.create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
