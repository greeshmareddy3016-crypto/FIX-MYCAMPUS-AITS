import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  Send,
  Upload,
} from 'lucide-react';
import { format } from 'date-fns';
import { AppLayout } from '@/src/components/Layout';
import {
  ErrorState,
  LoadingSkeleton,
  PriorityText,
  StatusText,
} from '@/src/components/UiPrimitives';
import { useAuth } from '@/src/context/AuthContext';
import {
  APP_INFO,
  PRIORITY_LABELS,
  ROLE_LABELS,
  STATUS_LABELS,
} from '@/src/lib/constants';
import {
  fetchAllUserRoles,
  fetchAllUsers,
  fetchComplaintById,
  fetchComplaintEvents,
  fetchComplaintMessages,
  fetchDepartments,
  postComplaintMessage,
  reporterConfirmResolution,
  reporterReopenComplaint,
  updateComplaintByStaffOrAdmin,
} from '@/src/lib/data';
import { ALLOWED_TRANSITIONS, isComplaintOverdue } from '@/src/lib/domain';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import { messageSchema, reopenSchema, validateAttachmentSelection } from '@/src/lib/validation';
import type {
  Complaint,
  ComplaintEvent,
  ComplaintMessage,
  ComplaintPriority,
  ComplaintStatus,
  Department,
  UserProfile,
  UserRoleDoc,
} from '@/src/types/domain';

export function ComplaintDetailPage() {
  const { complaintId = '' } = useParams();
  const { user, effectiveRole, isAdmin, isGrievanceOfficer, categories } = useAuth();

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [events, setEvents] = useState<ComplaintEvent[]>([]);
  const [messages, setMessages] = useState<ComplaintMessage[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [staffProfiles, setStaffProfiles] = useState<UserProfile[]>([]);
  const [roles, setRoles] = useState<UserRoleDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  // Messaging
  const [msgText, setMsgText] = useState('');
  const [isClarification, setIsClarification] = useState(false);

  // Reporter reopen
  const [showReopen, setShowReopen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  // Admin / Assignee update form
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('under_review');
  const [nextPriority, setNextPriority] = useState<ComplaintPriority>('normal');
  const [assignedDeptId, setAssignedDeptId] = useState('');
  const [assignedUid, setAssignedUid] = useState('');
  const [dueDateStr, setDueDateStr] = useState('');
  const [updateNote, setUpdateNote] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [publicApproved, setPublicApproved] = useState(false);
  const [relatedIdsInput, setRelatedIdsInput] = useState('');
  const [resolutionFiles, setResolutionFiles] = useState<File[]>([]);

  const load = useCallback(async () => {
    if (!complaintId || !user) return;
    setLoading(true);
    setError('');
    try {
      const rec = await fetchComplaintById(complaintId);
      if (!rec) {
        setComplaint(null);
        setError('Complaint not found or you do not have permission to view it.');
        return;
      }
      setComplaint(rec);
      setNextStatus(rec.status);
      setNextPriority(rec.priority);
      setAssignedDeptId(rec.assignedDepartmentId || '');
      setAssignedUid(rec.assignedToUid || '');
      setDueDateStr(rec.dueAt ? format(rec.dueAt.toDate(), 'yyyy-MM-dd') : '');
      setResolutionSummary(rec.resolutionSummary || '');
      setRejectionReason(rec.rejectionReason || '');
      setPublicApproved(rec.publicApproved);
      setRelatedIdsInput((rec.relatedComplaintIds || []).join(', '));

      const [evts, msgs, depts] = await Promise.all([
        fetchComplaintEvents(rec.id),
        fetchComplaintMessages(rec.id),
        fetchDepartments(),
      ]);
      setEvents(evts);
      setMessages(msgs);
      setDepartments(depts.filter((d) => d.active));

      if (isAdmin && rec.visibility === 'operational') {
        const [uList, rList] = await Promise.all([
          fetchAllUsers().catch(() => []),
          fetchAllUserRoles().catch(() => []),
        ]);
        setStaffProfiles(uList);
        setRoles(rList);
      }
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [complaintId, user, isAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const assignableUsers = useMemo(() => {
    const approvedIds = new Set(
      roles
        .filter(
          (r) =>
            r.approved &&
            ['staff', 'department_manager', 'admin'].includes(r.role),
        )
        .map((r) => r.uid),
    );
    return staffProfiles.filter((u) => approvedIds.has(u.uid));
  }, [roles, staffProfiles]);

  const isReporter = Boolean(complaint && user && complaint.createdBy === user.uid);
  const canManage = Boolean(
    complaint &&
      user &&
      ((complaint.visibility === 'operational' &&
        (isAdmin ||
          complaint.assignedToUid === user.uid ||
          effectiveRole === 'department_manager')) ||
        (complaint.visibility === 'restricted' && isGrievanceOfficer)),
  );

  const availableStatuses = useMemo(() => {
    if (!complaint) return [];
    const allowed = new Set<ComplaintStatus>([
      complaint.status,
      ...ALLOWED_TRANSITIONS[complaint.status],
    ]);
    if (!isAdmin && complaint.visibility === 'operational' && effectiveRole !== 'grievance_officer') {
      return Array.from(allowed).filter((s) =>
        [complaint.status, 'under_review', 'in_progress', 'resolved_pending_reporter'].includes(s),
      );
    }
    return Array.from(allowed);
  }, [complaint, isAdmin, effectiveRole]);

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !user) return;
    setActionError('');
    setActionMessage('');
    const parsed = messageSchema.safeParse({
      body: msgText,
      isClarificationRequest: isClarification,
    });
    if (!parsed.success) {
      setActionError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    try {
      await postComplaintMessage({
        complaint,
        senderUid: user.uid,
        senderRole: effectiveRole,
        body: parsed.data.body,
        isClarificationRequest: canManage ? parsed.data.isClarificationRequest : false,
      });
      setMsgText('');
      setIsClarification(false);
      setActionMessage('Message posted to ticket history.');
      await load();
    } catch (err) {
      setActionError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmResolution = async () => {
    if (!complaint || !user) return;
    setActionError('');
    setActionMessage('');
    setBusy(true);
    try {
      await reporterConfirmResolution(complaint, user.uid, effectiveRole);
      setActionMessage('Thank you. The ticket has been closed.');
      await load();
    } catch (err) {
      setActionError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReopenSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !user) return;
    setActionError('');
    const parsed = reopenSchema.safeParse({ reason: reopenReason });
    if (!parsed.success) {
      setActionError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    try {
      await reporterReopenComplaint(complaint, user.uid, effectiveRole, parsed.data.reason);
      setShowReopen(false);
      setReopenReason('');
      setActionMessage('Ticket reopened for further follow-up.');
      await load();
    } catch (err) {
      setActionError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResolutionFile = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!complaint || selected.length === 0) return;
    const err = validateAttachmentSelection(complaint.attachments.length + resolutionFiles.length, selected);
    if (err) {
      setActionError(err);
      return;
    }
    setResolutionFiles((prev) => [...prev, ...selected]);
  };

  const handleStaffUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !user) return;
    setActionError('');
    setActionMessage('');

    if (updateNote.trim().length < 3) {
      setActionError('Enter a brief note describing this update (at least 3 characters).');
      return;
    }
    if (nextStatus === 'rejected' && rejectionReason.trim().length < 5) {
      setActionError('A rejection reason is required when marking a report as rejected.');
      return;
    }
    if (nextStatus === 'resolved_pending_reporter' && resolutionSummary.trim().length < 5) {
      setActionError('Provide a resolution summary before marking the report resolved.');
      return;
    }

    setBusy(true);
    try {
      const eventType: ComplaintEvent['eventType'] =
        assignedUid !== (complaint.assignedToUid || '') ||
        assignedDeptId !== (complaint.assignedDepartmentId || '')
          ? 'assigned'
          : resolutionFiles.length > 0
            ? 'resolution_attached'
            : nextStatus !== complaint.status
              ? 'status_changed'
              : publicApproved !== complaint.publicApproved
                ? 'visibility_updated'
                : dueDateStr
                  ? 'due_date_updated'
                  : 'status_changed';

      await updateComplaintByStaffOrAdmin({
        complaint,
        actorUid: user.uid,
        actorRole: effectiveRole,
        updates: {
          status: nextStatus,
          priority: nextPriority,
          assignedDepartmentId: assignedDeptId || null,
          assignedToUid: assignedUid || null,
          dueAt: dueDateStr ? new Date(`${dueDateStr}T23:59:59`) : null,
          resolutionSummary: resolutionSummary || null,
          rejectionReason: rejectionReason || null,
          publicApproved: complaint.visibility === 'operational' ? publicApproved : false,
          relatedComplaintIds: relatedIdsInput
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 10),
        },
        note: updateNote,
        eventType,
        resolutionFiles,
      });

      setUpdateNote('');
      setResolutionFiles([]);
      setActionMessage('Complaint record updated and logged to timeline.');
      await load();
    } catch (err) {
      setActionError(getUserFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <AppLayout title="Loading complaint...">
        <LoadingSkeleton rows={6} />
      </AppLayout>
    );
  }

  if (error || !complaint) {
    return (
      <AppLayout title="Complaint Detail">
        <div className="space-y-4">
          <Link to="/complaints" className="inline-flex items-center gap-1.5 text-sm text-blue-900 hover:underline">
            <ArrowLeft className="w-4 h-4" /> Back to My Complaints
          </Link>
          <ErrorState message={error || 'Complaint not found.'} onRetry={() => void load()} />
        </div>
      </AppLayout>
    );
  }

  const overdue = isComplaintOverdue(complaint.status, complaint.dueAt?.toMillis());
  const assignedDept = departments.find((d) => d.id === complaint.assignedDepartmentId);

  return (
    <AppLayout
      title={complaint.ticketId}
      subtitle={`${categoryMap.get(complaint.categoryId) || complaint.categoryId} · ${complaint.locationText}`}
    >
      <div className="space-y-6">
        <Link
          to={isAdmin ? '/admin' : isGrievanceOfficer && complaint.visibility === 'restricted' ? '/grievances' : '/complaints'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to list
        </Link>

        {complaint.visibility === 'restricted' && (
          <div className="bg-slate-900 text-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm">
              <Lock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Confidential grievance.</strong> Restricted strictly to the reporter and
                authorized grievance officers. Excluded from public dashboards and AI processing.
              </span>
            </div>
            <a
              href={APP_INFO.officialGrievanceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-white underline underline-offset-2 inline-flex items-center gap-1 shrink-0"
            >
              Official AITS portal <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {actionError && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800" role="alert">
            {actionError}
          </div>
        )}
        {actionMessage && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800" role="status">
            {actionMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Primary Details */}
          <div className="lg:col-span-2 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <StatusText status={complaint.status} overdue={overdue} />
                <span aria-hidden="true">·</span>
                <PriorityText priority={complaint.priority} />
                <span aria-hidden="true">·</span>
                <span>Reported by {ROLE_LABELS[complaint.reporterRole]}</span>
                {complaint.safetyFlagged && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-700 font-semibold">Safety keyword flagged</span>
                  </>
                )}
              </div>

              <h2 className="text-xl font-bold text-slate-900">{complaint.title}</h2>
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                {complaint.description}
              </p>

              <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Location</span>
                  <span className="text-slate-900 font-medium mt-0.5 block">
                    {complaint.locationText}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Submitted</span>
                  <span className="text-slate-900 font-mono tabular-nums mt-0.5 block">
                    {complaint.createdAt
                      ? format(complaint.createdAt.toDate(), 'dd MMM yyyy, HH:mm')
                      : 'Pending'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Assigned department</span>
                  <span className="text-slate-900 font-medium mt-0.5 block">
                    {assignedDept ? assignedDept.name : 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Target due date</span>
                  <span className="text-slate-900 font-mono tabular-nums mt-0.5 block">
                    {complaint.dueAt
                      ? format(complaint.dueAt.toDate(), 'dd MMM yyyy')
                      : 'Not set'}
                  </span>
                </div>
              </div>

              {complaint.resolutionSummary && (
                <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm">
                  <p className="font-semibold text-emerald-900">Resolution summary</p>
                  <p className="text-emerald-900/90 mt-1 whitespace-pre-wrap">
                    {complaint.resolutionSummary}
                  </p>
                </div>
              )}

              {complaint.rejectionReason && (
                <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-sm">
                  <p className="font-semibold text-rose-900">Rejection reason</p>
                  <p className="text-rose-900/90 mt-1 whitespace-pre-wrap">
                    {complaint.rejectionReason}
                  </p>
                </div>
              )}

              {complaint.attachments.length > 0 && (
                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Attachments</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {complaint.attachments.map((att, idx) => (
                      <a
                        key={`${att.path}-${idx}`}
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <FileText className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-slate-900 truncate">{att.name}</p>
                          <p className="text-xs text-slate-500">
                            {att.kind === 'resolution' ? 'After-repair evidence' : 'Evidence'} ·{' '}
                            {(att.size / 1024).toFixed(0)} KB
                          </p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Reporter Verification Gate */}
            {isReporter && complaint.status === 'resolved_pending_reporter' && (
              <section className="bg-teal-50 border border-teal-200 rounded-xl p-6 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-teal-950">
                    Please verify resolution
                  </h3>
                  <p className="text-sm text-teal-900 mt-1">
                    This report has been marked resolved. Confirm if the issue is fixed to close
                    the ticket, or request reopening with a reason.
                  </p>
                </div>
                {!showReopen ? (
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleConfirmResolution}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      Confirm fixed & close ticket
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReopen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      Issue still unresolved
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReopenSubmit} className="space-y-3">
                    <label htmlFor="reopenReason" className="block text-xs font-semibold text-teal-950">
                      Explain what remains unresolved
                    </label>
                    <textarea
                      id="reopenReason"
                      rows={3}
                      maxLength={1000}
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      placeholder="Describe why the issue needs further attention..."
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 text-sm font-semibold text-white bg-orange-700 rounded-lg hover:bg-orange-800 disabled:opacity-60 cursor-pointer"
                      >
                        Submit reopen request
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReopen(false)}
                        className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {/* Messages Thread */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Messages & clarifications</h3>
              {messages.length === 0 ? (
                <p className="text-sm text-slate-500">No messages posted on this ticket yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {messages.map((m) => (
                    <div key={m.id} className="py-3 first:pt-0">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-medium text-slate-800">
                          {ROLE_LABELS[m.senderRole]}
                          {m.isClarificationRequest && ' · Clarification requested'}
                        </span>
                        <span className="font-mono tabular-nums">
                          {m.createdAt ? format(m.createdAt.toDate(), 'dd MMM, HH:mm') : 'Just now'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">{m.body}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSendMessage} className="pt-3 border-t border-slate-100 space-y-3">
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={isReporter ? 'Add a clarification or follow-up comment...' : 'Post an update or question for the reporter...'}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {canManage ? (
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isClarification}
                        onChange={(e) => setIsClarification(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Mark as clarification request
                    </label>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Messages are appended immutably to this ticket.
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={busy || !msgText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Send message
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Right Column: Management Panel + Immutable Timeline */}
          <div className="space-y-6">
            {canManage && (
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-slate-900">Manage ticket</h3>
                <form onSubmit={handleStaffUpdate} className="space-y-4">
                  <div>
                    <label htmlFor="nextStatus" className="block text-xs font-medium text-slate-700 mb-1">
                      Status transition
                    </label>
                    <select
                      id="nextStatus"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {availableStatuses.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(isAdmin || (isGrievanceOfficer && complaint.visibility === 'restricted')) && (
                    <>
                      <div>
                        <label htmlFor="nextPriority" className="block text-xs font-medium text-slate-700 mb-1">
                          Priority
                        </label>
                        <select
                          id="nextPriority"
                          value={nextPriority}
                          onChange={(e) => setNextPriority(e.target.value as ComplaintPriority)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          {(['low', 'normal', 'high', 'critical'] as ComplaintPriority[]).map((p) => (
                            <option key={p} value={p}>
                              {PRIORITY_LABELS[p]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="dueDateStr" className="block text-xs font-medium text-slate-700 mb-1">
                          Target due date
                        </label>
                        <input
                          id="dueDateStr"
                          type="date"
                          value={dueDateStr}
                          onChange={(e) => setDueDateStr(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </>
                  )}

                  {isAdmin && complaint.visibility === 'operational' && (
                    <>
                      <div>
                        <label htmlFor="assignedDept" className="block text-xs font-medium text-slate-700 mb-1">
                          Department
                        </label>
                        <select
                          id="assignedDept"
                          value={assignedDeptId}
                          onChange={(e) => setAssignedDeptId(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="">Unassigned</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="assignedUser" className="block text-xs font-medium text-slate-700 mb-1">
                          Assigned staff member
                        </label>
                        <select
                          id="assignedUser"
                          value={assignedUid}
                          onChange={(e) => setAssignedUid(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="">Unassigned</option>
                          {assignableUsers.map((u) => (
                            <option key={u.uid} value={u.uid}>
                              {u.displayName} ({u.email})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="relatedIds" className="block text-xs font-medium text-slate-700 mb-1">
                          Linked duplicate/related ticket IDs
                        </label>
                        <input
                          id="relatedIds"
                          type="text"
                          value={relatedIdsInput}
                          onChange={(e) => setRelatedIdsInput(e.target.value)}
                          placeholder="Comma-separated IDs"
                          className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                        />
                      </div>

                      <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={publicApproved}
                          onChange={(e) => setPublicApproved(e.target.checked)}
                          className="rounded border-slate-300 mt-0.5"
                        />
                        <span>
                          Publish anonymized summary to Operational Issues board (excludes reporter
                          identity and attachments)
                        </span>
                      </label>
                    </>
                  )}

                  {nextStatus === 'resolved_pending_reporter' && (
                    <div className="space-y-3">
                      <div>
                        <label htmlFor="resolutionSummary" className="block text-xs font-medium text-slate-700 mb-1">
                          Resolution summary
                        </label>
                        <textarea
                          id="resolutionSummary"
                          rows={3}
                          maxLength={2000}
                          value={resolutionSummary}
                          onChange={(e) => setResolutionSummary(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          placeholder="Describe the repair or resolution completed..."
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="resolutionPhoto"
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-dashed border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          Attach after-repair photo
                        </label>
                        <input
                          id="resolutionPhoto"
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={handleResolutionFile}
                          className="sr-only"
                        />
                        {resolutionFiles.length > 0 && (
                          <p className="text-xs text-slate-600 mt-1">
                            {resolutionFiles.length} file(s) ready to upload
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {nextStatus === 'rejected' && (
                    <div>
                      <label htmlFor="rejectionReason" className="block text-xs font-medium text-slate-700 mb-1">
                        Rejection reason (required)
                      </label>
                      <textarea
                        id="rejectionReason"
                        rows={2}
                        maxLength={1000}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="updateNote" className="block text-xs font-medium text-slate-700 mb-1">
                      Timeline note (required)
                    </label>
                    <textarea
                      id="updateNote"
                      rows={2}
                      maxLength={1000}
                      value={updateNote}
                      onChange={(e) => setUpdateNote(e.target.value)}
                      placeholder="Short factual note recorded in the audit timeline..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    Save update
                  </button>
                </form>
              </section>
            )}

            {/* Immutable Timeline */}
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Audit timeline</h3>
              {events.length === 0 ? (
                <p className="text-xs text-slate-500">No timeline events recorded.</p>
              ) : (
                <ol className="space-y-4">
                  {events.map((ev) => (
                    <li key={ev.id} className="pb-4 border-b border-slate-100 last:pb-0 last:border-b-0">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">
                          {ROLE_LABELS[ev.actorRole]}
                        </span>
                        <span className="font-mono tabular-nums">
                          {ev.createdAt ? format(ev.createdAt.toDate(), 'dd MMM, HH:mm') : 'Pending'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {ev.fromStatus !== 'none' && ev.fromStatus !== ev.toStatus
                          ? `${ev.fromStatus.replace(/_/g, ' ')} → ${ev.toStatus.replace(/_/g, ' ')}`
                          : ev.eventType.replace(/_/g, ' ')}
                      </p>
                      <p className="text-sm text-slate-800 mt-1 leading-relaxed">{ev.note}</p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
