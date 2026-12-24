import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Building2, ChevronsUpDown, Plus, RefreshCw, User, Users } from 'lucide-react'
import { useWorkspace } from '../../hooks/useWorkspace'
import { useAuth } from '../../hooks/useAuth'
import { isSharedWithMe, workspaceLabel, workspaceSubtitle } from '../../lib/workspaceDisplay'
import { useCreateOrganization } from '../../hooks/useWorkspacesData'
import { showToast } from '../../lib/toast'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import type { Workspace } from '../../types/workspace'
import { useTranslation } from 'react-i18next'

export function WorkspaceSwitcher() {
  const { t } = useTranslation()
  const { workspaces, activeWorkspace, setActiveWorkspaceId, isLoading, isError, retry } = useWorkspace()
  const [creatingOrg, setCreatingOrg] = useState(false)
  const { userProfile } = useAuth()
  const myId = userProfile?.id

  // Only a genuine in-flight load shows the shimmer now. This component used to
  // render it for *any* falsy activeWorkspace, which meant a failed load and an
  // account with no workspace at all both showed a placeholder that never
  // resolved - and since "Create organization" lives in the dropdown below, the
  // user could not even make one. That was the whole visible surface of the
  // missing-workspace bug.
  if (isLoading && !activeWorkspace) {
    return <div className="h-10 w-full animate-pulse rounded-[10px] bg-white/5" />
  }

  if (isError && !activeWorkspace) {
    return (
      <button
        type="button"
        onClick={retry}
        className="flex w-full items-center gap-2 rounded-[10px] border border-white/10 bg-white/5 px-2.5 py-2 text-left transition hover:bg-white/10"
      >
        <AlertTriangle size={16} strokeWidth={2} className="shrink-0 text-amber-400" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{t('workspace.loadFailed')}</span>
        <RefreshCw size={14} strokeWidth={2} className="shrink-0 text-[#a0a0a3]" />
      </button>
    )
  }

  // Loaded successfully, but there is nothing to show. Give the user the one
  // action that can fix it rather than a dead placeholder.
  if (!activeWorkspace) {
    return (
      <>
        <button
          type="button"
          onClick={() => setCreatingOrg(true)}
          className="flex w-full items-center gap-2 rounded-[10px] border border-dashed border-white/20 bg-white/5 px-2.5 py-2 text-left transition hover:bg-white/10"
        >
          <Plus size={16} strokeWidth={2} className="shrink-0 text-[#a0a0a3]" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{t('workspace.createOrg')}</span>
        </button>

        {creatingOrg && (
          <CreateOrganizationModal
            onClose={() => setCreatingOrg(false)}
            onCreated={(workspaceId) => setActiveWorkspaceId(workspaceId)}
          />
        )}
      </>
    )
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-[10px] border border-white/10 bg-white/5 px-2.5 py-2 text-left transition hover:bg-white/10"
          >
            <WorkspaceIcon workspace={activeWorkspace} myId={myId} size={16} className="shrink-0 text-[#a0a0a3]" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-white">{workspaceLabel(activeWorkspace, myId)}</span>
              {workspaceSubtitle(activeWorkspace, myId) && (
                <span className="truncate text-[11px] text-[#a0a0a3]">{workspaceSubtitle(activeWorkspace, myId)}</span>
              )}
            </span>
            <ChevronsUpDown size={14} strokeWidth={2} className="shrink-0 text-[#a0a0a3]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>{t('workspace.workspaces')}</DropdownMenuLabel>
          {workspaces.map((workspace) => (
            <DropdownMenuItem
              key={workspace.id}
              onSelect={() => setActiveWorkspaceId(workspace.id)}
              className="gap-2"
            >
              <WorkspaceIcon workspace={workspace} myId={myId} size={15} className="text-slate-400" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{workspaceLabel(workspace, myId)}</span>
                {workspaceSubtitle(workspace, myId) && (
                  <span className="truncate text-[11px] text-slate-400">{workspaceSubtitle(workspace, myId)}</span>
                )}
              </span>
              {workspace.id === activeWorkspace.id && <span className="text-xs text-primary">{t('workspace.current')}</span>}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {!activeWorkspace.isPersonal && activeWorkspace.memberRole !== 'guest' && (
            <DropdownMenuItem asChild>
              <Link to="/dashboard/account/workspace/members">{t('workspace.manageMembers')}</Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setCreatingOrg(true)} className="gap-2">
            <Plus size={15} strokeWidth={2} />
            {t('workspace.createOrg')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {creatingOrg && (
        <CreateOrganizationModal
          onClose={() => setCreatingOrg(false)}
          onCreated={(workspaceId) => setActiveWorkspaceId(workspaceId)}
        />
      )}
    </>
  )
}

/** Your own personal workspace, an organization, or someone else's space you were invited into. */
function WorkspaceIcon({
  workspace,
  myId,
  size,
  className,
}: {
  workspace: Workspace
  myId: string | undefined
  size: number
  className: string
}) {
  const Icon = isSharedWithMe(workspace, myId) && workspace.isPersonal ? Users : workspace.isPersonal ? User : Building2
  return <Icon size={size} strokeWidth={2} className={className} />
}

function CreateOrganizationModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (workspaceId: string) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const createOrganization = useCreateOrganization()

  async function handleSubmit() {
    const trimmed = name.trim()
    if (!trimmed) return
    try {
      const workspace = await createOrganization.mutateAsync(trimmed)
      showToast('success', t('workspace.orgCreated'))
      onCreated(workspace.id)
      onClose()
    } catch {
      showToast('error', t('workspace.orgCreateFailed'))
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('workspace.createOrg')}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div>
            <Label>{t('auth.signup.orgName')}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1"
              placeholder={t('workspace.orgPlaceholder')}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              loading={createOrganization.isPending}
              disabled={createOrganization.isPending || name.trim().length === 0}
            >
              {t('common.create')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
