import { NextRequest, NextResponse } from "next/server";
import { workerFetch } from "@/lib/agent-client";
import { projectIdSchema } from "@/lib/security";

export async function GET(req: NextRequest) {
  const projectId = req.nextUrl.searchParams.get("projectId") ?? "";
  if (!projectIdSchema.safeParse(projectId).success) {
    return NextResponse.json({ error: "Invalid projectId." }, { status: 400 });
  }

  const res = await workerFetch(`/export/${encodeURIComponent(projectId)}`);
  if (!res.ok || !res.body) {
    return NextResponse.json({ error: "Export failed." }, { status: res.status });
  }

  return new Response(res.body, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${projectId}.zip"`,
    },
  });
}
