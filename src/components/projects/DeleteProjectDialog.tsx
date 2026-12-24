import { ConfirmDialog } from '../common/ConfirmDialog'
import { useDeleteProject } from '../../features/projects/hooks'
import { showToast } from '../../lib/toast'
import type { Project } from '../../types/project'
import { useTranslation } from 'react-i18next'

interface DeleteProjectDialogProps {
  /** The project to delete; null keeps the dialog closed. */
  project: Project | null
  onClose: () => void
  /** Runs after the server has deleted it, e.g. to leave a page about it. */
  onDeleted?: () => void
}

/**
 * The one place a project is deleted from, whether from its own page or from
 * a card in a list. Deleting cascades to tasks, todos, notes and documents,
 * so the person types the project's name to confirm.
 */
export function DeleteProjectDialog({ project, onClose, onDeleted }: DeleteProjectDialogProps) {
  const { t } = useTranslation()
  const deleteProject = useDeleteProject()

  return (
    <ConfirmDialog
      // Keyed so the typed name does not carry over from one project to the next.
      key={project?.id ?? 'none'}
      open={project !== null}
      title={t('deleteProject.title')}
      description={
        project
          ? t('deleteProject.description', { name: project.name })
          : ''
      }
      confirmLabel={t('deleteProject.confirm')}
      confirmationPhrase={project?.name}
      danger
      loading={deleteProject.isPending}
      onCancel={() => !deleteProject.isPending && onClose()}
      onConfirm={async () => {
        if (!project) return
        try {
          await deleteProject.mutateAsync(project.id)
          showToast('success', t('deleteProject.deleted', { name: project.name }))
          onClose()
          onDeleted?.()
        } catch (error) {
          showToast('error', error instanceof Error ? error.message : t('deleteProject.failed'))
        }
      }}
    />
  )
}
