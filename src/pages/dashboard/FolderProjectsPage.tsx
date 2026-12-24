import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronRight, FolderMinus, Plus, Trash2 } from 'lucide-react'
import { useDetachProjectFromFolder, useFolders } from '../../features/folders/hooks'
import { useProjects } from '../../features/projects/hooks'
import { useCanDeleteProject } from '../../features/projects/useCanDeleteProject'
import { DeleteProjectDialog } from '../../components/projects/DeleteProjectDialog'
import type { Project } from '../../types/project'
import { ProjectCard } from '../../components/projects/ProjectCard'
import { FOLDER_ICONS } from '../../lib/folderIcons'
import { PageHeaderBar } from '../../components/dashboard/PageHeaderBar'
import { CardGridSkeleton } from '../../components/common/skeletons/CardGridSkeleton'
import { Skeleton } from '../../components/ui/skeleton'
import { Button } from '../../components/ui/button'
import { AddProjectsToFolderDialog } from '../../components/projects/AddProjectsToFolderDialog'
import { showToast } from '../../lib/toast'
import { useTranslation } from 'react-i18next'

export function FolderProjectsPage() {
  const { t } = useTranslation()
  const { folderId } = useParams<{ folderId: string }>()
  const { data: folders = [], isLoading: foldersLoading } = useFolders()
  const { data: projects = [], isLoading: projectsLoading } = useProjects()
  const detach = useDetachProjectFromFolder()
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<Project | null>(null)
  const canDelete = useCanDeleteProject()

  const folder = folders.find((f) => f.id === folderId)
  const folderProjects = projects.filter((p) => folderId && p.folderIds.includes(folderId))

  if (!foldersLoading && !folder) {
    return <Navigate to="/dashboard/projects" replace />
  }

  if (!folder) {
    return (
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-64" />
        <CardGridSkeleton count={6} />
      </div>
    )
  }

  const Icon = FOLDER_ICONS[folder.icon]

  return (
    <div className="flex flex-col gap-6 p-6 sm:p-8">
      <nav className="flex items-center gap-1.5 text-sm text-slate-500">
        <Link to="/dashboard/projects" className="hover:text-slate-700">
          {t('nav.projects')}
        </Link>
        <ChevronRight size={14} className="text-slate-300" />
        <span className="font-medium text-slate-900">{folder.name}</span>
      </nav>

      <PageHeaderBar
        title={folder.name}
        subtitle={`${folderProjects.length} project${folderProjects.length === 1 ? '' : 's'} in this folder`}
        showSearch={false}
        actions={
          <div className="flex items-center gap-2">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: folder.color }}
              aria-hidden
            >
              <Icon size={17} strokeWidth={1.9} />
            </div>
            <Button type="button" size="sm" onClick={() => setAdding(true)}>
              <Plus size={14} strokeWidth={2} />
              {t('folderPage.addProjects')}
            </Button>
          </div>
        }
      />

      {projectsLoading ? (
        <CardGridSkeleton count={6} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {folderProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              actions={[
                {
                  label: t('folderPage.remove'),
                  icon: <FolderMinus size={14} strokeWidth={2} />,
                  onSelect: () =>
                    detach.mutate(
                      { projectId: project.id, folderId: folder.id },
                      {
                        onSuccess: () => showToast('success', t('folderPage.removed', { name: project.name, folder: folder.name })),
                        onError: () => showToast('error', t('folderPage.removeFailed', { name: project.name })),
                      },
                    ),
                },
                ...(canDelete(project)
                  ? [
                      {
                        label: t('deleteProject.confirm'),
                        icon: <Trash2 size={14} strokeWidth={2} />,
                        onSelect: () => setDeleting(project),
                        danger: true,
                      },
                    ]
                  : []),
              ]}
            />
          ))}
          {folderProjects.length === 0 && (
            <div className="col-span-full flex flex-col items-center gap-3 py-10 text-center">
              <p className="text-sm text-slate-500">No projects in this folder yet.</p>
              <Button type="button" size="sm" variant="outline" onClick={() => setAdding(true)}>
                <Plus size={14} strokeWidth={2} />
                {t('folderPage.addProjects')}
              </Button>
            </div>
          )}
        </div>
      )}

      {adding && <AddProjectsToFolderDialog folder={folder} projects={projects} onClose={() => setAdding(false)} />}
      <DeleteProjectDialog project={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}
