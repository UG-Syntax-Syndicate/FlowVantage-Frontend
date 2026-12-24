import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { Avatar } from '../common/Avatar'
import { getUserAvatarUrl } from '../../lib/avatars'
import { UserMenu } from './UserMenu'
import { NotificationBell } from '../notifications/NotificationBell'

interface PageHeaderBarProps {
  title: string
  subtitle?: string
  searchPlaceholder?: string
  searchValue?: string
  onSearchChange?: (value: string) => void
  actions?: ReactNode
  showUserMeta?: boolean
  /** False on a page that puts its own search next to what it filters. */
  showSearch?: boolean
}

export function PageHeaderBar({
  title,
  subtitle,
  searchPlaceholder,
  searchValue,
  onSearchChange,
  actions,
  showUserMeta = false,
  showSearch = true,
}: PageHeaderBarProps) {
  const { t } = useTranslation()
  const { userProfile, currentUser } = useAuth()
  const navigate = useNavigate()
  // A page that does not filter its own content still gets a working search
  // box: Enter opens the workspace-wide search with what was typed. Before,
  // these boxes accepted text and did nothing with it.
  const [globalQuery, setGlobalQuery] = useState('')
  const pageSearch = Boolean(onSearchChange)
  const resolvedSearchPlaceholder = searchPlaceholder ?? t('header.searchDefaultPlaceholder')

  return (
    <div className="flex flex-col gap-3 rounded-[20px] bg-white p-4 shadow-[0px_18px_37px_3px_rgba(90,82,128,0.24)] sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:p-5">
      <div className="min-w-0 sm:flex-1">
        <p className="truncate text-[15px] font-extrabold text-slate-900">{title}</p>
        {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {showSearch && (
          <label className="flex min-w-0 basis-full items-center gap-2 rounded-2xl bg-slate-100 px-4 py-2.5 text-sm text-slate-500 transition focus-within:bg-slate-200/70 sm:min-w-[160px] sm:max-w-xs sm:flex-1 sm:basis-auto">
            <Search size={16} strokeWidth={1.9} className="shrink-0 text-slate-400" />
            <input
              type="search"
              aria-label={pageSearch ? resolvedSearchPlaceholder : t('header.searchWorkspaceAria')}
              placeholder={pageSearch ? resolvedSearchPlaceholder : t('header.searchGlobalPlaceholder')}
              value={pageSearch ? searchValue : globalQuery}
              onChange={(e) => (pageSearch ? onSearchChange?.(e.target.value) : setGlobalQuery(e.target.value))}
              onKeyDown={(e) => {
                if (pageSearch || e.key !== 'Enter' || !globalQuery.trim()) return
                navigate(`/dashboard/search?q=${encodeURIComponent(globalQuery.trim())}`)
              }}
              className="w-full min-w-0 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
          </label>
        )}

        {actions}
        <NotificationBell />
        <UserMenu side="bottom" align="end" triggerClassName="rounded-full sm:rounded-xl sm:px-1 sm:py-1 sm:hover:bg-slate-100">
          <Avatar
            photoURL={getUserAvatarUrl(userProfile?.photoURL, userProfile?.id ?? currentUser?.uid ?? currentUser?.email ?? 'user')}
            name={userProfile?.name ?? currentUser?.email}
            size={36}
          />
          {showUserMeta && (
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-medium text-slate-900">
                {userProfile?.name ?? currentUser?.displayName ?? t('header.accountFallback')}
              </p>
              <p className="truncate text-xs text-slate-400 capitalize">{userProfile?.role ?? t('header.memberRole')}</p>
            </div>
          )}
        </UserMenu>
      </div>
    </div>
  )
}
