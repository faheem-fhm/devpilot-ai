import { NextResponse } from "next/server";
import { workerFetch } from "@/lib/agent-client";

export async function GET() {
  try {
    const res = await workerFetch("/health");
    if (!res.ok) {
      return NextResponse.json({ ok: false, worker: "unreachable", status: res.status }, { status: 502 });
    }
    const data = await res.json();
    return NextResponse.json({ ok: true, worker: data });
  } catch {
    return NextResponse.json({ ok: false, worker: "offline" }, { status: 503 });
  }
}
