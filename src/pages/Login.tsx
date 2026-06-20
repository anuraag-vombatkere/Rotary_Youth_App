import { useState } from "react"
import { useNavigate, Link, useSearchParams } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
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

  // Login form
  const {
    register: registerLogin,
    handleSubmit: handleLoginSubmit,
    formState: { errors: loginErrors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  })

  // Forgot password form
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

    if (error) {
      setSubmitError(error.message)
      return
    }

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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <Alert variant="warning">
            <AlertDescription>
              <strong>Supabase is not configured.</strong> Fill in{" "}
              <code className="font-mono text-xs bg-yellow-100 px-1 rounded">.env.local</code> with your{" "}
              <code className="font-mono text-xs bg-yellow-100 px-1 rounded">VITE_SUPABASE_URL</code> and{" "}
              <code className="font-mono text-xs bg-yellow-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code>, then restart the dev server.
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
          <img src="/rotary-logo.webp" alt="Rotary International" className="w-24 h-24 mx-auto mb-6 object-contain" />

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

      {/* ── Right panel — form ── */}
      <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 bg-gray-50 overflow-y-auto">
        {/* Mobile header (hidden on desktop) */}
        <div className="flex lg:hidden flex-col items-center mb-8">
          <img src="/rotary-logo.webp" alt="Rotary International" className="w-14 h-14 mb-3 object-contain" />
          <h1 className="text-xl font-bold text-[#17458f]">Rotary Youth App</h1>
          <p className="text-[#f7a81b] text-xs font-semibold uppercase tracking-widest">ICC Singapore</p>
        </div>

        <div className="w-full max-w-md">
          {isRegistered && mode === "login" && (
            <Alert className="mb-6 border-green-200 bg-green-50">
              <AlertDescription className="text-green-800 text-sm">
                Account created successfully! Please log in with your credentials.
              </AlertDescription>
            </Alert>
          )}

          {isDeleted && mode === "login" && (
            <Alert className="mb-6 border-red-200 bg-red-50">
              <AlertDescription className="text-red-800 text-sm">
                This account no longer exists. It may have been deleted.
              </AlertDescription>
            </Alert>
          )}

          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[#17458f]">
              {mode === "login" ? "Sign in to your account" : "Reset your password"}
            </h2>
            <p className="text-gray-500 text-sm mt-1">
              {mode === "login"
                ? "Access your volunteer dashboard"
                : "Enter your email to receive a password reset link"}
            </p>
          </div>

          <Card className="shadow-sm border-gray-200">
            <CardContent className="px-6 py-5">
              {mode === "login" ? (
                <form onSubmit={handleLoginSubmit(onLoginSubmit)} className="space-y-4">
                  {/* Email */}
                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-gray-700">
                      Personal Email address
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@gmail.com"
                      {...registerLogin("email")}
                    />
                    {loginErrors.email && (
                      <p className="text-xs text-red-600">{loginErrors.email.message}</p>
                    )}
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-gray-700">
                      Password
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="••••••••"
                      {...registerLogin("password")}
                    />
                    {loginErrors.password && (
                      <p className="text-xs text-red-600">{loginErrors.password.message}</p>
                    )}
                  </div>

                  {/* Error */}
                  {submitError && (
                    <Alert variant="destructive">
                      <AlertDescription>{submitError}</AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    className="w-full h-10 text-sm font-semibold"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Signing in…" : "Sign in"}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleForgotSubmit(onForgotPasswordSubmit)} className="space-y-4">
                  {/* Email */}
                  <div className="space-y-1.5">
                    <Label htmlFor="forgot-email" className="text-gray-700">
                      Email address
                    </Label>
                    <Input
                      id="forgot-email"
                      type="email"
                      placeholder="you@school.edu.sg"
                      {...registerForgot("email")}
                    />
                    {forgotErrors.email && (
                      <p className="text-xs text-red-600">{forgotErrors.email.message}</p>
                    )}
                  </div>

                  {/* Error */}
                  {submitError && (
                    <Alert variant="destructive">
                      <AlertDescription>{submitError}</AlertDescription>
                    </Alert>
                  )}

                  {/* Success */}
                  {successMessage && (
                    <Alert className="border-green-200 bg-green-50">
                      <AlertDescription className="text-green-800 text-sm">
                        {successMessage}
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    className="w-full h-10 text-sm font-semibold"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Sending…" : "Send reset link"}
                  </Button>
                </form>
              )}
            </CardContent>

            <CardFooter className="flex flex-col gap-2 justify-center pb-5 border-t border-gray-100 pt-4">
              {mode === "login" ? (
                <>
                  <p className="text-sm text-gray-500">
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
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  )
}
