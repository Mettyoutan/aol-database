'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/authContext';

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();

  const isLoginRoute = pathname === '/login';
  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    if (loading) return;
    if (!user && !isLoginRoute) {
      router.replace('/login');
    } else if (user && isLoginRoute) {
      router.replace('/');
    }
  }, [loading, user, isLoginRoute, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f6f1] text-sm font-medium text-[#183153]">
        Memeriksa sesi autentikasi Nusantara Cargo...
      </div>
    );
  }

  if (!user && !isLoginRoute) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f6f1] text-sm font-medium text-[#183153]">
        Mengalihkan ke halaman login...
      </div>
    );
  }

  if (user && isLoginRoute) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f6f1] text-sm font-medium text-[#183153]">
        Membuka dashboard Nusantara Cargo...
      </div>
    );
  }

  if (isAdminRoute && user?.role !== 'admin') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8f6f1] px-4 text-center">
        <div className="w-full max-w-md rounded-2xl border border-[#dcd5c7] bg-white p-6 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fef2f2] text-[#b91c1c]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-lg font-bold text-[#183153]">403 — Akses Ditolak</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4e5d6c]">
            Halaman <strong>Admin Database Schema Viewer</strong> hanya dapat diakses oleh akun
            dengan peran <code className="font-mono font-semibold text-[#183153]">admin</code>.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#183153] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#c44d29]"
          >
            Kembali ke Peta Rute
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
