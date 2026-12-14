import { z } from 'zod'

export const WorkspaceRoleSchema = z.enum(['owner', 'admin', 'member', 'guest'])
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>

export const ProjectRoleSchema = z.enum(['owner', 'contributor', 'viewer'])
export type ProjectRole = z.infer<typeof ProjectRoleSchema>

export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  isPersonal: z.boolean(),
  memberRole: WorkspaceRoleSchema,
  /** Who owns the workspace - shown on workspaces you were invited into, so they read as someone else's. */
  ownerId: z.string().nullable(),
  ownerName: z.string().nullable(),
  ownerPhotoURL: z.string().nullable(),
  createdAt: z.string(),
})
export type Workspace = z.infer<typeof WorkspaceSchema>

export const WorkspaceMemberSchema = z.object({
  workspaceId: z.string(),
  userId: z.string(),
  role: WorkspaceRoleSchema,
  name: z.string(),
  email: z.string(),
  photoURL: z.string().nullable(),
  joinedAt: z.string(),
})
export type WorkspaceMember = z.infer<typeof WorkspaceMemberSchema>

export const ProjectMemberSchema = z.object({
  projectId: z.string(),
  userId: z.string(),
  role: ProjectRoleSchema,
  name: z.string(),
  email: z.string(),
  photoURL: z.string().nullable(),
  joinedAt: z.string(),
})
export type ProjectMember = z.infer<typeof ProjectMemberSchema>

export const InvitationStatusSchema = z.enum(['pending', 'accepted', 'revoked', 'expired'])
export type InvitationStatus = z.infer<typeof InvitationStatusSchema>

export const InvitationSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  projectId: z.string().nullable(),
  email: z.string(),
  workspaceRole: WorkspaceRoleSchema,
  projectRole: ProjectRoleSchema.nullable(),
  token: z.string(),
  status: InvitationStatusSchema,
  expiresAt: z.string(),
  createdAt: z.string(),
  /**
   * Only present on the response to *creating* an invite, and only when the
   * server has no SMTP configured - in that case it hands the link back
   * rather than letting the email go nowhere. The UI has to show it, or the
   * invite is unreachable with nothing saying so.
   */
  inviteLink: z.string().nullable().optional(),
  /** Whether the invitation email went out; null when unknown (listed invites). */
  emailSent: z.boolean().nullable().optional(),
  emailError: z.string().nullable().optional(),
  /** The invitee already has an account and was told in the app. */
  notifiedInApp: z.boolean().optional(),
})
export type Invitation = z.infer<typeof InvitationSchema>

export const CreateInviteInputSchema = z.object({
  workspaceId: z.string(),
  projectId: z.string().nullable().optional(),
  email: z.string().email(),
  /** Omit for a project invite: the backend then makes the invitee a workspace guest. */
  workspaceRole: WorkspaceRoleSchema.optional(),
  projectRole: ProjectRoleSchema.optional(),
})
export type CreateInviteInput = z.infer<typeof CreateInviteInputSchema>
