import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { Mail } from "lucide-react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import type { Club, ClubType, Role } from "@/types"
import { isSchoolEmail } from "@/lib/emailValidation"
import { formatDisplayName } from "@/lib/utils"
import {
  ConsentChecklist,
  CONSENT_VERSION,
  DECLARATION_ITEMS,
  PLATFORM_SCOPE_BLURB,
  REGISTRATION_CONSENT_ITEMS,
  useConsentChecklist,
} from "@/components/signup/ConsentChecklist"

const signUpSchema = z
  .object({
    first_name: z.string().trim().min(2, "First name must be at least 2 characters").max(100),
    middle_name: z.string().trim().max(100).optional(),
    last_name: z.string().trim().min(2, "Last name must be at least 2 characters").max(100),
    prefix: z.string().optional(),
    email: z
      .string()
      .email("Invalid email address")
      .refine((v) => !isSchoolEmail(v), {
        message: "School/edu email addresses aren't allowed — please use a personal email address.",
      }),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm_password: z.string(),
    club_id: z.string().min(1, "Please select your club"),
    role: z.enum(["member", "bod", "coordinator", "advisor", "rotarian"]),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  })

type SignUpValues = z.infer<typeof signUpSchema>
type PendingSignUpValues = SignUpValues & { full_name: string }

type RoleOption = { key: string; role: Role; label: string; clubType: ClubType | null }

const SIGNUP_ROLE_OPTIONS: RoleOption[] = [
  { key: "member-interact",  role: "member",    label: "Interactor",       clubType: "Interact"  },
  { key: "member-rotaract",  role: "member",    label: "Rotaractor",       clubType: "Rotaract"  },
  { key: "advisor",          role: "advisor",   label: "Teacher Advisor",  clubType: null        },
  { key: "rotarian",         role: "rotarian",  label: "Rotarian",         clubType: "Rotary"    },
]

const ROLE_NOTES: Record<string, { note: string; needsApproval: boolean }> = {
  "member-interact":  { note: "Interact club member. View events and register to volunteer. Requires Teacher Advisor approval.", needsApproval: true },
  "member-rotaract":  { note: "Rotaract club member. View events and register to volunteer. Requires Teacher Advisor approval.", needsApproval: true },
  "advisor":          { note: "Club advisor with analytics access. Requires Rotarian approval.", needsApproval: true },
  "rotarian":         { note: "Adult Rotary member with full platform access. Must be activated by an existing Rotarian.", needsApproval: true },
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

const EDGE_FETCH_TIMEOUT_MS = 20_000

function edgeFetch(fn: string, body: unknown) {
  return fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: ANON_KEY,
      Authorization: `Bearer ${ANON_KEY}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(EDGE_FETCH_TIMEOUT_MS),
  })
}

function networkErrorMessage(err: unknown) {
  return err instanceof DOMException && err.name === "TimeoutError"
    ? "The request took too long to respond. Please check your connection and try again."
    : "Couldn't reach the server. Please check your connection and try again."
}

type Step = "form" | "otp" | "declaration" | "success"

/* Shared navy left panel for desktop */
function DesktopPanel() {
  return (
    <div className="hidden lg:flex lg:w-[42%] bg-[#17458f] flex-col items-center justify-center p-12 relative overflow-hidden">
      <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/5" />
      <div className="absolute -bottom-32 -left-20 w-96 h-96 rounded-full bg-white/5" />
      <div className="absolute top-1/2 right-0 w-48 h-48 rounded-full bg-[#f7a81b]/10 translate-x-1/2 -translate-y-1/2" />
      <div className="relative z-10 text-center max-w-xs -translate-y-24">
        <img src="/rotary-logo-full.png" alt="Rotary International" className="w-48 mx-auto mb-6 object-contain" />
        <h1 className="text-3xl font-bold text-[#EBA93D] mb-4 tracking-tight">Rotary Youth App</h1>
        <div className="grid grid-cols-2 gap-4">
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
              <div className="text-lg font-bold text-[#f7a81b]">17</div>
              <div className="text-white/60 text-[10px] uppercase tracking-wide">Clubs</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* Shared navy hero for mobile */
function MobileHero() {
  return (
    <div className="lg:hidden relative overflow-hidden pt-14 pb-10 px-6 flex flex-col items-center">
      <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/5" />
      <div className="absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-white/5" />
      <div className="absolute top-1/2 right-0 w-28 h-28 rounded-full bg-[#f7a81b]/10 translate-x-1/2 -translate-y-1/2" />
      <img src="/rotary-logo-full.png" alt="Rotary International" className="relative w-36 mb-4 object-contain" />
      <h1 className="relative text-2xl font-bold text-[#EBA93D] tracking-tight">Rotary Youth App</h1>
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
            <div className="text-xs font-bold text-[#f7a81b]">17</div>
            <div className="text-white/60 text-[9px] uppercase tracking-wide">Clubs</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SignUp() {
  const [clubs, setClubs] = useState<Club[]>([])
  const [clubsError, setClubsError] = useState<string | null>(null)

  const [step, setStep] = useState<Step>("form")
  const [pendingValues, setPendingValues] = useState<PendingSignUpValues | null>(null)

  const [formError, setFormError] = useState<string | null>(null)
  const [formSubmitting, setFormSubmitting] = useState(false)

  const [otp, setOtp] = useState("")
  const [otpError, setOtpError] = useState<string | null>(null)
  const [otpSubmitting, setOtpSubmitting] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  const [selectedOptionKey, setSelectedOptionKey] = useState<string>("member-interact")
  const [advisorClubType, setAdvisorClubType] = useState<"Interact" | "Rotaract" | null>(null)

  const registrationConsent = useConsentChecklist(REGISTRATION_CONSENT_ITEMS)
  const declaration = useConsentChecklist(DECLARATION_ITEMS)

  const [declarationError, setDeclarationError] = useState<string | null>(null)
  const [declarationSubmitting, setDeclarationSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { first_name: "", middle_name: "", last_name: "", prefix: "", email: "", password: "", confirm_password: "", club_id: "", role: "member" },
  })

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase
      .from("clubs")
      .select("id, club_name, club_type")
      .order("club_name")
      .then(({ data, error }: { data: Club[] | null; error: { message: string } | null }) => {
        if (error || !data) { setClubsError(error?.message ?? "Unknown error"); return }
        setClubs(data as Club[])
      })
  }, [])

  const selectedOption = SIGNUP_ROLE_OPTIONS.find((o) => o.key === selectedOptionKey)

  const visibleClubs = clubs.filter((c) => {
    if (!selectedOption) return false
    if (selectedOption.key === "advisor") {
      return advisorClubType ? c.club_type === advisorClubType : false
    }
    return c.club_type === selectedOption.clubType
  })

  function handleRoleChange(key: string) {
    const opt = SIGNUP_ROLE_OPTIONS.find((o) => o.key === key)
    if (!opt) return
    setSelectedOptionKey(key)
    setValue("role", opt.role, { shouldValidate: true })
    setValue("club_id", "", { shouldValidate: false })
    setValue("prefix", "", { shouldValidate: false })
    setAdvisorClubType(null)
  }

  // full_name itself never includes the title — prefix is stored separately
  // (profiles.prefix, migration 000063) and combined with full_name only for
  // display, via formatDisplayName().
  function buildFullName(values: SignUpValues) {
    return [values.first_name, values.middle_name, values.last_name].filter(Boolean).join(" ").trim()
  }

  function handleAdvisorTypeChange(type: "Interact" | "Rotaract") {
    setAdvisorClubType(type)
    setValue("club_id", "", { shouldValidate: false })
  }

  function startResendCooldown() {
    setResendCooldown(60)
    const interval = setInterval(() => {
      setResendCooldown((v) => {
        if (v <= 1) { clearInterval(interval); return 0 }
        return v - 1
      })
    }, 1000)
  }

  async function onFormSubmit(values: SignUpValues) {
    if (!registrationConsent.allChecked) {
      registrationConsent.setShowError(true)
      return
    }
    setFormSubmitting(true)
    setFormError(null)
    const fullName = buildFullName(values)
    try {
      const res = await edgeFetch("send-signup-otp", { email: values.email, name: formatDisplayName({ full_name: fullName, prefix: values.prefix }) })
      const data = await res.json()
      if (!res.ok) { setFormError(data.error ?? "Failed to send verification code. Please try again."); return }
      setPendingValues({ ...values, full_name: fullName })
      setOtp("")
      setOtpError(null)
      startResendCooldown()
      setStep("otp")
    } catch (err) {
      setFormError(networkErrorMessage(err))
    } finally {
      setFormSubmitting(false)
    }
  }

  async function onOtpSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!pendingValues) return
    setOtpSubmitting(true)
    setOtpError(null)

    try {
      const verifyRes = await edgeFetch("verify-signup-otp", { email: pendingValues.email, otp })
      const verifyData = await verifyRes.json()

      if (!verifyRes.ok) {
        setOtpError(verifyData.error ?? "Verification failed. Please try again.")
        return
      }

      // Email verified — the account itself is only created once the declaration is accepted.
      setDeclarationError(null)
      setStep("declaration")
    } catch (err) {
      setOtpError(networkErrorMessage(err))
    } finally {
      setOtpSubmitting(false)
    }
  }

  async function onDeclarationSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!pendingValues) return
    if (!declaration.allChecked) {
      declaration.setShowError(true)
      return
    }
    setDeclarationSubmitting(true)
    setDeclarationError(null)

    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email: pendingValues.email,
        password: pendingValues.password,
        options: {
          data: {
            full_name: pendingValues.full_name,
            prefix: pendingValues.prefix || "",
            club_id: pendingValues.club_id,
            role: pendingValues.role,
            // Consent audit trail — the trigger stamps the timestamps server-side (migration 000056)
            registration_consent: String(registrationConsent.allChecked),
            declaration_accepted: String(declaration.allChecked),
            consent_version: CONSENT_VERSION,
          },
        },
      })

      if (signUpError) {
        const msg = signUpError.message.toLowerCase()
        if (msg.includes("already registered") || msg.includes("already exists") || msg.includes("user already")) {
          setDeclarationError("An account with this email already exists. Please sign in instead.")
        } else {
          setDeclarationError(signUpError.message)
        }
        return
      }

      edgeFetch("send-approval-email", {
        email: pendingValues.email,
        name: formatDisplayName(pendingValues),
        decision: "welcome",
        role: pendingValues.role,
      }).catch(() => {/* non-critical */})

      setStep("success")
    } catch (err) {
      setDeclarationError(networkErrorMessage(err))
    } finally {
      setDeclarationSubmitting(false)
    }
  }

  async function handleResend() {
    if (!pendingValues || resendCooldown > 0) return
    try {
      const res = await edgeFetch("send-signup-otp", { email: pendingValues.email, name: formatDisplayName(pendingValues) })
      const data = await res.json()
      if (!res.ok) { setOtpError(data.error ?? "Failed to resend code."); return }
      setOtp("")
      setOtpError(null)
      startResendCooldown()
    } catch (err) {
      setOtpError(networkErrorMessage(err))
    }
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

  // ── Step 3: Success ──
  if (step === "success") {
    return (
      <div className="min-h-screen flex flex-col lg:flex-row bg-[#17458f]">
        <DesktopPanel />
        <MobileHero />
        <div className="flex-1 bg-white rounded-t-3xl lg:rounded-none flex flex-col items-center justify-center py-10 px-4">
          <div className="w-full max-w-md text-center">
            <div className="bg-white rounded-2xl border border-[#d6d1ca] shadow-sm p-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#009739]/10 flex items-center justify-center mx-auto">
                <span className="text-3xl">✅</span>
              </div>
              <h2 className="text-xl font-bold text-[#17458f]">Account created!</h2>
              <p className="text-sm text-[#898a8d]">
                Your email has been verified. A confirmation has been sent to{" "}
                <span className="font-semibold text-[#54565a]">{pendingValues?.email}</span>.
                Your account is pending approval — you'll receive an email once it's approved.
              </p>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="inline-block text-sm font-semibold text-white bg-[#17458f] hover:bg-[#0067c8] transition-colors px-6 py-2.5 rounded-lg"
                >
                  Back to sign in
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Step 3: Account creation declaration ──
  if (step === "declaration" && pendingValues) {
    return (
      <div className="min-h-screen flex flex-col lg:flex-row bg-[#17458f]">
        <DesktopPanel />
        <MobileHero />
        <div className="flex-1 bg-white rounded-t-3xl lg:rounded-none flex flex-col items-center justify-start py-8 px-4 overflow-y-auto">
          <div className="w-full max-w-md">
            <div className="mb-5">
              <h2 className="text-2xl font-bold text-[#17458f]">Declaration</h2>
              <p className="text-sm text-[#898a8d] mt-1">
                Email verified. One last step before your account is created.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#d6d1ca] shadow-sm p-5">
              <form onSubmit={onDeclarationSubmit} className="space-y-4">
                <ConsentChecklist
                  items={DECLARATION_ITEMS}
                  checked={declaration.checked}
                  onToggle={declaration.toggle}
                  idPrefix="declaration"
                  title="Declaration"
                  showError={declaration.showError}
                />

                {declarationError && (
                  <Alert variant="destructive">
                    <AlertDescription>{declarationError}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" className="w-full h-11 text-sm font-semibold" disabled={declarationSubmitting}>
                  {declarationSubmitting ? "Creating your account…" : "Create My Account"}
                </Button>
              </form>
            </div>

            <p className="text-sm text-[#898a8d] text-center mt-5">
              Already have an account?{" "}
              <Link to="/login" className="text-[#0067c8] hover:underline font-semibold">
                Sign in
              </Link>
            </p>

            <div className="h-6" />
          </div>
        </div>
      </div>
    )
  }

  // ── Step 2: OTP verification ──
  if (step === "otp" && pendingValues) {
    return (
      <div className="min-h-screen flex flex-col lg:flex-row bg-[#17458f]">
        <DesktopPanel />
        <MobileHero />
        <div className="flex-1 bg-white rounded-t-3xl lg:rounded-none flex flex-col items-center justify-center py-8 px-4">
          <div className="w-full max-w-md">
            <div className="mb-6 text-center">
              <div className="w-14 h-14 rounded-full bg-[#f7a81b]/10 border border-[#f7a81b]/20 flex items-center justify-center mx-auto mb-4">
                <Mail size={24} className="text-[#f7a81b]" />
              </div>
              <h2 className="text-2xl font-bold text-[#17458f]">Check your email</h2>
              <p className="text-sm text-[#898a8d] mt-1">
                We sent a 6-digit code to{" "}
                <span className="font-semibold text-[#54565a]">{pendingValues.email}</span>
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#d6d1ca] shadow-sm p-6">
              <form onSubmit={onOtpSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-[#54565a]">Verification code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="000000"
                    className="w-full px-4 py-4 text-center text-2xl font-mono tracking-[0.5em] border border-[#d0cfcd] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#17458f]/30 focus:border-[#17458f] transition-colors"
                    autoFocus
                  />
                </div>
                {otpError && (
                  <p className="text-xs text-[#e02927] font-medium bg-[#e02927]/10 border border-[#e02927]/20 rounded-lg px-3 py-2">
                    {otpError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={otp.length !== 6 || otpSubmitting}
                  className="w-full h-11 text-sm font-semibold rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] disabled:opacity-50 transition-colors"
                >
                  {otpSubmitting ? "Verifying…" : "Verify email"}
                </button>
              </form>
              <p className="text-xs text-[#898a8d] text-center mt-4">
                Didn't receive a code?{" "}
                <button
                  onClick={handleResend}
                  disabled={resendCooldown > 0}
                  className="text-[#0067c8] hover:underline font-medium disabled:text-[#898a8d] disabled:no-underline"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                </button>
              </p>
              <p className="text-xs text-[#898a8d] text-center mt-2">
                <button
                  onClick={() => { setStep("form"); setOtp(""); setOtpError(null) }}
                  className="text-[#0067c8] hover:underline font-medium"
                >
                  Back to form
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Step 1: Signup form ──
  const roleNote = ROLE_NOTES[selectedOptionKey]
  const isAdvisor = selectedOptionKey === "advisor"
  const clubDropdownDisabled = isAdvisor && !advisorClubType

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#17458f]">
      <DesktopPanel />
      <MobileHero />

      <div className="flex-1 bg-white rounded-t-3xl lg:rounded-none flex flex-col items-center justify-start py-8 px-4 overflow-y-auto">
        <div className="w-full max-w-md">
          <div className="mb-5">
            <h2 className="text-2xl font-bold text-[#17458f]">Create your account</h2>
            <p className="text-[#898a8d] text-sm mt-1">Join the Rotary network</p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-[#d6d1ca] px-5 py-5">
            {clubsError && (
              <Alert variant="warning" className="mb-4">
                <AlertDescription>Could not load clubs: {clubsError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prefix" className="text-[#54565a]">Title</Label>
                <Select value={watch("prefix") || undefined} onValueChange={(value) => setValue("prefix", value, { shouldValidate: true })}>
                  <SelectTrigger id="prefix" className="h-11">
                    <SelectValue placeholder="Select a title" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Professor">Professor</SelectItem>
                    <SelectItem value="Doctor">Doctor</SelectItem>
                    <SelectItem value="Mr">Mr</SelectItem>
                    <SelectItem value="Ms">Ms</SelectItem>
                    <SelectItem value="Mrs">Mrs</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="first_name" className="text-[#54565a]">First name</Label>
                  <Input id="first_name" placeholder="Jane" className="h-11" {...register("first_name")} />
                  {errors.first_name && <p className="text-xs text-[#e02927]">{errors.first_name.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="middle_name" className="text-[#54565a]">Middle name</Label>
                  <Input id="middle_name" placeholder="Optional" className="h-11" {...register("middle_name")} />
                  {errors.middle_name && <p className="text-xs text-[#e02927]">{errors.middle_name.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="last_name" className="text-[#54565a]">Last name</Label>
                  <Input id="last_name" placeholder="Tan" className="h-11" {...register("last_name")} />
                  {errors.last_name && <p className="text-xs text-[#e02927]">{errors.last_name.message}</p>}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-[#54565a]">Email address</Label>
                <Input id="email" type="email" placeholder="jane@gmail.com" className="h-11" {...register("email")} />
                {errors.email && <p className="text-xs text-[#e02927]">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-[#54565a]">Password</Label>
                <Input id="password" type="password" placeholder="Min. 8 characters" className="h-11" {...register("password")} />
                {errors.password && <p className="text-xs text-[#e02927]">{errors.password.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm_password" className="text-[#54565a]">Confirm password</Label>
                <Input id="confirm_password" type="password" placeholder="Re-enter password" className="h-11" {...register("confirm_password")} />
                {errors.confirm_password && <p className="text-xs text-[#e02927]">{errors.confirm_password.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="role" className="text-[#54565a]">I am a…</Label>
                <Select defaultValue="member-interact" onValueChange={handleRoleChange}>
                  <SelectTrigger id="role" className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SIGNUP_ROLE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.key} value={opt.key}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {roleNote && (
                  <div className={`flex items-start gap-1.5 text-xs mt-1 px-1 ${roleNote.needsApproval ? "text-[#f7a81b]" : "text-[#009739]"}`}>
                    <span className="mt-0.5 flex-shrink-0">{roleNote.needsApproval ? "⏳" : "✓"}</span>
                    <span>{roleNote.note}</span>
                  </div>
                )}
              </div>

              {isAdvisor && (
                <div className="space-y-2">
                  <Label className="text-[#54565a]">I oversee a(n)…</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleAdvisorTypeChange("Interact")}
                      className={`py-3 px-4 rounded-lg border text-sm font-medium transition-colors ${
                        advisorClubType === "Interact"
                          ? "border-[#17458f] bg-[#17458f]/5 text-[#17458f]"
                          : "border-[#d0cfcd] text-[#898a8d] hover:border-[#bfb7b0]"
                      }`}
                    >
                      Interact club
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdvisorTypeChange("Rotaract")}
                      className={`py-3 px-4 rounded-lg border text-sm font-medium transition-colors ${
                        advisorClubType === "Rotaract"
                          ? "border-[#17458f] bg-[#17458f]/5 text-[#17458f]"
                          : "border-[#d0cfcd] text-[#898a8d] hover:border-[#bfb7b0]"
                      }`}
                    >
                      Rotaract club
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="club_id" className="text-[#54565a]">Club</Label>
                <Select
                  value={watch("club_id") || undefined}
                  disabled={clubDropdownDisabled}
                  onValueChange={(val) => setValue("club_id", val, { shouldValidate: true })}
                >
                  <SelectTrigger id="club_id" className={`h-11 ${clubDropdownDisabled ? "opacity-50 cursor-not-allowed" : ""}`}>
                    <SelectValue
                      placeholder={
                        clubDropdownDisabled
                          ? "Select your club type above first"
                          : visibleClubs.length === 0 && !clubsError
                          ? "Loading clubs…"
                          : "Select your club…"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {visibleClubs.length > 0 ? (
                      <SelectGroup>
                        <SelectLabel className="text-[#17458f] font-semibold text-xs">
                          {selectedOption?.clubType === "Interact" || (isAdvisor && advisorClubType === "Interact")
                            ? "Interact Clubs"
                            : selectedOption?.clubType === "Rotaract" || (isAdvisor && advisorClubType === "Rotaract")
                            ? "Rotaract Clubs"
                            : "Rotary Clubs"}
                        </SelectLabel>
                        {visibleClubs.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.club_name}</SelectItem>
                        ))}
                      </SelectGroup>
                    ) : (
                      !clubDropdownDisabled && (
                        <div className="px-2 py-4 text-sm text-[#898a8d] text-center">
                          {clubsError ? "Could not load clubs" : "No clubs available"}
                        </div>
                      )
                    )}
                  </SelectContent>
                </Select>
                {errors.club_id && <p className="text-xs text-[#e02927]">{errors.club_id.message}</p>}
              </div>

              <ConsentChecklist
                items={REGISTRATION_CONSENT_ITEMS}
                checked={registrationConsent.checked}
                onToggle={registrationConsent.toggle}
                idPrefix="registration-consent"
                title="Registration Consent"
                showError={registrationConsent.showError}
                intro={
                  <>
                    <p className="font-semibold text-[#54565a]">
                      Welcome to the Volunteer Management Platform
                    </p>
                    <p>{PLATFORM_SCOPE_BLURB}</p>
                    <p>Before requesting your verification email, please read and agree to the following:</p>
                  </>
                }
              />

              {formError && (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <Button
                type="submit"
                className="w-full h-11 text-sm font-semibold"
                disabled={formSubmitting || !!clubsError}
              >
                {formSubmitting ? "Sending verification email…" : "Send Verification Email"}
              </Button>
            </form>
          </div>

          <p className="text-sm text-[#898a8d] text-center mt-5">
            Already have an account?{" "}
            <Link to="/login" className="text-[#0067c8] hover:underline font-semibold">
              Sign in
            </Link>
          </p>

          {/* Bottom safe area spacer for mobile */}
          <div className="h-6" />
        </div>
      </div>
    </div>
  )
}
