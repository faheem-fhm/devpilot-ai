import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { workerFetch } from "@/lib/agent-client";

const approveSchema = z.object({
  taskId: z.string().min(4).max(64),
  approved: z.boolean(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid approval payload." }, { status: 400 });
  }

  const res = await workerFetch(`/tasks/${encodeURIComponent(parsed.data.taskId)}/approve`, {
    method: "POST",
    body: JSON.stringify({ approved: parsed.data.approved }),
  });

  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}
