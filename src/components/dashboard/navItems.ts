import {
  LayoutDashboard,
  FolderKanban,
  Users,
  CalendarDays,
  Mail,
  StickyNote,
  Sparkles,
  Package,
  BarChart3,
  Search,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  labelKey: string
  icon: LucideIcon
  end?: boolean
  /** Stable selector for the onboarding product tour to anchor a step to. */
  tourId?: string
  /** Hidden from workspace guests: a workspace-wide page with nothing in it for them. */
  staffOnly?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true, tourId: 'nav-dashboard' },
  { to: '/dashboard/search', labelKey: 'nav.search', icon: Search, tourId: 'nav-search' },
  { to: '/dashboard/projects', labelKey: 'nav.projects', icon: FolderKanban, tourId: 'nav-projects' },
  { to: '/dashboard/contacts', labelKey: 'nav.contacts', icon: Users, tourId: 'nav-contacts' },
  { to: '/dashboard/calendar', labelKey: 'nav.calendar', icon: CalendarDays, tourId: 'nav-calendar' },
  { to: '/dashboard/email', labelKey: 'nav.email', icon: Mail, tourId: 'nav-email' },
  { to: '/dashboard/notes', labelKey: 'nav.notes', icon: StickyNote, tourId: 'nav-notes' },
  { to: '/dashboard/ai-assistant', labelKey: 'nav.aiAssistant', icon: Sparkles, tourId: 'nav-ai' },
  { to: '/dashboard/inventory', labelKey: 'nav.inventory', icon: Package, tourId: 'nav-inventory', staffOnly: true },
  { to: '/dashboard/reporting', labelKey: 'nav.reporting', icon: BarChart3, tourId: 'nav-reporting' },
]
