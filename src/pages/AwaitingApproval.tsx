import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"

export function AwaitingApproval() {
  const navigate = useNavigate()
  const [userRole, setUserRole] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false)
      return
    }

    async function checkApprovalStatus() {
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.user?.id) {
        navigate("/login")
        return
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, approved")
        .eq("id", session.user.id)
        .single()

      if (!profile) {
        setIsLoading(false)
        return
      }

      setUserRole(profile.role)

      // If approved, redirect to dashboard
      if (profile.approved) {
        navigate("/dashboard")
      }

      setIsLoading(false)
    }

    checkApprovalStatus()
  }, [navigate])

  const roleMessages: Record<string, { approver: string; description: string }> = {
    member: {
      approver: "Teacher Advisor or BOD",
      description: "Your Interactor account is pending approval",
    },
    bod: {
      approver: "Teacher Advisor",
      description: "Your Board of Directors account is under review",
    },
    advisor: {
      approver: "Rotarian",
      description: "Your Teacher Advisor account is under review",
    },
    rotarian: {
      approver: "Existing Rotarian",
      description: "Your Super Admin account must be manually activated",
    },
  }

  const currentRole = userRole ? roleMessages[userRole] : null

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <Alert variant="warning">
            <AlertDescription>
              <strong>Supabase is not configured.</strong> Fill in{" "}
              <code className="font-mono text-xs bg-[#f7a81b]/15 px-1 rounded">.env.local</code> with your{" "}
              <code className="font-mono text-xs bg-[#f7a81b]/15 px-1 rounded">VITE_SUPABASE_URL</code> and{" "}
              <code className="font-mono text-xs bg-[#f7a81b]/15 px-1 rounded">VITE_SUPABASE_ANON_KEY</code>, then restart the dev server.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex">
      {/* ── Left panel (desktop only) ── */}
      <div className="hidden lg:flex lg:w-[42%] bg-[#17458f] flex-col items-center justify-center p-12 relative overflow-hidden">
        {/* Decorative background circles */}
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-20 w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute top-1/2 right-0 w-48 h-48 rounded-full bg-[#f7a81b]/10 translate-x-1/2 -translate-y-1/2" />

        <div className="relative z-10 text-center max-w-xs">
          {/* Logo */}
          <img src="/rotary-logo-full.png" alt="Rotary International" className="w-40 mx-auto mb-6 object-contain" />

          <h1 className="text-3xl font-bold text-white mb-1 tracking-tight">
            Rotary Youth App
          </h1>
          <p className="text-[#f7a81b] font-semibold text-sm uppercase tracking-widest mb-6">
            ICC Singapore
          </p>

          {/* Divider */}
          <div className="w-12 h-0.5 bg-[#f7a81b] mx-auto mb-6" />

          <p className="text-white/70 text-sm leading-relaxed">
            Connecting 27 Interact and Rotaract clubs across Singapore through meaningful volunteer service.
          </p>

          {/* Stats */}
          <div className="mt-10 grid grid-cols-3 gap-4">
            {[
              { value: "27", label: "Clubs" },
              { value: "5", label: "Roles" },
              { value: "SG", label: "Nation-wide" },
            ].map(({ value, label }) => (
              <div key={label} className="bg-white/10 rounded-xl p-3">
                <div className="text-xl font-bold text-[#f7a81b]">{value}</div>
                <div className="text-white/60 text-xs mt-0.5">{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom badge */}
        <div className="absolute bottom-6 text-white/30 text-xs">
          Rotary International District 3310
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 bg-white">
        {/* Mobile header */}
        <div className="flex lg:hidden flex-col items-center mb-8">
          <div className="bg-[#17458f] rounded-xl px-4 py-2.5 mb-3">
            <img src="/rotary-logo-full.png" alt="Rotary International" className="w-28 object-contain" />
          </div>
          <h1 className="text-xl font-bold text-[#17458f]">Rotary Youth App</h1>
          <p className="text-[#f7a81b] text-xs font-semibold uppercase tracking-widest">ICC Singapore</p>
        </div>

        <div className="w-full max-w-md">
          {isLoading ? (
            <Card className="shadow-sm border-[#d0cfcd]">
              <CardContent className="px-6 py-12 text-center">
                <div className="inline-flex animate-spin">
                  <div className="w-8 h-8 border-4 border-[#17458f] border-t-[#f7a81b] rounded-full" />
                </div>
                <p className="text-[#898a8d] text-sm mt-4">Checking approval status…</p>
              </CardContent>
            </Card>
          ) : currentRole ? (
            <Card className="shadow-sm border-[#d0cfcd]">
              <CardHeader className="text-center pb-2">
                <h2 className="text-2xl font-bold text-[#17458f]">Account Pending</h2>
              </CardHeader>

              <CardContent className="px-6 pb-6">
                <div className="flex justify-center mb-6">
                  <div className="w-16 h-16 rounded-full bg-[#f7a81b]/15 flex items-center justify-center">
                    <span className="text-3xl">⏳</span>
                  </div>
                </div>

                <div className="text-center mb-6 space-y-2">
                  <p className="text-[#54565a] font-medium">{currentRole.description}</p>
                  <p className="text-sm text-[#898a8d]">
                    A <span className="font-semibold text-[#54565a]">{currentRole.approver}</span> will review your account request and send you an email confirmation.
                  </p>
                </div>

                <Alert className="mb-6 border-[#f7a81b]/30 bg-[#f7a81b]/10">
                  <AlertDescription className="text-[#f7a81b] text-sm">
                    This typically takes 24-48 hours. Check your email (including spam folder) for updates.
                  </AlertDescription>
                </Alert>

                <div className="space-y-3">
                  <Button
                    onClick={() => {
                      supabase.auth.signOut()
                      navigate("/login")
                    }}
                    className="w-full h-10 text-sm font-semibold"
                  >
                    Return to Sign In
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
