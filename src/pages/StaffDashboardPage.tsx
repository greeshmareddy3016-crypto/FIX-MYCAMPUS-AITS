import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { format } from 'date-fns';
import { AppLayout } from '@/src/components/Layout';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PriorityText,
  StatusText,
} from '@/src/components/UiPrimitives';
import { useAuth } from '@/src/context/AuthContext';
import { fetchAssignedComplaints } from '@/src/lib/data';
import { isComplaintOverdue } from '@/src/lib/domain';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import type { Complaint } from '@/src/types/domain';

export function StaffDashboardPage() {
  const { user, roleDoc, isStaffOrAssignee, categories } = useAuth();
  const [items, setItems] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user || !isStaffOrAssignee) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const list = await fetchAssignedComplaints(user.uid, roleDoc?.departmentId);
      setItems(list);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user, roleDoc?.departmentId, isStaffOrAssignee]);

  useEffect(() => {
    void load();
  }, [load]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  if (!isStaffOrAssignee) {
    return (
      <AppLayout title="Assigned Work">
        <EmptyState
          icon={<Wrench className="w-5 h-5" />}
          title="Staff authorization required"
          description="Only approved staff members, department managers, and administrators can access assigned operational work queues."
        />
      </AppLayout>
    );
  }

  return (
    <AppLayout
      title="Assigned Work"
      subtitle="Operational tickets assigned directly to you or your authorized department"
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Wrench className="w-5 h-5" />}
          title="No operational tickets assigned"
          description="When an administrator assigns a campus maintenance issue to you or your department, it will appear here."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {items.map((c) => (
            <Link key={c.id} to={`/complaints/${c.id}`} className="block p-4 hover:bg-slate-50 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <span className="font-mono tabular-nums">{c.ticketId}</span>
                    <span>·</span>
                    <span>{categoryMap.get(c.categoryId) || c.categoryId}</span>
                    <span>·</span>
                    <span>{c.createdAt ? format(c.createdAt.toDate(), 'dd MMM yyyy') : '—'}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1 truncate">{c.title}</p>
                  <p className="text-xs text-slate-600 truncate">{c.locationText}</p>
                </div>
                <div className="flex sm:flex-col items-start sm:items-end gap-2 sm:gap-1 shrink-0">
                  <StatusText status={c.status} overdue={isComplaintOverdue(c.status, c.dueAt?.toMillis())} />
                  <PriorityText priority={c.priority} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
