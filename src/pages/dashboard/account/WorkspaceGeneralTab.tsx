import { Building2, User } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { useWorkspace } from '../../../hooks/useWorkspace'
import { useAuth } from '../../../hooks/useAuth'
import { isSharedWithMe, workspaceLabel, workspaceSubtitle } from '../../../lib/workspaceDisplay'
import { useTranslation } from 'react-i18next'

export function WorkspaceGeneralTab() {
  const { t } = useTranslation()
  const { activeWorkspace, workspaces } = useWorkspace()
  const myId = useAuth().userProfile?.id

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('workspaceSettings.current')}</CardTitle>
        </CardHeader>
        <CardContent>
          {activeWorkspace ? (
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                {activeWorkspace.isPersonal ? <User size={18} strokeWidth={2} /> : <Building2 size={18} strokeWidth={2} />}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-800">{workspaceLabel(activeWorkspace, myId)}</p>
                <p className="text-sm text-slate-500">
                  {isSharedWithMe(activeWorkspace, myId)
                    ? activeWorkspace.memberRole === 'guest'
                      ? t('workspaceSettings.guestNote', { subtitle: workspaceSubtitle(activeWorkspace, myId) })
                      : workspaceSubtitle(activeWorkspace, myId)
                    : activeWorkspace.isPersonal
                      ? t('workspaceSettings.own')
                      : t('workspaceSettings.orgRole', { role: t(`roles.workspace.${activeWorkspace.memberRole}`) })}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">{t('common.loading')}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('workspaceSettings.all')}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {workspaces.map((workspace) => (
            <div key={workspace.id} className="flex items-center gap-3 py-3 first:pt-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                {workspace.isPersonal ? <User size={15} strokeWidth={2} /> : <Building2 size={15} strokeWidth={2} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800">{workspaceLabel(workspace, myId)}</p>
                <p className="text-xs text-slate-400">
                  {workspaceSubtitle(workspace, myId) ?? <span>{t(`roles.workspace.${workspace.memberRole}`)}</span>}
                </p>
              </div>
              {workspace.id === activeWorkspace?.id && (
                <span className="text-xs font-medium text-primary">{t('workspace.current')}</span>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
