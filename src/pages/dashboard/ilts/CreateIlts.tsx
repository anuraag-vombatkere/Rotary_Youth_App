import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeft, Calendar, Clock, CalendarDays, Vote } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/context/AuthContext"

const schema = z
  .object({
    title: z.string().min(2, "Title must be at least 2 characters").max(200, "Title too long"),
    description: z.string().max(2000, "Description too long"),
    event_date: z.string().min(1, "Please select a date and time"),
    num_days: z.coerce.number().int().min(1, "Must be at least 1 day").max(30, "Max 30 days"),
    election_day_number: z.coerce.number().int().optional(),
    registration_open: z.boolean(),
    registration_deadline: z.string().optional(),
  })
  .refine(
    (d) => {
      if (!d.registration_deadline) return true
      return new Date(d.registration_deadline) > new Date()
    },
    { message: "Registration deadline must be in the future", path: ["registration_deadline"] }
  )
  .refine(
    (d) => {
      if (!d.registration_deadline || !d.event_date) return true
      return new Date(d.registration_deadline) < new Date(d.event_date)
    },
    { message: "Registration deadline must be before the event date", path: ["registration_deadline"] }
  )
  .refine(
    (d) => {
      if (d.election_day_number == null) return true
      return d.election_day_number >= 1 && d.election_day_number <= d.num_days
    },
    { message: "Election day must be one of the ILTS days", path: ["election_day_number"] }
  )

type FormValues = z.infer<typeof schema>

export function CreateIlts() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { description: "", registration_open: true, num_days: 1 },
  })

  const registrationOpen = watch("registration_open")
  const numDays = watch("num_days") || 1

  if (!profile?.is_ilts_organiser && !profile?.is_super_admin) {
    return <Navigate to="/dashboard/ilts" replace />
  }

  async function onSubmit(values: FormValues) {
    if (!profile) return
    setIsSubmitting(true)
    setSubmitError(null)

    const { error } = await supabase.from("ilts_events").insert({
      title: values.title,
      description: values.description,
      event_date: new Date(values.event_date).toISOString(),
      num_days: values.num_days,
      election_day_number: values.election_day_number ?? null,
      registration_open: values.registration_open,
      registration_deadline: values.registration_deadline
        ? new Date(values.registration_deadline).toISOString()
        : null,
      created_by: profile.id,
    })

    setIsSubmitting(false)
    if (error) { setSubmitError(error.message); return }
    navigate("/dashboard/ilts")
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6">
        <div>
          <Link
            to="/dashboard/ilts"
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] mb-4 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to ILTS
          </Link>
          <h1 className="text-2xl font-bold text-[#17458f]">Create ILTS Event</h1>
          <p className="text-sm text-[#898a8d] mt-0.5">Set up this year's Interact Leadership Training Seminar</p>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-6 space-y-5"
        >
          <div className="space-y-1.5">
            <Label htmlFor="title" className="text-[#54565a]">Event title</Label>
            <Input id="title" placeholder="e.g. ILTS 2026" {...register("title")} />
            {errors.title && <p className="text-xs text-[#e02927]">{errors.title.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-[#54565a]">
              Description <span className="text-[#898a8d] font-normal">(optional)</span>
            </Label>
            <textarea
              id="description"
              rows={4}
              placeholder="What will interactors learn at this year's ILTS?"
              className="w-full px-3 py-2 text-sm border border-[#d0cfcd] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] placeholder:text-[#898a8d] transition-colors"
              {...register("description")}
            />
            {errors.description && <p className="text-xs text-[#e02927]">{errors.description.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="event_date" className="text-[#54565a] flex items-center gap-1.5">
                <Calendar size={13} />
                Start date & time
              </Label>
              <Input id="event_date" type="datetime-local" className="text-sm" {...register("event_date")} />
              {errors.event_date && <p className="text-xs text-[#e02927]">{errors.event_date.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="num_days" className="text-[#54565a] flex items-center gap-1.5">
                <CalendarDays size={13} />
                Number of days
              </Label>
              <Input id="num_days" type="number" min="1" max="30" step="1" className="text-sm" {...register("num_days")} />
              {errors.num_days && <p className="text-xs text-[#e02927]">{errors.num_days.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-[#54565a] flex items-center gap-1.5">
              <Vote size={13} />
              Election day{" "}
              <span className="text-[#898a8d] font-normal">(optional — the day elections are held)</span>
            </Label>
            <Select
              onValueChange={(val) => setValue("election_day_number", val === "__none__" ? undefined : Number(val))}
            >
              <SelectTrigger>
                <SelectValue placeholder="No election day" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No election day</SelectItem>
                {Array.from({ length: numDays }, (_, i) => i + 1).map((day) => (
                  <SelectItem key={day} value={String(day)}>Day {day}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.election_day_number && (
              <p className="text-xs text-[#e02927]">{errors.election_day_number.message}</p>
            )}
          </div>

          <div className="space-y-3 border-t border-[#d6d1ca] pt-4">
            <Label className="text-[#54565a] font-medium">Registration</Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue("registration_open", false)}
                className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                  !registrationOpen
                    ? "border-[#898a8d] bg-white text-[#54565a]"
                    : "border-[#d0cfcd] text-[#898a8d] hover:border-[#bfb7b0]"
                }`}
              >
                Closed
              </button>
              <button
                type="button"
                onClick={() => setValue("registration_open", true)}
                className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                  registrationOpen
                    ? "border-[#009739] bg-[#009739]/10 text-[#009739]"
                    : "border-[#d0cfcd] text-[#898a8d] hover:border-[#bfb7b0]"
                }`}
              >
                Open
              </button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="registration_deadline" className="text-[#898a8d] text-xs font-normal flex items-center gap-1.5">
                <Clock size={12} />
                Registration deadline{" "}
                <span className="text-[#898a8d]">(optional — auto-closes at this time)</span>
              </Label>
              <Input
                id="registration_deadline"
                type="datetime-local"
                className="text-sm"
                {...register("registration_deadline")}
              />
              {errors.registration_deadline && (
                <p className="text-xs text-[#e02927]">{errors.registration_deadline.message}</p>
              )}
            </div>
          </div>

          {submitError && (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-3 pt-2 border-t border-[#d6d1ca]">
            <Button type="submit" className="flex-1 h-10" disabled={isSubmitting}>
              {isSubmitting ? "Creating event…" : "Create event"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 px-6"
              onClick={() => navigate("/dashboard/ilts")}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  )
}
