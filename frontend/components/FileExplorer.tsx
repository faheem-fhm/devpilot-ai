"use client";

import { FileCode2, FilePlus2, FolderOpen, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import type { WorkspaceFile } from "@/types/devpilot";

interface FileExplorerProps {
  files: WorkspaceFile[];
  activePath: string | null;
  onSelectFile: (path: string) => void;
  onCreateFile: (path: string) => Promise<void>;
  onRefresh: () => void;
}

export function FileExplorer({
  files,
  activePath,
  onSelectFile,
  onCreateFile,
  onRefresh,
}: FileExplorerProps) {
  const [creating, setCreating] = useState(false);
  const [newPath, setNewPath] = useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newPath.trim()) return;
    await onCreateFile(newPath.trim());
    setNewPath("");
    setCreating(false);
  }

  return (
    <div className="flex h-full flex-col border-r border-[#1e3a52] bg-[#0b1926]">
      <div className="flex items-center justify-between gap-1 border-b border-[#1e3a52] px-2.5 py-2">
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold tracking-wide text-[#8ba5bc]">
          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#22c3e6]" />
          <span className="truncate">WORKSPACE</span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            title="New File"
            aria-label="Create new file"
            className="cursor-pointer rounded p-1 text-[#8ba5bc] transition hover:bg-[#162b3d] hover:text-[#e1ecf5]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh Files"
            aria-label="Refresh workspace files"
            className="cursor-pointer rounded p-1 text-[#8ba5bc] transition hover:bg-[#162b3d] hover:text-[#e1ecf5]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="border-b border-[#1e3a52] p-2">
          <input
            type="text"
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="e.g. src/utils.py"
            autoFocus
            className="w-full rounded border border-[#2b4f6e] bg-[#07131f] px-2 py-1 font-mono text-xs text-[#e1ecf5] placeholder-[#5d7992] focus:border-[#22c3e6] focus:outline-none"
          />
        </form>
      )}

      <div className="flex-1 overflow-y-auto py-1">
        {files.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-[#5d7992]">
            No files yet. Describe a feature in the AI panel to scaffold your workspace.
          </div>
        ) : (
          <ul className="space-y-0.5 px-1.5">
            {files.map((file) => {
              const isActive = file.path === activePath;
              return (
                <li key={file.path}>
                  <button
                    type="button"
                    onClick={() => onSelectFile(file.path)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded px-2 py-1.5 text-left font-mono text-xs transition ${
                      isActive
                        ? "bg-[#162b3d] text-[#22c3e6]"
                        : "text-[#e1ecf5]/85 hover:bg-[#10212f] hover:text-[#e1ecf5]"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#8ba5bc]" />
                      <span className="truncate">{file.path}</span>
                    </span>
                    {file.generated && (
                      <Sparkles className="h-3 w-3 shrink-0 text-[#3ddc97]" aria-label="Agent generated" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
