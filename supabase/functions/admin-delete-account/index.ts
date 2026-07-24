import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })

  const authHeader = req.headers.get("Authorization")
  if (!authHeader) {
    return new Response(JSON.stringify({ error: "Missing authorization header" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  let targetId: string | undefined
  try {
    const body = await req.json()
    targetId = body?.profileId
  } catch {
    // no body or not JSON
  }
  if (!targetId) {
    return new Response(JSON.stringify({ error: "profileId required" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  // Delete the profile as the calling user — RLS enforces that only someone
  // authorized to deny this specific pending profile (advisor/BOD/rotarian/YSD/
  // super admin, per the existing approval-chain policies) can succeed here.
  const supabaseCaller = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  )
  const { data: deletedRows, error: deleteError } = await supabaseCaller
    .from("profiles")
    .delete()
    .eq("id", targetId)
    .select("id")

  if (deleteError) {
    return new Response(JSON.stringify({ error: deleteError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }
  if (!deletedRows || deletedRows.length === 0) {
    return new Response(JSON.stringify({ error: "Not authorized to deny this account" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  // The RLS-gated delete above proved the caller is authorized. Now remove the
  // auth.users row too (service role), so the denied applicant's email is fully
  // freed up and they can sign up again.
  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  )
  const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(targetId)
  if (authDeleteError) {
    return new Response(JSON.stringify({ error: authDeleteError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  })
})
