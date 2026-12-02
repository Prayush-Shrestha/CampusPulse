'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  GraduationCap,
  Loader2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { homeForRole } from '@/lib/roles';

export default function RegisterPage() {
  const { user, loading, register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    studentId: '',
    department: '',
    yearLevel: '',
    phone: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace(homeForRole(user.role));
    }
  }, [loading, router, user]);

  const update = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (form.password !== form.confirmPassword) {
      setError('The two passwords do not match.');
      return;
    }

    setSubmitting(true);

    try {
      await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
        studentId: form.studentId.trim() || undefined,
        department: form.department.trim() || undefined,
        yearLevel: form.yearLevel ? Number(form.yearLevel) : undefined,
        phone: form.phone.trim() || undefined,
      });
      router.replace('/');
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'Unable to create your account right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page register-page">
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
            <UserPlus size={15} />
            Student registration
          </span>
          <h1>Join the campus pulse.</h1>
          <p>
            Create your student account to browse events, join clubs and track
            your campus participation.
          </p>
        </div>

        <p className="login-brand-foot">
          Club leader and administrator accounts are provisioned by campus
          administration.
        </p>
      </section>

      <section className="login-form-panel">
        <div className="login-card register-card">
          <div className="login-card-head">
            <span className="login-card-mark">
              <ShieldCheck size={20} />
            </span>
            <h2>Create a student account</h2>
            <p>Only students can self-register. Your email must be unique.</p>
          </div>

          {error ? (
            <div className="login-error" role="alert">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="register-grid">
              <label>
                <span>First name</span>
                <input
                  value={form.firstName}
                  onChange={(event) => update('firstName', event.target.value)}
                  autoComplete="given-name"
                  required
                  maxLength={100}
                />
              </label>
              <label>
                <span>Last name</span>
                <input
                  value={form.lastName}
                  onChange={(event) => update('lastName', event.target.value)}
                  autoComplete="family-name"
                  required
                  maxLength={100}
                />
              </label>
            </div>

            <label>
              <span>Email address</span>
              <input
                type="email"
                value={form.email}
                onChange={(event) => update('email', event.target.value)}
                autoComplete="email"
                placeholder="you@campuspulse.local"
                required
              />
            </label>

            <div className="register-grid">
              <label>
                <span>Student ID</span>
                <input
                  value={form.studentId}
                  onChange={(event) => update('studentId', event.target.value)}
                  placeholder="Optional"
                  maxLength={50}
                />
              </label>
              <label>
                <span>Department</span>
                <input
                  value={form.department}
                  onChange={(event) => update('department', event.target.value)}
                  placeholder="e.g. Computer Science"
                  maxLength={120}
                />
              </label>
            </div>

            <div className="register-grid">
              <label>
                <span>Year level</span>
                <select
                  value={form.yearLevel}
                  onChange={(event) => update('yearLevel', event.target.value)}
                >
                  <option value="">Select year</option>
                  {[1, 2, 3, 4, 5, 6].map((year) => (
                    <option key={year} value={year}>
                      Year {year}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Phone</span>
                <input
                  value={form.phone}
                  onChange={(event) => update('phone', event.target.value)}
                  placeholder="Optional"
                  maxLength={30}
                />
              </label>
            </div>

            <label>
              <span>Password</span>
              <div className="login-password">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(event) => update('password', event.target.value)}
                  autoComplete="new-password"
                  placeholder="At least 8 characters, mixed case and a number"
                  required
                  minLength={8}
                  maxLength={72}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            <label>
              <span>Confirm password</span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={(event) =>
                  update('confirmPassword', event.target.value)
                }
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
              />
            </label>

            <button type="submit" className="login-submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={17} className="spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create account
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <p className="login-card-foot">
            Already have an account?{' '}
            <Link href="/login" className="login-inline-link">
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
