import { getAuth } from "firebase/auth";

const BASE_URL = import.meta.env.VITE_BACKEND_URL
  ? `${import.meta.env.VITE_BACKEND_URL}/api/v1`
  : "https://qztc3d9hpg.us-east-1.awsapprunner.com/api/v1";

async function getToken(): Promise<string> {
  const auth = getAuth();
  const user = auth.currentUser;
  if (!user) throw new Error("Not authenticated");
  return user.getIdToken();
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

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
  end_time?: string;
  max_participants: number;
  join_token: string;
  host_id: string;
  org_id?: string;
  room_id?: string;
  is_recording_enabled: boolean;
  created_at: string;
}

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface JoinMeetingResponse {
  meeting: Meeting;
  iceServers: IceServer[];
}

export interface CreateMeetingBody {
  title: string;
  maxParticipants?: number;
}

export const meetingApi = {
  create: (body: CreateMeetingBody) =>
    apiFetch<Meeting>("/meetings", {
      method: "POST",
      body: JSON.stringify({ maxParticipants: 100, ...body }),
    }),

  join: (token: string) =>
    apiFetch<JoinMeetingResponse>(`/meetings/join/${token}`),

  end: (id: string) =>
    apiFetch<{ success: boolean }>(`/meetings/${id}/end`, {
      method: "POST",
    }),

  healthCheck: () =>
    fetch(`${import.meta.env.VITE_BACKEND_URL ?? "https://qztc3d9hpg.us-east-1.awsapprunner.com"}/health`)
      .then((r) => r.json() as Promise<{ status: string }>),
};
