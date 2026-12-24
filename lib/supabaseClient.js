import { createClient } from "@supabase/supabase-js";
import { createDemoClient } from "./demo/client";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Demo mode = no real Supabase project yet. Everything runs in the browser
// against localStorage with seeded Pithoragarh demo data.
export function isDemoMode() {
  return (
    process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl.includes("placeholder")
  );
}

export const supabase = isDemoMode()
  ? createDemoClient()
  : createClient(supabaseUrl, supabaseAnonKey);

export function createPublicClient() {
  if (isDemoMode()) return createDemoClient();
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
