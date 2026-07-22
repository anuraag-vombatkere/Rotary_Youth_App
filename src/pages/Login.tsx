import { useState } from "react"
import { useNavigate, Link, useSearchParams } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
})

type LoginValues = z.infer<typeof loginSchema>

const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
})

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

export function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState<"login" | "forgot">("login")
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isRegistered = searchParams.get("registered") === "true"
  const isDeleted = searchParams.get("error") === "deleted"

  const {
    register: registerLogin,
    handleSubmit: handleLoginSubmit,
    formState: { errors: loginErrors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  })

  const {
    register: registerForgot,
    handleSubmit: handleForgotSubmit,
    formState: { errors: forgotErrors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
  })

  async function onLoginSubmit(values: LoginValues) {
    setIsSubmitting(true)
    setSubmitError(null)
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })
    setIsSubmitting(false)
    if (error) { setSubmitError(error.message); return }
    navigate("/dashboard")
  }

  async function onForgotPasswordSubmit(values: ForgotPasswordValues) {
    setIsSubmitting(true)
    setSubmitError(null)
    setSuccessMessage(null)

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

    const res = await fetch(`${supabaseUrl}/functions/v1/send-reset-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({
        email: values.email,
        redirectTo: `${window.location.origin}/reset-password`,
      }),
    })

    setIsSubmitting(false)

    if (!res.ok) {
      const data = await res.json()
      setSubmitError(data.error ?? "Failed to send reset email. Please try again.")
      return
    }

    setSuccessMessage("Check your email for a password reset link. It may take a few minutes to arrive.")
  }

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
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#17458f]">
      {/* ── Left panel (desktop only) ── */}
      <div className="hidden lg:flex lg:w-[42%] bg-[#17458f] flex-col items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-20 w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute top-1/2 right-0 w-48 h-48 rounded-full bg-[#f7a81b]/10 translate-x-1/2 -translate-y-1/2" />

        <div className="relative z-10 text-center max-w-xs">
          <img src="/rotary-logo-full.png" alt="Rotary International" className="w-48 mx-auto mb-6 object-contain" />
          <h1 className="text-3xl font-bold text-white mb-4 tracking-tight">Rotary Youth App</h1>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="flex flex-col items-center gap-2">
              <img src="/interact-logo.png" alt="Interact" className="h-16 object-contain" />
              <div className="text-center leading-tight">
                <div className="text-lg font-bold text-[#f7a81b]">26</div>
                <div className="text-white/60 text-[10px] uppercase tracking-wide">Clubs</div>
              </div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <img src="/rotaract-logo.png" alt="Rotaract" className="h-16 object-contain" />
              <div className="text-center leading-tight">
                <div className="text-lg font-bold text-[#f7a81b]">3</div>
                <div className="text-white/60 text-[10px] uppercase tracking-wide">Clubs</div>
              </div>
            </div>
          </div>
          <div className="w-12 h-0.5 bg-[#f7a81b] mx-auto mb-6" />
          <p className="text-white/70 text-sm leading-relaxed">
            Connecting Interact and Rotaract clubs across Singapore through meaningful volunteer service.
          </p>
        </div>
        <div className="absolute bottom-6 text-white/30 text-xs">Rotary International District 3310</div>
      </div>

      {/* ── Mobile hero ── */}
      <div className="lg:hidden relative overflow-hidden pt-14 pb-10 px-6 flex flex-col items-center">
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/5" />
        <div className="absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-white/5" />
        <div className="absolute top-1/2 right-0 w-28 h-28 rounded-full bg-[#f7a81b]/10 translate-x-1/2 -translate-y-1/2" />
        <img src="/rotary-logo-full.png" alt="Rotary International" className="relative w-36 mb-4 object-contain" />
        <h1 className="relative text-2xl font-bold text-white tracking-tight">Rotary Youth App</h1>
        <div className="relative grid grid-cols-2 gap-4 mt-3 w-full max-w-[240px]">
          <div className="flex flex-col items-center gap-1.5">
            <img src="/interact-logo.png" alt="Interact" className="h-12 object-contain" />
            <div className="text-center leading-tight">
              <div className="text-xs font-bold text-[#f7a81b]">26</div>
              <div className="text-white/60 text-[9px] uppercase tracking-wide">Clubs</div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <img src="/rotaract-logo.png" alt="Rotaract" className="h-12 object-contain" />
            <div className="text-center leading-tight">
              <div className="text-xs font-bold text-[#f7a81b]">3</div>
              <div className="text-white/60 text-[9px] uppercase tracking-wide">Clubs</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Form panel ── */}
      <div className="flex-1 bg-white rounded-t-3xl lg:rounded-none flex flex-col items-center justify-center py-8 px-4 lg:py-10 overflow-y-auto">
        <div className="w-full max-w-md">
          {isRegistered && mode === "login" && (
            <Alert className="mb-5 border-[#009739]/30 bg-[#009739]/10">
              <AlertDescription className="text-[#009739] text-sm">
                Account created successfully! Please log in with your credentials.
              </AlertDescription>
            </Alert>
          )}

          {isDeleted && mode === "login" && (
            <Alert className="mb-5 border-[#e02927]/30 bg-[#e02927]/10">
              <AlertDescription className="text-[#e02927] text-sm">
                This account no longer exists. It may have been deleted.
              </AlertDescription>
            </Alert>
          )}

          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[#17458f]">
              {mode === "login" ? "Welcome back" : "Reset your password"}
            </h2>
            <p className="text-[#898a8d] text-sm mt-1">
              {mode === "login"
                ? "Sign in to access your volunteer dashboard"
                : "Enter your email to receive a password reset link"}
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-[#d6d1ca] px-6 py-6">
            {mode === "login" ? (
              <form onSubmit={handleLoginSubmit(onLoginSubmit)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-[#54565a]">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@gmail.com"
                    className="h-11"
                    {...registerLogin("email")}
                  />
                  {loginErrors.email && (
                    <p className="text-xs text-[#e02927]">{loginErrors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-[#54565a]">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    className="h-11"
                    {...registerLogin("password")}
                  />
                  {loginErrors.password && (
                    <p className="text-xs text-[#e02927]">{loginErrors.password.message}</p>
                  )}
                </div>

                {submitError && (
                  <Alert variant="destructive">
                    <AlertDescription>{submitError}</AlertDescription>
                  </Alert>
                )}

                <Button
                  type="submit"
                  className="w-full h-11 text-sm font-semibold mt-1"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Signing in…" : "Sign in"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleForgotSubmit(onForgotPasswordSubmit)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="forgot-email" className="text-[#54565a]">Email address</Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    placeholder="you@gmail.com"
                    className="h-11"
                    {...registerForgot("email")}
                  />
                  {forgotErrors.email && (
                    <p className="text-xs text-[#e02927]">{forgotErrors.email.message}</p>
                  )}
                </div>

                {submitError && (
                  <Alert variant="destructive">
                    <AlertDescription>{submitError}</AlertDescription>
                  </Alert>
                )}

                {successMessage && (
                  <Alert className="border-[#009739]/30 bg-[#009739]/10">
                    <AlertDescription className="text-[#009739] text-sm">
                      {successMessage}
                    </AlertDescription>
                  </Alert>
                )}

                <Button
                  type="submit"
                  className="w-full h-11 text-sm font-semibold"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Sending…" : "Send reset link"}
                </Button>
              </form>
            )}
          </div>

          <div className="mt-5 flex flex-col items-center gap-2.5">
            {mode === "login" ? (
              <>
                <p className="text-sm text-[#898a8d]">
                  Don't have an account?{" "}
                  <Link to="/signup" className="text-[#0067c8] hover:underline font-semibold">
                    Create one
                  </Link>
                </p>
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="text-sm text-[#0067c8] hover:underline font-semibold"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode("login")
                  setSubmitError(null)
                  setSuccessMessage(null)
                }}
                className="text-sm text-[#0067c8] hover:underline font-semibold"
              >
                Back to sign in
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
