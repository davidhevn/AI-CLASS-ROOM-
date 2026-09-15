export interface AppNotification {
  id: string;
  title: string;
  message: string;
  link?: string;
  is_read: boolean;
  created_at: string;
}

export function getUnreadCount(notifications: AppNotification[]): number {
  return notifications.filter(n => !n.is_read).length;
}

export function markNotificationRead(notifications: AppNotification[], id: string): AppNotification[] {
  return notifications.map(n => n.id === id ? { ...n, is_read: true } : n);
}

export function markAllRead(notifications: AppNotification[]): AppNotification[] {
  return notifications.map(n => ({ ...n, is_read: true }));
}
