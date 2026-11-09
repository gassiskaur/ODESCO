import type {
  MessageData,
  OperationType,
  ResearchCollection,
  ResearchMessage,
  ResearchSession,
  Project,
  ProjectInput,
  UserPublic,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const TOKEN_KEY = "research_agent_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // ignore — non-JSON error body
    }
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ---------- Auth ----------

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserPublic;
}

export const authApi = {
  register: (email: string, password: string, name?: string) =>
    request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
};

// ---------- Sessions / Messages / Collections ----------

export const researchApi = {
  listSessions: (projectId?: string) =>
    request<ResearchSession[]>(projectId ? `/api/sessions?project_id=${encodeURIComponent(projectId)}` : "/api/sessions"),

  createSession: (title?: string, projectId?: string) =>
    request<ResearchSession>("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ title: title || "New research session", project_id: projectId ?? null }),
    }),

  deleteSession: (sessionId: string) =>
    request<{ status: string }>(`/api/sessions/${sessionId}`, { method: "DELETE" }),

  getMessages: (sessionId: string) =>
    request<ResearchMessage[]>(`/api/sessions/${sessionId}/messages`),

  postMessage: (
    sessionId: string,
    message: string,
    operation: OperationType = "auto",
    selectedPapers?: string[]
  ) =>
    request<ResearchMessage>(`/api/sessions/${sessionId}/messages`, {
      method: "POST",
      body: JSON.stringify({
        message,
        operation,
        selected_papers: selectedPapers,
      }),
    }),

  getCollection: (sessionId: string, collectionId: string) =>
    request<ResearchCollection>(`/api/sessions/${sessionId}/collections/${collectionId}`),
};

export { ApiError };
export type { MessageData };

// ---------- Voice transcription ----------

export const voiceApi = {
  transcribe: async (audioBlob: Blob): Promise<string> => {
    const formData = new FormData();
    formData.append("audio", audioBlob, "recording.webm");
    const result = await request<{ text: string }>("/api/transcribe", {
      method: "POST",
      body: formData,
    });
    return result.text;
  },
};

// ---------- Projects ----------

export const projectsApi = {
  list: () => request<Project[]>("/api/projects?include_archived=true"),
  get: (id: string) => request<Project>(`/api/projects/${id}`),
  create: (input: ProjectInput) =>
    request<Project>("/api/projects", { method: "POST", body: JSON.stringify(input) }),
  // Send only the keys you want changed; an explicit `deadline: null` clears the deadline.
  update: (id: string, patch: Partial<ProjectInput>) =>
    request<Project>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  remove: (id: string) =>
    request<{ status: string; sessions_deleted: number }>(`/api/projects/${id}`, { method: "DELETE" }),
};
