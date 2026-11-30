export interface Batch {
  id: string;
  name: string;
}

export interface Student {
  id: string;
  name: string;
  phone: string;
  college_name: string;
  roll_number: string;
  batch_id: string;
  batch_name?: string | null;
}

export interface Question {
  id: string;
  question: string;
  options: string[];
  chapter: number;
  correct_index?: number;
  created_at?: string;
}

export interface StudentQuestion extends Question {
  correct_index: number;
}

export interface ApiErrorPayload {
  error?: string;
}

export function getApiUrl(path: string, baseUrl = import.meta.env.VITE_API_BASE_URL) {
  const normalizedBaseUrl = baseUrl?.replace(/\/+$/, "");
  if (!normalizedBaseUrl) return path;
  return `${normalizedBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(getApiUrl(path), { ...init, headers, credentials: "include" });
  const payload = (await response.json().catch(() => ({}))) as T & ApiErrorPayload;
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status}).`);
  }
  return payload;
}

export function postJson<T>(path: string, body: unknown) {
  return apiRequest<T>(path, { method: "POST", body: JSON.stringify(body) });
}
