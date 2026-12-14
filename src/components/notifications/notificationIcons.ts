import {
  Bell,
  CheckCircle2,
  Clock,
  FileText,
  FolderKanban,
  Mail,
  MessageSquare,
  ShieldCheck,
  SquareCheckBig,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react'

/**
 * Icon per event type, shown when a notification has no actor (a system
 * event, or one whose actor has since been deleted). Unknown types fall
 * through to the bell rather than rendering nothing, so a backend that ships
 * a new event type degrades instead of breaking.
 */
export const ICON_BY_TYPE: Record<string, typeof Bell> = {
  'task.assigned': SquareCheckBig,
  'task.commented': MessageSquare,
  'message.posted': MessageSquare,
  'project.member_added': UserPlus,
  'project.status_changed': FolderKanban,
  'invitation.accepted': UserPlus,
  'invitation.received': Mail,
  'project.member_joined': UserPlus,
  'project.member_left': UserMinus,
  'project.member_removed': UserMinus,
  'project.member_role_changed': ShieldCheck,
  'project.deleted': Trash2,
  'task.completed': CheckCircle2,
  'task.due_soon': Clock,
  'document.added': FileText,
}
