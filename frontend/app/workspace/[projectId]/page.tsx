"use client";

import { ArrowLeft, Download, Terminal } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AgentStatus } from "@/components/AgentStatus";
import { ChatPanel } from "@/components/ChatPanel";
import { CodeEditor } from "@/components/CodeEditor";
import { FileExplorer } from "@/components/FileExplorer";
import { TerminalPanel } from "@/components/TerminalPanel";
import type {
  AgentPhase,
  AgentPlan,
  ChatMessage,
  CheckpointItem,
  TerminalEntry,
  ToolActivity,
  WorkspaceFile,
} from "@/types/devpilot";

export default function WorkspacePage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId ?? "demo-student-api";

  const [workerOnline, setWorkerOnline] = useState(false);
  const [provider, setProvider] = useState<"ollama" | "cloud">("ollama");
  const [phase, setPhase] = useState<AgentPhase>("idle");
  const [statusText, setStatusText] = useState("Ready for instructions");
  const [stepCount, setStepCount] = useState(0);

  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [generatedSet, setGeneratedSet] = useState<Set<string>>(new Set());
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
  const [fileContents, setFileContents] = useState<Record<string, string>>({});
  const [originalContents, setOriginalContents] = useState<Record<string, string>>({});
  const [dirtyPaths, setDirtyPaths] = useState<Set<string>>(new Set());
  const [diffMode, setDiffMode] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activities, setActivities] = useState<ToolActivity[]>([]);
  const [terminalLogs, setTerminalLogs] = useState<TerminalEntry[]>([]);
  const [checkpoints, setCheckpoints] = useState<CheckpointItem[]>([]);

  const [currentTaskId, setCurrentTaskId] = useState<string | null>(null);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [running, setRunning] = useState(false);
  const [terminalRunning, setTerminalRunning] = useState(false);

  const refreshFiles = useCallback(async () => {
    try {
      const res = await fetch(`/api/files?projectId=${encodeURIComponent(projectId)}`);
      if (res.ok) {
        const data = await res.json();
        const list: WorkspaceFile[] = (data.files ?? []).map((f: WorkspaceFile) => ({
          ...f,
          generated: generatedSet.has(f.path),
        }));
        setFiles(list);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [projectId, generatedSet]);

  const refreshCheckpoints = useCallback(async () => {
    try {
      const res = await fetch(`/api/checkpoints?projectId=${encodeURIComponent(projectId)}`);
      if (res.ok) {
        const data = await res.json();
        setCheckpoints(data.checkpoints ?? []);
      }
    } catch {
      // Ignore
    }
  }, [projectId]);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => setWorkerOnline(r.ok))
      .catch(() => setWorkerOnline(false));
    refreshFiles();
    refreshCheckpoints();
  }, [refreshFiles, refreshCheckpoints]);

  const openFile = useCallback(
    async (path: string) => {
      if (!openTabs.includes(path)) {
        setOpenTabs((prev) => [...prev, path]);
      }
      setActivePath(path);
      try {
        const res = await fetch(
          `/api/files?projectId=${encodeURIComponent(projectId)}&path=${encodeURIComponent(path)}`
        );
        if (res.ok) {
          const data = await res.json();
          setFileContents((prev) => ({ ...prev, [path]: data.content ?? "" }));
          setOriginalContents((prev) =>
            prev[path] !== undefined ? prev : { ...prev, [path]: data.content ?? "" }
          );
        }
      } catch {
        // Ignore
      }
    },
    [openTabs, projectId]
  );

  async function handleCreateFile(path: string) {
    const res = await fetch("/api/files", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, path, content: "" }),
    });
    if (res.ok) {
      await refreshFiles();
      await openFile(path);
    }
  }

  async function handleSaveFile() {
    if (!activePath) return;
    const content = fileContents[activePath] ?? "";
    const res = await fetch("/api/files", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, path: activePath, content }),
    });
    if (res.ok) {
      setDirtyPaths((prev) => {
        const next = new Set(prev);
        next.delete(activePath);
        return next;
      });
      await refreshFiles();
    }
  }

  async function handleRunCommand(command: string, stdinData?: string) {
    setTerminalRunning(true);
    try {
      const res = await fetch("/api/terminal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, command, stdinData }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTerminalLogs((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            command,
            exit_code: 1,
            stdout: "",
            stderr: data.error || data.detail || "Command blocked by security policy.",
            duration_ms: 0,
            sandbox_mode: "guardrail",
          },
        ]);
      } else {
        setTerminalLogs((prev) => [...prev, { id: crypto.randomUUID(), ...data }]);
      }
    } finally {
      setTerminalRunning(false);
    }
  }

  async function handleRestoreCheckpoint(commitHash: string) {
    const res = await fetch("/api/checkpoints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, commitHash }),
    });
    if (res.ok) {
      await refreshFiles();
      await refreshCheckpoints();
      if (activePath) {
        await openFile(activePath);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "system",
          content: `Restored workspace to checkpoint ${commitHash.slice(0, 8)}.`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    }
  }

  async function handleSendPrompt(prompt: string) {
    setRunning(true);
    setAwaitingApproval(false);
    setPhase("planner");
    setStatusText("Starting DevPilot agent...");
    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: "user",
        content: prompt,
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);

    try {
      const res = await fetch("/api/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, prompt, provider }),
      });

      const taskId = res.headers.get("X-DevPilot-Task-Id");
      if (taskId) setCurrentTaskId(taskId);

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Failed to connect to agent worker." }));
        setPhase("failed");
        setStatusText(err.error || "Worker unavailable");
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "system",
            content: `Error: ${err.error || "Agent worker offline. Start FastAPI on port 8000."}`,
            timestamp: new Date().toLocaleTimeString(),
          },
        ]);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          const rawJson = line.slice(6).trim();
          if (!rawJson || rawJson === "{}") continue;

          try {
            const ev = JSON.parse(rawJson) as {
              type: string;
              task_id: string;
              phase: AgentPhase;
              step_count: number;
              data: Record<string, unknown>;
            };

            if (ev.task_id) setCurrentTaskId(ev.task_id);
            if (ev.phase) setPhase(ev.phase);
            if (typeof ev.step_count === "number") setStepCount(ev.step_count);

            if (ev.type === "status") {
              setStatusText(String(ev.data.message ?? ""));
            } else if (ev.type === "classification") {
              const tc = String(ev.data.task_class ?? "GENERATE");
              const route = String(ev.data.route ?? "CODING");
              setStatusText(`Classified: ${tc} → ${route}`);
              setMessages((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  role: "system",
                  content: `Intent: ${String(ev.data.intent ?? "")} · Route: ${tc} → ${route}`,
                  timestamp: new Date().toLocaleTimeString(),
                },
              ]);
            } else if (ev.type === "validation") {
              const passed = Boolean(ev.data.passed);
              const count = Number(ev.data.checked_count ?? 0);
              setMessages((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  role: "system",
                  content: passed
                    ? `Code Validator: Passed (${count} file${count === 1 ? "" : "s"} checked — syntax, paths, secrets).`
                    : `Code Validator: Issues found — ${(ev.data.issues as string[] | undefined)?.join("; ")}`,
                  timestamp: new Date().toLocaleTimeString(),
                },
              ]);
            } else if (ev.type === "plan") {
              const plan = ev.data.plan as AgentPlan;
              setMessages((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  role: "assistant",
                  content: `Proposed plan ready (provider: ${String(ev.data.provider ?? "router")}).`,
                  timestamp: new Date().toLocaleTimeString(),
                  plan,
                },
              ]);
            } else if (ev.type === "approval_required") {
              setAwaitingApproval(true);
              setStatusText("Waiting for user approval...");
            } else if (ev.type === "tool_result") {
              const path = ev.data.path as string | undefined;
              if (path && ev.data.outcome === "success") {
                setGeneratedSet((prev) => new Set(prev).add(path));
                setOriginalContents((prev) =>
                  prev[path] !== undefined ? prev : { ...prev, [path]: "" }
                );
              }
              setActivities((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  tool: String(ev.data.tool ?? "tool"),
                  path,
                  outcome: (ev.data.outcome as "success" | "blocked" | "failed") ?? "success",
                  duration_ms: ev.data.duration_ms as number | undefined,
                  error: ev.data.error as string | undefined,
                  diff: ev.data.diff as string | undefined,
                },
              ]);
              await refreshFiles();
            } else if (ev.type === "terminal") {
              setTerminalLogs((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  command: String(ev.data.command ?? ""),
                  exit_code: Number(ev.data.exit_code ?? 0),
                  stdout: String(ev.data.stdout ?? ""),
                  stderr: String(ev.data.stderr ?? ""),
                  duration_ms: Number(ev.data.duration_ms ?? 0),
                  sandbox_mode: String(ev.data.sandbox_mode ?? "local"),
                },
              ]);
            } else if (ev.type === "completed") {
              setPhase("final_response");
              setStatusText("Task completed and verified.");
              await refreshFiles();
              await refreshCheckpoints();
              const diffs = (ev.data.diffs as { path: string }[] | undefined) ?? [];
              const fileList = (ev.data.files as WorkspaceFile[] | undefined) ?? [];
              const preferred =
                diffs.find((d) => !d.path.endsWith(".md") && d.path !== ".gitignore")?.path ??
                diffs[0]?.path ??
                fileList.find((f) => f.path !== ".gitignore" && f.path !== "README.md")?.path ??
                fileList[0]?.path;
              if (preferred) {
                await openFile(preferred);
              }
              setMessages((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  role: "assistant",
                  content: String(ev.data.summary ?? "Changes applied and verified in sandbox."),
                  timestamp: new Date().toLocaleTimeString(),
                },
              ]);
            } else if (ev.type === "rejected") {
              setPhase("rejected");
              setStatusText("Plan rejected by user.");
            } else if (ev.type === "error") {
              setPhase("failed");
              setStatusText(String(ev.data.message ?? "Task failed."));
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }
    } finally {
      setRunning(false);
      setAwaitingApproval(false);
    }
  }

  async function handleApprove(approved: boolean) {
    if (!currentTaskId) return;
    setAwaitingApproval(false);
    if (!approved) {
      setRunning(false);
      setPhase("rejected");
    }
    setStatusText(approved ? "Approved — executing coder..." : "Rejected");
    await fetch("/api/agent/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: currentTaskId, approved }),
    });
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#07131f] text-[#e1ecf5]">
      {/* Top Bar */}
      <header className="flex items-center justify-between border-b border-[#1e3a52] bg-[#10212f] px-4 py-2">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 rounded border border-[#1e3a52] px-2 py-1 font-mono text-xs text-[#8ba5bc] transition hover:border-[#22c3e6] hover:text-[#e1ecf5]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Projects
          </Link>
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#22c3e6]" />
            <span className="font-mono text-sm font-semibold">{projectId}</span>
          </div>
        </div>

        <a
          href={`/api/export?projectId=${encodeURIComponent(projectId)}`}
          className="inline-flex items-center gap-1.5 rounded bg-[#162b3d] px-3 py-1.5 font-mono text-xs text-[#e1ecf5] transition hover:bg-[#1e3a52]"
        >
          <Download className="h-3.5 w-3.5 text-[#22c3e6]" />
          Export ZIP
        </a>
      </header>

      {/* Live Agent Status Bar */}
      <AgentStatus
        phase={phase}
        statusText={statusText}
        stepCount={stepCount}
        maxSteps={12}
        provider={provider}
        onProviderChange={setProvider}
        workerOnline={workerOnline}
      />

      {/* 3-Column IDE + Bottom Terminal */}
      <div className="grid flex-1 grid-cols-12 overflow-hidden">
        {/* Left: File Explorer */}
        <div className="col-span-2 hidden overflow-hidden md:block">
          <FileExplorer
            files={files}
            activePath={activePath}
            onSelectFile={openFile}
            onCreateFile={handleCreateFile}
            onRefresh={refreshFiles}
          />
        </div>

        {/* Center: Monaco Editor + Bottom Terminal */}
        <div className="col-span-12 flex flex-col overflow-hidden md:col-span-6">
          <div className="flex-1 overflow-hidden">
            <CodeEditor
              openTabs={openTabs}
              activePath={activePath}
              content={activePath ? fileContents[activePath] ?? "" : ""}
              originalContent={activePath ? originalContents[activePath] ?? "" : ""}
              diffMode={diffMode}
              dirty={activePath ? dirtyPaths.has(activePath) : false}
              onSelectTab={openFile}
              onCloseTab={(p) => {
                setOpenTabs((prev) => prev.filter((t) => t !== p));
                if (activePath === p) setActivePath(null);
              }}
              onChange={(val) => {
                if (!activePath) return;
                setFileContents((prev) => ({ ...prev, [activePath]: val }));
                setDirtyPaths((prev) => new Set(prev).add(activePath));
              }}
              onSave={handleSaveFile}
              onToggleDiff={() => setDiffMode((v) => !v)}
            />
          </div>
          <div className="h-64 shrink-0 overflow-hidden">
            <TerminalPanel
              logs={terminalLogs}
              checkpoints={checkpoints}
              activePath={activePath}
              onRunCommand={handleRunCommand}
              onRestoreCheckpoint={handleRestoreCheckpoint}
              running={terminalRunning}
            />
          </div>
        </div>

        {/* Right: AI Chat, Plan & Approval Gate */}
        <div className="col-span-12 overflow-hidden md:col-span-4">
          <ChatPanel
            messages={messages}
            activities={activities}
            awaitingApproval={awaitingApproval}
            running={running}
            onSendPrompt={handleSendPrompt}
            onApprove={handleApprove}
          />
        </div>
      </div>
    </div>
  );
}
