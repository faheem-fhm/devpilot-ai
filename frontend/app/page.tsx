"use client";

import { ArrowRight, CheckCircle2, Cpu, GitBranch, Lock, Shield, Terminal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function HomePage() {
  const [workerOnline, setWorkerOnline] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => setWorkerOnline(r.ok))
      .catch(() => setWorkerOnline(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#07131f] text-[#e1ecf5]">
      {/* Header */}
      <header className="border-b border-[#1e3a52] bg-[#10212f]/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#22c3e6] text-[#111111]">
              <Terminal className="h-4 w-4" />
            </div>
            <span className="font-mono text-base font-bold tracking-tight">DevPilot AI</span>
          </div>

          <div className="flex items-center gap-4">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs ${
                workerOnline === true
                  ? "border-[#3ddc97]/40 bg-[#3ddc97]/10 text-[#3ddc97]"
                  : workerOnline === false
                    ? "border-[#ffb020]/40 bg-[#ffb020]/10 text-[#ffb020]"
                    : "border-[#1e3a52] bg-[#162b3d] text-[#8ba5bc]"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  workerOnline === true
                    ? "bg-[#3ddc97]"
                    : workerOnline === false
                      ? "bg-[#ffb020]"
                      : "bg-[#8ba5bc]"
                }`}
              />
              {workerOnline === true
                ? "Agent Worker Online"
                : workerOnline === false
                  ? "Worker Offline (Start FastAPI)"
                  : "Checking Worker..."}
            </span>

            <Link
              href="/dashboard"
              className="rounded-md bg-[#22c3e6] px-4 py-2 font-mono text-xs font-semibold text-[#111111] transition hover:bg-[#3dd0f0]"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-md border border-[#1e3a52] bg-[#10212f] px-3 py-1 font-mono text-xs text-[#22c3e6]">
            <Shield className="h-3.5 w-3.5" />
            Isolated Sandbox · Bounded Agent Loop · Real-Time SSE
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-[#e1ecf5] sm:text-5xl">
            Autonomous coding agent with human-in-the-loop control.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-[#8ba5bc]">
            DevPilot AI turns natural-language engineering requests into structured implementation plans,
            edits workspace files with inspectable diffs, runs tests inside an isolated execution sandbox,
            and repairs failures within bounded retries.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href="/workspace/demo-student-api"
              className="inline-flex items-center gap-2 rounded-md bg-[#22c3e6] px-5 py-3 font-mono text-sm font-semibold text-[#111111] transition hover:bg-[#3dd0f0]"
            >
              Launch Live IDE Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-md border border-[#2b4f6e] bg-[#10212f] px-5 py-3 font-mono text-sm text-[#e1ecf5] transition hover:border-[#22c3e6]"
            >
              Manage Projects
            </Link>
          </div>
        </div>

        {/* Architecture Pillars */}
        <section className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Cpu,
              title: "Planner → Coder → Debugger",
              desc: "Structured JSON plans, an explicit Approval Gate for consequential actions, and bounded repair loops.",
            },
            {
              icon: Lock,
              title: "Hardened Tool & Sandbox Layer",
              desc: "Path-traversal blocking, protected .env guards, allowlisted commands, stripped secrets, and strict timeouts.",
            },
            {
              icon: GitBranch,
              title: "Diffs, Checkpoints & ZIP Export",
              desc: "Monaco side-by-side Diff View, automatic pre/post Git checkpoints for instant rollback, and one-click ZIP export.",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-lg border border-[#1e3a52] bg-[#10212f] p-5">
              <item.icon className="h-5 w-5 text-[#22c3e6]" />
              <h2 className="mt-3 text-base font-semibold text-[#e1ecf5]">{item.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#8ba5bc]">{item.desc}</p>
            </div>
          ))}
        </section>

        {/* MVP Checklist */}
        <section className="mt-12 rounded-lg border border-[#1e3a52] bg-[#10212f] p-6">
          <h2 className="font-mono text-xs font-semibold tracking-wider text-[#22c3e6]">
            END-TO-END SECURITY &amp; WORKFLOW GUARANTEES
          </h2>
          <div className="mt-4 grid gap-3 text-sm text-[#8ba5bc] sm:grid-cols-2">
            {[
              "Server-side secret isolation (AGENT_WORKER_SECRET & LLM keys never reach browser)",
              "Real-time SSE streaming from FastAPI orchestrator to Next.js IDE",
              "Monaco Editor with syntax highlighting & side-by-side Diff View",
              "Supabase PostgreSQL + Row Level Security schema included",
            ].map((text) => (
              <div key={text} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3ddc97]" />
                <span>{text}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
