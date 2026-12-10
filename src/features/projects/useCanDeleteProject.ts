import { useAuth } from '../../hooks/useAuth'
import { useWorkspaceRole } from '../../hooks/useWorkspace'
import type { Project } from '../../types/project'

/**
 * Whether to offer "Delete project" on a project card.
 *
 * The backend lets workspace owners and admins, the project's creator and its
 * project-level owners delete it. A list does not load every project's
 * members, so cards check only the first three; a project-level owner who did
 * not create the project still deletes it from the project's own page.
 */
export function useCanDeleteProject(): (project: Project) => boolean {
  const workspaceRole = useWorkspaceRole()
  const { userProfile } = useAuth()
  return (project) =>
    workspaceRole === 'owner' ||
    workspaceRole === 'admin' ||
    (userProfile?.id !== undefined && project.ownerId === userProfile.id)
}
