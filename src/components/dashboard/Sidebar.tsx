import { Link, useLocation } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NAV_ITEMS } from './navItems'
import { useAuth } from '../../hooks/useAuth'
import { useProjects } from '../../features/projects/hooks'
import { useUnreadMessageCounts } from '../../hooks/useCollaborationData'
import { UserMenu } from './UserMenu'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'
import { useWorkspacePermissions } from '../../hooks/useWorkspacePermissions'
import { Avatar } from '../common/Avatar'
import { getUserAvatarUrl } from '../../lib/avatars'
import {
  Sidebar as SidebarRoot,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '../animate-ui/components/radix/sidebar'

function isNavItemActive(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to
  return pathname === to || pathname.startsWith(`${to}/`)
}

export function Sidebar() {
  const { t } = useTranslation()
  const { userProfile, currentUser } = useAuth()
  const { data: projects = [] } = useProjects()
  // One request for every project's count, so the badges cost nothing per row.
  const { data: unreadCounts = {} } = useUnreadMessageCounts()
  const { pathname } = useLocation()
  const { isGuest } = useWorkspacePermissions()
  const topProjects = projects.slice(0, 4)

  return (
    <SidebarRoot collapsible="offcanvas" className="border-none bg-navy text-white [&_[data-slot=sidebar-inner]]:bg-navy">
      <SidebarHeader className="px-8 pt-8 pb-2">
        <div className="flex items-center gap-2.5">
          <img
            src="/flow-vantage-logo2.png"
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-full"
          />
          <p className="text-2xl font-medium text-white">flowvantage</p>
        </div>
        <div className="mt-4">
          <WorkspaceSwitcher />
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-[14px]">
        <SidebarGroup className="p-0">
          <SidebarMenu className="gap-1.5">
            {/* Every nav entry is a real link now. The `locked` branch that
                rendered Inventory and Reporting as disabled with a "Coming
                soon" tooltip is gone - both have full backends and pages, and
                a dead feature flag is how the stale "no backend endpoint yet"
                comment survived as long as it did. */}
            {NAV_ITEMS.filter((item) => !(isGuest && item.staffOnly)).map((item) => (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton
                  asChild
                  isActive={isNavItemActive(pathname, item.to, item.end)}
                  className="h-auto rounded-[10px] px-3 py-2.5 text-[15px] font-medium text-[#9896a3] hover:bg-rail-hover hover:text-white data-[active=true]:bg-primary data-[active=true]:font-medium data-[active=true]:text-white"
                >
                  {/* data-tour, not a Radix data-slot or :nth-child: the
                      onboarding tour needs a selector that survives a nav
                      reorder. */}
                  <Link to={item.to} data-tour={item.tourId}>
                    <item.icon size={19} strokeWidth={1.9} />
                    {t(item.labelKey)}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        <SidebarGroup className="mt-6 border-t border-[#333c4e] px-[8px] pt-4">
          <SidebarGroupLabel className="h-auto justify-between px-0 pb-2 text-xs font-medium tracking-wide text-[#d3d2dc] uppercase">
            {t('nav.projectsSection')}
            {!isGuest && <Plus size={14} className="text-[#d3d2dc]" />}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-2.5">
              {topProjects.map((project) => (
                <SidebarMenuItem key={project.id}>
                  <SidebarMenuButton
                    asChild
                    className="h-auto rounded-lg px-0 py-0 text-sm text-[#888793] hover:bg-transparent hover:text-white"
                  >
                    <Link to={`/dashboard/projects/${project.id}`}>
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: project.color }}
                        aria-hidden
                      />
                      <span className="truncate">{project.name}</span>
                      {(unreadCounts[project.id] ?? 0) > 0 && (
                        <span
                          className="ml-auto shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] leading-none font-semibold text-white"
                          aria-label={t('nav.unreadMessages', { count: unreadCounts[project.id] })}
                        >
                          {unreadCounts[project.id] > 99 ? '99+' : unreadCounts[project.id]}
                        </span>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="mx-[3px] mb-6 p-0">
        <UserMenu
          side="top"
          align="start"
          triggerClassName="w-full rounded-[10px] border border-white/10 bg-white/5 p-2 transition hover:bg-white/10"
        >
          <Avatar
            photoURL={getUserAvatarUrl(userProfile?.photoURL, userProfile?.id ?? currentUser?.uid ?? currentUser?.email ?? 'user')}
            name={userProfile?.name ?? currentUser?.email}
            size={36}
            ringed
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {userProfile?.name ?? currentUser?.displayName ?? t('settingsNav.account')}
            </p>
            <p className="truncate text-xs text-[#a0a0a3]">{t('nav.freeAccount')}</p>
          </div>
        </UserMenu>
      </SidebarFooter>
    </SidebarRoot>
  )
}
