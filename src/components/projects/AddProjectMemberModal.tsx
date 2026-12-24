import { useMemo, useState } from 'react'
import { Mail, UserPlus } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { Avatar } from '../common/Avatar'
import { showToast } from '../../lib/toast'
import { useAddProjectMember, useCreateInvite, useWorkspaceMembers } from '../../hooks/useWorkspacesData'
import type { Invitation, ProjectMember, ProjectRole } from '../../types/workspace'
import { InviteLinkNotice } from '../invitations/InviteLinkNotice'
import { useTranslation } from 'react-i18next'

const PROJECT_ROLES: ProjectRole[] = ['contributor', 'viewer', 'owner']

interface AddProjectMemberModalProps {
  projectId: string
  workspaceId: string
  /** Who is already on the project, so they are not offered twice. */
  currentMembers: ProjectMember[]
  onClose: () => void
}

/**
 * Two genuinely different actions behind one button, which is why they are
 * tabs rather than one form that guesses.
 *
 * Someone already in the workspace is added immediately - there is nothing to
 * accept, and sending them an email to join a workspace they are in would be
 * nonsense. Someone outside it has to be invited, which creates a pending
 * invitation scoped to both the workspace and this project, so accepting it
 * lands them straight on the team rather than in the workspace with no
 * project.
 */
export function AddProjectMemberModal({
  projectId,
  workspaceId,
  currentMembers,
  onClose,
}: AddProjectMemberModalProps) {
  const { t } = useTranslation()
  const { data: workspaceMembers = [], isLoading } = useWorkspaceMembers(workspaceId)
  const addMember = useAddProjectMember(projectId)
  const createInvite = useCreateInvite(workspaceId)

  const [selectedUserId, setSelectedUserId] = useState('')
  const [role, setRole] = useState<ProjectRole>('contributor')
  const [email, setEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<ProjectRole>('contributor')
  const [lastInvite, setLastInvite] = useState<Invitation | null>(null)

  const available = useMemo(() => {
    const onProject = new Set(currentMembers.map((member) => member.userId))
    return workspaceMembers.filter((member) => !onProject.has(member.userId))
  }, [workspaceMembers, currentMembers])

  async function handleAdd() {
    if (!selectedUserId) return
    try {
      await addMember.mutateAsync({ userId: selectedUserId, role })
      showToast('success', t('addMember.added'))
      onClose()
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : t('addMember.addFailed'))
    }
  }

  async function handleInvite() {
    const trimmed = email.trim()
    if (!trimmed) return
    try {
      const invite = await createInvite.mutateAsync({
        workspaceId,
        projectId,
        email: trimmed,
        projectRole: inviteRole,
      })
      // Stays open to show the link either way: an email can be filtered or
      // fail to send, and the link is the fallback that always works.
      setLastInvite(invite)
      if (invite.emailSent) showToast('success', t('members.inviteSent'), t('members.inviteSentHint', { email: trimmed }))
      else showToast('info', t('members.inviteCreated'), t('members.inviteCreatedHint'))
      setEmail('')
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : t('members.inviteFailed'))
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('addMember.title')}</DialogTitle>
          <DialogDescription>
            {t('addMember.description')}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="existing">
          <TabsList>
            <TabsTrigger value="existing">
              <UserPlus size={14} strokeWidth={2} />
              {t('addMember.fromWorkspace')}
            </TabsTrigger>
            <TabsTrigger value="invite">
              <Mail size={14} strokeWidth={2} />
              {t('members.inviteByEmail')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="existing" className="mt-4 flex flex-col gap-4">
            {isLoading ? (
              <p className="py-6 text-center text-sm text-slate-400">{t('common.loading')}</p>
            ) : available.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                {t('addMember.everyoneOn')}
              </p>
            ) : (
              <>
                <div className="max-h-56 overflow-y-auto">
                  <ul className="flex flex-col gap-1">
                    {available.map((member) => (
                      <li key={member.userId}>
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(member.userId)}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
                            selectedUserId === member.userId
                              ? 'bg-accent-50 ring-1 ring-primary'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <Avatar photoURL={member.photoURL} name={member.name} size={32} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-slate-800">
                              {member.name}
                            </span>
                            <span className="block truncate text-xs text-slate-400">{member.email}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <Label>{t('addMember.projectRole')}</Label>
                    <Select value={role} onValueChange={(value) => setRole(value as ProjectRole)}>
                      <SelectTrigger className="mt-1 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PROJECT_ROLES.map((projectRole) => (
                          <SelectItem key={projectRole} value={projectRole}>
                            {t(`projectTeam.roles.${projectRole}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    onClick={handleAdd}
                    loading={addMember.isPending}
                    disabled={addMember.isPending || !selectedUserId}
                  >
                    {t('addMember.addToProject')}
                  </Button>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="invite" className="mt-4 flex flex-col gap-4">
            <div>
              <Label>{t('changeEmail.title')}</Label>
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('members.emailPlaceholder')}
                className="mt-1"
              />
            </div>

            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Label>{t('addMember.projectRole')}</Label>
                <Select value={inviteRole} onValueChange={(value) => setInviteRole(value as ProjectRole)}>
                  <SelectTrigger className="mt-1 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROJECT_ROLES.map((projectRole) => (
                      <SelectItem key={projectRole} value={projectRole}>
                        {t(`projectTeam.roles.${projectRole}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                onClick={handleInvite}
                loading={createInvite.isPending}
                disabled={createInvite.isPending || email.trim().length === 0}
              >
                {t('members.sendInvite')}
              </Button>
            </div>

            <p className="text-xs text-slate-400">
              {t('addMember.inviteHint')}
            </p>

            {lastInvite && <InviteLinkNotice invite={lastInvite} />}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
