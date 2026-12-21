import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { AppLayout } from '@/src/components/Layout';
import { useAuth } from '@/src/context/AuthContext';
import { ROLE_LABELS } from '@/src/lib/constants';
import { fetchMyRoleRequest, submitRoleRequest } from '@/src/lib/data';
import { getUserFriendlyErrorMessage } from '@/src/lib/firebase';
import { displayNameSchema, roleRequestSchema } from '@/src/lib/validation';
import type { RoleRequest } from '@/src/types/domain';

export function ProfilePage() {
  const { user, profile, effectiveRole, updateDisplayName, resendVerification } = useAuth();
  const [name, setName] = useState(profile?.displayName || user?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [existingReq, setExistingReq] = useState<RoleRequest | null>(null);
  const [requestedRole, setRequestedRole] = useState<'faculty' | 'staff'>('faculty');
  const [note, setNote] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  useEffect(() => {
    setName(profile?.displayName || user?.displayName || '');
  }, [profile?.displayName, user?.displayName]);

  useEffect(() => {
    if (!user) return;
    void fetchMyRoleRequest(user.uid).then(setExistingReq);
  }, [user]);

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setError('');
    const parsed = displayNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setSavingName(true);
    try {
      await updateDisplayName(parsed.data);
      setFeedback('Profile display name updated.');
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  const handleRoleRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFeedback('');
    setError('');
    const parsed = roleRequestSchema.safeParse({ requestedRole, note });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setSubmittingReq(true);
    try {
      await submitRoleRequest({
        uid: user.uid,
        displayName: profile?.displayName || user.displayName || 'Campus Member',
        email: user.email || '',
        requestedRole: parsed.data.requestedRole,
        note: parsed.data.note,
      });
      const updated = await fetchMyRoleRequest(user.uid);
      setExistingReq(updated);
      setFeedback('Role request submitted for administrator review.');
    } catch (err) {
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setSubmittingReq(false);
    }
  };

  return (
    <AppLayout title="Profile & Role" subtitle="Manage your display name and review your account permissions">
      <div className="max-w-2xl space-y-6">
        {feedback && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Account details</h2>
          <form onSubmit={handleSaveName} className="space-y-4">
            <div>
              <label htmlFor="profileName" className="block text-sm font-medium text-slate-800 mb-1">
                Display name
              </label>
              <input
                id="profileName"
                type="text"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-medium text-slate-900 mt-0.5 break-all">{user?.email || '—'}</p>
                {user && !user.emailVerified && (
                  <button
                    type="button"
                    onClick={() => void resendVerification().then(() => setFeedback('Verification email sent.'))}
                    className="text-xs text-blue-900 underline mt-1 cursor-pointer"
                  >
                    Send verification link
                  </button>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">Active role</p>
                <p className="font-medium text-slate-900 mt-0.5">{ROLE_LABELS[effectiveRole]}</p>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Firebase Authentication UID</p>
              <p className="font-mono text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 mt-1 select-all break-all">
                {user?.uid}
              </p>
            </div>
            <button
              type="submit"
              disabled={savingName}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
            >
              {savingName && <Loader2 className="w-4 h-4 animate-spin" />}
              Save profile
            </button>
          </form>
        </section>

        {effectiveRole === 'student' && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Request faculty or staff role</h2>
              <p className="text-xs text-slate-600 mt-1">
                Elevated roles (admin, department manager, grievance officer) can only be granted
                by an authorized administrator or through Firebase Console setup.
              </p>
            </div>

            {existingReq ? (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm">
                <p className="font-medium text-slate-900">
                  Request status: {existingReq.status}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Requested role: {ROLE_LABELS[existingReq.requestedRole]}
                  {existingReq.note && ` · Note: ${existingReq.note}`}
                </p>
              </div>
            ) : (
              <form onSubmit={handleRoleRequest} className="space-y-3">
                <div>
                  <label htmlFor="requestedRole" className="block text-xs font-medium text-slate-700 mb-1">
                    Role to request
                  </label>
                  <select
                    id="requestedRole"
                    value={requestedRole}
                    onChange={(e) => setRequestedRole(e.target.value as 'faculty' | 'staff')}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="faculty">Faculty</option>
                    <option value="staff">Staff</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="roleNote" className="block text-xs font-medium text-slate-700 mb-1">
                    Optional context for reviewer
                  </label>
                  <textarea
                    id="roleNote"
                    rows={2}
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Department or role verification context"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReq}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
                >
                  {submittingReq && <Loader2 className="w-4 h-4 animate-spin" />}
                  Submit role request
                </button>
              </form>
            )}
          </section>
        )}
      </div>
    </AppLayout>
  );
}
