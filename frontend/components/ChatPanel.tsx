"use client";

import { Bot, Check, Send, ShieldAlert, Wrench, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage, ToolActivity } from "@/types/devpilot";

interface ChatPanelProps {
  messages: ChatMessage[];
  activities: ToolActivity[];
  awaitingApproval: boolean;
  running: boolean;
  onSendPrompt: (prompt: string) => Promise<void>;
  onApprove: (approved: boolean) => Promise<void>;
}

export function ChatPanel({
  messages,
  activities,
  awaitingApproval,
  running,
  onSendPrompt,
  onApprove,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, awaitingApproval, activities]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || running) return;
    const text = input.trim();
    setInput("");
    await onSendPrompt(text);
  }

  return (
    <div className="flex h-full flex-col border-l border-[#1e3a52] bg-[#10212f]">
      <div className="flex items-center justify-between border-b border-[#1e3a52] px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#e1ecf5]">
          <Bot className="h-4 w-4 text-[#22c3e6]" />
          <span>DEVPILOT AGENT</span>
        </div>
        <span className="font-mono text-[11px] text-[#8ba5bc]">Bounded Loop</span>
      </div>

      {/* Messages & Plans */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.length === 0 && (
          <div className="rounded-lg border border-[#1e3a52] bg-[#0b1926] p-3 text-xs text-[#8ba5bc]">
            <p className="font-medium text-[#e1ecf5]">Describe what you want to build or fix.</p>
            <p className="mt-1">
              Example: &ldquo;Build a student management service with validation and unit tests.&rdquo;
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-lg border p-3 text-xs ${
              msg.role === "user"
                ? "border-[#22c3e6]/40 bg-[#162b3d] text-[#e1ecf5]"
                : "border-[#1e3a52] bg-[#0b1926] text-[#e1ecf5]"
            }`}
          >
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-[#8ba5bc]">
              <span>{msg.role === "user" ? "YOU" : "DEVPILOT"}</span>
              <span>{msg.timestamp}</span>
            </div>
            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

            {msg.plan && (
              <div className="mt-3 space-y-2 rounded border border-[#1e3a52] bg-[#07131f] p-2.5">
                <p className="font-mono text-[11px] font-semibold text-[#22c3e6]">IMPLEMENTATION PLAN</p>
                <p className="text-[#e1ecf5]">{msg.plan.summary}</p>
                <ul className="space-y-1">
                  {msg.plan.steps.map((s) => (
                    <li key={s.id} className="flex items-start gap-2 text-[#8ba5bc]">
                      <span className="font-mono text-[#22c3e6]">{s.id}.</span>
                      <span>
                        <strong className="text-[#e1ecf5]">{s.title}:</strong> {s.description}
                      </span>
                    </li>
                  ))}
                </ul>
                {msg.plan.affected_files.length > 0 && (
                  <div className="pt-1 font-mono text-[11px] text-[#8ba5bc]">
                    Files: {msg.plan.affected_files.join(", ")}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Approval Gate */}
        {awaitingApproval && (
          <div className="rounded-lg border border-[#ffb020]/60 bg-[#ffb020]/10 p-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#ffb020]">
              <ShieldAlert className="h-4 w-4" />
              <span>Approval Required</span>
            </div>
            <p className="mt-1 text-[#e1ecf5]">
              Approve this plan to let DevPilot create/edit workspace files and run sandbox tests.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onApprove(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-[#3ddc97] px-3 py-1.5 font-mono text-xs font-semibold text-[#111111] transition hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" />
                Approve &amp; Execute
              </button>
              <button
                type="button"
                onClick={() => onApprove(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#ff5c5c]/60 px-3 py-1.5 font-mono text-xs text-[#ff5c5c] transition hover:bg-[#ff5c5c]/15"
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </button>
            </div>
          </div>
        )}

        {/* Live Tool Activity */}
        {activities.length > 0 && (
          <div className="space-y-1.5 rounded-lg border border-[#1e3a52] bg-[#07131f] p-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#8ba5bc]">
              <Wrench className="h-3 w-3 text-[#22c3e6]" />
              <span>TOOL AUDIT LOG</span>
            </div>
            {activities.slice(-6).map((act) => (
              <div key={act.id} className="flex items-center justify-between font-mono text-[11px]">
                <span className="truncate text-[#e1ecf5]">
                  {act.tool} {act.path || act.command}
                </span>
                <span
                  className={
                    act.outcome === "success"
                      ? "text-[#3ddc97]"
                      : act.outcome === "blocked"
                        ? "text-[#ffb020]"
                        : "text-[#ff5c5c]"
                  }
                >
                  {act.outcome}
                </span>
              </div>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Prompt Input */}
      <form onSubmit={handleSubmit} className="border-t border-[#1e3a52] p-3">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            rows={2}
            placeholder="Ask DevPilot to plan, code, test, or fix..."
            className="flex-1 resize-none rounded-md border border-[#1e3a52] bg-[#07131f] p-2.5 text-xs text-[#e1ecf5] placeholder-[#5d7992] focus:border-[#22c3e6] focus:outline-none"
          />
          <button
            type="submit"
            disabled={running || !input.trim()}
            aria-label="Send prompt"
            className="inline-flex cursor-pointer items-center justify-center rounded-md bg-[#22c3e6] px-3 text-[#111111] transition hover:bg-[#3dd0f0] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
