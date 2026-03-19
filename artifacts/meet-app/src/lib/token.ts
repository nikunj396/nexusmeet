export type BackendAuthProvider = "email" | "google" | "github";

const BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string) ||
  "https://nyfk9tpdmr.ap-northeast-1.awsapprunner.com";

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

async function derivePassword(email: string): Promise<string> {
  const secret = (import.meta.env.VITE_JWT_SECRET as string) || "meet-stable-key";
  const data = new TextEncoder().encode(email + "::" + secret);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function callLogin(email: string, password: string): Promise<void> {
  const res = await fetch(`${BACKEND_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Login failed (${res.status})`);
}

async function callRegister(
  email: string,
  password: string,
  authProvider: BackendAuthProvider
): Promise<void> {
  const res = await fetch(`${BACKEND_URL}/auth/register`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, auth_provider: authProvider }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Register failed (${res.status})`);
}

export async function ensureBackendSession(
  _firebaseUid: string,
  email: string,
  authProvider: BackendAuthProvider
): Promise<void> {
  const password = await derivePassword(email);

  try {
    await callLogin(email, password);
    return;
  } catch {
    // User may not be registered yet
  }

  try {
    await callRegister(email, password, authProvider);
  } catch (err: any) {
    const msg = (err.message ?? "").toLowerCase();
    if (
      msg.includes("already registered") ||
      msg.includes("already exists") ||
      msg.includes("duplicate")
    ) {
      // Registered with same derived password → login should have worked
      // Retry login one final time
      try {
        await callLogin(email, password);
      } catch {
        throw new Error(
          "Could not authenticate with the meeting server. Please sign out and sign in again."
        );
      }
    } else {
      throw err;
    }
  }
}
