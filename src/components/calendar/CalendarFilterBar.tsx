import { ChevronDown } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import type { Project } from '../../types/project'
import type { WorkspaceMember } from '../../types/workspace'
import { useTranslation } from 'react-i18next'

/** Filter value meaning "no project filter"; the label is translated where it is shown. */
export const ALL_PROJECTS = 'All projects'

interface CalendarFilterBarProps {
  projects: Project[]
  workspaceMembers: WorkspaceMember[]
  projectFilter: string
  onProjectFilterChange: (id: string) => void
  memberFilter: Set<string>
  onMemberFilterChange: (next: Set<string>) => void
}

export function CalendarFilterBar({
  projects,
  workspaceMembers,
  projectFilter,
  onProjectFilterChange,
  memberFilter,
  onMemberFilterChange,
}: CalendarFilterBarProps) {
  const { t } = useTranslation()
  const allProjectsLabel = t('calendar.allProjects')
  const projectLabel =
    projectFilter === ALL_PROJECTS
      ? allProjectsLabel
      : (projects.find((p) => p.id === projectFilter)?.name ?? allProjectsLabel)
  const memberLabel =
    memberFilter.size === 0
      ? t('calendar.allMembers')
      : memberFilter.size === 1
        ? (workspaceMembers.find((m) => memberFilter.has(m.userId))?.name ?? t('calendarFilter.members', { count: 1 }))
        : t('calendarFilter.members', { count: memberFilter.size })

  function toggleMember(userId: string) {
    const next = new Set(memberFilter)
    if (next.has(userId)) next.delete(userId)
    else next.add(userId)
    onMemberFilterChange(next)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium text-slate-600 shadow-sm outline-none hover:bg-slate-50">
          {projectLabel}
          <ChevronDown size={14} strokeWidth={2} className="text-slate-400" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          <DropdownMenuRadioGroup value={projectFilter} onValueChange={onProjectFilterChange}>
            <DropdownMenuRadioItem value={ALL_PROJECTS} className="px-2 py-1.5">
              {allProjectsLabel}
            </DropdownMenuRadioItem>
            {projects.map((project) => (
              <DropdownMenuRadioItem key={project.id} value={project.id} className="px-2 py-1.5">
                <span className="mr-1 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: project.color }} />
                {project.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium text-slate-600 shadow-sm outline-none hover:bg-slate-50">
          {memberLabel}
          <ChevronDown size={14} strokeWidth={2} className="text-slate-400" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          {workspaceMembers.map((member) => (
            <DropdownMenuCheckboxItem
              key={member.userId}
              checked={memberFilter.has(member.userId)}
              onCheckedChange={() => toggleMember(member.userId)}
              onSelect={(e) => e.preventDefault()}
              className="px-2 py-1.5"
            >
              {member.name}
            </DropdownMenuCheckboxItem>
          ))}
          {workspaceMembers.length === 0 && <p className="px-2 py-1.5 text-xs text-slate-400">No members yet.</p>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
