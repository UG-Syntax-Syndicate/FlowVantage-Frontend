import { useMemo, useState } from 'react'
import { Building2, FolderKanban } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { InviteLinkNotice } from './InviteLinkNotice'
import { showToast } from '../../lib/toast'
import { useCreateInvite } from '../../hooks/useWorkspacesData'
import { useWorkspace } from '../../hooks/useWorkspace'
import { useWorkspacePermissions } from '../../hooks/useWorkspacePermissions'
import { useAuth } from '../../hooks/useAuth'
import { useProjects } from '../../features/projects/hooks'
import { workspaceLabel } from '../../lib/workspaceDisplay'
import type { Invitation, ProjectRole } from '../../types/workspace'

const PROJECT_ROLE_LABELS: Record<Exclude<ProjectRole, 'owner'>, string> = {
  contributor: 'Contributor — can work on tasks, docs and chat',
  viewer: 'Viewer — can only look',
}

interface InviteDialogProps {
  onClose: () => void
  /** Pre-select a project in the "To a project" tab. */
  defaultProjectId?: string
}

/**
 * The dashboard's Invite button.
 *
 * Two different levels of access, so two tabs rather than one form that
 * guesses:
 * - "To a project" brings someone in as a guest: they see that project and
 *   nothing else of the workspace (no other projects, team list, inventory).
 * - "To the workspace" makes them a full teammate. Owners and admins only.
 */
export function InviteDialog({ onClose, defaultProjectId }: InviteDialogProps) {
  const { activeWorkspace } = useWorkspace()
  const { userProfile } = useAuth()
  const { role, canInviteToWorkspace } = useWorkspacePermissions()
  const { data: projects = [] } = useProjects()
  const workspaceId = activeWorkspace?.id ?? ''
  const createInvite = useCreateInvite(workspaceId)

  // Mirrors the backend's canManageProject closely enough for a picker: a
  // workspace owner/admin can share any project, anyone else the ones they
  // created. The API still has the final say.
  const shareableProjects = useMemo(
    () =>
      projects.filter(
        (project) =>
          project.workspaceId === workspaceId &&
          (role === 'owner' || role === 'admin' || project.ownerId === userProfile?.id),
      ),
    [projects, workspaceId, role, userProfile?.id],
  )

  const [projectId, setProjectId] = useState(defaultProjectId ?? shareableProjects[0]?.id ?? '')
  const [projectEmail, setProjectEmail] = useState('')
  const [projectRole, setProjectRole] = useState<'contributor' | 'viewer'>('contributor')
  const [workspaceEmail, setWorkspaceEmail] = useState('')
  const [workspaceRole, setWorkspaceRole] = useState<'member' | 'admin'>('member')
  const [lastInvite, setLastInvite] = useState<Invitation | null>(null)

  const workspaceName = activeWorkspace ? workspaceLabel(activeWorkspace, userProfile?.id) : 'this workspace'

  async function send(input: Parameters<typeof createInvite.mutateAsync>[0], reset: () => void) {
    try {
      const invite = await createInvite.mutateAsync(input)
      setLastInvite(invite)
      if (invite.emailSent) showToast('success', 'Invite sent', `${input.email} will get an email with a link to join.`)
      else showToast('info', 'Invite created', 'The email could not be sent, so share the link below.')
      reset()
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Could not send the invite')
    }
  }

  function handleProjectInvite() {
    const email = projectEmail.trim()
    if (!email || !projectId) return
    void send({ workspaceId, projectId, email, projectRole }, () => setProjectEmail(''))
  }

  function handleWorkspaceInvite() {
    const email = workspaceEmail.trim()
    if (!email) return
    void send({ workspaceId, email, workspaceRole }, () => setWorkspaceEmail(''))
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite people</DialogTitle>
          <DialogDescription>Invite someone to {workspaceName} by email.</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="project">
          <TabsList>
            <TabsTrigger value="project">
              <FolderKanban size={14} strokeWidth={2} />
              To a project
            </TabsTrigger>
            {canInviteToWorkspace && !activeWorkspace?.isPersonal && (
              <TabsTrigger value="workspace">
                <Building2 size={14} strokeWidth={2} />
                To the workspace
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="project" className="mt-4 flex flex-col gap-4">
            {shareableProjects.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                There are no projects here you can invite people to yet. Create a project first.
              </p>
            ) : (
              <>
                <p className="text-xs text-slate-500">
                  They join as a guest: they see this project only, not your other projects, team or inventory.
                </p>
                <div>
                  <Label>Project</Label>
                  <Select value={projectId} onValueChange={setProjectId}>
                    <SelectTrigger className="mt-1 w-full">
                      <SelectValue placeholder="Choose a project" />
                    </SelectTrigger>
                    <SelectContent>
                      {shareableProjects.map((project) => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="invite-project-email">Email</Label>
                  <Input
                    id="invite-project-email"
                    type="email"
                    value={projectEmail}
                    onChange={(e) => setProjectEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleProjectInvite()}
                    placeholder="name@company.com"
                    className="mt-1"
                    autoFocus
                  />
                </div>
                <div>
                  <Label>Role on the project</Label>
                  <Select value={projectRole} onValueChange={(v) => setProjectRole(v as 'contributor' | 'viewer')}>
                    <SelectTrigger className="mt-1 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(PROJECT_ROLE_LABELS) as Array<keyof typeof PROJECT_ROLE_LABELS>).map((value) => (
                        <SelectItem key={value} value={value}>
                          {PROJECT_ROLE_LABELS[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    onClick={handleProjectInvite}
                    loading={createInvite.isPending}
                    disabled={createInvite.isPending || !projectId || projectEmail.trim().length === 0}
                  >
                    Send invite
                  </Button>
                </div>
              </>
            )}
          </TabsContent>

          {canInviteToWorkspace && !activeWorkspace?.isPersonal && (
            <TabsContent value="workspace" className="mt-4 flex flex-col gap-4">
              <p className="text-xs text-slate-500">
                A full teammate: they can see the workspace's shared projects and team, and start projects of their own.
              </p>
              <div>
                <Label htmlFor="invite-workspace-email">Email</Label>
                <Input
                  id="invite-workspace-email"
                  type="email"
                  value={workspaceEmail}
                  onChange={(e) => setWorkspaceEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleWorkspaceInvite()}
                  placeholder="name@company.com"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Workspace role</Label>
                <Select value={workspaceRole} onValueChange={(v) => setWorkspaceRole(v as 'member' | 'admin')}>
                  <SelectTrigger className="mt-1 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="admin">Admin — can manage members and every project</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={handleWorkspaceInvite}
                  loading={createInvite.isPending}
                  disabled={createInvite.isPending || workspaceEmail.trim().length === 0}
                >
                  Send invite
                </Button>
              </div>
            </TabsContent>
          )}
        </Tabs>

        {lastInvite && <InviteLinkNotice invite={lastInvite} />}
      </DialogContent>
    </Dialog>
  )
}
