import { getStoredToken, clearStoredToken } from "./token";

const BASE_URL =
  (import.meta.env.VITE_BACKEND_URL as string) ||
  "https://nyfk9tpdmr.ap-northeast-1.awsapprunner.com";

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  if (!token) throw new Error("No auth token — please go back to the dashboard and try again.");

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  // Session expired → clear token and redirect to home
  if (res.status === 401) {
    clearStoredToken();
    window.location.href = "/";
    throw new Error("Session expired. Please sign in again.");
  }

  if (!res.ok) {
    const body = await res.text();
    let message = `Request failed: ${res.status}`;
    try {
      const json = JSON.parse(body);
      message = json.message || json.error || message;
    } catch {}
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export interface Meeting {
  id: string;
  title: string;
  type: string;
  status: string;
  start_time: string;
  end_time?: string | null;
  max_participants?: number | null;
  join_token: string;
  host_id: string;
  org_id: string;
  is_recording_enabled: boolean;
  created_at: string;
}

export interface CreateMeetingBody {
  title: string;
  type: string;
  start_time: string;
  max_participants?: number;
}

export const meetingApi = {
  create: (body: CreateMeetingBody) =>
    apiFetch<Meeting>("/meetings", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  end: (id: string) =>
    apiFetch<Meeting>(`/meetings/${id}/end`, { method: "POST" }),

  health: () =>
    fetch(`${BASE_URL}/health`).then(
      (r) => r.json() as Promise<{ status: string; timestamp: string }>
    ),
};
