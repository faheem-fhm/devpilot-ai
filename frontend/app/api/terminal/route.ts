import { NextRequest, NextResponse } from "next/server";
import { workerFetch } from "@/lib/agent-client";
import { checkRateLimit, sandboxExecSchema } from "@/lib/security";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`terminal:${ip}`, 40, 60_000)) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = sandboxExecSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid command." }, { status: 400 });
  }

  const res = await workerFetch("/sandbox/exec", {
    method: "POST",
    body: JSON.stringify({
      project_id: parsed.data.projectId,
      command: parsed.data.command,
      timeout_seconds: 30,
      stdin_data: parsed.data.stdinData,
    }),
  });
  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}
