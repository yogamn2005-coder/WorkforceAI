export const STORAGE_KEY_NOTIFICATIONS = 'sharedNotifications';
export const STORAGE_KEY_WORKER_BELL = 'workerNotificationCount';
export const STORAGE_KEY_CUSTOMER_BELL = 'customerNotificationCount';

export function pushSharedNotification(notification: any) {
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY_NOTIFICATIONS) || '[]');
    const updated = [notification, ...existing].slice(0, 50);
    localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(updated));
    window.dispatchEvent(new StorageEvent('storage', {
      key: STORAGE_KEY_NOTIFICATIONS,
      newValue: JSON.stringify(updated)
    }));
  } catch(e) {}
}

export function getNotificationsFor(role: 'worker' | 'customer') {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY_NOTIFICATIONS) || '[]');
    return all.filter((n: any) => role === 'worker' ? n.forWorker : n.forCustomer);
  } catch(e) { return []; }
}

export function markNotificationRead(index: number, role: 'worker' | 'customer') {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY_NOTIFICATIONS) || '[]');
    const roleNotifs = all.filter((n: any) => role === 'worker' ? n.forWorker : n.forCustomer);
    if (roleNotifs[index]) {
      roleNotifs[index].read = true;
      let idx = 0;
      const updated = all.map((n: any) => {
        if ((role === 'worker' ? n.forWorker : n.forCustomer)) {
          if (idx === index) { idx++; return { ...n, read: true }; }
          idx++;
        }
        return n;
      });
      localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(updated));
    }
  } catch(e) {}
}
