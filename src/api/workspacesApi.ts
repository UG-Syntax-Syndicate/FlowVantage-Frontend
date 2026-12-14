import { getJson, patchJson, deleteJson, postJsonAuthed } from '../lib/backendApi'
import { readBackendSessionToken } from '../lib/backendSession'
import { pickAvatar } from '../lib/avatars'
import type {
  CreateInviteInput,
  Invitation,
  ProjectMember,
  ProjectRole,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from '../types/workspace'

function authToken(): string {
  const token = readBackendSessionToken()
  if (!token) {
    throw new Error('Not signed in')
  }
  return token
}

interface ApiEnvelope<T> {
  success: boolean
  data: T
}

export interface WorkspaceRow {
  id: string
  name: string
  is_personal: boolean
  created_at: string
  member_role?: WorkspaceRole
  memberRole?: WorkspaceRole
  owner_id?: string | null
  owner_name?: string | null
  owner_avatar_url?: string | null
}

export function mapWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    name: row.name,
    isPersonal: row.is_personal,
    memberRole: row.memberRole ?? row.member_role ?? 'member',
    ownerId: row.owner_id ?? null,
    ownerName: row.owner_name ?? null,
    ownerPhotoURL: row.owner_avatar_url ?? null,
    createdAt: row.created_at,
  }
}

interface WorkspaceMemberRow {
  workspace_id: string
  user_id: string
  role: WorkspaceRole
  display_name: string
  /** Null when a guest lists the team: they only get their own address. */
  email: string | null
  avatar_url: string | null
  joined_at: string
}

function mapWorkspaceMember(row: WorkspaceMemberRow): WorkspaceMember {
  return {
    workspaceId: row.workspace_id,
    userId: row.user_id,
    role: row.role,
    name: row.display_name,
    email: row.email ?? '',
    photoURL: row.avatar_url || pickAvatar(row.email || row.user_id),
    joinedAt: row.joined_at,
  }
}

interface ProjectMemberRow {
  project_id: string
  user_id: string
  role: ProjectRole
  display_name: string
  email: string
  avatar_url: string | null
  joined_at: string
}

function mapProjectMember(row: ProjectMemberRow): ProjectMember {
  return {
    projectId: row.project_id,
    userId: row.user_id,
    role: row.role,
    name: row.display_name,
    email: row.email,
    photoURL: row.avatar_url || pickAvatar(row.email || row.user_id),
    joinedAt: row.joined_at,
  }
}

interface InvitationRow {
  id: string
  workspace_id: string
  project_id: string | null
  email: string
  workspace_role: WorkspaceRole
  project_role: ProjectRole | null
  token: string
  status: Invitation['status']
  expires_at: string
  created_at: string
  // camelCase among snake_case because the server spreads it onto the row
  // rather than selecting it - see its invitations.service.js createInvite.
  inviteLink?: string | null
  emailSent?: boolean
  emailError?: string | null
  notifiedInApp?: boolean
}

function mapInvitation(row: InvitationRow): Invitation {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    email: row.email,
    workspaceRole: row.workspace_role,
    projectRole: row.project_role,
    token: row.token,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    inviteLink: row.inviteLink ?? null,
    emailSent: row.emailSent ?? null,
    emailError: row.emailError ?? null,
    notifiedInApp: row.notifiedInApp ?? false,
  }
}

// ---------------------------------------------------------------------------
// Workspaces
// ---------------------------------------------------------------------------

export async function fetchWorkspaces(): Promise<Workspace[]> {
  const { data } = await getJson<ApiEnvelope<WorkspaceRow[]>>('/workspaces', authToken())
  return data.map(mapWorkspace)
}

export async function createOrganization(name: string): Promise<Workspace> {
  const { data } = await postJsonAuthed<ApiEnvelope<WorkspaceRow>>('/workspaces', { name }, authToken())
  return mapWorkspace(data)
}

export async function fetchWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  const { data } = await getJson<ApiEnvelope<WorkspaceMemberRow[]>>(`/workspaces/${workspaceId}/members`, authToken())
  return data.map(mapWorkspaceMember)
}

export async function updateWorkspaceMemberRole(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
): Promise<void> {
  await patchJson(`/workspaces/${workspaceId}/members/${userId}`, { role }, authToken())
}

export async function removeWorkspaceMember(workspaceId: string, userId: string): Promise<void> {
  await deleteJson(`/workspaces/${workspaceId}/members/${userId}`, authToken())
}

// ---------------------------------------------------------------------------
// Project members
// ---------------------------------------------------------------------------

export async function fetchProjectMembers(projectId: string): Promise<ProjectMember[]> {
  const { data } = await getJson<ApiEnvelope<ProjectMemberRow[]>>(`/projects/${projectId}/members`, authToken())
  return data.map(mapProjectMember)
}

export async function addProjectMember(projectId: string, userId: string, role: ProjectRole): Promise<void> {
  await postJsonAuthed(`/projects/${projectId}/members`, { userId, role }, authToken())
}

export async function updateProjectMemberRole(projectId: string, userId: string, role: ProjectRole): Promise<void> {
  await patchJson(`/projects/${projectId}/members/${userId}`, { role }, authToken())
}

export async function removeProjectMember(projectId: string, userId: string): Promise<void> {
  await deleteJson(`/projects/${projectId}/members/${userId}`, authToken())
}

// ---------------------------------------------------------------------------
// Invitations
// ---------------------------------------------------------------------------

/** A workspace's pending invites, or with projectId just that project's. */
export async function fetchPendingInvites(workspaceId: string, projectId?: string): Promise<Invitation[]> {
  const projectQuery = projectId ? `&projectId=${encodeURIComponent(projectId)}` : ''
  const { data } = await getJson<ApiEnvelope<InvitationRow[]>>(
    `/invitations?workspaceId=${encodeURIComponent(workspaceId)}${projectQuery}`,
    authToken(),
  )
  return data.map(mapInvitation)
}

export async function createInvite(input: CreateInviteInput): Promise<Invitation> {
  const { data } = await postJsonAuthed<ApiEnvelope<InvitationRow>>('/invitations', input, authToken())
  return mapInvitation(data)
}

export async function revokeInvite(invitationId: string): Promise<void> {
  await postJsonAuthed(`/invitations/${invitationId}/revoke`, {}, authToken())
}

/** What an invite link is for; public, so it works before signing in. */
export interface InvitePreview {
  email: string
  status: 'pending' | 'accepted' | 'revoked' | 'expired'
  expiresAt: string
  workspaceName: string | null
  /** Who owns the workspace - shown so it is clear whose workspace this is. */
  workspaceOwnerName?: string | null
  workspaceId?: string
  projectId?: string | null
  projectName: string | null
  inviterName: string | null
}

export async function fetchInvitePreview(token: string): Promise<InvitePreview> {
  const { data } = await getJson<ApiEnvelope<InvitePreview>>(`/invitations/${encodeURIComponent(token)}/preview`, '')
  return data
}

export async function acceptInvite(token: string): Promise<Invitation> {
  const { data } = await postJsonAuthed<ApiEnvelope<InvitationRow>>(`/invitations/${token}/accept`, {}, authToken())
  return mapInvitation(data)
}
