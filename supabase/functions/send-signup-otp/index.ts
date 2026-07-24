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

  const resendKey = Deno.env.get("RESEND_API_KEY")
  if (!resendKey) return json({ error: "RESEND_API_KEY not configured" }, 500)

  let body: { email: string; name: string }
  try { body = await req.json() } catch { return json({ error: "Invalid JSON" }, 400) }

  const { email, name } = body
  if (!email || !name) return json({ error: "email and name are required" }, 400)

  // School/edu email addresses are not allowed — personal email only. Kept in sync with
  // src/lib/emailValidation.ts (duplicated here since edge functions deploy independently).
  if (/\.edu(\.[a-z]{2,})?$/i.test(email.trim())) {
    return json({ error: "School/edu email addresses aren't allowed — please use a personal email address." }, 400)
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  )

  // 60-second cooldown per email
  const { data: existing } = await supabase
    .from("otp_verifications")
    .select("created_at")
    .eq("email", email)
    .maybeSingle()

  if (existing) {
    const elapsed = Date.now() - new Date(existing.created_at).getTime()
    if (elapsed < 60_000) {
      return json({ error: "Please wait before requesting another code." }, 429)
    }
  }

  const otp = Math.floor(100_000 + Math.random() * 900_000).toString()
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()

  const { error: dbErr } = await supabase
    .from("otp_verifications")
    .upsert({ email, otp, expires_at: expiresAt, created_at: new Date().toISOString() })

  if (dbErr) return json({ error: dbErr.message }, 500)

  const emailRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "Rotary Youth App <noreply@ryapp.org>",
      to: [email],
      subject: "Your verification code — Rotary Youth App",
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
          <div style="background-color:#17458f;display:inline-block;padding:10px 18px;border-radius:8px;margin-bottom:16px"><img src="https://ryapp.org/rotary-logo-full.png" alt="Rotary" width="140" style="display:block"/></div>
          <h2 style="color:#17458f;margin:0 0 8px">Verify your email</h2>
          <p style="color:#374151;margin:0 0 16px">Hi ${name},</p>
          <p style="color:#374151;margin:0 0 24px">
            Enter the code below to verify your email address and create your Rotary Youth App account.
            This code expires in <strong>10 minutes</strong>.
          </p>
          <div style="background:#f3f4f6;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px">
            <span style="font-size:36px;font-weight:700;letter-spacing:0.3em;color:#17458f;font-family:monospace">
              ${otp}
            </span>
          </div>
          <p style="color:#9ca3af;font-size:13px;margin:0">
            If you did not request this, you can safely ignore this email.
          </p>
          <p style="color:#9ca3af;font-size:13px;margin:8px 0 0">
            Rotary Youth App — ICC Singapore
          </p>
        </div>
      `,
    }),
  })

  if (!emailRes.ok) {
    const text = await emailRes.text()
    return json({ error: text }, emailRes.status)
  }

  return json({ ok: true })
})
