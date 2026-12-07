import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Button, Card, EmptyState } from '../../components/ui';
import { api, extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { NotificationItem } from '../../types';
import { formatISTDateTime } from '../../utils/time';

export function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await api.get<{ data: NotificationItem[] }>('/notifications');
      setItems(res.data.data);
    } catch (err) {
      showToast('error', 'Load failed', extractErrorMessage(err));
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    await api.patch(`/notifications/${id}/read`);
    load();
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    load();
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Notifications</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Attendance, biometric, and leave updates.
          </p>
        </div>
        {items.some((i) => !i.is_read) && (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </Button>
        )}
      </div>

      <Card className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="No notifications"
            description="You're all caught up."
          />
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex items-start justify-between gap-4 ${
                n.is_read ? 'opacity-75' : 'bg-[#ECFDF5]/40 dark:bg-blue-950/20'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#059669]" />}
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</h3>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                <p className="text-xs text-slate-400 mt-1.5">{formatISTDateTime(n.created_at)}</p>
              </div>
              {!n.is_read && (
                <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>
                  Mark read
                </Button>
              )}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
