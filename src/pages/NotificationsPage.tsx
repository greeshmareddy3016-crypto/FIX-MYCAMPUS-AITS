import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { AppLayout } from '@/src/components/Layout';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/src/components/UiPrimitives';
import { useAuth } from '@/src/context/AuthContext';
import {
  deleteNotification,
  fetchNotifications,
  markNotificationRead,
} from '@/src/lib/data';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import type { AppNotification } from '@/src/types/domain';

export function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const list = await fetchNotifications(user.uid);
      setItems(list);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNotification(id);
      setItems((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    }
  };

  return (
    <AppLayout
      title="Notifications"
      subtitle="In-app ticket updates with minimal previews to protect confidentiality"
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-5 h-5" aria-hidden="true" />}
          title="No notifications yet"
          description="Updates for your submitted or assigned tickets will appear here. Email/SMS notifications are not active until configured."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {items.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.read ? 'bg-white' : 'bg-blue-50/40'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">{n.ticketId}</span>
                  <span>·</span>
                  <span>{n.createdAt ? format(n.createdAt.toDate(), 'dd MMM, HH:mm') : '—'}</span>
                  {!n.read && <span className="font-semibold text-blue-900">· Unread</span>}
                </div>
                <Link
                  to={`/complaints/${n.complaintId}`}
                  className="text-sm font-semibold text-slate-900 hover:text-blue-900 block mt-0.5"
                >
                  {n.title}
                </Link>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(n.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete(n.id)}
                  aria-label="Delete notification"
                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
