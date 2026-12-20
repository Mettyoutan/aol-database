'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Box, Database, Map, ShieldCheck, X } from 'lucide-react';

interface NavbarProps {
  visualizerHref?: string;
}

export default function Navbar({
  visualizerHref = '/cargo-visualizer',
}: NavbarProps) {
  const pathname = usePathname();
  const [adminInfoOpen, setAdminInfoOpen] = useState(false);

  useEffect(() => {
    if (!adminInfoOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAdminInfoOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [adminInfoOpen]);

  const isMapActive = pathname === '/';
  const isVisualizerActive = pathname.startsWith('/cargo-visualizer');

  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#10233c] bg-[#183153] px-3 text-white sm:px-6">
      {/* Brand mark */}
      <Link href="/" className="flex shrink-0 items-center gap-2 focus-visible:rounded-md sm:gap-2.5">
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
          <span className="block whitespace-nowrap text-sm font-bold tracking-tight text-white sm:text-[15px]">
            Nusantara Cargo
          </span>
          <span className="hidden whitespace-nowrap text-[11px] text-[#9fb3c8] md:block">
            Pencarian Rute &amp; Simulasi Muatan Domestik
          </span>
        </div>
      </Link>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Navigasi utama" className="flex h-full shrink-0 items-center gap-0.5 sm:gap-2">
        <Link
          href="/"
          className={`relative flex h-full items-center gap-1.5 whitespace-nowrap px-2 text-xs font-medium transition-colors sm:gap-2 sm:px-4 sm:text-sm ${
            isMapActive ? 'text-white' : 'text-[#b7c7d9] hover:text-white'
          }`}
        >
          <Map className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>Peta</span>
          <span className="hidden sm:inline">Rute</span>
          {isMapActive && (
            <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-[#c44d29] sm:inset-x-2" />
          )}
        </Link>

        <Link
          href={visualizerHref}
          className={`relative flex h-full items-center gap-1.5 whitespace-nowrap px-2 text-xs font-medium transition-colors sm:gap-2 sm:px-4 sm:text-sm ${
            isVisualizerActive ? 'text-white' : 'text-[#b7c7d9] hover:text-white'
          }`}
        >
          <Box className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span className="hidden sm:inline">3D Cargo Visualizer</span>
          <span className="sm:hidden">3D Cargo</span>
          {isVisualizerActive && (
            <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-[#c44d29] sm:inset-x-2" />
          )}
        </Link>
      </nav>

      {/* Right Operational Context & Admin Access */}
      <div className="flex shrink-0 items-center gap-2">
        <span
          className="hidden items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-2.5 py-1 font-mono text-[11px] text-[#d6e1ec] md:inline-flex"
          title="Menggunakan snapshot dataset 21 tabel 3NF lokal"
        >
          <Database className="h-3.5 w-3.5 text-[#58c4b6]" />
          <span>21 Tabel 3NF</span>
        </span>

        <button
          type="button"
          onClick={() => setAdminInfoOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-2 py-1.5 text-xs font-medium text-white transition hover:bg-white/18 sm:px-2.5"
          aria-expanded={adminInfoOpen}
          aria-label="Panel Admin"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#f4b084]" />
          <span className="hidden sm:inline">Admin</span>
        </button>
      </div>

      {/* Non-blocking Admin Readiness Popover */}
      {adminInfoOpen && (
        <div
          role="dialog"
          aria-label="Informasi Akses Admin"
          className="absolute right-4 top-16 z-50 w-80 rounded-xl border border-[#dcd5c7] bg-white p-4 text-[#182534] shadow-[0_14px_34px_rgba(24,49,83,0.18)]"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-bold text-[#183153]">Panel Admin &amp; Autentikasi</h2>
            <button
              type="button"
              onClick={() => setAdminInfoOpen(false)}
              className="rounded p-1 text-[#505e6c] hover:bg-[#f1ede4] hover:text-[#182534]"
              aria-label="Tutup dialog admin"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4e5d6c]">
            Endpoint REST autentikasi (<code className="font-mono text-[#183153]">/api/auth</code>)
            dan CRUD admin untuk <code className="font-mono">shipment_records</code>,{' '}
            <code className="font-mono">routes</code>, <code className="font-mono">carriers</code>,
            serta <code className="font-mono">warehouses</code> sudah tersedia di backend Express.
          </p>
          <p className="mt-2 rounded-lg bg-[#f8f6f1] px-2.5 py-2 text-[11px] text-[#4e5d6c]">
            Tahap antarmuka saat ini berfokus pada <strong>Peta Rute Interaktif</strong> dan{' '}
            <strong>3D Cargo Visualizer</strong>; halaman Login &amp; CRUD Admin siap dihubungkan
            pada iterasi berikutnya.
          </p>
        </div>
      )}
    </header>
  );
}
