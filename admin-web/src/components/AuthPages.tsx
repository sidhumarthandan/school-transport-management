import { FormEvent, useState } from 'react';
import { KeyRound, MailCheck, ShieldCheck } from 'lucide-react';
import { apiFetch, AuthUser, tokenStore, VerificationInfo } from '../api';

type AuthView = 'login' | 'forgot' | 'reset';

export function AdminAuthView({
  onAuthenticated,
}: {
  onAuthenticated: (user: AuthUser, verification?: VerificationInfo) => void;
}) {
  const [view, setView] = useState<AuthView>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      setLoading(true);
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        verification?: VerificationInfo;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });

      if (res.user.role !== 'admin') {
        throw new Error('Only Admin accounts can access the web Admin Panel.');
      }

      tokenStore.set(res.token);
      onAuthenticated(res.user, res.verification);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      setLoading(true);
      const res = await apiFetch<{ message: string; emailSent?: boolean; devResetCode?: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ identifier: identifier.trim() }),
        }
      );
      if (res.devResetCode) {
        console.log(`[PASSWORD RESET CODE] for ${identifier.trim()}: ${res.devResetCode}`);
      }
      setInfo(
        res.emailSent
          ? res.message
          : 'Reset code generated and logged to the console (notification service not configured yet).'
      );
      setView('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset code');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    try {
      setLoading(true);
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          resetCode: resetCode.trim(),
          newPassword,
        }),
      });
      setInfo(res.message);
      setPassword('');
      setView('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="brand-row">
          <div className="brand-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h2>School Transport Admin</h2>
            <p className="muted">Operations & User Management Portal</p>
          </div>
        </div>

        {error ? <div className="alert alert-error">{error}</div> : null}
        {info ? <div className="alert alert-success">{info}</div> : null}

        {view === 'login' ? (
          <form className="form-stack" onSubmit={handleLogin}>
            <div className="field">
              <label>Admin Email or Phone</label>
              <input
                type="text"
                placeholder="master@gmail.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Password</label>
              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setError(null);
                  setView('forgot');
                }}
              >
                Forgot password?
              </button>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In to Admin Panel'}
            </button>
          </form>
        ) : view === 'forgot' ? (
          <form className="form-stack" onSubmit={handleForgot}>
            <p className="muted">Enter your admin email to receive a 6-digit password reset code.</p>
            <div className="field">
              <label>Admin Email or Phone</label>
              <input
                type="text"
                placeholder="master@gmail.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Sending Code...' : 'Send Reset Code to Email'}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setView('login')}>
              Back to Login
            </button>
          </form>
        ) : (
          <form className="form-stack" onSubmit={handleReset}>
            <div className="field">
              <label>Email or Phone</label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>6-Digit Email Code</label>
              <input
                type="text"
                maxLength={6}
                placeholder="123456"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setView('login')}>
              Back to Login
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ForceChangePasswordView({
  user,
  initialVerification,
  onCompleted,
  onLogout,
}: {
  user: AuthUser;
  initialVerification?: VerificationInfo;
  onCompleted: (updatedUser: AuthUser) => void;
  onLogout: () => void;
}) {
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>(() => {
    if (initialVerification?.devVerificationCode) {
      console.log(
        `[FIRST-LOGIN VERIFICATION CODE] for ${user.email}: ${initialVerification.devVerificationCode}`
      );
    }
    if (initialVerification?.emailSent) {
      return `A 6-digit verification code has been sent to ${user.email}.`;
    }
    if (initialVerification) {
      return `A 6-digit verification code for ${user.email} has been logged to the console.`;
    }
    return `Click "Send / Resend Code" to generate a 6-digit verification code for ${user.email}.`;
  });

  const handleResend = async () => {
    setError(null);
    try {
      setResending(true);
      const res = await apiFetch<{
        message: string;
        emailSent: boolean;
        devVerificationCode?: string;
      }>('/api/auth/send-first-change-code', { method: 'POST' });

      if (res.devVerificationCode) {
        console.log(
          `[FIRST-LOGIN VERIFICATION CODE] for ${user.email}: ${res.devVerificationCode}`
        );
      }
      setStatusMsg(
        res.emailSent
          ? res.message
          : `A 6-digit verification code for ${user.email} has been logged to the console.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send code');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (code.trim().length !== 6) {
      setError('Enter the 6-digit verification code sent to your email.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setLoading(true);
      const res = await apiFetch<{ token: string; user: AuthUser }>(
        '/api/auth/change-first-password',
        {
          method: 'POST',
          body: JSON.stringify({ code: code.trim(), newPassword }),
        }
      );
      tokenStore.set(res.token);
      onCompleted(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="brand-row">
          <div className="brand-icon" style={{ color: 'var(--warning)' }}>
            <KeyRound size={22} />
          </div>
          <div>
            <h2>Change Password Required</h2>
            <p className="muted">First-time login verification for {user.email}</p>
          </div>
        </div>

        <div className="alert alert-info" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <MailCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{statusMsg}</span>
        </div>

        {error ? <div className="alert alert-error">{error}</div> : null}

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="field">
            <label>6-Digit Email Verification Code</label>
            <input
              type="text"
              maxLength={6}
              placeholder="Enter 6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>New Password</label>
            <input
              type="password"
              placeholder="At least 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Confirm New Password</label>
            <input
              type="password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Updating Password...' : 'Verify Code & Update Password'}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" className="link-btn" onClick={handleResend} disabled={resending}>
              {resending ? 'Sending...' : 'Send / Resend Code to Email'}
            </button>
            <button type="button" className="link-btn" style={{ color: 'var(--muted)' }} onClick={onLogout}>
              Sign out
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
