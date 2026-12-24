import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, FolderPlus, Trash2 } from 'lucide-react'
import { PageHeaderBar } from '../../components/dashboard/PageHeaderBar'
import { FolderCard } from '../../components/projects/FolderCard'
import { ProjectCard } from '../../components/projects/ProjectCard'
import { TodosPanel } from '../../components/projects/TodosPanel'
import { NotesPanel } from '../../components/projects/NotesPanel'
import { EmailsPanel } from '../../components/projects/EmailsPanel'
import { AllTodosModal } from '../../components/projects/AllTodosModal'
import { CreateProjectModal } from '../../components/projects/CreateProjectModal'
import { CreateFolderModal } from '../../components/projects/CreateFolderModal'
import { DeleteProjectDialog } from '../../components/projects/DeleteProjectDialog'
import { useFolders } from '../../features/folders/hooks'
import { useProjects } from '../../features/projects/hooks'
import { useCanDeleteProject } from '../../features/projects/useCanDeleteProject'
import { useWorkspacePermissions } from '../../hooks/useWorkspacePermissions'
import type { Project } from '../../types/project'
import { Reveal } from '../../components/motion/Reveal'
import { staggerDelay } from '../../lib/motion'
import { CardGridSkeleton } from '../../components/common/skeletons/CardGridSkeleton'

export function ProjectsPage() {
  const { t } = useTranslation()
  const { data: projects = [], isLoading } = useProjects()
  const { data: folders = [] } = useFolders()
  const [searchQuery, setSearchQuery] = useState('')
  const [createProjectOpen, setCreateProjectOpen] = useState(false)
  const { canCreateProject } = useWorkspacePermissions()
  const [createFolderOpen, setCreateFolderOpen] = useState(false)
  const [allTodosOpen, setAllTodosOpen] = useState(false)
  const [deleting, setDeleting] = useState<Project | null>(null)
  const canDelete = useCanDeleteProject()

  const visibleProjects = projects.filter((project) =>
    searchQuery.trim()
      ? `${project.name} ${project.tags.join(' ')}`.toLowerCase().includes(searchQuery.trim().toLowerCase())
      : true,
  )

  return (
    <div className="flex flex-col gap-6 p-6 sm:p-8">
      <PageHeaderBar
        title={t('nav.projects')}
        subtitle={t('projects.subtitle')}
        searchPlaceholder={t('projects.searchPlaceholder')}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        actions={
          canCreateProject ? (
            <button
              type="button"
              onClick={() => setCreateProjectOpen(true)}
              className="hidden items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-white hover:brightness-95 sm:flex"
            >
              <Plus size={16} strokeWidth={2} />
              {t('dashboard.addProject')}
            </button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">{t('projects.folders')}</h2>
              <button
                type="button"
                onClick={() => setCreateFolderOpen(true)}
                className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <FolderPlus size={14} />
                {t('projects.addFolder')}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {folders.map((folder, i) => (
                <Reveal key={folder.id} delay={staggerDelay(i, 0.04, 0.3)}>
                  <FolderCard folder={folder} />
                </Reveal>
              ))}
            </div>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-slate-900">{t('projects.latestProjects')}</h2>
            {isLoading ? (
              <CardGridSkeleton count={6} />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleProjects.map((project, i) => (
                  <Reveal key={project.id} delay={staggerDelay(i, 0.04, 0.3)}>
                    <ProjectCard
                      project={project}
                      actions={
                        canDelete(project)
                          ? [
                              {
                                label: t('projects.deleteProject'),
                                icon: <Trash2 size={14} strokeWidth={2} />,
                                onSelect: () => setDeleting(project),
                                danger: true,
                              },
                            ]
                          : []
                      }
                    />
                  </Reveal>
                ))}
                {visibleProjects.length === 0 && (
                  <p className="col-span-full py-8 text-center text-sm text-slate-400">
                    {t('projects.noMatches')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="hidden w-[300px] shrink-0 flex-col gap-4 lg:flex">
          <TodosPanel onViewAll={() => setAllTodosOpen(true)} />
          <NotesPanel />
          <EmailsPanel />
        </aside>
      </div>

      {createProjectOpen && <CreateProjectModal onClose={() => setCreateProjectOpen(false)} />}
      {createFolderOpen && <CreateFolderModal onClose={() => setCreateFolderOpen(false)} />}
      {allTodosOpen && <AllTodosModal onClose={() => setAllTodosOpen(false)} />}
      <DeleteProjectDialog project={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}
