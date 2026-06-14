import { createClient } from "@supabase/supabase-js"

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string || ""
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string || ""

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

// Only create client if configured; use a dummy client if not
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : (createClient("https://placeholder.supabase.co", "placeholder-key") as any)
