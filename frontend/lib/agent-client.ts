const WORKER_URL = (process.env.AGENT_WORKER_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const WORKER_SECRET = process.env.AGENT_WORKER_SECRET || "devpilot-local-secret-change-in-prod";

export function workerHeaders(extra: Record<string, string> = {}): HeadersInit {
  return {
    Authorization: `Bearer ${WORKER_SECRET}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function workerFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = `${WORKER_URL}${path.startsWith("/") ? path : `/${path}`}`;
  return fetch(url, {
    ...init,
    headers: {
      ...workerHeaders(),
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: "no-store",
  });
}

export function getWorkerUrl(): string {
  return WORKER_URL;
}
