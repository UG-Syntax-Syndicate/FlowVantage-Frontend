import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Folder as FolderIcon, MoreHorizontal } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { cn } from '../../lib/utils'
import type { Project } from '../../types/project'
import { useTranslation } from 'react-i18next'

export interface ProjectCardAction {
  label: string
  icon: ReactNode
  onSelect: () => void
  danger?: boolean
}

interface ProjectCardProps {
  project: Project
  /** Shown in a "⋯" menu on the cover. No actions, no menu. */
  actions?: ProjectCardAction[]
}

export function ProjectCard({ project, actions = [] }: ProjectCardProps) {
  const { t } = useTranslation()
  return (
    // The menu sits beside the link, not inside it: a button inside a link is
    // invalid and its clicks would also open the project.
    <div className="group/card relative h-full">
      <Link
        to={`/dashboard/projects/${project.id}`}
        className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0px_10px_32px_4px_rgba(152,150,163,0.14)] transition hover:-translate-y-0.5 hover:shadow-[0px_14px_36px_6px_rgba(152,150,163,0.22)]"
      >
        <div
          className="relative aspect-[3/1] w-full bg-cover bg-center"
          style={project.image ? { backgroundImage: `url(${project.image})` } : { background: project.coverGradient }}
        >
          <div
            className="absolute -bottom-4 left-4 flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-md"
            style={{ backgroundColor: project.color }}
          >
            <FolderIcon size={18} strokeWidth={1.9} />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2.5 p-4 pt-6">
          <div>
            <p className="truncate text-sm font-semibold text-slate-900">{project.name}</p>
            <p className="truncate text-xs text-slate-400">{project.tagline}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {project.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </Link>

      {actions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t('projectCard.actions', { name: project.name })}
            // Always visible on touch screens, which have no hover.
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-slate-600 shadow-sm outline-none backdrop-blur transition hover:bg-white hover:text-slate-900 focus-visible:opacity-100 data-[state=open]:opacity-100 lg:opacity-0 lg:group-hover/card:opacity-100"
          >
            <MoreHorizontal size={16} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {actions.map((action) => (
              <DropdownMenuItem
                key={action.label}
                onClick={action.onSelect}
                className={cn(action.danger && 'text-rose-600 focus:bg-rose-50 focus:text-rose-700')}
              >
                {action.icon}
                {action.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
