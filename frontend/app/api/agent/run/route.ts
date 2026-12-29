import { NextRequest, NextResponse } from "next/server";
import { workerFetch } from "@/lib/agent-client";
import { checkRateLimit, runTaskSchema } from "@/lib/security";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`agent-run:${ip}`, 30, 60_000)) {
    return NextResponse.json({ error: "Rate limit exceeded. Try again shortly." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = runTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation failed." }, { status: 400 });
  }

  const { projectId, prompt, provider, model, autoApprove } = parsed.data;

  const startRes = await workerFetch("/tasks/run", {
    method: "POST",
    body: JSON.stringify({
      project_id: projectId,
      prompt,
      provider,
      model,
      auto_approve: autoApprove,
    }),
  });

  if (!startRes.ok) {
    const errText = await startRes.text();
    return NextResponse.json({ error: errText || "Failed to start agent task." }, { status: startRes.status });
  }

  const { task_id } = (await startRes.json()) as { task_id: string };
  const streamRes = await workerFetch(`/tasks/${encodeURIComponent(task_id)}/stream`);

  if (!streamRes.ok || !streamRes.body) {
    return NextResponse.json({ error: "Failed to open agent event stream." }, { status: 502 });
  }

  return new Response(streamRes.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-DevPilot-Task-Id": task_id,
    },
  });
}
