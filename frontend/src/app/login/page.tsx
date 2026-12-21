'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Database,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '@/lib/authContext';

export default function LoginPage() {
  const router = useRouter();
  const { login, backendMode } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [filledRole, setFilledRole] = useState<'user' | 'admin' | null>(null);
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
    setFilledRole(role);
    setErrorMsg(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f6f1] text-[#182534]">
      {/* Top Indigo Navigation Beam */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#10233c] bg-[#183153] px-4 text-white sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#c44d29] shadow-xs">
            <svg
              viewBox="0 0 24 24"
              className="h-4.5 w-4.5 text-white"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 7.5L12 3l9 4.5-9 4.5L3 7.5Z" />
              <path d="M3 12l9 4.5 9-4.5" />
              <path d="M3 16.5L12 21l9-4.5" />
            </svg>
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-white sm:text-[15px]">
              Nusantara Cargo
            </span>
            <span className="hidden text-[11px] text-[#b7c7d9] sm:block">
              Platform Pencarian Rute &amp; Tarif Kargo Multi-Ekspedisi
            </span>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-2.5 py-1 font-mono text-[11px] text-[#d6e1ec]">
          <Database className="h-3.5 w-3.5 text-[#58c4b6]" />
          <span>{backendMode === 'api' ? 'Express API + MySQL' : 'Snapshot Lokal · 21 Tabel'}</span>
        </span>
      </header>

      {/* Main Two-Column Pos Nusantara Workspace */}
      <main className="grid flex-1 lg:grid-cols-[1.15fr_460px]">
        {/* Left: Daylight Nautical Cartography Canvas */}
        <section
          aria-label="Jaringan Koridor Kargo Nusantara"
          className="relative hidden flex-col justify-between overflow-hidden bg-[#dce8ee] p-8 lg:flex"
        >
          {/* SVG Nautical Chart & Archipelago Corridors */}
          <svg
            viewBox="0 0 900 520"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            {/* 5-degree Nautical Graticule */}
            <g stroke="#c7dae3" strokeWidth="1" opacity="0.75">
              <line x1="120" y1="0" x2="120" y2="520" />
              <line x1="250" y1="0" x2="250" y2="520" />
              <line x1="380" y1="0" x2="380" y2="520" />
              <line x1="510" y1="0" x2="510" y2="520" />
              <line x1="640" y1="0" x2="640" y2="520" />
              <line x1="770" y1="0" x2="770" y2="520" />
              <line x1="0" y1="90" x2="900" y2="90" />
              <line x1="0" y1="330" x2="900" y2="330" />
              <line x1="0" y1="440" x2="900" y2="440" />
            </g>
            {/* Equator 0 deg */}
            <line
              x1="0"
              y1="210"
              x2="900"
              y2="210"
              stroke="#a6c0ce"
              strokeWidth="1.2"
              strokeDasharray="6 5"
            />

            {/* Simplified Warm Parchment Archipelago Silhouettes */}
            <g fill="#f4f0e6" stroke="#b8ae9c" strokeWidth="1.3" strokeLinejoin="round">
              {/* Sumatra */}
              <path d="M95,120 L145,155 L185,220 L225,285 L210,305 L165,260 L125,190 L82,140 Z" />
              {/* Java */}
              <path d="M235,332 L320,342 L405,350 L412,366 L315,362 L232,348 Z" />
              {/* Kalimantan */}
              <path d="M350,155 L425,135 L470,175 L465,245 L405,270 L355,248 L342,195 Z" />
              {/* Sulawesi */}
              <path d="M515,175 L560,165 L578,195 L555,222 L575,262 L548,278 L525,242 L512,285 L495,270 L505,215 Z" />
              {/* Bali & Nusa Tenggara */}
              <path d="M430,360 L465,363 L525,368 L575,375 L565,388 L505,380 L432,372 Z" />
              {/* Maluku */}
              <path d="M625,195 L645,188 L652,225 L635,250 L618,238 Z" />
              {/* Papua */}
              <path d="M690,220 L765,215 L845,250 L835,295 L770,290 L710,262 Z" />
            </g>

            {/* Sea & Air Freight Corridors */}
            <g fill="none" strokeLinecap="round">
              {/* IDJKT -> MES (Sea/Multimodal) */}
              <path
                d="M255,334 Q180,250 132,165"
                stroke="#0e7490"
                strokeWidth="2.2"
                strokeDasharray="5 4"
                opacity="0.72"
              />
              {/* IDJKT -> BPN (Sea) */}
              <path
                d="M255,334 Q360,290 455,235"
                stroke="#0e7490"
                strokeWidth="2.2"
                strokeDasharray="5 4"
                opacity="0.72"
              />
              {/* IDJKT -> UPG (Active Terracotta/Teal Highlight) */}
              <path
                d="M255,334 Q395,265 512,272"
                stroke="#c44d29"
                strokeWidth="3"
              />
              {/* IDSUB -> DJJ (Air Parabolic Arc) */}
              <path
                d="M368,352 Q595,180 805,248"
                stroke="#925c08"
                strokeWidth="2"
                strokeDasharray="4 4"
                opacity="0.82"
              />
            </g>

            {/* Hub Markers */}
            <g>
              {/* Origin Hubs */}
              <circle cx="255" cy="334" r="7" fill="#c44d29" stroke="#ffffff" strokeWidth="2.5" />
              <circle cx="272" cy="346" r="5.5" fill="#183153" stroke="#ffffff" strokeWidth="2" />
              <circle cx="368" cy="352" r="6" fill="#183153" stroke="#ffffff" strokeWidth="2" />
              <circle cx="364" cy="364" r="5" fill="#183153" stroke="#ffffff" strokeWidth="2" />
              {/* Destination Hubs */}
              <circle cx="132" cy="165" r="5" fill="#0e7490" stroke="#ffffff" strokeWidth="2" />
              <circle cx="455" cy="235" r="5" fill="#0e7490" stroke="#ffffff" strokeWidth="2" />
              <circle cx="512" cy="272" r="6" fill="#c44d29" stroke="#ffffff" strokeWidth="2" />
              <circle cx="805" cy="248" r="5.5" fill="#9e670b" stroke="#ffffff" strokeWidth="2" />
            </g>
          </svg>

          {/* Top Floating Chart Legend & Active Corridor Stamp */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="max-w-md rounded-xl border border-[#dcd5c7] bg-white/95 p-4 shadow-[0_12px_32px_rgba(24,49,83,0.12)]">
              <div className="flex items-center gap-2">
                <span className="rounded border border-[#183153] bg-[#f8f6f1] px-2 py-0.5 font-mono text-xs font-bold text-[#183153] tabular-nums">
                  <span className="text-[#b34220]">IDJKT</span>
                  <span className="text-[#4e5d6c]"> → </span>
                  UPG
                </span>
                <span className="rounded bg-[#ecf7fa] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0e7490]">
                  Laut / Multimodal / Udara
                </span>
              </div>
              <h1 className="mt-2.5 text-lg font-bold tracking-tight text-[#183153]">
                Peta Rute &amp; Perbandingan Tarif Kargo Domestik
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#4e5d6c]">
                Bandingkan estimasi tarif <em>door-to-door</em> dari 4 hub utama ke 235+ kota
                tujuan di Indonesia, hitung berat volumetrik, dan simulasikan muatan kontainer atau
                Air ULD secara 3D.
              </p>
            </div>

            <div className="rounded-lg border border-[#dcd5c7] bg-white/95 px-3 py-2 font-mono text-[11px] font-semibold text-[#183153] shadow-xs">
              0° KHATULISTIWA · POS NUSANTARA
            </div>
          </div>

          {/* Bottom Flat Telemetry Ledger (1px internal dividers, zero nested cards) */}
          <div className="relative z-10 grid grid-cols-4 divide-x divide-[#ebe6da] rounded-xl border border-[#dcd5c7] bg-white/95 shadow-[0_8px_24px_rgba(24,49,83,0.1)]">
            <div className="px-4 py-3">
              <div className="text-[11px] font-semibold text-[#505e6c]">Origin Hubs</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#183153] tabular-nums">
                4 Hub
              </div>
              <div className="text-[11px] text-[#4e5d6c]">JKT · BDO · SUB · MLG</div>
            </div>
            <div className="px-4 py-3">
              <div className="text-[11px] font-semibold text-[#505e6c]">Cakupan Tujuan</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#183153] tabular-nums">
                235+ Kota
              </div>
              <div className="text-[11px] text-[#4e5d6c]">251 catatan tarif</div>
            </div>
            <div className="px-4 py-3">
              <div className="text-[11px] font-semibold text-[#505e6c]">Multi-Ekspedisi</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#183153] tabular-nums">
                5 Carrier
              </div>
              <div className="text-[11px] text-[#4e5d6c]">6 moda transportasi</div>
            </div>
            <div className="px-4 py-3">
              <div className="text-[11px] font-semibold text-[#505e6c]">Basis Data Relasional</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#183153] tabular-nums">
                21 Tabel 3NF
              </div>
              <div className="text-[11px] text-[#4e5d6c]">100 gudang · 55 hub</div>
            </div>
          </div>
        </section>

        {/* Right: Operational Dispatch Login Panel */}
        <section className="flex flex-col justify-center bg-white px-6 py-8 sm:px-10 lg:border-l lg:border-[#dcd5c7]">
          <div className="mx-auto w-full max-w-sm">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#183153]">
                Masuk ke Nusantara Cargo
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4e5d6c]">
                Masukkan akun Anda atau pilih salah satu akses demo cepat di bawah untuk memulai.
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
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#4e5d6c]" />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      setFilledRole(null);
                    }}
                    placeholder="Masukkan username atau email"
                    className="w-full rounded-lg border border-[#dcd5c7] bg-[#faf9f6] py-2.5 pl-9 pr-3 text-sm text-[#182534] placeholder:text-[#505e6c] transition focus:border-[#183153] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-semibold text-[#183153]"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#4e5d6c]" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFilledRole(null);
                    }}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-lg border border-[#dcd5c7] bg-[#faf9f6] py-2.5 pl-9 pr-10 text-sm text-[#182534] placeholder:text-[#505e6c] transition focus:border-[#183153] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-2 top-1.5 flex h-7 w-7 items-center justify-center rounded-md text-[#505e6c] transition hover:bg-[#f1ede4] hover:text-[#182534]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#e6b3a5] bg-[#fdf1ed] px-3 py-2.5 text-xs font-medium text-[#b32d14]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#c44d29] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a93f1f] disabled:opacity-60"
              >
                <span>{submitting ? 'Memproses...' : 'Masuk'}</span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            {/* Quick-Fill Demo Accounts (No plaintext credentials shown) */}
            <div className="mt-6 border-t border-[#ebe6da] pt-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#183153]">Akses Demo Cepat</span>
                <span className="text-[11px] text-[#505e6c]">Klik untuk isi otomatis</span>
              </div>

              <div className="divide-y divide-[#ebe6da] overflow-hidden rounded-lg border border-[#dcd5c7] bg-[#faf9f6]">
                <button
                  type="button"
                  onClick={() => quickFill('user')}
                  className={`flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left transition ${
                    filledRole === 'user' ? 'bg-[#fef6f3]' : 'hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 shrink-0 text-[#0e7490]" />
                      <span className="text-xs font-bold text-[#183153]">
                        {DEMO_ACCOUNTS.user.label}
                      </span>
                      <span className="rounded bg-[#ecf7fa] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0e7490]">
                        role: user
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#4e5d6c]">
                      {DEMO_ACCOUNTS.user.description}
                    </p>
                  </div>
                  {filledRole === 'user' && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#edf8f2] px-1.5 py-0.5 text-[10px] font-semibold text-[#1f7a4c]">
                      <Check className="h-3 w-3" />
                      Terisi
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => quickFill('admin')}
                  className={`flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left transition ${
                    filledRole === 'admin' ? 'bg-[#fef6f3]' : 'hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#b34220]" />
                      <span className="text-xs font-bold text-[#183153]">
                        {DEMO_ACCOUNTS.admin.label}
                      </span>
                      <span className="rounded bg-[#fdf6e7] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#925c08]">
                        role: admin
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#4e5d6c]">
                      {DEMO_ACCOUNTS.admin.description}
                    </p>
                  </div>
                  {filledRole === 'admin' && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#edf8f2] px-1.5 py-0.5 text-[10px] font-semibold text-[#1f7a4c]">
                      <Check className="h-3 w-3" />
                      Terisi
                    </span>
                  )}
                </button>
              </div>

              <p className="mt-3 text-center text-[11px] text-[#505e6c]">
                Registrasi publik dinonaktifkan sementara.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
