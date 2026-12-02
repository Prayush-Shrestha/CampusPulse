'use client';

import Link from 'next/link';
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
import { homeForRole } from '@/lib/roles';
import type { AuthUser } from '@/lib/types';

const features = [
  {
    icon: CalendarDays,
    title: 'Discover campus life',
    text: 'Find events, join clubs and keep every registration in one place.',
  },
  {
    icon: BarChart3,
    title: 'Lead your community',
    text: 'Club leaders manage events, members, attendance and approvals.',
  },
  {
    icon: Users,
    title: 'Run the campus',
    text: 'Administrators review submissions and keep operations moving.',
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
      router.replace(homeForRole(user.role));
    }
  }, [loading, router, user]);

  const targetFor = (loggedIn: AuthUser): string => {
    const requested =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('next')
        : null;
    const home = homeForRole(loggedIn.role);

    if (!requested || !requested.startsWith('/')) return home;

    if (loggedIn.role === 'ADMIN' || loggedIn.role === 'SUPER_ADMIN') {
      return requested.startsWith('/admin') ? requested : home;
    }

    if (loggedIn.role === 'CLUB_ADMIN') {
      return requested.startsWith('/admin') ? home : requested;
    }

    return requested.startsWith('/admin') || requested.startsWith('/leader')
      ? home
      : requested;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const loggedIn = await login(email.trim(), password);
      router.replace(targetFor(loggedIn));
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
            One campus, every role
          </span>
          <h1>Your campus, connected.</h1>
          <p>
            Sign in to discover events, lead your club or manage campus
            operations from a single account.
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
          Protected by role-based access control and audited account activity.
        </p>
      </section>

      <section className="login-form-panel">
        <div className="login-card">
          <div className="login-card-head">
            <span className="login-card-mark">
              <ShieldCheck size={20} />
            </span>
            <h2>Sign in to CampusPulse</h2>
            <p>Students, club leaders and administrators use the same form.</p>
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
                  Continue to CampusPulse
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <p className="login-card-foot">
            New to CampusPulse?{' '}
            <Link href="/register" className="login-inline-link">
              Create a student account
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
