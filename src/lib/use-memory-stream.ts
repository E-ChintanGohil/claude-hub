"use client";

import { useEffect, useCallback, useRef, useState } from "react";

type MemoryEventType =
  | "new_observation"
  | "new_session"
  | "new_prompt"
  | "new_summary"
  | "session_ended"
  | "task_updated"
  | "connected"
  | "heartbeat";

type MemoryEvent = {
  type: MemoryEventType;
  project?: string;
  data?: Record<string, unknown>;
  timestamp?: string;
};

type EventHandler = (event: MemoryEvent) => void;

export function useMemoryStream(onEvent?: EventHandler) {
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<MemoryEvent | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource("/api/memory/stream");
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnected(true);
    };

    es.onmessage = (e) => {
      try {
        const event: MemoryEvent = JSON.parse(e.data);
        if (event.type === "heartbeat") return;

        setLastEvent(event);
        if (event.type === "connected") {
          setConnected(true);
          return;
        }
        onEvent?.(event);
      } catch {
        // Ignore parse errors
      }
    };

    es.onerror = () => {
      setConnected(false);
      es.close();
      // Reconnect after 3 seconds
      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, 3000);
    };
  }, [onEvent]);

  useEffect(() => {
    connect();

    return () => {
      eventSourceRef.current?.close();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  return { connected, lastEvent };
}
