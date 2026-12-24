import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '../components/common/Avatar'
import { ICON_BY_TYPE } from '../components/notifications/notificationIcons'
import { useMarkNotificationRead, useNotifications } from './useNotifications'
import type { Notification } from '../types/notification'
import i18n from '../i18n'

/** How long a notification toast stays up before it times out. */
const TOAST_DURATION_MS = 6000
/** More than this many in one refetch collapse into a single summary toast. */
const MAX_TOASTS_PER_BURST = 3

/**
 * Pops a Sonner toast for each notification that arrives while the app is
 * open. The bell dropdown stays the place to see the full list; this only
 * surfaces new ones as they land.
 *
 * Reads the same query as the bell, which the realtime stream already
 * invalidates on every notification write, so it adds no requests. Whatever
 * is in the feed on the first load counts as already seen: opening the app
 * must not replay a toast for every unread notification.
 */
export function useNotificationToasts() {
  const navigate = useNavigate()
  const { data } = useNotifications()
  const markRead = useMarkNotificationRead()
  const seenIds = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!data) return
    const notifications = data.notifications

    if (seenIds.current === null) {
      seenIds.current = new Set(notifications.map((notification) => notification.id))
      return
    }

    const seen = seenIds.current
    const fresh = notifications.filter((notification) => !seen.has(notification.id))
    fresh.forEach((notification) => seen.add(notification.id))

    const unread = fresh.filter((notification) => notification.readAt === null)
    if (unread.length === 0) return

    if (unread.length > MAX_TOASTS_PER_BURST) {
      toast(`${unread.length} new notifications`, {
        description: unread[0].title,
        duration: TOAST_DURATION_MS,
        icon: <Bell size={16} strokeWidth={2} className="text-primary" />,
      })
      return
    }

    // Oldest first, so the newest ends up on top of the stack.
    for (const notification of [...unread].reverse()) {
      showNotificationToast(notification, () => {
        markRead.mutate(notification.id)
        if (notification.link) navigate(notification.link)
      })
    }
    // markRead and navigate are stable enough; re-running on them would only
    // re-diff the same feed, which the seen set already makes a no-op.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])
}

function showNotificationToast(notification: Notification, onView: () => void) {
  const Icon = ICON_BY_TYPE[notification.type] ?? Bell
  const icon =
    notification.actorPhotoURL || notification.actorName ? (
      <Avatar photoURL={notification.actorPhotoURL} name={notification.actorName} size={20} />
    ) : (
      <Icon size={16} strokeWidth={2} className="text-primary" />
    )

  toast(notification.title, {
    id: `notification-${notification.id}`,
    description: notification.body ?? undefined,
    duration: TOAST_DURATION_MS,
    icon,
    action: notification.link ? { label: i18n.t('notifications.view'), onClick: onView } : undefined,
  })
}
