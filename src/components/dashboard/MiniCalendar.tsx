import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Project, Task } from '../../types/project'
import { Card } from '../ui/card'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../animate-ui/components/animate/tooltip'
import { currentLocale } from '../../i18n'
import { weekdayLabels } from '../../i18n/dateLocale'
import { useTranslation } from 'react-i18next'

interface MiniCalendarProps {
  tasks: Task[]
  projects: Project[]
}


function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

export function MiniCalendar({ tasks, projects }: MiniCalendarProps) {
  const { t } = useTranslation()
  const [cursor, setCursor] = useState(() => new Date())
  const today = new Date()

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const firstOfMonth = new Date(year, month, 1)
  const startWeekday = firstOfMonth.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells: (Date | null)[] = [
    ...Array.from({ length: startWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]

  return (
    <Card className="block rounded-2xl border border-line bg-white p-4 shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)] ring-0">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-900">
          {cursor.toLocaleDateString(currentLocale(), { month: 'long', year: 'numeric' })}
        </p>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100"
            aria-label={t('calendar.previousMonth')}
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100"
            aria-label={t('calendar.nextMonth')}
          >
            <ChevronRight size={13} />
          </button>
        </div>
      </div>

      <TooltipProvider openDelay={150}>
        <div className="grid grid-cols-7 gap-y-1.5 text-center text-[11px] text-slate-400">
          {weekdayLabels('narrow').map((label, i) => (
            <div key={i}>{label}</div>
          ))}
          {cells.map((date, i) => {
            const dayTasks = date ? tasks.filter((t) => isSameDay(new Date(t.dueDate), date)) : []
            const dayDeadlineProjects = date ? projects.filter((p) => isSameDay(new Date(p.dueDate), date)) : []
            const isToday = date ? isSameDay(date, today) : false
            const hasMarkers = dayTasks.length > 0 || dayDeadlineProjects.length > 0

            const dayContent = date && (
              <>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                    isToday ? 'bg-primary font-semibold text-white' : 'text-slate-600'
                  }`}
                >
                  {date.getDate()}
                </span>
                <div className="flex items-center gap-0.5">
                  <span className={`h-1 w-1 rounded-full ${dayTasks.length > 0 ? 'bg-primary' : 'bg-transparent'}`} />
                  <span className={`h-1 w-1 rounded-full ${dayDeadlineProjects.length > 0 ? 'bg-red-500' : 'bg-transparent'}`} />
                </div>
              </>
            )

            return (
              <div key={i} className="flex flex-col items-center gap-0.5 py-0.5">
                {date && hasMarkers ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex flex-col items-center gap-0.5">{dayContent}</div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="flex flex-col gap-0.5 text-xs">
                        {dayTasks.map((task) => (
                          <p key={task.id}>{task.title}</p>
                        ))}
                        {dayDeadlineProjects.map((project) => (
                          <p key={project.id} className="font-semibold">
                            Deadline: {project.name}
                          </p>
                        ))}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  dayContent
                )}
              </div>
            )
          })}
        </div>
      </TooltipProvider>
    </Card>
  )
}
