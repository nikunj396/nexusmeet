import React, { createContext, useContext, useEffect, useState } from "react";
import {
  User,
  onAuthStateChanged,
  signOut,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
} from "firebase/auth";
import { auth, googleProvider, githubProvider } from "@/lib/firebase";
import { getUserByEmail, createUserInDb } from "@/lib/supabase";

type DbAuthProvider = "email" | "google" | "github";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithGithub: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<{ needsVerification: boolean }>;
  signUpWithProvider: (provider: "google" | "github", password: string) => Promise<void>;
  logout: () => Promise<void>;
  checkProviderForEmail: (email: string) => Promise<DbAuthProvider | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthContextProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  const checkProviderForEmail = async (email: string): Promise<DbAuthProvider | null> => {
    const dbUser = await getUserByEmail(email);
    if (!dbUser) return null;
    return dbUser.auth_provider as DbAuthProvider;
  };

  const signInWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const email = result.user.email!;
    const dbUser = await getUserByEmail(email);
    if (dbUser && dbUser.auth_provider !== "google") {
      await signOut(auth);
      throw new Error("PROVIDER_MISMATCH");
    }
    await createUserInDb(email, "google", result.user.uid);
  };

  const signInWithGithub = async () => {
    const result = await signInWithPopup(auth, githubProvider);
    const email = result.user.email!;
    const dbUser = await getUserByEmail(email);
    if (dbUser && dbUser.auth_provider !== "github") {
      await signOut(auth);
      throw new Error("PROVIDER_MISMATCH");
    }
    await createUserInDb(email, "github", result.user.uid);
  };

  const signInWithEmail = async (email: string, password: string) => {
    const dbUser = await getUserByEmail(email);
    if (!dbUser) {
      throw new Error("ACCOUNT_NOT_FOUND");
    }
    if (dbUser.auth_provider !== "email") {
      throw new Error("PROVIDER_MISMATCH");
    }
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signUpWithEmail = async (email: string, password: string): Promise<{ needsVerification: boolean }> => {
    const dbUser = await getUserByEmail(email);
    if (dbUser) {
      throw new Error("EMAIL_EXISTS");
    }
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(result.user);
    await createUserInDb(email, "email", result.user.uid);
    await signOut(auth);
    return { needsVerification: true };
  };

  const signUpWithProvider = async (provider: "google" | "github", _password: string) => {
    const firebaseProvider = provider === "google" ? googleProvider : githubProvider;
    const result = await signInWithPopup(auth, firebaseProvider);
    const email = result.user.email!;
    const dbUser = await getUserByEmail(email);
    if (dbUser) {
      await signOut(auth);
      throw new Error("EMAIL_EXISTS");
    }
    await createUserInDb(email, provider, result.user.uid);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signInWithGoogle,
        signInWithGithub,
        signInWithEmail,
        signUpWithEmail,
        signUpWithProvider,
        logout,
        checkProviderForEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthContextProvider");
  return ctx;
}
