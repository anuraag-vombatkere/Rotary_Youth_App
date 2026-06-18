import { useState, useEffect } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import type { Club, ClubType, Role } from "@/types"

const signUpSchema = z
  .object({
    full_name: z.string().min(2, "Name must be at least 2 characters").max(100),
    email: z.string().email("Invalid email address"),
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

type RoleOption = { key: string; role: Role; label: string; clubType: ClubType | null }

const SIGNUP_ROLE_OPTIONS: RoleOption[] = [
  { key: "member-interact",  role: "member",    label: "Interactor",       clubType: "Interact"  },
  { key: "member-rotaract",  role: "member",    label: "Rotaractor",       clubType: "Rotaract"  },
  { key: "advisor",          role: "advisor",   label: "Teacher Advisor",  clubType: null        },
  { key: "rotarian",         role: "rotarian",  label: "Rotarian",         clubType: "Rotary"    },
]

const ROLE_NOTES: Record<string, { note: string; needsApproval: boolean }> = {
  "member-interact":  { note: "Interact club member. View events and register to volunteer. Requires Teacheer Advisor approval", needsApproval: true},
  "member-rotaract":  { note: "Rotaract club member. View events and register to volunteer. Requires Teacher Advisor approval", needsApproval: true},
  "advisor":          { note: "Club advisor with analytics access. Requires Rotarian approval.", needsApproval: true},
  "rotarian":         { note: "Adult Rotary member with full platform access. Must be activated by an existing Rotarian.", needsApproval: true},
}

export function SignUp() {
  const navigate = useNavigate()
  const [clubs, setClubs] = useState<Club[]>([])
  const [clubsError, setClubsError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Role-first flow state
  const [selectedOptionKey, setSelectedOptionKey] = useState<string>("member-interact")
  const [advisorClubType, setAdvisorClubType] = useState<"Interact" | "Rotaract" | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { role: "member" },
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

  // Clubs to show in the dropdown based on selected role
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
    setAdvisorClubType(null)
  }

  function handleAdvisorTypeChange(type: "Interact" | "Rotaract") {
    setAdvisorClubType(type)
    setValue("club_id", "", { shouldValidate: false })
  }

  async function onSubmit(values: SignUpValues) {
    setIsSubmitting(true)
    setSubmitError(null)

    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.full_name, club_id: values.club_id, role: values.role },
      },
    })

    setIsSubmitting(false)

    if (error) { setSubmitError(error.message); return }

    navigate(values.role === "member" ? "/login?registered=true" : "/awaiting-approval")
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

  const roleNote = ROLE_NOTES[selectedOptionKey]
  const isAdvisor = selectedOptionKey === "advisor"
  const clubDropdownDisabled = isAdvisor && !advisorClubType

  return (
    <div className="min-h-screen flex">

      {/* ── Left panel (desktop only) ── */}
      <div className="hidden lg:flex lg:w-[42%] bg-[#17458f] flex-col items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-20 w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute top-1/2 right-0 w-48 h-48 rounded-full bg-[#f7a81b]/10 translate-x-1/2 -translate-y-1/2" />

        <div className="relative z-10 text-center max-w-xs">
          <img src="/rotary-logo.webp" alt="Rotary International" className="w-24 h-24 mx-auto mb-6 object-contain" />
          <h1 className="text-3xl font-bold text-white mb-1 tracking-tight">Rotary Youth App</h1>
          <p className="text-[#f7a81b] font-semibold text-sm uppercase tracking-widest mb-6">ICC Singapore</p>
          <div className="w-12 h-0.5 bg-[#f7a81b] mx-auto mb-6" />
          <p className="text-white/70 text-sm leading-relaxed">
            Connecting 27 Interact and Rotaract clubs across Singapore through meaningful volunteer service.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-4">
            {[{ value: "27", label: "Clubs" }, { value: "5", label: "Roles" }, { value: "SG", label: "Nation-wide" }].map(({ value, label }) => (
              <div key={label} className="bg-white/10 rounded-xl p-3">
                <div className="text-xl font-bold text-[#f7a81b]">{value}</div>
                <div className="text-white/60 text-xs mt-0.5">{label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="absolute bottom-6 text-white/30 text-xs">Rotary International District 3310</div>
      </div>

      {/* ── Right panel — form ── */}
      <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 bg-gray-50 overflow-y-auto">

        {/* Mobile header */}
        <div className="flex lg:hidden flex-col items-center mb-8">
          <img src="/rotary-logo.webp" alt="Rotary International" className="w-14 h-14 mb-3 object-contain" />
          <h1 className="text-xl font-bold text-[#17458f]">Rotary Youth App</h1>
          <p className="text-[#f7a81b] text-xs font-semibold uppercase tracking-widest">ICC Singapore</p>
        </div>

        <div className="w-full max-w-md">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[#17458f]">Create your account</h2>
            <p className="text-gray-500 text-sm mt-1">Join the ICC Singapore volunteer network</p>
          </div>

          <Card className="shadow-sm border-gray-200">
            <CardHeader className="pb-2 pt-5 px-6">
              {clubsError && (
                <Alert variant="warning">
                  <AlertDescription>Could not load clubs: {clubsError}</AlertDescription>
                </Alert>
              )}
            </CardHeader>

            <CardContent className="px-6 pb-4">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

                {/* Full name */}
                <div className="space-y-1.5">
                  <Label htmlFor="full_name" className="text-gray-700">Full name</Label>
                  <Input id="full_name" placeholder="Jane Tan" {...register("full_name")} />
                  {errors.full_name && <p className="text-xs text-red-600">{errors.full_name.message}</p>}
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-gray-700">Personal Email address</Label>
                  <Input id="email" type="email" placeholder="jane@gmail.com" {...register("email")} />
                  {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
                </div>

                {/* Password row */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-gray-700">Password</Label>
                    <Input id="password" type="password" placeholder="Min. 8 chars" {...register("password")} />
                    {errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirm_password" className="text-gray-700">Confirm</Label>
                    <Input id="confirm_password" type="password" placeholder="Re-enter" {...register("confirm_password")} />
                    {errors.confirm_password && <p className="text-xs text-red-600">{errors.confirm_password.message}</p>}
                  </div>
                </div>

                {/* ── Role (shown FIRST, drives club list) ── */}
                <div className="space-y-1.5">
                  <Label htmlFor="role" className="text-gray-700">I am a…</Label>
                  <Select
                    defaultValue="member-interact"
                    onValueChange={handleRoleChange}
                  >
                    <SelectTrigger id="role">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SIGNUP_ROLE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.key} value={opt.key}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Role note */}
                  {roleNote && (
                    <div className={`flex items-start gap-1.5 text-xs mt-1 px-1 ${roleNote.needsApproval ? "text-amber-600" : "text-green-600"}`}>
                      <span className="mt-0.5">{roleNote.needsApproval ? "⏳" : "✓"}</span>
                      <span>{roleNote.note}</span>
                    </div>
                  )}
                </div>

                {/* ── Teacher Advisor: club type selector ── */}
                {isAdvisor && (
                  <div className="space-y-2">
                    <Label className="text-gray-700">I oversee a(n)…</Label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleAdvisorTypeChange("Interact")}
                        className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                          advisorClubType === "Interact"
                            ? "border-[#17458f] bg-[#17458f]/5 text-[#17458f]"
                            : "border-gray-200 text-gray-500 hover:border-gray-300"
                        }`}
                      >
                        Interact club
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdvisorTypeChange("Rotaract")}
                        className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                          advisorClubType === "Rotaract"
                            ? "border-[#17458f] bg-[#17458f]/5 text-[#17458f]"
                            : "border-gray-200 text-gray-500 hover:border-gray-300"
                        }`}
                      >
                        Rotaract club
                      </button>
                    </div>
                  </div>
                )}

                {/* ── Club dropdown (filtered by role) ── */}
                <div className="space-y-1.5">
                  <Label htmlFor="club_id" className="text-gray-700">Club</Label>
                  <Select
                    value={watch("club_id") || undefined}
                    disabled={clubDropdownDisabled}
                    onValueChange={(val) => setValue("club_id", val, { shouldValidate: true })}
                  >
                    <SelectTrigger id="club_id" className={clubDropdownDisabled ? "opacity-50 cursor-not-allowed" : ""}>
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
                          <div className="px-2 py-4 text-sm text-gray-400 text-center">
                            {clubsError ? "Could not load clubs" : "No clubs available"}
                          </div>
                        )
                      )}
                    </SelectContent>
                  </Select>
                  {errors.club_id && <p className="text-xs text-red-600">{errors.club_id.message}</p>}
                </div>

                {/* Submit error */}
                {submitError && (
                  <Alert variant="destructive">
                    <AlertDescription>{submitError}</AlertDescription>
                  </Alert>
                )}

                <Button
                  type="submit"
                  className="w-full h-10 text-sm font-semibold"
                  disabled={isSubmitting || !!clubsError}
                >
                  {isSubmitting ? "Creating account…" : "Create account"}
                </Button>
              </form>
            </CardContent>

            <CardFooter className="justify-center pb-5 border-t border-gray-100 pt-4">
              <p className="text-sm text-gray-500">
                Already have an account?{" "}
                <Link to="/login" className="text-[#0067c8] hover:underline font-semibold">
                  Sign in
                </Link>
              </p>
            </CardFooter>
          </Card>
        </div>
      </div>

    </div>
  )
}
