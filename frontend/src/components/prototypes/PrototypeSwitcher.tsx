'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';

export interface PrototypeVariantOption {
  key: string;
  name: string;
}

interface PrototypeSwitcherProps {
  variants: PrototypeVariantOption[];
  current: string;
  stateSnapshot?: Record<string, unknown>;
}

export default function PrototypeSwitcher({
  variants,
  current,
  stateSnapshot,
}: PrototypeSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [showState, setShowState] = useState(false);

  const currentIndex = Math.max(
    0,
    variants.findIndex((v) => v.key === current),
  );
  const activeVariant = variants[currentIndex] ?? variants[0];

  const switchTo = useCallback(
    (nextKey: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('variant', nextKey);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const cycle = useCallback(
    (delta: number) => {
      if (variants.length === 0) return;
      const nextIdx = (currentIndex + delta + variants.length) % variants.length;
      switchTo(variants[nextIdx].key);
    },
    [currentIndex, switchTo, variants],
  );

  // Keyboard arrow navigation (← / →), skipping editable elements
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        cycle(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        cycle(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cycle]);

  // Gate out in production builds per UI prototype rules
  if (process.env.NODE_ENV === 'production') {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {/* Expandable live shared state drawer */}
      {showState && stateSnapshot && (
        <div className="w-[380px] max-w-[92vw] rounded-2xl border border-fuchsia-400/50 bg-neutral-950/95 p-3.5 text-neutral-100 shadow-2xl backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between border-b border-neutral-800 pb-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
              Prototype Shared State (In-Memory)
            </span>
            <button
              onClick={() => setShowState(false)}
              className="rounded p-0.5 text-neutral-400 hover:bg-neutral-800 hover:text-white"
              aria-label="Close state inspector"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <pre className="max-h-44 overflow-auto font-mono text-[11px] leading-relaxed text-emerald-300">
            {JSON.stringify(stateSnapshot, null, 2)}
          </pre>
        </div>
      )}

      {/* High-contrast floating bottom bar */}
      <div
        role="region"
        aria-label="UI Prototype Variant Switcher"
        className="flex items-center gap-1.5 rounded-full border-2 border-fuchsia-500/80 bg-neutral-950/95 px-2 py-1.5 text-white shadow-[0_12px_36px_rgba(0,0,0,0.55)] backdrop-blur-xl"
      >
        <button
          type="button"
          onClick={() => cycle(-1)}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-800 text-neutral-200 transition hover:bg-fuchsia-500 hover:text-white"
          title="Previous variant (←)"
          aria-label="Previous variant"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 px-2.5">
          <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
            PROTOTYPE
          </span>
          <span className="whitespace-nowrap text-xs font-semibold text-white">
            {activeVariant.key} ({activeVariant.name})
          </span>
          <div className="hidden items-center gap-1 sm:flex">
            {variants.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => switchTo(v.key)}
                className={`h-2 rounded-full transition-all ${
                  v.key === activeVariant.key
                    ? 'w-5 bg-fuchsia-400'
                    : 'w-2 bg-neutral-600 hover:bg-neutral-400'
                }`}
                title={`${v.key} (${v.name})`}
                aria-label={`Switch to variant ${v.key}`}
              />
            ))}
          </div>
        </div>

        {stateSnapshot && (
          <button
            type="button"
            onClick={() => setShowState((s) => !s)}
            className={`flex h-8 items-center gap-1 rounded-full px-2.5 font-mono text-[10px] font-bold transition ${
              showState
                ? 'bg-fuchsia-500 text-white'
                : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white'
            }`}
            title="Inspect shared prototype state"
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span className="hidden sm:inline">STATE</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => cycle(1)}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-800 text-neutral-200 transition hover:bg-fuchsia-500 hover:text-white"
          title="Next variant (→)"
          aria-label="Next variant"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
