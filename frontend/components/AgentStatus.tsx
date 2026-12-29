"use client";

import { Activity, Cpu, ShieldCheck } from "lucide-react";
import type { AgentPhase } from "@/types/devpilot";

interface AgentStatusProps {
  phase: AgentPhase;
  statusText: string;
  stepCount: number;
  maxSteps: number;
  provider: "ollama" | "cloud";
  onProviderChange: (p: "ollama" | "cloud") => void;
  workerOnline: boolean;
}

const PHASE_LABELS: Record<AgentPhase, { label: string; color: string }> = {
  idle: { label: "Ready", color: "text-[#8ba5bc] bg-[#162b3d] border-[#1e3a52]" },
  intent_detection: { label: "Intent Detection", color: "text-[#22c3e6] bg-[#22c3e6]/10 border-[#22c3e6]/40" },
  task_classification: { label: "Classified", color: "text-[#22c3e6] bg-[#22c3e6]/10 border-[#22c3e6]/40" },
  planner: { label: "Planner", color: "text-[#22c3e6] bg-[#22c3e6]/10 border-[#22c3e6]/40" },
  approval_gate: { label: "Approval Gate", color: "text-[#ffb020] bg-[#ffb020]/10 border-[#ffb020]/40" },
  coding: { label: "Generate → Coding", color: "text-[#22c3e6] bg-[#22c3e6]/10 border-[#22c3e6]/40" },
  fix_code: { label: "Debug → Fix Code", color: "text-[#ffb020] bg-[#ffb020]/10 border-[#ffb020]/40" },
  analysis: { label: "Explain → Analysis", color: "text-[#22c3e6] bg-[#22c3e6]/10 border-[#22c3e6]/40" },
  code_validator: { label: "Code Validator", color: "text-[#3ddc97] bg-[#3ddc97]/10 border-[#3ddc97]/40" },
  execution_engine: { label: "Execution Engine", color: "text-[#22c3e6] bg-[#22c3e6]/10 border-[#22c3e6]/40" },
  test_verification: { label: "Test & Verify", color: "text-[#3ddc97] bg-[#3ddc97]/10 border-[#3ddc97]/40" },
  final_response: { label: "Verified", color: "text-[#3ddc97] bg-[#3ddc97]/10 border-[#3ddc97]/40" },
  rejected: { label: "Rejected", color: "text-[#ff5c5c] bg-[#ff5c5c]/10 border-[#ff5c5c]/40" },
  failed: { label: "Failed", color: "text-[#ff5c5c] bg-[#ff5c5c]/10 border-[#ff5c5c]/40" },
};

export function AgentStatus({
  phase,
  statusText,
  stepCount,
  maxSteps,
  provider,
  onProviderChange,
  workerOnline,
}: AgentStatusProps) {
  const badge = PHASE_LABELS[phase] ?? PHASE_LABELS.idle;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1e3a52] bg-[#10212f] px-4 py-2 text-xs">
      <div className="flex items-center gap-3">
        <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono font-medium ${badge.color}`}>
          <Activity className="h-3.5 w-3.5" />
          {badge.label}
        </span>
        <span className="text-[#8ba5bc] truncate max-w-[360px]">{statusText}</span>
      </div>

      <div className="flex items-center gap-3">
        <span className="font-mono text-[#8ba5bc]">
          Steps: <span className="text-[#e1ecf5]">{stepCount}</span>/{maxSteps}
        </span>

        <div className="flex items-center gap-1.5 rounded-md border border-[#1e3a52] bg-[#0b1926] px-2 py-1">
          <Cpu className="h-3.5 w-3.5 text-[#22c3e6]" />
          <label htmlFor="model-provider" className="sr-only">
            Model Provider
          </label>
          <select
            id="model-provider"
            value={provider}
            onChange={(e) => onProviderChange(e.target.value as "ollama" | "cloud")}
            className="cursor-pointer bg-transparent font-mono text-xs text-[#e1ecf5] focus:outline-none"
          >
            <option value="ollama" className="bg-[#10212f]">
              Ollama (Local)
            </option>
            <option value="cloud" className="bg-[#10212f]">
              Cloud API
            </option>
          </select>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 font-mono ${
            workerOnline ? "text-[#3ddc97]" : "text-[#ff5c5c]"
          }`}
          title={workerOnline ? "FastAPI Agent Worker Connected" : "Agent Worker Offline"}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {workerOnline ? "Sandbox Online" : "Worker Offline"}
        </span>
      </div>
    </div>
  );
}
