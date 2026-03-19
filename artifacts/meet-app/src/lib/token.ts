const STORAGE_KEY = "meet_auth_token";
const STORAGE_EMAIL_KEY = "meet_auth_email";

const BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string) ||
  "https://nyfk9tpdmr.ap-northeast-1.awsapprunner.com";

export function getStoredToken(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

export function clearStoredToken() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(STORAGE_EMAIL_KEY);
}

async function backendLogin(email: string, password: string): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Login failed: ${res.status}`);
  }
  const data = await res.json();
  return data.token as string;
}

async function backendRegister(email: string, password: string): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Register failed: ${res.status}`);
  }
  const data = await res.json();
  return data.token as string;
}

export async function ensureBackendToken(
  firebaseUid: string,
  email: string
): Promise<string> {
  const existing = getStoredToken();
  const storedEmail = localStorage.getItem(STORAGE_EMAIL_KEY);

  if (existing && storedEmail === email) {
    return existing;
  }

  const password = firebaseUid;

  let token: string;
  try {
    token = await backendLogin(email, password);
  } catch {
    token = await backendRegister(email, password);
  }

  localStorage.setItem(STORAGE_KEY, token);
  localStorage.setItem(STORAGE_EMAIL_KEY, email);
  return token;
}
