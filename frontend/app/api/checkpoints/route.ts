import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { workerFetch } from "@/lib/agent-client";
import { projectIdSchema } from "@/lib/security";

export async function GET(req: NextRequest) {
  const projectId = req.nextUrl.searchParams.get("projectId") ?? "";
  if (!projectIdSchema.safeParse(projectId).success) {
    return NextResponse.json({ error: "Invalid projectId." }, { status: 400 });
  }
  const res = await workerFetch(`/git/status?project_id=${encodeURIComponent(projectId)}`);
  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}

const restoreSchema = z.object({
  projectId: projectIdSchema,
  commitHash: z.string().regex(/^[a-fA-F0-9]{7,40}$/),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = restoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checkpoint restore request." }, { status: 400 });
  }
  const res = await workerFetch("/git/restore", {
    method: "POST",
    body: JSON.stringify({
      project_id: parsed.data.projectId,
      commit_hash: parsed.data.commitHash,
    }),
  });
  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}
