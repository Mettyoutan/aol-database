'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Box, Database, Map } from 'lucide-react';
import { useBackendStatus } from '@/lib/backendStatus';

interface NavbarProps {
  visualizerHref?: string;
  routeBackHref?: string;
}

export default function Navbar({
  visualizerHref = '/cargo-visualizer',
  routeBackHref = '/',
}: NavbarProps) {
  const pathname = usePathname();
  const backendMode = useBackendStatus();

  const isMapActive = pathname === '/';
  const isVisualizerActive = pathname.startsWith('/cargo-visualizer');
  const isSchemaActive = pathname.startsWith('/admin/schema');

  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#10233c] bg-[#183153] px-3 text-white sm:px-6">
      {/* Brand mark */}
      <Link
        href="/"
        className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:gap-2.5"
      >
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

      {/* Primary Workspace Navigation — Open Access */}
      <nav aria-label="Navigasi utama" className="flex h-full shrink-0 items-center gap-0.5 sm:gap-2">
        <Link
          href={isVisualizerActive ? routeBackHref : '/'}
          className={`relative flex h-full items-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-medium transition-colors sm:gap-2 sm:px-4 sm:text-sm ${
            isMapActive ? 'text-white' : 'text-[#b7c7d9] hover:text-white'
          }`}
        >
          <Map className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Peta Rute</span>
          <span className="sm:hidden">Peta</span>
          {isMapActive && (
            <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-[#c44d29] sm:inset-x-2" />
          )}
        </Link>

        <Link
          href={visualizerHref}
          className={`relative flex h-full items-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-medium transition-colors sm:gap-2 sm:px-4 sm:text-sm ${
            isVisualizerActive ? 'text-white' : 'text-[#b7c7d9] hover:text-white'
          }`}
        >
          <Box className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="hidden sm:inline">3D Cargo Visualizer</span>
          <span className="sm:hidden">3D Cargo</span>
          {isVisualizerActive && (
            <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-[#c44d29] sm:inset-x-2" />
          )}
        </Link>

        <Link
          href="/admin/schema"
          className={`relative flex h-full items-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-medium transition-colors sm:gap-2 sm:px-4 sm:text-sm ${
            isSchemaActive ? 'text-white' : 'text-[#b7c7d9] hover:text-white'
          }`}
        >
          <Database className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Schema Database</span>
          <span className="sm:hidden">Schema</span>
          {isSchemaActive && (
            <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-[#c44d29] sm:inset-x-2" />
          )}
        </Link>
      </nav>

      {/* Right Operational Context */}
      <div className="flex shrink-0 items-center">
        <span
          className="hidden items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-[#d6e1ec] lg:inline-flex"
          title="Status koneksi dataset"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              backendMode === 'api' ? 'bg-[#58c4b6]' : 'bg-[#d6e1ec]/70'
            }`}
            aria-hidden="true"
          />
          <span>{backendMode === 'api' ? 'MySQL Live · 21 Tabel' : 'Snapshot Lokal · 21 Tabel'}</span>
        </span>
      </div>
    </header>
  );
}
