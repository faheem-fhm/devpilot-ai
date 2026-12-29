import { z } from "zod";

export const projectIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{3,64}$/, "Project ID must be 3-64 alphanumeric, dash, or underscore characters.");

export const createProjectSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(400).optional().default(""),
  stack: z.string().max(60).optional().default("Python / FastAPI"),
});

export const runTaskSchema = z.object({
  projectId: projectIdSchema,
  prompt: z.string().min(1).max(4000),
  provider: z.enum(["ollama", "cloud"]).optional(),
  model: z.string().max(80).optional(),
  autoApprove: z.boolean().optional().default(false),
});

export const fileWriteSchema = z.object({
  projectId: projectIdSchema,
  path: z.string().min(1).max(260),
  content: z.string().max(250_000),
});

export const sandboxExecSchema = z.object({
  projectId: projectIdSchema,
  command: z.string().min(1).max(400),
  stdinData: z.string().max(16_000).optional(),
});

// Simple in-memory sliding-window rate limiter per IP
const rateMap = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const timestamps = (rateMap.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateMap.set(key, timestamps);
  return true;
}
