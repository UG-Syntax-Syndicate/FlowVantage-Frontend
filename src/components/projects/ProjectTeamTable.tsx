import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownUp, Download, Filter, Mail, UserPlus, Users, X } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { Button } from '../ui/button'
import { Avatar } from '../common/Avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { AddProjectMemberModal } from './AddProjectMemberModal'
import { showToast } from '../../lib/toast'
import {
  usePendingInvites,
  useProjectMembers,
  useRemoveProjectMember,
  useRevokeInvite,
  useUpdateProjectMemberRole,
} from '../../hooks/useWorkspacesData'
import type { ProjectMember, ProjectRole } from '../../types/workspace'
import type { Task } from '../../types/project'

const PROJECT_ROLES: ProjectRole[] = ['owner', 'contributor', 'viewer']

type SortKey = 'name' | 'progress' | 'role'

interface MemberProgress {
  assigned: number
  completed: number
  percent: number
}

function progressByMember(tasks: Task[]): Map<string, MemberProgress> {
  const result = new Map<string, MemberProgress>()

  for (const task of tasks) {
    for (const assigneeId of task.assigneeIds) {
      const current = result.get(assigneeId) ?? { assigned: 0, completed: 0, percent: 0 }
      current.assigned += 1
      if (task.status === 'done') current.completed += 1
      current.percent = Math.round((current.completed / current.assigned) * 100)
      result.set(assigneeId, current)
    }
  }

  return result
}

function toCsv(
  members: ProjectMember[],
  progress: Map<string, MemberProgress>,
  headers: [string, string, string, string, string, string],
): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
  const rows = [
    headers,
    ...members.map((member) => {
      const stats = progress.get(member.userId)
      return [
        member.name,
        member.email,
        member.role,
        String(stats?.assigned ?? 0),
        String(stats?.completed ?? 0),
        stats ? `${stats.percent}%` : '',
      ]
    }),
  ]
  return rows.map((row) => row.map(escape).join(',')).join('\n')
}

interface ProjectTeamTableProps {
  projectId: string
  projectName: string
  workspaceId: string
  ownerId: string
  tasks: Task[]
  canManage: boolean
  /** The overview shows a read-only summary; the Team tab shows the full thing. */
  showInvites?: boolean
}

export function ProjectTeamTable({
  projectId,
  projectName,
  workspaceId,
  ownerId,
  tasks,
  canManage,
  showInvites = false,
}: ProjectTeamTableProps) {
  const { t } = useTranslation()
  const { data: members = [], isLoading } = useProjectMembers(projectId)
  const { data: invites = [] } = usePendingInvites(showInvites && canManage ? workspaceId : undefined, projectId)
  const updateRole = useUpdateProjectMemberRole(projectId)
  const removeMember = useRemoveProjectMember(projectId)
  const revokeInvite = useRevokeInvite(workspaceId)

  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<ProjectMember | null>(null)
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [onlyWithTasks, setOnlyWithTasks] = useState(false)

  const progress = useMemo(() => progressByMember(tasks), [tasks])

  const visibleMembers = useMemo(() => {
    const filtered = onlyWithTasks
      ? members.filter((member) => (progress.get(member.userId)?.assigned ?? 0) > 0)
      : members

    return [...filtered].sort((a, b) => {
      if (sortKey === 'progress') {
        return (progress.get(b.userId)?.percent ?? -1) - (progress.get(a.userId)?.percent ?? -1)
      }
      if (sortKey === 'role') return a.role.localeCompare(b.role)
      return a.name.localeCompare(b.name)
    })
  }, [members, progress, sortKey, onlyWithTasks])

  const projectInvites = invites.filter((invite) => invite.projectId === projectId)

  function handleExport() {
    const csv = toCsv(visibleMembers, progress, [
      t('projectTeam.columns.name'),
      t('projectTeam.columns.email'),
      t('projectTeam.columns.role'),
      t('projectTeam.csv.tasksAssigned'),
      t('projectTeam.csv.tasksCompleted'),
      t('projectTeam.columns.progress'),
    ])
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${projectName.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-team.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">{t('projectTeam.heading')}</h2>

        <div className="flex items-center gap-1 text-slate-400">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t('projectTeam.sortAria')}
              className="rounded-lg p-1.5 outline-none hover:bg-slate-100 hover:text-slate-600"
            >
              <ArrowDownUp size={15} strokeWidth={2} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{t('projectTeam.sortBy')}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={sortKey} onValueChange={(value) => setSortKey(value as SortKey)}>
                <DropdownMenuRadioItem value="name">{t('projectTeam.columns.name')}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="progress">{t('projectTeam.columns.progress')}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="role">{t('projectTeam.columns.role')}</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t('projectTeam.filterAria')}
              className="rounded-lg p-1.5 outline-none hover:bg-slate-100 hover:text-slate-600"
            >
              <Filter size={15} strokeWidth={2} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{t('projectTeam.show')}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={onlyWithTasks}
                onCheckedChange={(checked) => setOnlyWithTasks(Boolean(checked))}
              >
                {t('projectTeam.onlyWithTasks')}
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {canManage && (
            <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
              <UserPlus size={14} strokeWidth={2} />
              {t('projectTeam.addMember')}
            </Button>
          )}

          <button
            type="button"
            onClick={handleExport}
            disabled={visibleMembers.length === 0}
            aria-label={t('projectTeam.exportAria')}
            title={t('projectTeam.exportTitle')}
            className="rounded-lg p-1.5 hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={15} strokeWidth={2} />
          </button>
        </div>
      </header>

      {isLoading ? (
        <p className="py-8 text-center text-sm text-slate-400">{t('projectTeam.loading')}</p>
      ) : visibleMembers.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-50 px-4 py-10 text-center">
          <Users size={22} strokeWidth={1.8} className="text-slate-300" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">
            {members.length === 0 ? t('projectTeam.emptyNone') : t('projectTeam.emptyFilter')}
          </p>
          {canManage && members.length === 0 && (
            <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
              <UserPlus size={14} strokeWidth={2} />
              {t('projectTeam.addFirstMember')}
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('projectTeam.columns.name')}</TableHead>
                <TableHead>{t('projectTeam.columns.email')}</TableHead>
                <TableHead className="w-40">{t('projectTeam.columns.progress')}</TableHead>
                <TableHead className="w-36">{t('projectTeam.columns.role')}</TableHead>
                {canManage && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleMembers.map((member) => {
                const stats = progress.get(member.userId)
                const isOwner = member.userId === ownerId

                return (
                  <TableRow key={member.userId}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar photoURL={member.photoURL} name={member.name} size={30} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-800">{member.name}</p>
                          {isOwner && <p className="text-[11px] text-slate-400">{t('projectTeam.projectOwner')}</p>}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-sm text-slate-500">{member.email}</TableCell>

                    <TableCell>
                      {stats ? (
                        <div className="flex items-center gap-2">
                          <div
                            className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200"
                            role="progressbar"
                            aria-valuenow={stats.percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={t('projectTeam.progressAria', { name: member.name })}
                          >
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${stats.percent}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-500">
                            {stats.completed}/{stats.assigned}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-300">{t('projectTeam.noTasks')}</span>
                      )}
                    </TableCell>

                    <TableCell>
                      {canManage && !isOwner ? (
                        <Select
                          value={member.role}
                          onValueChange={(value) =>
                            updateRole.mutate(
                              { userId: member.userId, role: value as ProjectRole },
                              {
                                onError: (error) =>
                                  showToast(
                                    'error',
                                    error instanceof Error ? error.message : t('projectTeam.roleErrorToast'),
                                  ),
                              },
                            )
                          }
                        >
                          <SelectTrigger size="sm" className="w-32 capitalize">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PROJECT_ROLES.map((role) => (
                              <SelectItem key={role} value={role} className="capitalize">
                                {t(`projectTeam.roles.${role}`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-sm text-slate-500 capitalize">
                          {t(`projectTeam.roles.${member.role}`)}
                        </span>
                      )}
                    </TableCell>

                    {canManage && (
                      <TableCell>
                        {!isOwner && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setRemoving(member)}
                            title={t('projectTeam.removeMemberAria', { name: member.name })}
                            aria-label={t('projectTeam.removeMemberAria', { name: member.name })}
                          >
                            <X size={14} strokeWidth={2} />
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {showInvites && canManage && projectInvites.length > 0 && (
        <div className="rounded-xl border border-line bg-surface/60 p-4">
          <h3 className="text-sm font-semibold text-slate-900">{t('projectTeam.invitedPending')}</h3>
          <ul className="mt-2 divide-y divide-slate-100">
            {projectInvites.map((invite) => (
              <li key={invite.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <Mail size={14} strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{invite.email}</p>
                    <p className="text-xs text-slate-400 capitalize">
                      {t(`projectTeam.roles.${invite.projectRole ?? 'contributor'}`)} · {t('projectTeam.pending')}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() =>
                    revokeInvite.mutate(invite.id, {
                      onSuccess: () => showToast('success', t('projectTeam.inviteRevokedToast')),
                      onError: () => showToast('error', t('projectTeam.inviteRevokeErrorToast')),
                    })
                  }
                  title={t('projectTeam.revokeInviteTitle')}
                  aria-label={t('projectTeam.revokeInviteAria', { email: invite.email })}
                >
                  <X size={14} strokeWidth={2} />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {adding && (
        <AddProjectMemberModal
          projectId={projectId}
          workspaceId={workspaceId}
          currentMembers={members}
          onClose={() => setAdding(false)}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        title={t('projectTeam.removeConfirmTitle')}
        description={
          removing ? t('projectTeam.removeConfirmDescription', { name: removing.name }) : ''
        }
        confirmLabel={t('common.remove')}
        danger
        loading={removeMember.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return
          try {
            await removeMember.mutateAsync(removing.userId)
            showToast('success', t('projectTeam.removedToast', { name: removing.name }))
            setRemoving(null)
          } catch (error) {
            showToast(
              'error',
              error instanceof Error ? error.message : t('projectTeam.removeErrorToast'),
            )
          }
        }}
      />
    </section>
  )
}
