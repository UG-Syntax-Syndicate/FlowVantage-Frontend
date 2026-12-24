import i18n from '../i18n'
import type { ContactStage, ContactStatus, Priority, ProjectStatus, TaskStatus } from './project'

interface StatusMeta {
  /** Translated on every read, so it follows the current UI language. */
  readonly label: string
  badgeClass: string
  dotClass: string
}

function meta(labelKey: string, badgeClass: string, dotClass: string): StatusMeta {
  return {
    get label() {
      return i18n.t(labelKey)
    },
    badgeClass,
    dotClass,
  }
}

/**
 * Single source of truth for how a TaskStatus renders anywhere in the app
 * (list rows, board columns, calendar chips, gantt bars). Never inline a
 * status -> label/color mapping in a component - extend this map instead.
 */
export const TASK_STATUS_META: Record<TaskStatus, StatusMeta> = {
  todo: meta('status.task.todo', 'bg-slate-100 text-slate-600', 'bg-slate-400'),
  in_progress: meta('status.task.in_progress', 'bg-amber-50 text-amber-700', 'bg-amber-500'),
  in_review: meta('status.task.in_review', 'bg-sky-50 text-sky-700', 'bg-sky-500'),
  done: meta('status.task.done', 'bg-emerald-50 text-emerald-700', 'bg-emerald-500'),
}

export const TASK_STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'done']

export const PROJECT_STATUS_META: Record<ProjectStatus, StatusMeta> = {
  planning: meta('status.project.planning', 'bg-violet-50 text-violet-700', 'bg-violet-500'),
  in_progress: meta('status.project.in_progress', 'bg-amber-50 text-amber-700', 'bg-amber-500'),
  on_hold: meta('status.project.on_hold', 'bg-slate-100 text-slate-600', 'bg-slate-400'),
  completed: meta('status.project.completed', 'bg-emerald-50 text-emerald-700', 'bg-emerald-500'),
}

export const PRIORITY_META: Record<Priority, StatusMeta> = {
  low: meta('status.priority.low', 'bg-slate-100 text-slate-500', 'bg-slate-400'),
  medium: meta('status.priority.medium', 'bg-sky-50 text-sky-700', 'bg-sky-500'),
  high: meta('status.priority.high', 'bg-orange-50 text-orange-700', 'bg-orange-500'),
  urgent: meta('status.priority.urgent', 'bg-rose-50 text-rose-700', 'bg-rose-500'),
}

export const CONTACT_STATUS_META: Record<ContactStatus, StatusMeta> = {
  new_client: meta('status.contact.new_client', 'bg-emerald-50 text-emerald-700', 'bg-emerald-500'),
  potential_client: meta('status.contact.potential_client', 'bg-amber-50 text-amber-700', 'bg-amber-500'),
  old_client: meta('status.contact.old_client', 'bg-violet-50 text-violet-700', 'bg-violet-500'),
  blacklist: meta('status.contact.blacklist', 'bg-rose-50 text-rose-700', 'bg-rose-500'),
}

export const CONTACT_STAGE_META: Record<ContactStage, StatusMeta> = {
  in_progress: meta('status.stage.in_progress', 'bg-sky-50 text-sky-700', 'bg-sky-500'),
  proposal_sent: meta('status.stage.proposal_sent', 'bg-teal-50 text-teal-700', 'bg-teal-500'),
  completed: meta('status.stage.completed', 'bg-emerald-50 text-emerald-700', 'bg-emerald-500'),
  rejected: meta('status.stage.rejected', 'bg-rose-50 text-rose-700', 'bg-rose-500'),
}
