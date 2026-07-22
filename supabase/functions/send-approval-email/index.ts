import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const RESEND_API_URL = "https://api.resend.com/emails"
const FROM_EMAIL = "noreply@ryapp.org"
const FROM_NAME = "Rotary Youth App"

const ROLE_LABELS: Record<string, string> = {
  member: "Interactor / Rotaractor",
  bod: "Board of Directors (BOD)",
  advisor: "Teacher Advisor",
  rotarian: "Rotarian",
}

const APPROVER_LABELS: Record<string, string> = {
  bod: "your club's Teacher Advisor",
  advisor: "a Rotarian administrator",
  rotarian: "a Rotarian administrator",
}

function buildWelcomeEmail(name: string, role: string) {
  const roleLabel = ROLE_LABELS[role] ?? role
  const approverLabel = APPROVER_LABELS[role] ?? "an administrator"
  return {
    subject: `Welcome to Rotary Youth App — account pending approval`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
        <div style="background-color:#17458f;display:inline-block;padding:10px 18px;border-radius:8px;margin-bottom:16px"><img src="https://ryapp.org/rotary-logo-full.png" alt="Rotary" width="140" style="display:block"/></div>
        <h2 style="color:#17458f;margin:0 0 8px">Welcome, ${name}!</h2>
        <p style="color:#374151;margin:0 0 16px">
          Your <strong>${roleLabel}</strong> account has been created on the Rotary Youth App.
        </p>
        <p style="color:#374151;margin:0 0 16px">
          Your account is now pending approval from ${approverLabel}. You'll receive another
          email as soon as your account is approved and you can sign in.
        </p>
        <p style="color:#374151;margin:0 0 24px">
          This typically takes 24–48 hours. If you have any questions, contact your club administrator directly.
        </p>
        <p style="color:#9ca3af;font-size:13px;margin:0">
          Rotary Youth App — ICC Singapore
        </p>
      </div>
    `,
  }
}

function buildApprovedEmail(name: string, role: string) {
  const roleLabel = ROLE_LABELS[role] ?? role
  const approverLabel = APPROVER_LABELS[role] ?? "an administrator"
  return {
    subject: `Your account has been approved — Rotary Youth App`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
        <div style="background-color:#17458f;display:inline-block;padding:10px 18px;border-radius:8px;margin-bottom:16px"><img src="https://ryapp.org/rotary-logo-full.png" alt="Rotary" width="140" style="display:block"/></div>
        <h2 style="color:#17458f;margin:0 0 8px">Account Approved</h2>
        <p style="color:#374151;margin:0 0 16px">Hi ${name},</p>
        <p style="color:#374151;margin:0 0 16px">
          Your <strong>${roleLabel}</strong> account on the Rotary Youth App has been
          approved by ${approverLabel}. You can now sign in and access all features
          available to your role.
        </p>
        <a href="https://ryapp.org/login"
           style="display:inline-block;background:#17458f;color:#fff;font-weight:600;
                  padding:12px 24px;border-radius:8px;text-decoration:none;margin-bottom:24px">
          Sign in now
        </a>
        <p style="color:#9ca3af;font-size:13px;margin:0">
          If you did not create an account, please ignore this email.
        </p>
      </div>
    `,
  }
}

function buildPromotedEmail(name: string) {
  return {
    subject: `You've been promoted to BOD — Rotary Youth App`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
        <div style="background-color:#17458f;display:inline-block;padding:10px 18px;border-radius:8px;margin-bottom:16px"><img src="https://ryapp.org/rotary-logo-full.png" alt="Rotary" width="140" style="display:block"/></div>
        <h2 style="color:#17458f;margin:0 0 8px">Congratulations!</h2>
        <p style="color:#374151;margin:0 0 16px">Hi ${name},</p>
        <p style="color:#374151;margin:0 0 16px">
          Your Teacher Advisor has promoted you to <strong>Board of Directors (BOD)</strong>
          on the Rotary Youth App. You now have access to BOD features including event
          creation and club management.
        </p>
        <a href="https://ryapp.org/login"
           style="display:inline-block;background:#17458f;color:#fff;font-weight:600;
                  padding:12px 24px;border-radius:8px;text-decoration:none;margin-bottom:24px">
          Sign in now
        </a>
        <p style="color:#9ca3af;font-size:13px;margin:0">
          Rotary Youth App — ICC Singapore
        </p>
      </div>
    `,
  }
}

function buildRegistrationConfirmedEmail(name: string, eventTitle: string, eventDate: string) {
  const formatted = new Date(eventDate).toLocaleDateString("en-SG", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  })
  const time = new Date(eventDate).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })
  return {
    subject: `Registration confirmed — ${eventTitle}`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
        <div style="background-color:#17458f;display:inline-block;padding:10px 18px;border-radius:8px;margin-bottom:16px"><img src="https://ryapp.org/rotary-logo-full.png" alt="Rotary" width="140" style="display:block"/></div>
        <h2 style="color:#17458f;margin:0 0 8px">Registration Confirmed!</h2>
        <p style="color:#374151;margin:0 0 16px">Hi ${name},</p>
        <p style="color:#374151;margin:0 0 16px">
          Your registration for <strong>${eventTitle}</strong> has been confirmed.
        </p>
        <div style="background:#f0f7ff;border-left:4px solid #17458f;padding:12px 16px;border-radius:4px;margin:0 0 20px">
          <p style="color:#17458f;font-weight:600;margin:0 0 4px">${eventTitle}</p>
          <p style="color:#374151;font-size:14px;margin:0">${formatted} &middot; ${time}</p>
        </div>
        <p style="color:#374151;margin:0 0 24px">
          We look forward to seeing you there! If you are unable to attend due to an emergency,
          please contact the project coordinator as soon as possible.
        </p>
        <p style="color:#9ca3af;font-size:13px;margin:0">
          Rotary Youth App — ICC Singapore
        </p>
      </div>
    `,
  }
}

function buildCancellationApprovedEmail(name: string, eventTitle: string, eventDate: string, reason: string) {
  const formatted = new Date(eventDate).toLocaleDateString("en-SG", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  })
  const time = new Date(eventDate).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })
  return {
    subject: `Cancellation confirmed — ${eventTitle}`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
        <div style="background-color:#17458f;display:inline-block;padding:10px 18px;border-radius:8px;margin-bottom:16px"><img src="https://ryapp.org/rotary-logo-full.png" alt="Rotary" width="140" style="display:block"/></div>
        <h2 style="color:#17458f;margin:0 0 8px">Cancellation Confirmed</h2>
        <p style="color:#374151;margin:0 0 16px">Hi ${name},</p>
        <p style="color:#374151;margin:0 0 16px">
          Your cancellation request for <strong>${eventTitle}</strong> has been approved.
          You have been removed from the attendee list.
        </p>
        <div style="background:#f9fafb;border-left:4px solid #d1d5db;padding:12px 16px;border-radius:4px;margin:0 0 20px">
          <p style="color:#6b7280;font-size:13px;margin:0 0 4px">Event</p>
          <p style="color:#17458f;font-weight:600;margin:0 0 4px">${eventTitle}</p>
          <p style="color:#374151;font-size:14px;margin:0 0 8px">${formatted} &middot; ${time}</p>
          <p style="color:#6b7280;font-size:13px;margin:0 0 4px">Your reason</p>
          <p style="color:#374151;font-size:14px;margin:0">${reason}</p>
        </div>
        <p style="color:#374151;margin:0 0 24px">
          We hope to see you at future events. If you have any questions, contact your club coordinator.
        </p>
        <p style="color:#9ca3af;font-size:13px;margin:0">
          Rotary Youth App — ICC Singapore
        </p>
      </div>
    `,
  }
}

function buildDeniedEmail(name: string, role: string) {
  const roleLabel = ROLE_LABELS[role] ?? role
  return {
    subject: `Account request update — Rotary Youth App`,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
        <div style="background-color:#17458f;display:inline-block;padding:10px 18px;border-radius:8px;margin-bottom:16px"><img src="https://ryapp.org/rotary-logo-full.png" alt="Rotary" width="140" style="display:block"/></div>
        <h2 style="color:#17458f;margin:0 0 8px">Account Request Update</h2>
        <p style="color:#374151;margin:0 0 16px">Hi ${name},</p>
        <p style="color:#374151;margin:0 0 16px">
          Unfortunately your request to join the Rotary Youth App as a
          <strong>${roleLabel}</strong> has not been approved at this time.
        </p>
        <p style="color:#374151;margin:0 0 24px">
          If you believe this is an error, please contact your club administrator directly.
        </p>
        <p style="color:#9ca3af;font-size:13px;margin:0">
          Rotary Youth App — ICC Singapore
        </p>
      </div>
    `,
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    })
  }

  const resendKey = Deno.env.get("RESEND_API_KEY")
  if (!resendKey) {
    return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }

  let body: {
    email: string
    name: string
    decision: "approved" | "denied" | "promoted" | "welcome" | "registration_confirmed" | "cancellation_approved"
    role: string
    event_title?: string
    event_date?: string
    cancellation_reason?: string
  }
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    })
  }

  const { email, name, decision, role, event_title, event_date, cancellation_reason } = body
  if (!email || !name || !decision) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    })
  }

  const { subject, html } =
    decision === "cancellation_approved"
      ? buildCancellationApprovedEmail(name, event_title ?? "the event", event_date ?? "", cancellation_reason ?? "")
      : decision === "registration_confirmed"
      ? buildRegistrationConfirmedEmail(name, event_title ?? "the event", event_date ?? "")
      : decision === "welcome"
      ? buildWelcomeEmail(name, role)
      : decision === "promoted"
      ? buildPromotedEmail(name)
      : decision === "approved"
      ? buildApprovedEmail(name, role)
      : buildDeniedEmail(name, role)

  const res = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `${FROM_NAME} <${FROM_EMAIL}>`,
      to: [email],
      subject,
      html,
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    return new Response(JSON.stringify({ error: text }), {
      status: res.status,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    })
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  })
})
