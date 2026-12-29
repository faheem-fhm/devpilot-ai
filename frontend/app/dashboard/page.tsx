"use client";

import { ArrowRight, Download, FolderGit2, Plus, Terminal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface ProjectItem {
  id: string;
  name: string;
  stack: string;
  description: string;
}

const DEFAULT_PROJECTS: ProjectItem[] = [
  {
    id: "demo-student-api",
    name: "Student Management Service",
    stack: "Python / UnitTest",
    description: "Validated student registry service with automated unit tests in the sandbox.",
  },
  {
    id: "sandbox-playground",
    name: "Sandbox Playground",
    stack: "Python / Node.js",
    description: "Clean workspace for testing agent plans, diffs, and checkpoints.",
  },
];

export default function DashboardPage() {
  const [projects, setProjects] = useState<ProjectItem[]>(DEFAULT_PROJECTS);
  const [name, setName] = useState("");
  const [stack, setStack] = useState("Python / FastAPI");
  const [description, setDescription] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const slug =
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) || `proj-${Date.now()}`;

    setProjects((prev) => [
      { id: slug, name: name.trim(), stack, description: description.trim() || "Custom workspace" },
      ...prev.filter((p) => p.id !== slug),
    ]);
    setName("");
    setDescription("");
  }

  return (
    <div className="min-h-screen bg-[#07131f] text-[#e1ecf5]">
      <header className="border-b border-[#1e3a52] bg-[#10212f]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#22c3e6] text-[#111111]">
              <Terminal className="h-4 w-4" />
            </div>
            <span className="font-mono text-base font-bold">DevPilot AI</span>
          </Link>
          <span className="font-mono text-xs text-[#8ba5bc]">Project Workspaces</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Create Project */}
          <form
            onSubmit={handleCreate}
            className="h-fit space-y-4 rounded-lg border border-[#1e3a52] bg-[#10212f] p-5"
          >
            <h1 className="flex items-center gap-2 text-base font-semibold">
              <Plus className="h-4 w-4 text-[#22c3e6]" />
              New Project Workspace
            </h1>
            <div>
              <label htmlFor="proj-name" className="block text-xs text-[#8ba5bc]">
                Project Name
              </label>
              <input
                id="proj-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Inventory API"
                className="mt-1 w-full rounded border border-[#1e3a52] bg-[#07131f] px-3 py-2 text-sm text-[#e1ecf5] placeholder-[#5d7992] focus:border-[#22c3e6] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="proj-stack" className="block text-xs text-[#8ba5bc]">
                Target Stack
              </label>
              <select
                id="proj-stack"
                value={stack}
                onChange={(e) => setStack(e.target.value)}
                className="mt-1 w-full cursor-pointer rounded border border-[#1e3a52] bg-[#07131f] px-3 py-2 text-sm text-[#e1ecf5] focus:border-[#22c3e6] focus:outline-none"
              >
                <option>Python / FastAPI</option>
                <option>Python / UnitTest</option>
                <option>Node.js / TypeScript</option>
                <option>Full-Stack Next.js + Python</option>
              </select>
            </div>
            <div>
              <label htmlFor="proj-desc" className="block text-xs text-[#8ba5bc]">
                Description
              </label>
              <textarea
                id="proj-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of what you are building..."
                className="mt-1 w-full rounded border border-[#1e3a52] bg-[#07131f] px-3 py-2 text-sm text-[#e1ecf5] placeholder-[#5d7992] focus:border-[#22c3e6] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full cursor-pointer rounded-md bg-[#22c3e6] py-2 font-mono text-xs font-semibold text-[#111111] transition hover:bg-[#3dd0f0]"
            >
              Create Workspace
            </button>
          </form>

          {/* Project List */}
          <div className="space-y-4 lg:col-span-2">
            <h2 className="font-mono text-xs font-semibold tracking-wider text-[#8ba5bc]">
              RECENT WORKSPACES ({projects.length})
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between rounded-lg border border-[#1e3a52] bg-[#10212f] p-5 transition hover:border-[#2b4f6e]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <FolderGit2 className="h-5 w-5 text-[#22c3e6]" />
                      <span className="rounded bg-[#162b3d] px-2 py-0.5 font-mono text-[11px] text-[#8ba5bc]">
                        {p.stack}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-[#e1ecf5]">{p.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#8ba5bc]">{p.description}</p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#1e3a52] pt-3">
                    <a
                      href={`/api/export?projectId=${encodeURIComponent(p.id)}`}
                      className="inline-flex items-center gap-1 font-mono text-xs text-[#8ba5bc] hover:text-[#e1ecf5]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      ZIP
                    </a>
                    <Link
                      href={`/workspace/${encodeURIComponent(p.id)}`}
                      className="inline-flex items-center gap-1.5 rounded bg-[#22c3e6] px-3 py-1.5 font-mono text-xs font-semibold text-[#111111] transition hover:bg-[#3dd0f0]"
                    >
                      Open IDE
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
