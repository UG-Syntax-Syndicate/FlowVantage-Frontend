import { useWorkspaceRole } from './useWorkspace'

/**
 * What the signed-in user may do in the active workspace. Mirrors the
 * backend's rules (db/scope.js assertWorkspaceStaff and the invitations
 * service) so the UI never offers an action the API will refuse.
 *
 * A guest joined through a project invite: they work in the projects they
 * were added to and see nothing else of the workspace.
 */
export function useWorkspacePermissions() {
  const role = useWorkspaceRole()
  const isGuest = role === 'guest'
  const isAdmin = role === 'owner' || role === 'admin'
  return {
    role,
    isGuest,
    canCreateProject: role !== null && !isGuest,
    canInviteToWorkspace: isAdmin,
    canManageWorkspace: isAdmin,
    canSeeWorkspaceResources: role !== null && !isGuest,
  }
}
