import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ChevronRight,
  Calendar,
  Tag,
  UserRound,
  FolderKanban,
  Flag,
  FileDown,
  Clock,
  Timer,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
  LayoutDashboard,
  GanttChartSquare,
  Users,
  Files,
  MessagesSquare,
  Package,
  MessageCircle,
  MoreHorizontal,
  Settings,
  ListChecks,
  StickyNote,
  Mail,
} from 'lucide-react'
import { useAttachProjectToFolder, useDetachProjectFromFolder, useFolders } from '../../features/folders/hooks'
import { useMembers, useProjects, useUpdateProjectImage } from '../../features/projects/hooks'
import { DeleteProjectDialog } from '../../components/projects/DeleteProjectDialog'
import { useMeetings } from '../../features/calendar/hooks'
import { useTodos } from '../../features/todos/hooks'
import { useProjectMembers } from '../../hooks/useWorkspacesData'
import { useWorkspaceRole } from '../../hooks/useWorkspace'
import { useWorkspacePermissions } from '../../hooks/useWorkspacePermissions'
import { useAuth } from '../../hooks/useAuth'
import { useUnreadMessageCounts } from '../../hooks/useCollaborationData'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs'
import { Button } from '../../components/ui/button'
import { useEnrichedTasks } from '../../hooks/useEnrichedTasks'
import { ProjectTaskWidget } from '../../components/projects/ProjectTaskWidget'
import { ProjectOverviewCard } from '../../components/projects/ProjectOverviewCard'
import { ProjectTeamTable } from '../../components/projects/ProjectTeamTable'
import { ProjectTimelinePanel } from '../../components/projects/ProjectTimelinePanel'
import { ProjectSourcesPanel } from '../../components/projects/ProjectSourcesPanel'
import { TodosPanel } from '../../components/projects/TodosPanel'
import { NotesPanel } from '../../components/projects/NotesPanel'
import { EmailsPanel } from '../../components/projects/EmailsPanel'
import { DocumentsSection } from '../../components/projects/DocumentsSection'
import { ProjectInventoryPanel } from '../../components/projects/ProjectInventoryPanel'
import { ProjectWhatsAppPanel } from '../../components/projects/ProjectWhatsAppPanel'
import { ProjectMessagesPanel } from '../../components/collaboration/ProjectMessagesPanel'
import { ProjectSettingsPanel } from '../../components/projects/ProjectSettingsPanel'
import { ImageCropModal } from '../../components/projects/ImageCropModal'
import { EditProjectModal } from '../../components/projects/EditProjectModal'
import { CreateProjectModal } from '../../components/projects/CreateProjectModal'
import { AvatarStack } from '../../components/dashboard/AvatarStack'
import { ProjectStatusBadge, PriorityBadge } from '../../components/projects/StatusBadge'
import { formatShortDate, formatDuration } from '../../lib/formatDate'
import { convertImageToWebp, validateImageFile } from '../../lib/images'
import { useDownloadProjectReport } from '../../hooks/useReportingData'
import { showToast } from '../../lib/toast'
import type { ReportFormat } from '../../types/report'
import type { Member } from '../../types/project'
import { Skeleton } from '../../components/ui/skeleton'

const TABS = ['overview', 'tasks', 'timeline', 'team', 'documents', 'notes', 'emails', 'chat', 'materials', 'settings'] as const
type TabValue = (typeof TABS)[number]

function isTabValue(value: string | null): value is TabValue {
  return value !== null && (TABS as readonly string[]).includes(value)
}

export function ProjectDetailPage() {
  const { t } = useTranslation()
  const { projectId } = useParams<{ projectId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: projects = [], isLoading: projectsLoading } = useProjects()
  const { data: folders = [] } = useFolders()
  const { data: members = [] } = useMembers()
  const { data: todos = [] } = useTodos()
  const { data: meetings = [] } = useMeetings()
  const { tasks } = useEnrichedTasks()
  const { data: projectMembers = [] } = useProjectMembers(projectId)
  const { data: unreadCounts = {} } = useUnreadMessageCounts()
  const { userProfile } = useAuth()
  const workspaceRole = useWorkspaceRole()
  const { canCreateProject } = useWorkspacePermissions()
  const attachFolder = useAttachProjectToFolder()
  const detachFolder = useDetachProjectFromFolder()
  const coverInputRef = useRef<HTMLInputElement>(null)
  const updateProjectImage = useUpdateProjectImage()
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null)
  const downloadReport = useDownloadProjectReport()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [creatingProject, setCreatingProject] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const project = projects.find((p) => p.id === projectId)
  const projectFolders = folders.filter((f) => project?.folderIds.includes(f.id))
  const folder = projectFolders[0]
  const projectTasks = useMemo(() => tasks.filter((t) => t.projectId === projectId), [tasks, projectId])
  const projectTodos = todos.filter((t) => t.projectId === projectId)
  const projectMeetings = meetings.filter((m) => m.projectId === projectId)
  const assignee = members.find((m) => m.id === project?.memberIds[0])
  const unread = projectId ? (unreadCounts[projectId] ?? 0) : 0

  const widgetMembers = useMemo<Member[]>(
    () =>
      projectMembers.map((member) => ({
        id: member.userId,
        name: member.name,
        photoURL: member.photoURL,
      })),
    [projectMembers],
  )

  const canManage =
    workspaceRole === 'owner' ||
    workspaceRole === 'admin' ||
    (userProfile?.id !== undefined && project?.ownerId === userProfile.id) ||
    projectMembers.some((member) => member.userId === userProfile?.id && member.role === 'owner')

  const ownerName =
    projectMembers.find((member) => member.userId === project?.ownerId)?.name ??
    (project?.ownerId === userProfile?.id
      ? (userProfile?.name ?? t('projectDetail.you'))
      : t('projectDetail.unassigned'))

  const tabParam = searchParams.get('tab')
  const activeTab: TabValue = isTabValue(tabParam) ? tabParam : 'overview'

  function handleTabChange(value: string) {
    const next = new URLSearchParams(searchParams)
    if (value === 'overview') next.delete('tab')
    else next.set('tab', value)
    setSearchParams(next, { replace: true })
  }

  if (!projectsLoading && !project) {
    return <Navigate to="/dashboard/projects" replace />
  }

  if (!project) {
    return (
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-[220px] w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-2">
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    )
  }

  const currentProjectId = project.id
  const currentProjectName = project.name

  function handleTodosViewAll() {
    handleTabChange('tasks')
  }

  function handleCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const validationError = validateImageFile(file)
    if (validationError) {
      showToast('error', validationError)
      return
    }
    setPendingCoverFile(file)
  }

  async function handleCoverCropped(croppedFile: File) {
    setPendingCoverFile(null)
    try {
      const image = await convertImageToWebp(croppedFile)
      await updateProjectImage.mutateAsync({ projectId: currentProjectId, image })
      showToast('success', t('projectDetail.coverUpdatedToast'))
    } catch {
      showToast('error', t('projectDetail.coverUpdateErrorToast'))
    }
  }

  async function exportReport(format: ReportFormat) {
    try {
      await downloadReport.mutateAsync({
        projectId: currentProjectId,
        format,
        fallbackName: currentProjectName.replace(/[^a-z0-9]+/gi, '-').toLowerCase(),
      })
      showToast('success', t('projectDetail.reportDownloadedToast', { format: format.toUpperCase() }))
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : t('projectDetail.reportErrorToast'))
    }
  }

  function handleRemoveCover() {
    updateProjectImage.mutate(
      { projectId: currentProjectId, image: null },
      {
        onSuccess: () => showToast('success', t('projectDetail.coverRemovedToast')),
        onError: () => showToast('error', t('projectDetail.coverRemoveErrorToast')),
      },
    )
  }

  return (
    <div className="flex flex-col gap-6 p-6 sm:p-8">
      <nav className="flex items-center gap-1.5 text-sm text-slate-500">
        <Link to="/dashboard/projects" className="hover:text-slate-700">
          {t('nav.projects')}
        </Link>
        <ChevronRight size={14} className="text-slate-300" />
        {folder ? (
          <Link to={`/dashboard/projects/folders/${folder.id}`} className="hover:text-slate-700">
            {folder.name}
          </Link>
        ) : (
          <span>{t('projectDetail.folder')}</span>
        )}
        <ChevronRight size={14} className="text-slate-300" />
        <span className="font-medium text-slate-900">{project.category}</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">{t('projectDetail.heading')}</h1>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" disabled={downloadReport.isPending}>
                <FileDown size={15} strokeWidth={2} />
                {t('projectDetail.export')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => exportReport('pdf')}>
                <FileDown size={14} strokeWidth={2} />
                {t('projectDetail.exportPdf')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportReport('docx')}>
                <FileDown size={14} strokeWidth={2} />
                {t('projectDetail.exportDocx')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {canCreateProject && (
            <Button type="button" onClick={() => setCreatingProject(true)}>
              <Plus size={15} strokeWidth={2} />
              {t('dashboard.addProject')}
            </Button>
          )}

          {canManage && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={t('projectDetail.moreOptionsAria')}
                className="rounded-lg p-2 text-slate-400 outline-none hover:bg-slate-100 hover:text-slate-600"
              >
                <MoreHorizontal size={18} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem
                  onClick={() => coverInputRef.current?.click()}
                  disabled={updateProjectImage.isPending}
                >
                  {updateProjectImage.isPending ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <ImagePlus size={14} strokeWidth={2} />
                  )}
                  {project.image ? t('projectDetail.changeCover') : t('projectDetail.addCover')}
                </DropdownMenuItem>
                {project.image && (
                  <DropdownMenuItem onClick={handleRemoveCover} disabled={updateProjectImage.isPending}>
                    <X size={14} strokeWidth={2} />
                    {t('projectDetail.removeCover')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => handleTabChange('settings')}>
                  <Settings size={14} strokeWidth={2} />
                  {t('projectDetail.projectSettings')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setConfirmingDelete(true)}
                  className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                >
                  <Trash2 size={14} strokeWidth={2} />
                  {t('projects.deleteProject')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="max-w-full justify-start overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsTrigger value="overview">
            <LayoutDashboard size={14} strokeWidth={2} />
            {t('projectDetail.tabs.overview')}
          </TabsTrigger>
          <TabsTrigger value="tasks">
            <ListChecks size={14} strokeWidth={2} />
            {t('projectDetail.tabs.tasks')}
            {projectTasks.length > 0 && (
              <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-slate-500">
                {projectTasks.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="timeline">
            <GanttChartSquare size={14} strokeWidth={2} />
            {t('projectDetail.tabs.timeline')}
          </TabsTrigger>
          <TabsTrigger value="team">
            <Users size={14} strokeWidth={2} />
            {t('projectDetail.tabs.team')}
            {projectMembers.length > 0 && (
              <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-slate-500">
                {projectMembers.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="documents">
            <Files size={14} strokeWidth={2} />
            {t('projectDetail.tabs.documents')}
          </TabsTrigger>
          <TabsTrigger value="notes">
            <StickyNote size={14} strokeWidth={2} />
            {t('projectDetail.tabs.notes')}
          </TabsTrigger>
          <TabsTrigger value="emails">
            <Mail size={14} strokeWidth={2} />
            {t('projectDetail.tabs.emails')}
          </TabsTrigger>
          <TabsTrigger value="chat">
            <MessagesSquare size={14} strokeWidth={2} />
            {t('projectDetail.tabs.chat')}
            {unread > 0 && (
              <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] leading-none font-semibold text-white">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="materials">
            <Package size={14} strokeWidth={2} />
            {t('projectDetail.tabs.materials')}
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings size={14} strokeWidth={2} />
            {t('projectDetail.tabs.settings')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6 flex flex-col gap-6">
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-6">
              <ProjectOverviewCard
                project={project}
                members={projectMembers}
                ownerName={ownerName}
                canManage={canManage}
                onEdit={() => setEditing(true)}
              />

              <div className="rounded-2xl border border-line bg-white p-6 shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)]">
                <ProjectTeamTable
                  projectId={project.id}
                  projectName={project.name}
                  workspaceId={project.workspaceId}
                  ownerId={project.ownerId}
                  tasks={projectTasks}
                  canManage={canManage}
                />
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-6">
              <ProjectTimelinePanel tasks={projectTasks} />

              <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-6 text-sm shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)]">
                <h2 className="text-base font-semibold text-slate-900">{t('projectDetail.details')}</h2>
                <div className="flex items-center gap-3">
                  <Calendar size={16} className="shrink-0 text-slate-400" />
                  <span className="text-slate-500">{t('projectDetail.createdAt')}</span>
                  <span className="ml-auto font-medium text-slate-900">{formatShortDate(project.createdAt)}</span>
                </div>
                <div className="flex items-start gap-3">
                  <Tag size={16} className="mt-0.5 shrink-0 text-slate-400" />
                  <span className="text-slate-500">{t('projectDetail.tags')}</span>
                  <div className="ml-auto flex flex-wrap justify-end gap-1.5">
                    {project.tags.map((tag) => (
                      <span key={tag} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {tag}
                      </span>
                    ))}
                    {project.tags.length === 0 && (
                      <span className="text-xs text-slate-300">{t('projectDetail.none')}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <UserRound size={16} className="shrink-0 text-slate-400" />
                  <span className="text-slate-500">{t('projectDetail.assign')}</span>
                  <div className="ml-auto flex items-center gap-2">
                    <AvatarStack members={assignee ? [assignee] : []} size={22} max={1} />
                    <span className="font-medium text-slate-900">
                      {assignee?.name ?? t('projectDetail.unassigned')}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <FolderKanban size={16} className="mt-0.5 shrink-0 text-slate-400" />
                  <span className="text-slate-500">{t('projects.folders')}</span>
                  <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
                    {projectFolders.map((f) => (
                      <span
                        key={f.id}
                        className="flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pr-1 pl-2 text-[11px] font-medium text-slate-600"
                      >
                        {f.name}
                        <button
                          type="button"
                          onClick={() => detachFolder.mutate({ projectId: project.id, folderId: f.id })}
                          aria-label={t('projectDetail.removeFromFolderAria', { folder: f.name })}
                          className="flex h-3.5 w-3.5 items-center justify-center rounded-full hover:bg-slate-200"
                        >
                          <X size={9} />
                        </button>
                      </span>
                    ))}
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label={t('projectDetail.addToFolderAria')}
                        className="flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400 outline-none hover:border-primary hover:text-primary"
                      >
                        <Plus size={11} />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {folders
                          .filter((f) => !project.folderIds.includes(f.id))
                          .map((f) => (
                            <DropdownMenuItem key={f.id} onClick={() => attachFolder.mutate({ projectId: project.id, folderId: f.id })}>
                              {f.name}
                            </DropdownMenuItem>
                          ))}
                        {folders.every((f) => project.folderIds.includes(f.id)) && (
                          <p className="px-2 py-1.5 text-xs text-slate-400">{t('projectDetail.noMoreFolders')}</p>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Flag size={16} className="shrink-0 text-slate-400" />
                  <span className="text-slate-500">{t('projectDetail.priority')}</span>
                  <span className="ml-auto">
                    <PriorityBadge priority={project.priority} />
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Clock size={16} className="shrink-0 text-slate-400" />
                  <span className="text-slate-500">{t('projectDetail.status')}</span>
                  <span className="ml-auto">
                    <ProjectStatusBadge status={project.status} />
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Timer size={16} className="shrink-0 text-slate-400" />
                  <span className="text-slate-500">{t('projectDetail.tracked')}</span>
                  <span className="ml-auto font-medium text-slate-900">
                    {formatDuration(project.trackedSeconds)}
                  </span>
                </div>
              </div>

              <ProjectSourcesPanel projectId={project.id} canManage={canManage} />

              <TodosPanel projectId={project.id} onViewAll={handleTodosViewAll} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="tasks" className="mt-6">
          <ProjectTaskWidget
            projectId={project.id}
            members={widgetMembers}
            tasks={projectTasks}
            todos={projectTodos}
            meetings={projectMeetings}
            project={project}
            fill
          />
        </TabsContent>

        <TabsContent value="timeline" className="mt-6 flex flex-col gap-6">
          <ProjectTimelinePanel tasks={projectTasks} />
        </TabsContent>

        <TabsContent value="team" className="mt-6">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)]">
            <ProjectTeamTable
              projectId={project.id}
              projectName={project.name}
              workspaceId={project.workspaceId}
              ownerId={project.ownerId}
              tasks={projectTasks}
              canManage={canManage}
              showInvites
            />
          </div>
        </TabsContent>

        <TabsContent value="documents" className="mt-6">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)]">
            <DocumentsSection projectId={project.id} />
          </div>
        </TabsContent>

        <TabsContent value="notes" className="mt-6">
          <NotesPanel projectId={project.id} variant="full" />
        </TabsContent>

        <TabsContent value="emails" className="mt-6">
          <EmailsPanel projectId={project.id} variant="full" />
        </TabsContent>

        <TabsContent value="chat" className="mt-6 flex flex-col gap-6">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)]">
            <ProjectMessagesPanel projectId={project.id} canManage={canManage} />
          </div>
          <div className="rounded-2xl border border-line bg-white p-5 shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)]">
            <div className="mb-4 flex items-center gap-2">
              <MessageCircle size={15} strokeWidth={2} className="text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900">{t('projectDetail.whatsapp')}</h2>
            </div>
            <ProjectWhatsAppPanel projectId={project.id} />
          </div>
        </TabsContent>

        <TabsContent value="materials" className="mt-6">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-[0px_10px_32px_4px_rgba(152,150,163,0.12)]">
            <ProjectInventoryPanel projectId={project.id} />
          </div>
        </TabsContent>

        <TabsContent value="settings" className="mt-6">
          <ProjectSettingsPanel
            project={project}
            tasks={projectTasks}
            canManage={canManage}
            currentUserId={userProfile?.id}
            isMember={projectMembers.some((member) => member.userId === userProfile?.id)}
            onEdit={() => setEditing(true)}
            onDelete={() => setConfirmingDelete(true)}
            onEditCover={() => coverInputRef.current?.click()}
            onRemoveCover={handleRemoveCover}
            isUpdatingCover={updateProjectImage.isPending}
          />
        </TabsContent>
      </Tabs>

      <input
        ref={coverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleCoverChange}
      />

      {pendingCoverFile && (
        <ImageCropModal
          file={pendingCoverFile}
          onCancel={() => setPendingCoverFile(null)}
          onCropped={handleCoverCropped}
        />
      )}

      {editing && <EditProjectModal project={project} onClose={() => setEditing(false)} />}
      {creatingProject && <CreateProjectModal onClose={() => setCreatingProject(false)} />}

      <DeleteProjectDialog
        project={confirmingDelete ? project : null}
        onClose={() => setConfirmingDelete(false)}
        onDeleted={() => navigate('/dashboard/projects')}
      />
    </div>
  )
}
