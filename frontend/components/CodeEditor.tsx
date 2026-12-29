"use client";

import Editor, { DiffEditor } from "@monaco-editor/react";
import { Code2, GitCompare, Save, X } from "lucide-react";

interface CodeEditorProps {
  openTabs: string[];
  activePath: string | null;
  content: string;
  originalContent: string;
  diffMode: boolean;
  dirty: boolean;
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onChange: (value: string) => void;
  onSave: () => Promise<void>;
  onToggleDiff: () => void;
}

function detectLanguage(path: string | null): string {
  if (!path) return "plaintext";
  if (path.endsWith(".py")) return "python";
  if (path.endsWith(".ts") || path.endsWith(".tsx")) return "typescript";
  if (path.endsWith(".js") || path.endsWith(".jsx")) return "javascript";
  if (path.endsWith(".json")) return "json";
  if (path.endsWith(".md")) return "markdown";
  if (path.endsWith(".sql")) return "sql";
  if (path.endsWith(".css")) return "css";
  if (path.endsWith(".html")) return "html";
  return "plaintext";
}

export function CodeEditor({
  openTabs,
  activePath,
  content,
  originalContent,
  diffMode,
  dirty,
  onSelectTab,
  onCloseTab,
  onChange,
  onSave,
  onToggleDiff,
}: CodeEditorProps) {
  const language = detectLanguage(activePath);

  return (
    <div className="flex h-full flex-col bg-[#07131f]">
      {/* Tab bar */}
      <div className="flex items-center justify-between border-b border-[#1e3a52] bg-[#10212f]">
        <div className="flex items-center overflow-x-auto">
          {openTabs.map((tab) => {
            const active = tab === activePath;
            return (
              <div
                key={tab}
                className={`group flex items-center gap-2 border-r border-[#1e3a52] px-3 py-2 font-mono text-xs ${
                  active ? "bg-[#07131f] text-[#22c3e6]" : "text-[#8ba5bc] hover:bg-[#162b3d]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTab(tab)}
                  className="cursor-pointer truncate max-w-[160px]"
                >
                  {tab}
                </button>
                <button
                  type="button"
                  onClick={() => onCloseTab(tab)}
                  aria-label={`Close ${tab}`}
                  className="cursor-pointer rounded p-0.5 opacity-60 hover:bg-[#1e3a52] hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {activePath && (
          <div className="flex items-center gap-2 px-3 py-1">
            <button
              type="button"
              onClick={onToggleDiff}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-xs transition ${
                diffMode
                  ? "border-[#22c3e6] bg-[#22c3e6]/15 text-[#22c3e6]"
                  : "border-[#1e3a52] bg-[#0b1926] text-[#8ba5bc] hover:text-[#e1ecf5]"
              }`}
            >
              <GitCompare className="h-3.5 w-3.5" />
              {diffMode ? "Editor" : "Diff View"}
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={!dirty}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 font-mono text-xs font-medium transition ${
                dirty
                  ? "bg-[#22c3e6] text-[#111111] hover:bg-[#3dd0f0]"
                  : "bg-[#162b3d] text-[#5d7992] cursor-not-allowed"
              }`}
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>
          </div>
        )}
      </div>

      {/* Editor surface */}
      <div className="flex-1 overflow-hidden">
        {!activePath ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-[#5d7992]">
            <Code2 className="h-10 w-10 text-[#1e3a52]" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#8ba5bc]">No file selected</p>
              <p className="text-xs">Select a file from the explorer or run the DevPilot Agent.</p>
            </div>
          </div>
        ) : diffMode ? (
          <DiffEditor
            height="100%"
            language={language}
            original={originalContent}
            modified={content}
            theme="vs-dark"
            options={{
              readOnly: true,
              minimap: { enabled: false },
              fontSize: 13,
              fontFamily: "var(--font-mono), JetBrains Mono, monospace",
              renderSideBySide: true,
            }}
          />
        ) : (
          <Editor
            height="100%"
            language={language}
            value={content}
            onChange={(val) => onChange(val ?? "")}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 13,
              fontFamily: "var(--font-mono), JetBrains Mono, monospace",
              scrollBeyondLastLine: false,
              automaticLayout: true,
              padding: { top: 12 },
            }}
          />
        )}
      </div>
    </div>
  );
}
