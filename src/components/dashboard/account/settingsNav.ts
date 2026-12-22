import { Grid2x2, UserRound, Bell, Globe, Settings, Users, CreditCard } from 'lucide-react'

export interface SettingsNavItem {
  to: string
  labelKey: string
  icon: typeof Grid2x2
  end?: boolean
}

export interface SettingsNavGroup {
  labelKey: string
  items: SettingsNavItem[]
}

export const SETTINGS_NAV_GROUPS: SettingsNavGroup[] = [
  {
    labelKey: 'settingsNav.generalSettings',
    items: [
      { to: '/dashboard/account/integrations', labelKey: 'settingsNav.integrations', icon: Grid2x2 },
      { to: '/dashboard/account', labelKey: 'settingsNav.account', icon: UserRound, end: true },
      { to: '/dashboard/account/notifications', labelKey: 'settingsNav.notifications', icon: Bell },
      { to: '/dashboard/account/language', labelKey: 'settingsNav.languageAndRegion', icon: Globe },
    ],
  },
  {
    labelKey: 'settingsNav.workspaceSettings',
    items: [
      { to: '/dashboard/account/workspace/general', labelKey: 'settingsNav.general', icon: Settings },
      { to: '/dashboard/account/workspace/members', labelKey: 'settingsNav.members', icon: Users },
      { to: '/dashboard/account/workspace/billing', labelKey: 'settingsNav.billing', icon: CreditCard },
    ],
  },
]