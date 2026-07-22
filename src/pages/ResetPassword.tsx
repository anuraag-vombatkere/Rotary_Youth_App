import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"

const schema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm: z.string().min(1, "Please confirm your password"),
  })
  .refine((d) => d.password === d.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  })

type FormValues = z.infer<typeof schema>

export function ResetPassword() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [invalidLink, setInvalidLink] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  // Supabase fires PASSWORD_RECOVERY when the reset link is opened.
  // The client automatically exchanges the token in the URL for a session.
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true)
      }
    })

    // Also check if we already have a recovery session (page reload case)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setReady(true)
    })

    // If no recovery event fires within 3 seconds the link is invalid/expired
    const timeout = setTimeout(() => {
      setReady((prev) => {
        if (!prev) setInvalidLink(true)
        return prev
      })
    }, 3000)

    return () => {
      subscription.unsubscribe()
      clearTimeout(timeout)
    }
  }, [])

  async function onSubmit(values: FormValues) {
    setIsSubmitting(true)
    setSubmitError(null)

    const { error } = await supabase.auth.updateUser({ password: values.password })

    setIsSubmitting(false)

    if (error) {
      setSubmitError(error.message)
      return
    }

    setDone(true)
    setTimeout(() => navigate("/login"), 2500)
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-[42%] bg-[#17458f] flex-col items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-20 w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute top-1/2 right-0 w-48 h-48 rounded-full bg-[#f7a81b]/10 translate-x-1/2 -translate-y-1/2" />
        <div className="relative z-10 text-center max-w-xs">
          <img src="/rotary-logo-full.png" alt="Rotary International" className="w-40 mx-auto mb-6 object-contain" />
          <h1 className="text-3xl font-bold text-white mb-1 tracking-tight">Rotary Youth App</h1>
          <p className="text-[#f7a81b] font-semibold text-sm uppercase tracking-widest mb-6">ICC Singapore</p>
          <div className="w-12 h-0.5 bg-[#f7a81b] mx-auto mb-6" />
          <p className="text-white/70 text-sm leading-relaxed">
            Connecting 27 Interact and Rotaract clubs across Singapore through meaningful volunteer service.
          </p>
        </div>
        <div className="absolute bottom-6 text-white/30 text-xs">Rotary International District 3310</div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 bg-white">
        <div className="lg:hidden flex flex-col items-center mb-8">
          <div className="bg-[#17458f] rounded-xl px-4 py-2.5 mb-3">
            <img src="/rotary-logo-full.png" alt="Rotary International" className="w-28 object-contain" />
          </div>
          <h1 className="text-xl font-bold text-[#17458f]">Rotary Youth App</h1>
          <p className="text-[#f7a81b] text-xs font-semibold uppercase tracking-widest">ICC Singapore</p>
        </div>

        <div className="w-full max-w-md">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[#17458f]">Set a new password</h2>
            <p className="text-[#898a8d] text-sm mt-1">Choose a strong password for your account</p>
          </div>

          {invalidLink ? (
            <Alert variant="destructive">
              <AlertDescription>
                This password reset link is invalid or has expired. Please request a new one from the{" "}
                <button
                  onClick={() => navigate("/login")}
                  className="underline font-semibold"
                >
                  login page
                </button>
                .
              </AlertDescription>
            </Alert>
          ) : done ? (
            <Alert className="border-[#009739]/30 bg-[#009739]/10">
              <AlertDescription className="text-[#009739]">
                Password updated successfully! Redirecting you to login…
              </AlertDescription>
            </Alert>
          ) : !ready ? (
            <Card className="shadow-sm border-[#d0cfcd]">
              <CardContent className="px-6 py-8 text-center">
                <div className="w-8 h-8 border-2 border-[#17458f] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-[#898a8d]">Verifying your reset link…</p>
              </CardContent>
            </Card>
          ) : (
            <Card className="shadow-sm border-[#d0cfcd]">
              <CardContent className="px-6 py-5">
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-[#54565a]">New password</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="At least 8 characters"
                      {...register("password")}
                    />
                    {errors.password && <p className="text-xs text-[#e02927]">{errors.password.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="confirm" className="text-[#54565a]">Confirm new password</Label>
                    <Input
                      id="confirm"
                      type="password"
                      placeholder="••••••••"
                      {...register("confirm")}
                    />
                    {errors.confirm && <p className="text-xs text-[#e02927]">{errors.confirm.message}</p>}
                  </div>

                  {submitError && (
                    <Alert variant="destructive">
                      <AlertDescription>{submitError}</AlertDescription>
                    </Alert>
                  )}

                  <Button type="submit" className="w-full h-10 text-sm font-semibold" disabled={isSubmitting}>
                    {isSubmitting ? "Updating…" : "Update password"}
                  </Button>
                </form>
              </CardContent>

              <CardFooter className="justify-center pb-5 border-t border-[#d6d1ca] pt-4">
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="text-sm text-[#0067c8] hover:underline font-semibold"
                >
                  Back to sign in
                </button>
              </CardFooter>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
