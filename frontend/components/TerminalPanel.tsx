"use client";

import { CheckCircle2, History, Keyboard, Play, RotateCcw, Terminal, XCircle } from "lucide-react";
import { useState } from "react";
import type { CheckpointItem, TerminalEntry } from "@/types/devpilot";

interface TerminalPanelProps {
  logs: TerminalEntry[];
  checkpoints: CheckpointItem[];
  activePath: string | null;
  onRunCommand: (cmd: string, stdinData?: string) => Promise<void>;
  onRestoreCheckpoint: (hash: string) => Promise<void>;
  running: boolean;
}

export function TerminalPanel({
  logs,
  checkpoints,
  activePath,
  onRunCommand,
  onRestoreCheckpoint,
  running,
}: TerminalPanelProps) {
  const [tab, setTab] = useState<"terminal" | "checkpoints">("terminal");
  const [cmdInput, setCmdInput] = useState("python -m unittest discover -s tests -v");
  const [showStdin, setShowStdin] = useState(true);
  const [stdinData, setStdinData] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!cmdInput.trim() || running) return;
    await onRunCommand(cmdInput.trim(), stdinData.trim() ? stdinData : undefined);
  }

  async function handleRunActiveFile() {
    if (!activePath || running) return;
    const cmd = activePath.endsWith(".py")
      ? `python ${activePath}`
      : activePath.endsWith(".js")
        ? `node ${activePath}`
        : null;
    if (!cmd) return;
    setCmdInput(cmd);
    await onRunCommand(cmd, stdinData.trim() ? stdinData : undefined);
  }

  const canRunActive = Boolean(activePath && (activePath.endsWith(".py") || activePath.endsWith(".js")));

  return (
    <div className="flex h-full flex-col border-t border-[#1e3a52] bg-[#0b1926]">
      <div className="flex flex-col gap-1.5 border-b border-[#1e3a52] bg-[#10212f] px-3 py-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab("terminal")}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 font-mono text-xs transition ${
                tab === "terminal" ? "bg-[#162b3d] text-[#22c3e6]" : "text-[#8ba5bc] hover:text-[#e1ecf5]"
              }`}
            >
              <Terminal className="h-3.5 w-3.5 shrink-0" />
              <span>Terminal ({logs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("checkpoints")}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 font-mono text-xs transition ${
                tab === "checkpoints" ? "bg-[#162b3d] text-[#22c3e6]" : "text-[#8ba5bc] hover:text-[#e1ecf5]"
              }`}
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              <span>Checkpoints ({checkpoints.length})</span>
            </button>
          </div>

          {tab === "terminal" && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowStdin((v) => !v)}
                title="Toggle User Input (stdin)"
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded border px-2 py-1 font-mono text-[11px] transition ${
                  showStdin
                    ? "border-[#22c3e6]/60 bg-[#22c3e6]/10 text-[#22c3e6]"
                    : "border-[#1e3a52] bg-[#07131f] text-[#8ba5bc] hover:text-[#e1ecf5]"
                }`}
              >
                <Keyboard className="h-3 w-3" />
                Input
              </button>
              {canRunActive && (
                <button
                  type="button"
                  disabled={running}
                  onClick={handleRunActiveFile}
                  title={`Run ${activePath}`}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-[#3ddc97]/60 bg-[#3ddc97]/15 px-2.5 py-1 font-mono text-xs font-medium text-[#3ddc97] transition hover:bg-[#3ddc97]/25 disabled:opacity-50"
                >
                  <Play className="h-3 w-3 shrink-0" />
                  Run File
                </button>
              )}
            </div>
          )}
        </div>

        {tab === "terminal" && (
          <form onSubmit={handleSubmit} className="flex w-full items-center gap-1.5">
            <input
              type="text"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder="Allowlisted command (e.g. python calculator.py)"
              className="min-w-0 flex-1 rounded border border-[#1e3a52] bg-[#07131f] px-2.5 py-1 font-mono text-xs text-[#e1ecf5] placeholder-[#5d7992] focus:border-[#22c3e6] focus:outline-none"
            />
            <button
              type="submit"
              disabled={running}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded bg-[#22c3e6] px-2.5 py-1 font-mono text-xs font-semibold text-[#111111] transition hover:bg-[#3dd0f0] disabled:opacity-50"
            >
              <Play className="h-3 w-3 shrink-0" />
              {running ? "Running..." : "Run"}
            </button>
          </form>
        )}
      </div>

      {tab === "terminal" && showStdin && (
        <div className="flex items-center gap-2 border-b border-[#1e3a52] bg-[#07131f] px-3 py-1.5">
          <label htmlFor="sandbox-stdin" className="shrink-0 font-mono text-[11px] text-[#8ba5bc]">
            User Input (stdin):
          </label>
          <input
            id="sandbox-stdin"
            type="text"
            value={stdinData}
            onChange={(e) => setStdinData(e.target.value)}
            placeholder="Optional input passed to program (e.g. 15 5)"
            className="min-w-0 flex-1 rounded border border-[#1e3a52] bg-[#0b1926] px-2.5 py-1 font-mono text-xs text-[#e1ecf5] placeholder-[#5d7992] focus:border-[#22c3e6] focus:outline-none"
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 font-mono text-xs">
        {tab === "terminal" ? (
          logs.length === 0 ? (
            <p className="text-[#5d7992]">
              Sandbox ready. Enter optional User Input above and click Run File or Run to see live program output.
            </p>
          ) : (
            <div className="space-y-3">
              {logs.map((entry) => (
                <div key={entry.id} className="rounded border border-[#1e3a52] bg-[#07131f] p-2.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold text-[#e1ecf5]">
                      {entry.exit_code === 0 ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#3ddc97]" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-[#ff5c5c]" />
                      )}
                      <span className="truncate">$ {entry.command}</span>
                    </span>
                    <span className="shrink-0 text-[#5d7992]">
                      exit {entry.exit_code} · {entry.duration_ms}ms · {entry.sandbox_mode}
                    </span>
                  </div>
                  {entry.stdout && (
                    <pre className="whitespace-pre-wrap text-[#e1ecf5]/90">{entry.stdout}</pre>
                  )}
                  {entry.stderr && (
                    <pre
                      className={`mt-1 whitespace-pre-wrap ${
                        entry.exit_code === 0 ? "text-[#3ddc97]/90" : "text-[#ff5c5c]"
                      }`}
                    >
                      {entry.stderr}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )
        ) : checkpoints.length === 0 ? (
          <p className="text-[#5d7992]">
            No checkpoints yet. Checkpoints are created automatically before and after agent edits.
          </p>
        ) : (
          <div className="space-y-2">
            {checkpoints.map((cp) => (
              <div
                key={cp.full_hash}
                className="flex items-center justify-between gap-2 rounded border border-[#1e3a52] bg-[#07131f] px-3 py-2"
              >
                <div className="min-w-0 truncate">
                  <span className="mr-2 rounded bg-[#162b3d] px-1.5 py-0.5 text-[#22c3e6]">{cp.hash}</span>
                  <span className="text-[#e1ecf5]">{cp.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onRestoreCheckpoint(cp.full_hash)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[#2b4f6e] px-2 py-1 text-[11px] text-[#e1ecf5] transition hover:border-[#22c3e6] hover:text-[#22c3e6]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
