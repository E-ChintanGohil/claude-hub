import { NextRequest, NextResponse } from "next/server";
import { memoryEvents } from "@/lib/event-emitter";

// POST /api/broadcast — allows external processes (MCP server) to emit SSE events
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { type, project, data } = body;

    if (!type) {
      return NextResponse.json({ error: "type required" }, { status: 400 });
    }

    memoryEvents.emit({
      type,
      project: project || "",
      data: data || {},
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
