import { AlertTriangle, CalendarClock, Layers, PenLine } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface QuickStartItem {
  icon: typeof Layers
  title: string
  description: string
  prompt: string
}

const QUICK_START_ITEMS: QuickStartItem[] = [
  {
    icon: Layers,
    title: 'ai.quickStart.status.title',
    description: 'ai.quickStart.status.description',
    prompt: 'ai.quickStart.status.prompt',
  },
  {
    icon: AlertTriangle,
    title: 'ai.quickStart.overdue.title',
    description: 'ai.quickStart.overdue.description',
    prompt: 'ai.quickStart.overdue.prompt',
  },
  {
    icon: PenLine,
    title: 'ai.quickStart.update.title',
    description: 'ai.quickStart.update.description',
    prompt: 'ai.quickStart.update.prompt',
  },
  {
    icon: CalendarClock,
    title: 'ai.quickStart.meetings.title',
    description: 'ai.quickStart.meetings.description',
    prompt: 'ai.quickStart.meetings.prompt',
  },
]

interface QuickStartGridProps {
  onSelect: (prompt: string) => void
}

export function QuickStartGrid({ onSelect }: QuickStartGridProps) {
  const { t } = useTranslation()
  return (
    <div className="w-full">
      <p className="mb-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">{t('ai.quickStart.heading')}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {QUICK_START_ITEMS.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onSelect(t(item.prompt))}
            className="flex items-start gap-3 rounded-2xl bg-white/60 p-4 text-left ring-1 ring-black/5 backdrop-blur-sm transition hover:bg-white/90"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-primary shadow-sm">
              <item.icon size={16} strokeWidth={1.9} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-800">{t(item.title)}</p>
              <p className="mt-0.5 text-xs text-slate-500">{t(item.description)}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
