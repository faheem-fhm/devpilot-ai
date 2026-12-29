import { NextRequest, NextResponse } from "next/server";
import { workerFetch } from "@/lib/agent-client";
import { fileWriteSchema, projectIdSchema } from "@/lib/security";

export async function GET(req: NextRequest) {
  const projectId = req.nextUrl.searchParams.get("projectId") ?? "";
  const path = req.nextUrl.searchParams.get("path");

  const pidCheck = projectIdSchema.safeParse(projectId);
  if (!pidCheck.success) {
    return NextResponse.json({ error: "Invalid projectId." }, { status: 400 });
  }

  if (path) {
    const res = await workerFetch(
      `/files/read?project_id=${encodeURIComponent(projectId)}&path=${encodeURIComponent(path)}`
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  }

  const res = await workerFetch(`/files/tree?project_id=${encodeURIComponent(projectId)}`);
  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = fileWriteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payload." }, { status: 400 });
  }

  const res = await workerFetch("/files/write", {
    method: "PUT",
    body: JSON.stringify({
      project_id: parsed.data.projectId,
      path: parsed.data.path,
      content: parsed.data.content,
    }),
  });
  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}
