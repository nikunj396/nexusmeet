import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type AuthProvider = "email" | "google" | "github";

export async function getUserByEmail(email: string) {
  const { data, error } = await supabase
    .from("users")
    .select("id, email, auth_provider")
    .eq("email", email)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function createUserInDb(
  email: string,
  provider: AuthProvider,
  firebaseUid: string
) {
  const { data: existingUser } = await supabase
    .from("users")
    .select("id, email, auth_provider")
    .eq("email", email)
    .maybeSingle();

  if (existingUser) return existingUser;

  const { data, error } = await supabase
    .from("users")
    .insert({
      email,
      auth_provider: provider,
      is_verified: provider !== "email",
      password_hash: firebaseUid,
    })
    .select("id, email, auth_provider")
    .single();

  if (error) throw error;
  return data;
}
