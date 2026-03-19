import { SignJWT, jwtVerify } from "jose";

const STORAGE_KEY = "meet_auth_token";
const JWT_SECRET = import.meta.env.VITE_JWT_SECRET as string;

function getSecretKey() {
  return new TextEncoder().encode(JWT_SECRET);
}

export async function createBackendToken(userId: string, email: string): Promise<string> {
  const token = await new SignJWT({ id: userId, email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
  localStorage.setItem(STORAGE_KEY, token);
  return token;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

export function clearStoredToken() {
  localStorage.removeItem(STORAGE_KEY);
}

export async function ensureBackendToken(userId: string, email: string): Promise<string> {
  const existing = getStoredToken();
  if (existing) {
    try {
      await jwtVerify(existing, getSecretKey());
      return existing;
    } catch {
      // expired or invalid — regenerate
    }
  }
  return createBackendToken(userId, email);
}
