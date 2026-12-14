import type { Workspace } from '../types/workspace'

/** True when the workspace belongs to someone else - one you were invited into. */
export function isSharedWithMe(workspace: Workspace, myUserId: string | undefined): boolean {
  return Boolean(workspace.ownerId && myUserId && workspace.ownerId !== myUserId)
}

/**
 * The name to show for a workspace. Your own personal workspace is just
 * "Personal"; someone else's personal workspace - which you are in because
 * they invited you to one of their projects - is named after its owner, so
 * the two never read the same in the switcher.
 */
export function workspaceLabel(workspace: Workspace, myUserId: string | undefined): string {
  if (!workspace.isPersonal) return workspace.name
  if (!isSharedWithMe(workspace, myUserId)) return 'Personal'
  return workspace.ownerName ? `${workspace.ownerName}'s workspace` : 'Shared workspace'
}

/**
 * The second line under a workspace's name: who owns it, for anything that
 * is not yours, and your role when you are a guest there.
 */
export function workspaceSubtitle(workspace: Workspace, myUserId: string | undefined): string | null {
  if (!isSharedWithMe(workspace, myUserId)) return null
  const owner = workspace.ownerName ? `Owner: ${workspace.ownerName}` : 'Shared with you'
  return workspace.memberRole === 'guest' ? `${owner} · Guest` : owner
}
