import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { NoteInputSchema, type Note, type NoteInput } from '../../types/project'
import { useCreateNote, useUpdateNote } from '../../features/notes/hooks'
import { useProjects } from '../../features/projects/hooks'
import { NOTE_COLORS, NOTE_COLOR_ORDER } from '../../lib/noteColors'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { RichTextEditor } from './RichTextEditor'
import { Label } from '../ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { showToast } from '../../lib/toast'
import { useTranslation } from 'react-i18next'

interface NoteFormModalProps {
  note?: Note
  onClose: () => void
}

export function NoteFormModal({ note, onClose }: NoteFormModalProps) {
  const { t } = useTranslation()
  const createNote = useCreateNote()
  const updateNote = useUpdateNote()
  const { data: projects = [] } = useProjects()
  const isEditing = Boolean(note)
  const isPending = createNote.isPending || updateNote.isPending

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<NoteInput>({
    resolver: zodResolver(NoteInputSchema),
    defaultValues: {
      title: note?.title ?? '',
      body: note?.body ?? '',
      color: note?.color ?? NOTE_COLOR_ORDER[0],
      projectId: note?.projectId ?? null,
    },
  })

  const selectedColor = watch('color')
  const selectedProjectId = watch('projectId')

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (note) {
        await updateNote.mutateAsync({ noteId: note.id, input: values })
        showToast('success', t('noteForm.updated'))
      } else {
        await createNote.mutateAsync(values)
        showToast('success', t('noteForm.added'))
      }
      onClose()
    } catch {
      showToast('error', t('noteForm.saveFailed'))
    }
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? t('noteForm.editTitle') : t('noteForm.newTitle')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <Label>{t('taskForm.title')}</Label>
            <Input {...register('title')} className="mt-1" placeholder="The title of a note" />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{t(errors.title.message ?? '')}</p>}
          </div>

          <div>
            <Label>{t('inventoryForm.note')}</Label>
            <div className="mt-1">
              <RichTextEditor
                value={watch('body') ?? ''}
                onChange={(value) => setValue('body', value, { shouldDirty: true, shouldValidate: true })}
                placeholder={t('noteForm.placeholder')}
              />
            </div>
            {errors.body && <p className="mt-1 text-xs text-rose-600">{t(errors.body.message ?? '')}</p>}
          </div>

          <div>
            <Label>{t('noteForm.color')}</Label>
            <div className="mt-2 flex gap-2.5">
              {NOTE_COLOR_ORDER.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setValue('color', color)}
                  aria-label={NOTE_COLORS[color].label}
                  className={`h-8 w-8 rounded-full ${NOTE_COLORS[color].badgeBg} flex items-center justify-center transition ${
                    selectedColor === color ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                  }`}
                >
                  {selectedColor === color && <span className="h-2 w-2 rounded-full bg-white" />}
                </button>
              ))}
            </div>
          </div>

          {!isEditing && (
            <div>
              <Label>{t('taskDetail.project')}</Label>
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
          )}

          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={isPending} disabled={isPending}>
              {isPending ? t('common.saving') : isEditing ? t('common.saveChanges') : t('noteForm.add')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
