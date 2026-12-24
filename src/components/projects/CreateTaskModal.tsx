import { useState, type KeyboardEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import { CreateTaskInputSchema, type CreateTaskInput, type Member, type Task } from '../../types/project'
import { useCreateTask, useUpdateTask } from '../../features/tasks/hooks'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Switch } from '../ui/switch'
import { Badge } from '../ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { PriorityToggleGroup } from '../common/PriorityToggleGroup'
import { DatePickerField } from '../common/DatePickerField'
import { DateTimeInputRow } from '../common/DateTimeInputRow'
import { TimeZoneCombobox } from '../common/TimeZoneCombobox'
import { showToast } from '../../lib/toast'
import { getBrowserTimeZone, zonedDateTimeToUtcIso } from '../../lib/timezone'
import { useTranslation } from 'react-i18next'

/** Reads an ISO string back as a local `hh:mm`, for reopening a timed task. */
function localTime(iso: string): string {
  const date = new Date(iso)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

interface CreateTaskModalProps {
  projectId: string
  members: Member[]
  /** Omit to create a task; pass one to edit it in place. */
  task?: Task
  onClose: () => void
}

/**
 * The task form, for both creating and editing. The fields are the same either
 * way; only `status` is absent, because it is edited inline from the board, the
 * list and the task detail modal rather than here.
 */
export function CreateTaskModal({ projectId, members, task, onClose }: CreateTaskModalProps) {
  const { t } = useTranslation()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const isEditing = Boolean(task)
  const isPending = createTask.isPending || updateTask.isPending

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateTaskInput>({
    resolver: zodResolver(CreateTaskInputSchema),
    defaultValues: {
      title: task?.title ?? '',
      priority: task?.priority ?? 'medium',
      assigneeId: task?.assigneeIds[0] ?? members[0]?.id ?? '',
      tags: task?.tags ?? [],
      startDate: task?.startDate ?? new Date().toISOString(),
      dueDate: task?.dueDate ?? new Date(Date.now() + 7 * 86_400_000).toISOString(),
    },
  })

  const selectedPriority = watch('priority')
  const selectedAssigneeId = watch('assigneeId')
  const selectedTags = watch('tags')
  const [tagDraft, setTagDraft] = useState('')

  const [startDateStr, setStartDateStr] = useState(watch('startDate').slice(0, 10))
  const [dueDateStr, setDueDateStr] = useState(watch('dueDate').slice(0, 10))
  // An existing task counts as timed if either end is not local midnight -
  // otherwise reopening a scheduled task would silently flatten it to all-day.
  const [timed, setTimed] = useState(() => {
    if (!task) return false
    return [task.startDate, task.dueDate].some((iso) => {
      const date = new Date(iso)
      return date.getHours() !== 0 || date.getMinutes() !== 0
    })
  })
  const [startTimeStr, setStartTimeStr] = useState(() => (task ? localTime(task.startDate) : '09:00'))
  const [dueTimeStr, setDueTimeStr] = useState(() => (task ? localTime(task.dueDate) : '10:00'))
  const [timeZone, setTimeZone] = useState(getBrowserTimeZone)

  function commitDates(nextStartDateStr: string, nextDueDateStr: string, nextTimed: boolean, nextStartTimeStr: string, nextDueTimeStr: string, nextTimeZone: string) {
    setValue(
      'startDate',
      nextTimed ? zonedDateTimeToUtcIso(nextStartDateStr, nextStartTimeStr, nextTimeZone) : new Date(`${nextStartDateStr}T00:00:00`).toISOString(),
    )
    setValue(
      'dueDate',
      nextTimed ? zonedDateTimeToUtcIso(nextDueDateStr, nextDueTimeStr, nextTimeZone) : new Date(`${nextDueDateStr}T00:00:00`).toISOString(),
    )
  }

  function updateStartDate(dateStr: string) {
    setStartDateStr(dateStr)
    commitDates(dateStr, dueDateStr, timed, startTimeStr, dueTimeStr, timeZone)
  }
  function updateDueDate(dateStr: string) {
    setDueDateStr(dateStr)
    commitDates(startDateStr, dateStr, timed, startTimeStr, dueTimeStr, timeZone)
  }
  function updateTimed(next: boolean) {
    setTimed(next)
    commitDates(startDateStr, dueDateStr, next, startTimeStr, dueTimeStr, timeZone)
  }
  function updateStartTime(timeStr: string) {
    setStartTimeStr(timeStr)
    commitDates(startDateStr, dueDateStr, timed, timeStr, dueTimeStr, timeZone)
  }
  function updateDueTime(timeStr: string) {
    setDueTimeStr(timeStr)
    commitDates(startDateStr, dueDateStr, timed, startTimeStr, timeStr, timeZone)
  }
  function updateTimeZone(next: string) {
    setTimeZone(next)
    commitDates(startDateStr, dueDateStr, timed, startTimeStr, dueTimeStr, next)
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (task) {
        await updateTask.mutateAsync({ taskId: task.id, input: values })
        showToast('success', t('taskForm.updated'))
      } else {
        await createTask.mutateAsync({ projectId, input: values })
        showToast('success', t('taskForm.added'))
      }
      onClose()
    } catch {
      showToast('error', task ? t('taskForm.saveFailed') : t('taskForm.addFailed'))
    }
  })

  function addTag() {
    const tag = tagDraft.trim()
    if (!tag || selectedTags.includes(tag)) {
      setTagDraft('')
      return
    }
    setValue('tags', [...selectedTags, tag])
    setTagDraft('')
  }

  function removeTag(tag: string) {
    setValue(
      'tags',
      selectedTags.filter((t) => t !== tag),
    )
  }

  function handleTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addTag()
    } else if (event.key === 'Backspace' && tagDraft === '' && selectedTags.length > 0) {
      removeTag(selectedTags[selectedTags.length - 1])
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? t('taskForm.editTitle') : t('taskForm.newTitle')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <Label>{t('taskForm.title')}</Label>
            <Input {...register('title')} className="mt-1" placeholder={t('taskForm.titlePlaceholder')} />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{t(errors.title.message ?? '')}</p>}
          </div>

          <div>
            <Label>{t('projectForm.priority')}</Label>
            <div className="mt-2">
              <PriorityToggleGroup value={selectedPriority} onChange={(next) => setValue('priority', next)} />
            </div>
          </div>

          <div>
            <Label>{t('taskForm.assignee')}</Label>
            <Select value={selectedAssigneeId} onValueChange={(next) => setValue('assigneeId', next)}>
              <SelectTrigger className="mt-1 w-full">
                <SelectValue placeholder={t('taskForm.chooseAssignee')} />
              </SelectTrigger>
              <SelectContent>
                {members.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.assigneeId && <p className="mt-1 text-xs text-rose-600">{t(errors.assigneeId.message ?? '')}</p>}
          </div>

          <div>
            <Label>{t('projectForm.tags')}</Label>
            <p className="mt-1 text-xs text-slate-400">
              {t('taskForm.tagsHint')}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-input px-2 py-1.5">
              {selectedTags.map((tag) => (
                <Badge key={tag} variant="secondary" className="gap-1 py-1 pr-1 pl-2.5">
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    aria-label={t('projectForm.removeTag', { tag })}
                    className="flex h-4 w-4 items-center justify-center rounded-full hover:bg-primary/10"
                  >
                    <X size={11} />
                  </button>
                </Badge>
              ))}
              <input
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={handleTagKeyDown}
                onBlur={addTag}
                placeholder={selectedTags.length === 0 ? t('taskForm.tagsPlaceholder') : ''}
                className="min-w-[6rem] flex-1 bg-transparent py-0.5 text-sm outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          {!timed && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t('projectForm.startDate')}</Label>
                <div className="mt-1">
                  <DatePickerField value={new Date(`${startDateStr}T00:00:00`).toISOString()} onChange={(iso) => updateStartDate(iso.slice(0, 10))} />
                </div>
              </div>
              <div>
                <Label>{t('projectForm.dueDate')}</Label>
                <div className="mt-1">
                  <DatePickerField
                    value={new Date(`${dueDateStr}T00:00:00`).toISOString()}
                    onChange={(iso) => updateDueDate(iso.slice(0, 10))}
                    minDate={new Date(`${startDateStr}T00:00:00`).toISOString()}
                  />
                </div>
              </div>
            </div>
          )}

          <label className="flex items-center justify-between gap-3 rounded-lg border border-input p-3">
            <span>
              <span className="block text-sm font-medium">{t('taskForm.scheduleTime')}</span>
              <span className="block text-xs text-slate-400">{t('taskForm.scheduleTimeHint')}</span>
            </span>
            <Switch checked={timed} onCheckedChange={updateTimed} />
          </label>

          {timed && (
            <div className="flex flex-col gap-3">
              <div>
                <Label>{t('onboarding.fields.timezone')}</Label>
                <div className="mt-1">
                  <TimeZoneCombobox value={timeZone} onChange={updateTimeZone} />
                </div>
              </div>
              <DateTimeInputRow
                label={t('taskForm.start')}
                dateValue={new Date(`${startDateStr}T00:00:00`).toISOString()}
                timeValue={startTimeStr}
                onDateChange={(iso) => updateStartDate(iso.slice(0, 10))}
                onTimeChange={updateStartTime}
              />
              <DateTimeInputRow
                label={t('taskForm.due')}
                dateValue={new Date(`${dueDateStr}T00:00:00`).toISOString()}
                timeValue={dueTimeStr}
                onDateChange={(iso) => updateDueDate(iso.slice(0, 10))}
                onTimeChange={updateDueTime}
                minDate={new Date(`${startDateStr}T00:00:00`).toISOString()}
              />
            </div>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={isPending} disabled={isPending}>
              {isPending ? t('common.saving') : isEditing ? t('common.saveChanges') : t('taskForm.add')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
