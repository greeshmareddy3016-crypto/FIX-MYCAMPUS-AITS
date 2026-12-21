import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, Lock, Search } from 'lucide-react';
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
import { fetchMyComplaints } from '@/src/lib/data';
import { isComplaintOverdue, priorityWeight } from '@/src/lib/domain';
import { STATUS_LABELS } from '@/src/lib/constants';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import type { Complaint, ComplaintStatus } from '@/src/types/domain';
import type { QueryDocumentSnapshot } from 'firebase/firestore';

type SortOption = 'newest' | 'oldest' | 'priority';

export function MyComplaintsPage() {
  const { user, categories } = useAuth();
  const [items, setItems] = useState<Complaint[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchMyComplaints(user.uid, 30);
      setItems(res.items);
      setLastDoc(res.lastDoc);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadMore = async () => {
    if (!user || !lastDoc) return;
    setLoadingMore(true);
    try {
      const res = await fetchMyComplaints(user.uid, 30, lastDoc);
      setItems((prev) => [...prev, ...res.items]);
      setLastDoc(res.lastDoc);
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = `${item.ticketId} ${item.title} ${item.locationText} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'priority') {
        return priorityWeight(b.priority) - priorityWeight(a.priority);
      }
      const aTime = a.createdAt?.toMillis() ?? 0;
      const bTime = b.createdAt?.toMillis() ?? 0;
      return sortBy === 'oldest' ? aTime - bTime : bTime - aTime;
    });
  }, [items, search, categoryFilter, statusFilter, sortBy]);

  return (
    <AppLayout
      title="My Complaints"
      subtitle="Only reports created under your authenticated account are listed here"
    >
      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ticket ID, title, or location..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
            aria-label="Search my complaints"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ComplaintStatus)}
            className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg min-w-0"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_LABELS) as ComplaintStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg shrink-0"
            aria-label="Sort complaints"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="priority">Priority</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? 'You have not submitted any complaints' : 'No matching complaints'}
          description={
            items.length === 0
              ? 'Submit a campus issue or confidential grievance to begin tracking progress here.'
              : 'Try clearing one or more filters or broadening your search term.'
          }
          action={
            items.length === 0 ? (
              <Link
                to="/report"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 transition-colors"
              >
                <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                Report an Issue
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setStatusFilter('all');
                }}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Clear filters
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Ticket</th>
                    <th className="py-3 px-4">Issue</th>
                    <th className="py-3 px-4 hidden md:table-cell">Category</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Date</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((item) => {
                    const overdue = isComplaintOverdue(item.status, item.dueAt?.toMillis());
                    return (
                      <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                          <Link
                            to={`/complaints/${item.id}`}
                            className="text-blue-900 font-medium hover:underline"
                          >
                            {item.ticketId}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <Link
                            to={`/complaints/${item.id}`}
                            className="font-semibold text-slate-900 hover:text-blue-900 block truncate"
                          >
                            {item.title}
                          </Link>
                          <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 truncate">
                            <span className="truncate">{item.locationText}</span>
                            {item.visibility === 'restricted' && (
                              <span className="inline-flex items-center gap-1 text-amber-800 font-medium shrink-0">
                                · <Lock className="w-3 h-3" aria-hidden="true" /> Confidential
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 hidden md:table-cell whitespace-nowrap">
                          {categoryMap.get(item.categoryId) || item.categoryId}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-slate-500 tabular-nums hidden lg:table-cell whitespace-nowrap">
                          {item.createdAt ? format(item.createdAt.toDate(), 'dd MMM yyyy') : '—'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <PriorityText priority={item.priority} />
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusText status={item.status} overdue={overdue} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {lastDoc && (
            <div className="flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={loadMore}
                className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                {loadingMore ? 'Loading...' : 'Load older complaints'}
              </button>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
