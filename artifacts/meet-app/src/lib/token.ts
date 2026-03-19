export type BackendAuthProvider = "email" | "google" | "github";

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

export function mapFirebaseProvider(providerId: string): BackendAuthProvider {
  if (providerId === "google.com") return "google";
  if (providerId === "github.com") return "github";
  return "email";
}

export function detectAuthProvider(
  providerData: { providerId: string }[]
): BackendAuthProvider {
  return mapFirebaseProvider(providerData?.[0]?.providerId ?? "password");
}

function saveToken(token: string, email: string) {
  localStorage.setItem(STORAGE_KEY, token);
  localStorage.setItem(STORAGE_EMAIL_KEY, email);
}

async function callLogin(email: string, password: string): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Login failed (${res.status})`);
  }
  return data.token as string;
}

async function callRegister(
  email: string,
  password: string,
  authProvider: BackendAuthProvider
): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, auth_provider: authProvider }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Register failed (${res.status})`);
  }
  return data.token as string;
}

export async function ensureBackendToken(
  firebaseUid: string,
  email: string,
  authProvider: BackendAuthProvider
): Promise<string> {
  const existing = getStoredToken();
  const storedEmail = localStorage.getItem(STORAGE_EMAIL_KEY);
  if (existing && storedEmail === email) {
    return existing;
  }

  const password = firebaseUid;

  // Step 1: Try login first (user may already exist)
  try {
    const token = await callLogin(email, password);
    saveToken(token, email);
    return token;
  } catch {
    // Login failed — user may not be registered yet, fall through to register
  }

  // Step 2: Try register (new user only)
  try {
    const token = await callRegister(email, password, authProvider);
    saveToken(token, email);
    return token;
  } catch (regErr: any) {
    const msg: string = regErr.message ?? "";
    // Backend says email is already registered → login should have worked
    // Show a clear message instead of the raw backend error
    if (
      msg.toLowerCase().includes("already registered") ||
      msg.toLowerCase().includes("already exists") ||
      msg.toLowerCase().includes("duplicate")
    ) {
      throw new Error(
        "Account already exists but credentials didn't match. Please sign out and sign in again."
      );
    }
    throw regErr;
  }
}
