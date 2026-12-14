"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { ANALYTICS_ENABLED, GOATCOUNTER_ENDPOINT, GOATCOUNTER_SCRIPT } from "@/lib/analytics";

declare global {
  interface Window {
    goatcounter?: { count?: (vars?: { path?: string }) => void };
  }
}

/** Counts one page view per route, including client-side navigations. */
export default function Analytics() {
  const pathname = usePathname();
  const lastCounted = useRef<string | null>(null);

  const count = useCallback(() => {
    const path = window.location.pathname;
    if (lastCounted.current === path || !window.goatcounter?.count) return;
    lastCounted.current = path;
    window.goatcounter.count({ path });
  }, []);

  useEffect(() => {
    count();
  }, [pathname, count]);

  if (!ANALYTICS_ENABLED) return null;
  return (
    <Script
      src={GOATCOUNTER_SCRIPT}
      strategy="afterInteractive"
      data-goatcounter={GOATCOUNTER_ENDPOINT}
      data-goatcounter-settings='{"no_onload": true}'
      onLoad={count}
    />
  );
}
