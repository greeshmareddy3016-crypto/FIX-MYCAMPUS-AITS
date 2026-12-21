import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { PublicLayout } from '@/src/components/Layout';
import { FieldError } from '@/src/components/UiPrimitives';
import { useAuth } from '@/src/context/AuthContext';
import { displayNameSchema, emailSchema, passwordSchema } from '@/src/lib/validation';
import { APP_INFO } from '@/src/lib/constants';

type AuthMode = 'signin' | 'register' | 'reset';

export function AuthPage() {
  const { user, authReady, signInWithGoogle, signInWithEmail, registerWithEmail, sendPasswordReset } =
    useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get('next') || '/dashboard';
  // Allow only relative internal SPA paths
  const nextPath = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/dashboard';

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (authReady && user) {
    return <Navigate to={nextPath} replace />;
  }

  const clearFeedback = () => {
    setFieldErrors({});
    setFormError('');
    setInfoMessage('');
  };

  const handleGoogle = async () => {
    clearFeedback();
    setSubmitting(true);
    try {
      await signInWithGoogle();
      navigate(nextPath, { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const errors: Record<string, string> = {};

    const emailCheck = emailSchema.safeParse(email);
    if (!emailCheck.success) errors.email = emailCheck.error.issues[0].message;

    if (mode === 'register') {
      const nameCheck = displayNameSchema.safeParse(displayName);
      if (!nameCheck.success) errors.displayName = nameCheck.error.issues[0].message;
    }

    if (mode === 'signin' || mode === 'register') {
      const pwCheck = passwordSchema.safeParse(password);
      if (!pwCheck.success) errors.password = pwCheck.error.issues[0].message;
    }

    if (mode === 'register' && password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
        navigate(nextPath, { replace: true });
      } else if (mode === 'register') {
        await registerWithEmail(displayName, email, password);
        navigate(nextPath, { replace: true });
      } else {
        await sendPasswordReset(email);
        setInfoMessage('If an account exists for that email address, a password reset link has been sent.');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to complete request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-12 sm:py-20">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'signin'
                ? 'Sign in to Fix My Campus'
                : mode === 'register'
                  ? 'Create an account'
                  : 'Reset your password'}
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">
              {mode === 'reset'
                ? 'Enter the email address associated with your account.'
                : `Access reporting and tracking for ${APP_INFO.shortInstitution}.`}
            </p>
          </div>

          {formError && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {infoMessage && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2.5" role="status">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{infoMessage}</span>
            </div>
          )}

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <div className="flex-1 h-px bg-slate-200" />
                <span>or use email</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label htmlFor="displayName" className="block text-sm font-medium text-slate-800 mb-1">
                  Full name
                </label>
                <input
                  id="displayName"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                  placeholder="Your name"
                />
                <FieldError message={fieldErrors.displayName} />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-800 mb-1">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                placeholder="you@example.com"
              />
              <FieldError message={fieldErrors.email} />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="password" className="block text-sm font-medium text-slate-800">
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setMode('reset');
                      }}
                      className="text-xs font-medium text-blue-800 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="password"
                  type="password"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                  placeholder="Minimum 8 characters"
                />
                <FieldError message={fieldErrors.password} />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-800 mb-1">
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                  placeholder="Re-enter password"
                />
                <FieldError message={fieldErrors.confirmPassword} />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {mode === 'signin'
                ? 'Sign in'
                : mode === 'register'
                  ? 'Create account'
                  : 'Send reset link'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-sm text-center text-slate-600">
            {mode === 'signin' ? (
              <>
                New here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setMode('register');
                  }}
                  className="font-semibold text-blue-900 hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setMode('signin');
                  }}
                  className="font-semibold text-blue-900 hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </div>

          <p className="mt-4 text-xs text-slate-500 text-center leading-relaxed">
            New accounts start with basic student reporting access. Faculty and staff roles require
            administrator approval after sign-in.
          </p>
        </div>

        <p className="text-center mt-5 text-xs text-slate-500">
          <Link to="/" className="hover:text-slate-800 underline underline-offset-2">
            Back to Fix My Campus home
          </Link>
        </p>
      </div>
    </PublicLayout>
  );
}
