'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Database, Lock, ShieldCheck, Truck, User } from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '@/lib/authContext';

export default function LoginPage() {
  const router = useRouter();
  const { login, backendMode } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const result = await login(identifier, password);
    setSubmitting(false);
    if (result.ok) {
      router.replace('/');
    } else {
      setErrorMsg(result.error ?? 'Gagal masuk. Periksa kembali kredensial Anda.');
    }
  };

  const quickFill = (role: 'user' | 'admin') => {
    const acc = DEMO_ACCOUNTS[role];
    setIdentifier(acc.username);
    setPassword(acc.password);
    setErrorMsg(null);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f6f1] px-4 py-10 text-[#182534]">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-[#dcd5c7] bg-white shadow-[0_18px_42px_rgba(24,49,83,0.14)] md:grid-cols-[1.05fr_1fr]">
        {/* Left Operational Context */}
        <section className="flex flex-col justify-between bg-[#183153] p-6 text-white sm:p-8">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#c44d29] shadow-xs">
                <Truck className="h-5 w-5 text-white" />
              </span>
              <div>
                <h1 className="text-lg font-bold tracking-tight">Nusantara Cargo</h1>
                <p className="text-[11px] text-[#9fb3c8]">
                  Platform Pencarian Rute &amp; Tarif Kargo Multi-Ekspedisi
                </p>
              </div>
            </div>

            <p className="mt-6 text-xs leading-relaxed text-[#d6e1ec]">
              Bandingkan estimasi tarif <em>door-to-door</em> dari 4 hub utama ke 235+ kota tujuan
              di Indonesia, hitung berat volumetrik, simulasikan muatan kontainer/ULD 3D, dan
              eksplorasi skema basis data 21 tabel 3NF.
            </p>

            <div className="mt-6 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9fb3c8]">
                Akses Demo Cepat (1-Click Quick-Fill)
              </p>

              <button
                type="button"
                onClick={() => quickFill('user')}
                className="w-full rounded-xl border border-white/15 bg-white/8 p-3 text-left transition hover:border-[#58c4b6] hover:bg-white/14"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                    <User className="h-3.5 w-3.5 text-[#58c4b6]" />
                    {DEMO_ACCOUNTS.user.label}
                  </span>
                  <span className="rounded bg-[#58c4b6]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#58c4b6]">
                    role: user
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#b7c7d9]">{DEMO_ACCOUNTS.user.description}</p>
                <p className="mt-1.5 font-mono text-[11px] text-[#d6e1ec]">
                  {DEMO_ACCOUNTS.user.username} / {DEMO_ACCOUNTS.user.password}
                </p>
              </button>

              <button
                type="button"
                onClick={() => quickFill('admin')}
                className="w-full rounded-xl border border-white/15 bg-white/8 p-3 text-left transition hover:border-[#f4b084] hover:bg-white/14"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#f4b084]" />
                    {DEMO_ACCOUNTS.admin.label}
                  </span>
                  <span className="rounded bg-[#f4b084]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f4b084]">
                    role: admin
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#b7c7d9]">{DEMO_ACCOUNTS.admin.description}</p>
                <p className="mt-1.5 font-mono text-[11px] text-[#d6e1ec]">
                  {DEMO_ACCOUNTS.admin.username} / {DEMO_ACCOUNTS.admin.password}
                </p>
              </button>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-[#b7c7d9]">
            <Database className="h-3.5 w-3.5 shrink-0 text-[#58c4b6]" />
            <span>
              Mode koneksi:{' '}
              <strong className="text-white">
                {backendMode === 'api' ? 'Express API + MySQL' : 'Snapshot Lokal (Fallback)'}
              </strong>
            </span>
          </div>
        </section>

        {/* Right Login Form (No Public Registration) */}
        <section className="flex flex-col justify-center p-6 sm:p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#f8f6f1] px-2.5 py-1 text-[11px] font-semibold text-[#183153]">
              <Lock className="h-3.5 w-3.5 text-[#c44d29]" />
              Masuk ke Aplikasi
            </span>
            <h2 className="mt-3 text-xl font-bold text-[#183153]">Login Akun</h2>
            <p className="mt-1 text-xs text-[#4e5d6c]">
              Registrasi publik ditutup sementara. Gunakan salah satu akun demo di samping atau
              masukkan kredensial Anda.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="mb-1.5 block text-xs font-semibold text-[#183153]"
              >
                Username atau Email
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="pengirim atau admin"
                className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf9f6] px-3 py-2.5 text-sm text-[#182534] placeholder:text-[#6b7885] focus:border-[#183153] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-[#183153]"
              >
                Kata Sandi
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf9f6] px-3 py-2.5 text-sm text-[#182534] placeholder:text-[#6b7885] focus:border-[#183153] focus:bg-white focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#fca5a5] bg-[#fef2f2] px-3 py-2.5 text-xs font-medium text-[#b91c1c]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[42px] w-full items-center justify-center rounded-lg bg-[#c44d29] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#a93f1f] disabled:opacity-60"
            >
              {submitting ? 'Memproses...' : 'Masuk ke Nusantara Cargo'}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
