'use client';

import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

const features = [
  {
    icon: CalendarDays,
    title: 'Approval workflows',
    text: 'Review events and club requests with clear, recorded decisions.',
  },
  {
    icon: BarChart3,
    title: 'Live campus analytics',
    text: 'Understand registrations, attendance and growth from real data.',
  },
  {
    icon: Users,
    title: 'Community management',
    text: 'Keep student accounts, clubs and memberships in good order.',
  },
];

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace('/admin');
    }
  }, [loading, router, user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      const next =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('next')
          : null;
      router.replace(next && next.startsWith('/admin') ? next : '/admin');
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'Unable to sign in right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand">
          <span className="login-brand-mark">
            <GraduationCap size={24} />
          </span>
          <div>
            <b>CampusPulse</b>
            <small>Northfield University</small>
          </div>
        </div>

        <div className="login-brand-copy">
          <span className="login-eyebrow">
            <ShieldCheck size={15} />
            Administrator portal
          </span>
          <h1>Campus operations, in one place.</h1>
          <p>
            Manage student accounts, approve campus events, support clubs and
            follow engagement across the university.
          </p>
        </div>

        <ul className="login-features">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <li key={feature.title}>
                <span>
                  <Icon size={18} />
                </span>
                <div>
                  <b>{feature.title}</b>
                  <small>{feature.text}</small>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="login-brand-foot">
          Protected by role-based access control and audited administrator actions.
        </p>
      </section>

      <section className="login-form-panel">
        <div className="login-card">
          <div className="login-card-head">
            <span className="login-card-mark">
              <ShieldCheck size={20} />
            </span>
            <h2>Sign in to administration</h2>
            <p>Use your campus administrator credentials to continue.</p>
          </div>

          {error ? (
            <div className="login-error" role="alert">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="login-form">
            <label>
              <span>Email address</span>
              <input
                type="email"
                autoComplete="username"
                placeholder="name@campuspulse.local"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoFocus
              />
            </label>

            <label>
              <span>Password</span>
              <div className="login-password">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            <button type="submit" className="login-submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={17} className="spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Continue to dashboard
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <p className="login-card-foot">
            Student and club accounts cannot access this portal. Contact the
            platform owner if you need administrator access.
          </p>
        </div>
      </section>
    </div>
  );
}
