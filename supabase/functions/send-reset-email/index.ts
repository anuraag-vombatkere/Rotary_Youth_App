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

  let body: { email: string; redirectTo: string }
  try { body = await req.json() } catch { return json({ error: "Invalid JSON" }, 400) }

  const { email, redirectTo } = body
  if (!email || !redirectTo) return json({ error: "email and redirectTo are required" }, 400)

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  )

  // Generate a signed recovery link via the admin API
  const { data, error } = await supabase.auth.admin.generateLink({
    type: "recovery",
    email,
    options: { redirectTo },
  })

  if (error) return json({ error: error.message }, 400)

  const resetUrl = data.properties.action_link

  const emailRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "Rotary Youth App <noreply@ryapp.org>",
      to: [email],
      subject: "Reset your password — Rotary Youth App",
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
          <div style="background-color:#17458f;display:inline-block;padding:10px 18px;border-radius:8px;margin-bottom:16px"><img src="https://ryapp.org/rotary-logo-full.png" alt="Rotary" width="140" style="display:block"/></div>
          <h2 style="color:#17458f;margin:0 0 8px">Reset your password</h2>
          <p style="color:#374151;margin:0 0 16px">
            We received a request to reset the password for your Rotary Youth App account.
            Click the button below to choose a new password.
          </p>
          <p style="color:#374151;margin:0 0 24px">
            This link expires in <strong>1 hour</strong>. If you didn't request a password reset,
            you can safely ignore this email — your password will not change.
          </p>
          <a href="${resetUrl}"
             style="display:inline-block;background:#17458f;color:#fff;font-weight:600;
                    padding:12px 24px;border-radius:8px;text-decoration:none;margin-bottom:24px">
            Reset password
          </a>
          <p style="color:#9ca3af;font-size:13px;margin:0">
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
