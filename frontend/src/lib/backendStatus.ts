'use client';

import { useEffect, useState } from 'react';

export type BackendMode = 'api' | 'offline';

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.trim() ?? '';

let cachedMode: BackendMode | null = null;
let inflightProbe: Promise<BackendMode> | null = null;

function probeBackendHealth(): Promise<BackendMode> {
  if (cachedMode !== null) return Promise.resolve(cachedMode);
  if (inflightProbe) return inflightProbe;

  inflightProbe = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1400);
    try {
      const res = await fetch(`${API_BASE}/api/health`, { signal: ctrl.signal });
      clearTimeout(timer);
      cachedMode = res.ok ? 'api' : 'offline';
    } catch {
      clearTimeout(timer);
      cachedMode = 'offline';
    } finally {
      inflightProbe = null;
    }
    return cachedMode;
  })();

  return inflightProbe;
}

export function useBackendStatus(): BackendMode {
  const [mode, setMode] = useState<BackendMode>(() => cachedMode ?? 'offline');

  useEffect(() => {
    let active = true;
    probeBackendHealth().then((resolved) => {
      if (active) setMode(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  return mode;
}
