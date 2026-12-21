'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check, ShieldCheck, X } from 'lucide-react';

interface NavbarProps {
  routeBackHref?: string;
}

export default function Navbar({ routeBackHref = '/' }: NavbarProps) {
  const pathname = usePathname();
  const [adminInfoOpen, setAdminInfoOpen] = useState(false);

  const adminTriggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const closePopover = useCallback(() => {
    setAdminInfoOpen(false);
    requestAnimationFrame(() => {
      adminTriggerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!adminInfoOpen) return;

    requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePopover();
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
        closePopover();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [adminInfoOpen, closePopover]);

  const isStageTwo = pathname.startsWith('/cargo-visualizer');

  return (
    <header className="relative z-50 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-3 text-[#183153] backdrop-blur-md sm:px-6">
      {/* Brand mark */}
      <Link
        href="/"
        className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-md px-0.5 sm:gap-2.5"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#c44d29] shadow-xs sm:h-8 sm:w-8">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 text-white"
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
        <span className="whitespace-nowrap text-[14px] font-bold tracking-tight text-[#183153] sm:text-[15px]">
          Nusantara Cargo
        </span>
      </Link>

      {/* Quiet 2-Step Flow Progress (Step 2 is non-clickable from Step 1 to enforce linear flow) */}
      <nav aria-label="Tahapan pengiriman" className="flex items-center gap-1.5 sm:gap-3">
        {isStageTwo ? (
          <Link
            href={routeBackHref}
            aria-label="Kembali ke Pilih Rute"
            className="group inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-1 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#183153] sm:px-2"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#edf8f2] text-[#1f7a4c]">
              <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
            </span>
            <span className="hidden sm:inline">Pilih Rute</span>
            <span className="hidden min-[420px]:inline sm:hidden">Rute</span>
          </Link>
        ) : (
          <span
            aria-current="step"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#183153]"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#183153] font-mono text-[11px] font-bold text-white">
              1
            </span>
            <span className="hidden sm:inline">Pilih Rute</span>
            <span className="hidden min-[420px]:inline sm:hidden">Rute</span>
          </span>
        )}

        <span className="h-px w-3 bg-slate-200 sm:w-8" aria-hidden="true" />

        <span
          aria-current={isStageTwo ? 'step' : undefined}
          className={`inline-flex items-center gap-1.5 text-xs ${
            isStageTwo ? 'font-semibold text-[#183153]' : 'font-medium text-slate-400'
          }`}
        >
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
              isStageTwo
                ? 'bg-[#c44d29] text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-400'
            }`}
          >
            2
          </span>
          <span className="hidden sm:inline">Muatan &amp; Harga</span>
          <span className="hidden min-[420px]:inline sm:hidden">Muatan</span>
        </span>
      </nav>

      {/* Right Operational / Admin Access */}
      <div className="flex shrink-0 items-center">
        <button
          ref={adminTriggerRef}
          type="button"
          onClick={() => setAdminInfoOpen((o) => !o)}
          className={`inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition sm:h-9 sm:w-auto sm:px-3 ${
            adminInfoOpen
              ? 'border-[#183153] bg-[#183153] text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-[#183153]'
          }`}
          aria-expanded={adminInfoOpen}
          aria-haspopup="dialog"
          aria-label="Akses Admin"
        >
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Admin</span>
        </button>
      </div>

      {/* Concise Admin Readiness Popover */}
      {adminInfoOpen && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Informasi Akses Admin"
          className="absolute right-3 top-16 z-50 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border border-slate-200 bg-white/98 p-4 text-[#182534] shadow-[0_14px_34px_rgba(15,23,42,0.12)] backdrop-blur-md sm:right-6"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-bold text-[#183153]">Akses Admin</h2>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={closePopover}
              className="flex h-8 w-8 -mr-1.5 -mt-1.5 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-[#182534]"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Pengelolaan tarif, referensi infrastruktur, dan skema database tersedia khusus untuk
            akun administrator.
          </p>
        </div>
      )}
    </header>
  );
}
