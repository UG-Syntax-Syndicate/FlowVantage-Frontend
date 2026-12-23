import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ImagePlus, Loader2, LogOut, Pencil, Trash2, X } from 'lucide-react'
import { Button } from '../ui/button'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { ProjectTeamTable } from './ProjectTeamTable'
import { ProjectStatusBadge, PriorityBadge } from './StatusBadge'
import { useRemoveProjectMember } from '../../hooks/useWorkspacesData'
import { formatShortDate } from '../../lib/formatDate'
import { showToast } from '../../lib/toast'
import type { Project, Task } from '../../types/project'

const CARD = 'rounded-2xl border border-line bg-white p-6 shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)]'

export function canLeaveProject({
  currentUserId,
  ownerId,
  isMember,
}: {
  currentUserId: string | undefined
  ownerId: string
  isMember: boolean
}): boolean {
  return Boolean(currentUserId) && isMember && currentUserId !== ownerId
}

interface ProjectSettingsPanelProps {
  project: Project
  tasks: Task[]
  canManage: boolean
  currentUserId: string | undefined
  isMember: boolean
  onEdit: () => void
  onDelete: () => void
  onEditCover: () => void
  onRemoveCover: () => void
  isUpdatingCover?: boolean
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium tracking-wide text-slate-400 uppercase">{label}</dt>
      <dd className="text-sm text-slate-700">{children}</dd>
    </div>
  )
}

export function ProjectSettingsPanel({
  project,
  tasks,
  canManage,
  currentUserId,
  isMember,
  onEdit,
  onDelete,
  onEditCover,
  onRemoveCover,
  isUpdatingCover = false,
}: ProjectSettingsPanelProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const removeMember = useRemoveProjectMember(project.id)
  const [confirmingLeave, setConfirmingLeave] = useState(false)
  const showLeave = canLeaveProject({ currentUserId, ownerId: project.ownerId, isMember })

  return (
    <div className="flex flex-col gap-6">
      <section className={CARD} aria-labelledby="project-settings-general">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="project-settings-general" className="text-base font-semibold text-slate-900">
              {t('projectSettings.general.title')}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {t('projectSettings.general.description')}
            </p>
          </div>
          {canManage && (
            <Button type="button" variant="outline" onClick={onEdit}>
              <Pencil size={14} strokeWidth={2} />
              {t('projectSettings.general.editDetails')}
            </Button>
          )}
        </div>

        <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label={t('projectSettings.fields.name')}>{project.name}</Detail>
          <Detail label={t('projectSettings.fields.status')}>
            <ProjectStatusBadge status={project.status} />
          </Detail>
          <Detail label={t('projectSettings.fields.priority')}>
            <PriorityBadge priority={project.priority} />
          </Detail>
          <Detail label={t('projectSettings.fields.visibility')}>
            {project.visibility === 'workspace'
              ? t('projectSettings.visibility.workspace')
              : t('projectSettings.visibility.membersOnly')}
          </Detail>
          <Detail label={t('projectSettings.fields.startDate')}>
            {project.startDate ? formatShortDate(project.startDate) : t('projectSettings.notSet')}
          </Detail>
          <Detail label={t('projectSettings.fields.dueDate')}>
            {project.dueDate ? formatShortDate(project.dueDate) : t('projectSettings.notSet')}
          </Detail>
          {project.description && (
            <div className="sm:col-span-2 lg:col-span-3">
              <Detail label={t('projectSettings.fields.description')}>
                <span className="whitespace-pre-line">{project.description}</span>
              </Detail>
            </div>
          )}
        </dl>
      </section>

      <section className={CARD} aria-labelledby="project-settings-cover">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="project-settings-cover" className="text-base font-semibold text-slate-900">
              {t('projectSettings.cover.title')}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {t('projectSettings.cover.description')}
            </p>
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={onEditCover} disabled={isUpdatingCover}>
                {isUpdatingCover ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : project.image ? (
                  <Pencil size={14} strokeWidth={2} />
                ) : (
                  <ImagePlus size={14} strokeWidth={2} />
                )}
                {project.image ? t('projectSettings.cover.edit') : t('projectSettings.cover.add')}
              </Button>
              {project.image && (
                <Button type="button" variant="outline" onClick={onRemoveCover} disabled={isUpdatingCover}>
                  <X size={14} strokeWidth={2} />
                  {t('common.remove')}
                </Button>
              )}
            </div>
          )}
        </div>

        {project.image ? (
          <div className="overflow-hidden rounded-xl border border-line bg-slate-50 sm:max-w-md">
            <img
              src={project.image}
              alt={t('projectSettings.cover.alt', { name: project.name })}
              className="h-48 w-full object-cover"
            />
          </div>
        ) : (
          <div className="flex h-36 w-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center sm:max-w-md">
            <ImagePlus size={20} className="mb-1.5 text-slate-400" />
            <p className="text-sm font-medium text-slate-600">{t('projectSettings.cover.empty')}</p>
            <p className="mt-0.5 text-xs text-slate-400">{t('projectSettings.cover.formats')}</p>
          </div>
        )}
      </section>

      <section className={CARD} aria-labelledby="project-settings-members">
        <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="project-settings-members" className="text-base font-semibold text-slate-900">
              {t('projectSettings.members.title')}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {canManage
                ? t('projectSettings.members.manageDescription')
                : t('projectSettings.members.viewDescription')}
            </p>
          </div>
          {showLeave && (
            <Button type="button" variant="outline" onClick={() => setConfirmingLeave(true)}>
              <LogOut size={14} strokeWidth={2} />
              {t('projectSettings.leave.action')}
            </Button>
          )}
        </div>
        <ProjectTeamTable
          projectId={project.id}
          projectName={project.name}
          workspaceId={project.workspaceId}
          ownerId={project.ownerId}
          tasks={tasks}
          canManage={canManage}
          showInvites
        />
      </section>

      {canManage && (
        <section className={`${CARD} border-rose-200`} aria-labelledby="project-settings-danger">
          <h2 id="project-settings-danger" className="text-base font-semibold text-rose-700">
            {t('projectSettings.danger.title')}
          </h2>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-slate-800">
                {t('projectSettings.danger.deleteTitle')}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {t('projectSettings.danger.deleteDescription')}
              </p>
            </div>
            <Button type="button" variant="destructive" onClick={onDelete}>
              <Trash2 size={14} strokeWidth={2} />
              {t('projects.deleteProject')}
            </Button>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmingLeave}
        title={t('projectSettings.leave.confirmTitle')}
        description={t('projectSettings.leave.confirmDescription', { name: project.name })}
        confirmLabel={t('projectSettings.leave.action')}
        danger
        loading={removeMember.isPending}
        onCancel={() => setConfirmingLeave(false)}
        onConfirm={async () => {
          if (!currentUserId) return
          try {
            await removeMember.mutateAsync(currentUserId)
            showToast('success', t('projectSettings.leave.successToast', { name: project.name }))
            navigate('/dashboard/projects')
          } catch (error) {
            showToast(
              'error',
              error instanceof Error ? error.message : t('projectSettings.leave.errorToast'),
            )
          }
        }}
      />
    </div>
  )
}
