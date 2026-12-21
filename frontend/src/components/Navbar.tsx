'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Box, Map, ShieldCheck, X } from 'lucide-react';

interface NavbarProps {
  visualizerHref?: string;
}

export default function Navbar({
  visualizerHref = '/cargo-visualizer',
}: NavbarProps) {
  const pathname = usePathname();
  const [adminInfoOpen, setAdminInfoOpen] = useState(false);

  const adminTriggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const closePopover = useCallback((restoreFocus: boolean) => {
    setAdminInfoOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        adminTriggerRef.current?.focus();
      });
    }
  }, []);

  useEffect(() => {
    if (!adminInfoOpen) return;

    requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePopover(true);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        adminTriggerRef.current &&
        !adminTriggerRef.current.contains(target)
      ) {
        closePopover(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [adminInfoOpen, closePopover]);

  const isMapActive = pathname === '/';
  const isVisualizerActive = pathname.startsWith('/cargo-visualizer');

  return (
    <header className="relative z-50 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200/90 bg-white/95 px-3 text-[#183153] backdrop-blur-md sm:px-6">
      {/* Brand mark */}
      <Link
        href="/"
        className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-md px-0.5 sm:gap-2.5"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#c44d29] shadow-xs">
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
        <span className="whitespace-nowrap text-sm font-bold tracking-tight text-[#183153] sm:text-[15px]">
          Nusantara Cargo
        </span>
      </Link>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Navigasi utama" className="flex h-full shrink-0 items-center gap-1 sm:gap-2">
        <Link
          href="/"
          className={`relative flex h-full min-h-[44px] items-center gap-1.5 whitespace-nowrap px-2.5 text-xs transition-colors sm:gap-2 sm:px-3.5 sm:text-sm ${
            isMapActive
              ? 'font-semibold text-[#183153]'
              : 'font-medium text-slate-600 hover:text-[#183153]'
          }`}
        >
          <Map className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Peta Rute</span>
          <span className="sm:hidden">Peta</span>
          {isMapActive && (
            <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-[#c44d29] sm:inset-x-2" />
          )}
        </Link>

        <Link
          href={visualizerHref}
          className={`relative flex h-full min-h-[44px] items-center gap-1.5 whitespace-nowrap px-2.5 text-xs transition-colors sm:gap-2 sm:px-3.5 sm:text-sm ${
            isVisualizerActive
              ? 'font-semibold text-[#183153]'
              : 'font-medium text-slate-600 hover:text-[#183153]'
          }`}
        >
          <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">3D Cargo Visualizer</span>
          <span className="sm:hidden">3D Cargo</span>
          {isVisualizerActive && (
            <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-[#c44d29] sm:inset-x-2" />
          )}
        </Link>
      </nav>

      {/* Right Operational Access */}
      <div className="flex shrink-0 items-center">
        <button
          ref={adminTriggerRef}
          type="button"
          onClick={() => setAdminInfoOpen((o) => !o)}
          className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition sm:min-h-[36px] sm:min-w-0 sm:px-3 ${
            adminInfoOpen
              ? 'border-[#183153] bg-[#183153] text-white'
              : 'border-slate-200 bg-slate-50 text-[#183153] hover:border-slate-300 hover:bg-slate-100'
          }`}
          aria-expanded={adminInfoOpen}
          aria-haspopup="dialog"
          aria-label="Akses Admin"
        >
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Admin</span>
        </button>
      </div>

      {/* Operational Readiness Popover */}
      {adminInfoOpen && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Informasi Akses Admin"
          className="absolute right-3 top-16 z-50 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border border-slate-200 bg-white/98 p-4 text-[#182534] shadow-[0_14px_34px_rgba(15,23,42,0.14)] backdrop-blur-md sm:right-6"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#183153]">Akses Operasional &amp; Admin</h2>
              <p className="mt-0.5 text-xs text-slate-600">Kontrol Akun Pengguna berbasis peran</p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => closePopover(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-[#182534]"
              aria-label="Tutup informasi akses admin"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            Pengelolaan data tarif, rute, ekspedisi, dan gudang dibatasi khusus untuk{' '}
            <strong className="font-semibold text-[#183153]">Akun Pengguna</strong> dengan peran{' '}
            <strong className="font-semibold text-[#183153]">Admin</strong>.
          </p>
          <div className="mt-3 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
            Saat ini Anda berada pada mode akses standar untuk mencari rute, membandingkan estimasi
            tarif, dan menyimulasikan muatan 3D. Hubungi administrator operasional untuk meminta
            kredensial pengelolaan data.
          </div>
        </div>
      )}
    </header>
  );
}
