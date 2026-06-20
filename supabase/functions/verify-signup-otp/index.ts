import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  })
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS })

  let body: { email: string; otp: string }
  try { body = await req.json() } catch { return json({ error: "Invalid JSON" }, 400) }

  const { email, otp } = body
  if (!email || !otp) return json({ error: "email and otp are required" }, 400)

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  )

  const { data } = await supabase
    .from("otp_verifications")
    .select("otp, expires_at")
    .eq("email", email)
    .maybeSingle()

  if (!data) return json({ error: "No verification code found. Please request a new one." }, 400)

  if (new Date(data.expires_at) < new Date()) {
    await supabase.from("otp_verifications").delete().eq("email", email)
    return json({ error: "Code has expired. Please request a new one." }, 400)
  }

  if (data.otp !== otp.trim()) {
    return json({ error: "Incorrect code. Please try again." }, 400)
  }

  // One-time use — delete immediately
  await supabase.from("otp_verifications").delete().eq("email", email)

  return json({ ok: true, verified: true })
})
