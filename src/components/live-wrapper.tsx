"use client";

import { useMemoryStream } from "@/lib/use-memory-stream";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";

/**
 * Wraps a server-rendered page and auto-refreshes when memory events arrive.
 * Uses SSE to listen for events, then triggers Next.js router.refresh() to re-fetch server data.
 */
export function LiveWrapper({
  children,
  project,
}: {
  children: React.ReactNode;
  project?: string;
}) {
  const router = useRouter();
  const lastRefreshRef = useRef(Date.now());

  const handleEvent = useCallback(
    (event: { type: string; project?: string }) => {
      // Skip if this event is for a different project
      if (project && event.project && event.project !== project) return;

      // Throttle refreshes to max once per 2 seconds
      const now = Date.now();
      if (now - lastRefreshRef.current < 2000) return;
      lastRefreshRef.current = now;

      router.refresh();
    },
    [router, project]
  );

  const { connected } = useMemoryStream(handleEvent);

  return (
    <div className="relative">
      {/* Connection indicator */}
      <div className="fixed bottom-3 right-3 z-50">
        <div
          className={`w-2 h-2 rounded-full ${
            connected ? "bg-emerald-500" : "bg-red-500"
          }`}
          title={connected ? "Live: connected" : "Live: disconnected"}
        />
      </div>
      {children}
    </div>
  );
}
