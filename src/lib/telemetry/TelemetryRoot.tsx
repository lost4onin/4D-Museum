'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { startTelemetry, type Telemetry } from './index';

/**
 * Mount once in the root layout, inside a Suspense boundary (it reads the pathname):
 * `<Suspense fallback={null}><TelemetryRoot /></Suspense>`. Renders nothing.
 */
export function TelemetryRoot() {
  const pathname = usePathname();
  const telemetry = useRef<Telemetry | null>(null);

  useEffect(() => {
    const t = startTelemetry();
    telemetry.current = t;
    return () => {
      t.stop();
      telemetry.current = null;
    };
  }, []);

  useEffect(() => {
    if (pathname) telemetry.current?.track({ type: 'page.viewed', at: Date.now(), path: pathname });
  }, [pathname]);

  return null;
}
