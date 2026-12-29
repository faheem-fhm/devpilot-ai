export interface WorkspaceFile {
  path: string;
  size: number;
  type: "file";
  generated?: boolean;
}

export interface PlanStep {
  id: number;
  title: string;
  description: string;
  consequential?: boolean;
}

export interface AgentPlan {
  summary: string;
  assumptions: string[];
  affected_files: string[];
  steps: PlanStep[];
  requires_approval: boolean;
  test_command?: string;
}

export interface ToolActivity {
  id: string;
  tool: string;
  path?: string;
  command?: string;
  outcome: "success" | "blocked" | "failed";
  duration_ms?: number;
  error?: string;
  diff?: string;
}

export interface TerminalEntry {
  id: string;
  command: string;
  exit_code: number;
  stdout: string;
  stderr: string;
  duration_ms: number;
  sandbox_mode: string;
  timed_out?: boolean;
}

export interface CheckpointItem {
  hash: string;
  full_hash: string;
  message: string;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  plan?: AgentPlan;
  diffs?: { path: string; diff: string }[];
}

export type AgentPhase =
  | "idle"
  | "intent_detection"
  | "task_classification"
  | "planner"
  | "approval_gate"
  | "coding"
  | "fix_code"
  | "analysis"
  | "code_validator"
  | "execution_engine"
  | "test_verification"
  | "final_response"
  | "rejected"
  | "failed";
