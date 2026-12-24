import type { IntegrationIconName } from './IntegrationIcon'

/**
 * Presentation for each integration: its icon and the words describing it.
 *
 * Connection *state* is never stored here - that comes from the backend
 * (`GET /integrations/connections`), because only the server knows whether it
 * holds the vendor credentials and whether this user has signed in. Keeping a
 * hand-maintained "status" here was how the page previously claimed things
 * that were not true.
 *
 * Keys match the backend's provider ids exactly, so the two cannot drift.
 */
export interface IntegrationPresentation {
  id: string
  icon: IntegrationIconName
  /** One line on the card. */
  summary: string
  /** What connecting actually gets you, on the detail page. */
  detail: string
  /** Shown while a provider has no backend feature behind it yet. */
  comingSoon?: string
}

/**
 * The two integrations that predate the generic connection framework and keep
 * their own modules: WhatsApp has its own preferences and verification flow,
 * and Google Calendar its own sync tokens and event mapping. They are
 * presented identically to the rest, but their pages render their own
 * sections rather than the generic connect panel.
 */
export const SELF_MANAGED_PROVIDERS = ['whatsapp', 'google_calendar'] as const

export const INTEGRATION_PRESENTATION: Record<string, IntegrationPresentation> = {
  google: {
    id: 'google',
    icon: 'google',
    summary: 'integrations.catalogue.google.summary',
    detail: 'integrations.catalogue.google.detail',
  },
  whatsapp: {
    id: 'whatsapp',
    icon: 'whatsapp',
    summary: 'integrations.catalogue.whatsapp.summary',
    detail: 'integrations.catalogue.whatsapp.detail',
  },
  google_calendar: {
    id: 'google_calendar',
    icon: 'google-calendar',
    summary: 'integrations.catalogue.google_calendar.summary',
    detail: 'integrations.catalogue.google_calendar.detail',
  },
  gmail: {
    id: 'gmail',
    icon: 'gmail',
    summary: 'integrations.catalogue.gmail.summary',
    detail: 'integrations.catalogue.gmail.detail',
    comingSoon: 'integrations.catalogue.gmail.comingSoon',
  },
  outlook: {
    id: 'outlook',
    icon: 'outlook',
    summary: 'integrations.catalogue.outlook.summary',
    detail: 'integrations.catalogue.outlook.detail',
    comingSoon: 'integrations.catalogue.outlook.comingSoon',
  },
  slack: {
    id: 'slack',
    icon: 'slack',
    summary: 'integrations.catalogue.slack.summary',
    detail: 'integrations.catalogue.slack.detail',
    comingSoon: 'integrations.catalogue.slack.comingSoon',
  },
  google_drive: {
    id: 'google_drive',
    icon: 'google-drive',
    summary: 'integrations.catalogue.google_drive.summary',
    detail: 'integrations.catalogue.google_drive.detail',
    comingSoon: 'integrations.catalogue.google_drive.comingSoon',
  },
  dropbox: {
    id: 'dropbox',
    icon: 'dropbox',
    summary: 'integrations.catalogue.dropbox.summary',
    detail: 'integrations.catalogue.dropbox.detail',
    comingSoon: 'integrations.catalogue.dropbox.comingSoon',
  },
  zoom: {
    id: 'zoom',
    icon: 'zoom',
    summary: 'integrations.catalogue.zoom.summary',
    detail: 'integrations.catalogue.zoom.detail',
    comingSoon: 'integrations.catalogue.zoom.comingSoon',
  },
  yuki: {
    id: 'yuki',
    icon: 'yuki',
    summary: 'integrations.catalogue.yuki.summary',
    detail: 'integrations.catalogue.yuki.detail',
    comingSoon: 'integrations.catalogue.yuki.comingSoon',
  },
  perfectview: {
    id: 'perfectview',
    icon: 'perfectview',
    summary: 'integrations.catalogue.perfectview.summary',
    detail: 'integrations.catalogue.perfectview.detail',
    comingSoon: 'integrations.catalogue.perfectview.comingSoon',
  },
}

/** Display order on the index page: the ones that do something today, first. */
export const INTEGRATION_ORDER = [
  'google',
  'google_calendar',
  'whatsapp',
  'gmail',
  'outlook',
  'slack',
  'google_drive',
  'dropbox',
  'zoom',
  'yuki',
  'perfectview',
]
