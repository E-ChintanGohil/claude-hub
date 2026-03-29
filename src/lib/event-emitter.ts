// In-memory event broadcaster for SSE
// Memory API POST handlers emit events here, SSE endpoint streams them to browsers

type Listener = (event: MemoryEvent) => void;

export type MemoryEvent = {
  type: "new_observation" | "new_session" | "new_prompt" | "new_summary" | "session_ended" | "task_updated";
  project: string;
  data: Record<string, unknown>;
  timestamp: string;
};

class MemoryEventEmitter {
  private listeners: Set<Listener> = new Set();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: MemoryEvent) {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Don't let one bad listener break others
      }
    }
  }

  get connectionCount() {
    return this.listeners.size;
  }
}

// Singleton — shared across all API routes in the same process
export const memoryEvents = new MemoryEventEmitter();
