import { useNavigate } from 'react-router-dom'
import { CalendarDays, ChevronDown, Clock, MapPin, Pencil, Trash2, Video } from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../animate-ui/components/radix/sheet'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { TaskStatusBadge, PriorityBadge } from '../projects/StatusBadge'
import { AvatarStack } from '../dashboard/AvatarStack'
import { colorForTask, tagColorHex, type CalendarColorMode } from './taskColor'
import { isTimedTask } from '../../lib/calendarDate'
import type { CalendarMeetingEvent, CalendarTaskEvent } from '../../types/calendarEvent'
import type { TaskStatus } from '../../types/project'
import { TASK_STATUS_ORDER } from '../../types/statusMeta'
import { formatShortDate, formatTime } from '../../lib/formatDate'
import { useTranslation } from 'react-i18next'
import i18n from '../../i18n'

interface EventDetailSheetProps {
  event: CalendarTaskEvent | CalendarMeetingEvent | null
  colorMode: CalendarColorMode
  onClose: () => void
  onStatusChange: (taskId: string, status: TaskStatus) => void
  statusUpdatePending?: boolean
  /** Omit both to show a meeting read-only, as the dashboard's mini calendar does. */
  onEditMeeting?: (event: CalendarMeetingEvent) => void
  onDeleteMeeting?: (event: CalendarMeetingEvent) => void
}

function durationLabel(startIso: string, endIso: string): string {
  const minutes = Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60_000)
  if (minutes <= 0) return ''
  if (minutes < 60) return i18n.t('eventDetail.minutes', { count: minutes })
  const hours = minutes / 60
  return i18n.t('eventDetail.hours', { count: hours, formatted: Number.isInteger(hours) ? hours : hours.toFixed(1) })
}

function namesSummary(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return i18n.t('eventDetail.twoNames', { first: names[0], second: names[1] })
  return i18n.t('eventDetail.moreNames', { names: names.slice(0, 2).join(', '), count: names.length - 2 })
}

export function EventDetailSheet({
  event,
  colorMode,
  onClose,
  onStatusChange,
  statusUpdatePending,
  onEditMeeting,
  onDeleteMeeting,
}: EventDetailSheetProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const accentColor =
    event?.kind === 'task' ? colorForTask(event.task, colorMode) : (event?.kind === 'meeting' ? (event.projectColor ?? '#0d062d') : '#94a3b8')

  return (
    <Sheet open={event !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        style={{ top: 16, right: 16, bottom: 16, height: 'auto' }}
        className="flex w-[420px] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-2xl border-none shadow-2xl"
      >
        <div className="h-1.5 shrink-0" style={{ backgroundColor: accentColor }} />

        <div className="min-h-0 flex-1 overflow-y-auto">
          {event?.kind === 'task' && (
            <>
              <SheetHeader>
                <SheetTitle className="pr-8 text-lg">{event.task.title}</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-5 px-4 pb-4">
                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger disabled={statusUpdatePending} className="outline-none disabled:opacity-50">
                      <span className="flex items-center gap-1">
                        <TaskStatusBadge status={event.task.status} />
                        <ChevronDown size={13} className="text-slate-400" />
                      </span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {TASK_STATUS_ORDER.map((status) => (
                        <DropdownMenuItem key={status} onClick={() => onStatusChange(event.task.id, status)}>
                          <TaskStatusBadge status={status} />
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <PriorityBadge priority={event.task.priority} />
                </div>

                <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
                  <div className="flex items-center gap-2 text-slate-600">
                    <Clock size={15} className="shrink-0 text-slate-400" />
                    {isTimedTask(event.task.startDate, event.task.dueDate) ? (
                      <>
                        {formatTime(event.task.startDate)}–{formatTime(event.task.dueDate)}
                      </>
                    ) : (
                      <>
                        {formatShortDate(event.task.startDate)} – {formatShortDate(event.task.dueDate)}
                      </>
                    )}
                  </div>
                  {isTimedTask(event.task.startDate, event.task.dueDate) && durationLabel(event.task.startDate, event.task.dueDate) && (
                    <span className="shrink-0 text-xs text-slate-400">{durationLabel(event.task.startDate, event.task.dueDate)}</span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-sm">
                  {event.task.assignees.length > 0 ? (
                    <>
                      <AvatarStack members={event.task.assignees} size={28} max={4} />
                      <span className="text-slate-600">{namesSummary(event.task.assignees.map((a) => a.name))}</span>
                    </>
                  ) : (
                    <span className="text-slate-400">Unassigned</span>
                  )}
                </div>

                {event.task.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {event.task.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full px-2.5 py-1 text-xs font-medium"
                        style={{ backgroundColor: `${tagColorHex(tag)}1a`, color: tagColorHex(tag) }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    navigate(`/dashboard/projects/${event.task.projectId}`)
                  }}
                  className="flex w-fit items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: event.task.projectColor }} />
                  {event.task.projectName}
                </button>
              </div>
            </>
          )}

          {event?.kind === 'meeting' && (
            <>
              <SheetHeader>
                <SheetTitle className="pr-8 text-lg">{event.meeting.title}</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-5 px-4 pb-4">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <CalendarDays size={15} className="shrink-0 text-slate-400" />
                  {formatShortDate(event.meeting.startTime)}
                </div>

                <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
                  <div className="flex items-center gap-2 text-slate-600">
                    <Clock size={15} className="shrink-0 text-slate-400" />
                    {formatTime(event.meeting.startTime)}–{formatTime(event.meeting.endTime)}
                  </div>
                  {durationLabel(event.meeting.startTime, event.meeting.endTime) && (
                    <span className="shrink-0 text-xs text-slate-400">{durationLabel(event.meeting.startTime, event.meeting.endTime)}</span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <MapPin size={15} className="shrink-0 text-slate-400" />
                  {event.meeting.location ?? t('eventDetail.noLocation')}
                </div>

                {/* Says the event is a copy of one that lives elsewhere, so
                    an edit here is not expected to travel back. */}
                {event.meeting.source && (
                  <p className="text-xs text-slate-400">
                    {t('eventDetail.syncedFrom')} <span className="capitalize">{event.meeting.source.replace(/_/g, ' ')}</span>
                  </p>
                )}

                {event.projectName && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      if (event.meeting.projectId) navigate(`/dashboard/projects/${event.meeting.projectId}`)
                    }}
                    className="flex w-fit items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: event.projectColor ?? '#0d062d' }} />
                    {event.projectName}
                  </button>
                )}

                {/* A real link now, where there is one. Meetings pulled in
                    from Zoom, Outlook or Google carry theirs; one created
                    here has whatever was pasted into the form. rel is set
                    because target="_blank" otherwise hands the opened tab a
                    window.opener it can navigate. */}
                {event.meeting.joinUrl ? (
                  <a
                    href={event.meeting.joinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-medium text-white hover:brightness-95"
                  >
                    <Video size={16} strokeWidth={2} />
                    {t('eventDetail.join')}
                  </a>
                ) : (
                  <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-center text-sm text-slate-500">
                    {t('eventDetail.noLink')}
                    {onEditMeeting && ` ${t('eventDetail.addLinkHint')}`}
                  </div>
                )}

                {(onEditMeeting || onDeleteMeeting) && (
                  <div className="flex items-center gap-2 border-t border-line pt-4">
                    {onEditMeeting && (
                      <button
                        type="button"
                        onClick={() => onEditMeeting(event)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-line py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil size={14} strokeWidth={2} />
                        {t('inventory.rowActions.edit')}
                      </button>
                    )}
                    {onDeleteMeeting && (
                      <button
                        type="button"
                        onClick={() => onDeleteMeeting(event)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-line py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 size={14} strokeWidth={2} />
                        {t('common.delete')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
