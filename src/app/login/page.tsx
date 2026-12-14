'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { auth } from '@/lib/firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import { ShieldCheck, ArrowLeft, AlertCircle, CheckCircle2 } from 'lucide-react';

type Role = 'patient' | 'doctor' | 'admin';
type Mode = 'signin' | 'signup';

const ROLE_LABELS: Record<Role, string> = {
  patient: 'Patient / Donor',
  doctor: 'Physician',
  admin: 'Hospital Admin',
};

export default function LoginPage() {
  const [role, setRole] = useState<Role>('patient');
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [extraField, setExtraField] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }

    if ((role === 'doctor' || role === 'admin') && !extraField) {
      setErrorMsg(`Clinical verification code is required for ${ROLE_LABELS[role]} access.`);
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email, password);
        setSuccessMsg(`Signed in as ${ROLE_LABELS[role]}. Redirecting to console...`);

        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 1200);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
        setSuccessMsg(`Account registered for ${ROLE_LABELS[role]}. You can now sign in.`);

        setTimeout(() => {
          setMode('signin');
          setLoading(false);
        }, 1800);
      }
    } catch (error: unknown) {
      console.error(error);
      const err = error as { code?: string; message?: string };
      let cleanMsg = err.message || 'Authentication failed. Please check your credentials.';
      if (err.code === 'auth/email-already-in-use') {
        cleanMsg = 'An account with this email address already exists.';
      } else if (err.code === 'auth/invalid-credential') {
        cleanMsg = 'Invalid email or password. Please verify your credentials.';
      } else if (err.code === 'auth/weak-password') {
        cleanMsg = 'Password must be at least 6 characters long.';
      }
      setErrorMsg(cleanMsg);
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      setSuccessMsg(`Authenticated with Google as ${ROLE_LABELS[role]}. Redirecting...`);
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 1200);
    } catch (error: unknown) {
      console.error(error);
      const err = error as { message?: string };
      setErrorMsg(err.message || 'Google sign-in was canceled.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] bg-grid-clinical text-[#111827] flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#0F766E" />
            <path d="M16 7.5V24.5M7.5 16H24.5" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="16" cy="16" r="3.5" fill="#0F766E" stroke="#A7F3D0" strokeWidth="1.5" />
          </svg>
          <div>
            <span className="text-base font-bold tracking-tight text-[#111827] leading-none block">
              MediTrust
            </span>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#6B7280] block mt-0.5">
              Clinical Portal
            </span>
          </div>
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111827] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to overview</span>
        </Link>
      </div>

      {/* Centered Auth Card */}
      <div className="w-full max-w-md mx-auto my-8">
        <div className="surface-card rounded-2xl p-7 sm:p-8 space-y-6">
          <div className="space-y-1.5 text-center">
            <div className="w-11 h-11 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] flex items-center justify-center mx-auto text-[#0F766E] mb-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[#111827]">
              {mode === 'signin' ? 'Sign in to MediTrust' : 'Create a MediTrust account'}
            </h1>
            <p className="text-xs text-[#6B7280]">
              Secure access for patients, donors, and verified hospital staff.
            </p>
          </div>

          {/* Role Selector */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F3F1EC] border border-[#E5E7EB]">
            {(['patient', 'doctor', 'admin'] as const).map((r) => (
              <button
                key={r}
                type="button"
                disabled={loading}
                onClick={() => {
                  setRole(r);
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  role === r
                    ? 'bg-white text-[#111827] shadow-2xs border border-[#E5E7EB]/80'
                    : 'text-[#6B7280] hover:text-[#111827] disabled:opacity-50'
                }`}
              >
                {r === 'patient' ? 'Patient' : r === 'doctor' ? 'Doctor' : 'Admin'}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {successMsg && (
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669]" />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label htmlFor="email-login" className="block text-xs font-medium text-[#374151] mb-1.5">
                Email address
              </label>
              <input
                id="email-login"
                type="email"
                required
                disabled={loading}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@hospital.org"
                className="w-full bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 text-sm text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] transition-all"
              />
            </div>

            <div>
              <label htmlFor="password-login" className="block text-xs font-medium text-[#374151] mb-1.5">
                Password
              </label>
              <input
                id="password-login"
                type="password"
                required
                disabled={loading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 text-sm text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] transition-all"
              />
            </div>

            {role === 'doctor' && (
              <div>
                <label htmlFor="license-id" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Medical License ID
                </label>
                <input
                  id="license-id"
                  type="text"
                  required
                  disabled={loading}
                  value={extraField}
                  onChange={(e) => setExtraField(e.target.value)}
                  placeholder="LIC-9240-AP"
                  className="w-full bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] transition-all"
                />
              </div>
            )}

            {role === 'admin' && (
              <div>
                <label htmlFor="admin-token" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Hospital Enterprise Token
                </label>
                <input
                  id="admin-token"
                  type="text"
                  required
                  disabled={loading}
                  value={extraField}
                  onChange={(e) => setExtraField(e.target.value)}
                  placeholder="ADM-6629-EM"
                  className="w-full bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] transition-all"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-xs"
            >
              {loading && (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              <span>
                {mode === 'signin' ? `Sign in as ${ROLE_LABELS[role]}` : `Create ${ROLE_LABELS[role]} account`}
              </span>
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-[#E5E7EB] w-full" />
            <span className="bg-white px-3 text-[11px] font-medium text-[#6B7280] whitespace-nowrap">
              Or continue with
            </span>
            <div className="border-t border-[#E5E7EB] w-full" />
          </div>

          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E5E7EB] hover:bg-[#F3F1EC] text-[#111827] text-sm font-medium transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setMode((prev) => (prev === 'signin' ? 'signup' : 'signin'));
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="text-xs font-semibold text-[#0F766E] hover:text-[#0D625B] cursor-pointer disabled:opacity-50"
            >
              {mode === 'signin'
                ? 'Need an account? Register here'
                : 'Already registered? Sign in'}
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-xs text-[#6B7280] py-2">
        &copy; {new Date().getFullYear()} MediTrust Clinical Portal
      </div>
    </div>
  );
}
