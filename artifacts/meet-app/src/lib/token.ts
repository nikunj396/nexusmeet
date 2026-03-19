export type BackendAuthProvider = "email" | "google" | "github";

const COOKIE_NAME = "meet_auth_token";

const BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string) ||
  "https://nyfk9tpdmr.ap-northeast-1.awsapprunner.com";

async function derivePassword(email: string): Promise<string> {
  const secret = (import.meta.env.VITE_JWT_SECRET as string) || "meet-stable-key";
  const data = new TextEncoder().encode(email + "::" + secret);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function setTokenCookie(token: string) {
  const maxAge = 7 * 24 * 60 * 60;
  document.cookie = `${COOKIE_NAME}=${token}; max-age=${maxAge}; path=/; SameSite=Strict`;
}

export function getStoredToken(): string | null {
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`)
  );
  return match ? decodeURIComponent(match[1]) : null;
}

export function clearStoredToken() {
  document.cookie = `${COOKIE_NAME}=; max-age=0; path=/;`;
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

async function callLogin(email: string, password: string): Promise<string> {
  const res = await fetch(`${BACKEND_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Login failed (${res.status})`);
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
  if (!res.ok) throw new Error(data.error || `Register failed (${res.status})`);
  return data.token as string;
}

export async function ensureBackendToken(
  _firebaseUid: string,
  email: string,
  authProvider: BackendAuthProvider
): Promise<string> {
  const existing = getStoredToken();
  if (existing) return existing;

  const password = await derivePassword(email);

  try {
    const token = await callLogin(email, password);
    setTokenCookie(token);
    return token;
  } catch {
    // User not registered yet
  }

  try {
    const token = await callRegister(email, password, authProvider);
    setTokenCookie(token);
    return token;
  } catch (err: any) {
    const msg = (err.message ?? "").toLowerCase();
    if (
      msg.includes("already registered") ||
      msg.includes("already exists") ||
      msg.includes("duplicate")
    ) {
      // Registered but password hash changed — re-derive should always match,
      // so this is a backend state issue. Re-login with same derived password.
      try {
        const token = await callLogin(email, password);
        setTokenCookie(token);
        return token;
      } catch {
        throw new Error(
          "Could not sign in to the meeting server. Please sign out and sign in again."
        );
      }
    }
    throw err;
  }
}
