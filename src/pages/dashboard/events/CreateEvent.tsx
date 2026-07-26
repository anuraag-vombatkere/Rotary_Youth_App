import { useState, useEffect } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeft, Calendar, Clock, Eye, Users } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/context/AuthContext"
import { CollaboratingClubsPicker } from "@/components/events/CollaboratingClubsPicker"
import { formatDisplayName } from "@/lib/utils"
import type { Club } from "@/types"

const schema = z
  .object({
    title: z.string().min(2, "Title must be at least 2 characters").max(200, "Title too long"),
    description: z.string().max(2000, "Description too long"),
    event_date: z.string().min(1, "Please select a date and time"),
    hours_allocated: z.coerce.number().min(0, "Must be 0 or more").max(24, "Max 24 hours per event"),
    is_public: z.boolean(),
    coordinator_id: z.string().optional(),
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

type FormValues = z.infer<typeof schema>
type Coordinator = { id: string; full_name: string; prefix?: string | null; role: string }

export function CreateEvent() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [coordinators, setCoordinators] = useState<Coordinator[]>([])
  const [clubs, setClubs] = useState<Club[]>([])
  const [collabClubIds, setCollabClubIds] = useState<string[]>([])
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
    defaultValues: {
      description: "",
      is_public: false,
      hours_allocated: 0,
      registration_open: false,
    },
  })

  const isPublic = watch("is_public")
  const registrationOpen = watch("registration_open")

  useEffect(() => {
    supabase
      .from("clubs")
      .select("id, club_name, club_type")
      .order("club_name")
      .then(({ data }) => setClubs((data ?? []) as Club[]))
  }, [])

  useEffect(() => {
    if (!profile?.club_id) return
    async function fetchMembers() {
      const result = await supabase
        .from("profiles")
        .select("id, full_name, prefix, role")
        .in("club_id", [profile!.club_id, ...collabClubIds])
        .in("role", ["member", "bod"])
        .eq("approved", true)
        .order("full_name")
      setCoordinators((result.data ?? []) as Coordinator[])
    }
    fetchMembers()
  }, [profile?.club_id, collabClubIds])

  async function onSubmit(values: FormValues) {
    if (!profile) return
    setIsSubmitting(true)
    setSubmitError(null)

    const { data: created, error } = await supabase
      .from("events")
      .insert({
        title: values.title,
        description: values.description,
        event_date: new Date(values.event_date).toISOString(),
        host_club_id: profile.club_id,
        coordinator_id: values.coordinator_id || null,
        is_public: values.is_public,
        hours_allocated: values.hours_allocated,
        registration_open: values.registration_open,
        registration_deadline: values.registration_deadline
          ? new Date(values.registration_deadline).toISOString()
          : null,
      })
      .select("id")
      .single()

    if (error || !created) {
      setIsSubmitting(false)
      setSubmitError(error?.message ?? "Failed to create event")
      return
    }

    if (collabClubIds.length > 0) {
      const { error: collabError } = await supabase
        .from("event_collaborating_clubs")
        .insert(collabClubIds.map((club_id) => ({ event_id: created.id, club_id })))
      if (collabError) {
        setIsSubmitting(false)
        setSubmitError(collabError.message)
        return
      }
    }

    setIsSubmitting(false)
    navigate("/dashboard/bod/events")
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <Link
            to="/dashboard/bod/events"
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] mb-4 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to events
          </Link>
          <h1 className="text-2xl font-bold text-[#17458f]">Create Event</h1>
          <p className="text-sm text-[#898a8d] mt-0.5">Add a new volunteer event for your club</p>
        </div>

        {/* Form card */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-6 space-y-5"
        >
          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="title" className="text-[#54565a]">Event title</Label>
            <Input id="title" placeholder="e.g. Community Clean-Up Day" {...register("title")} />
            {errors.title && <p className="text-xs text-[#e02927]">{errors.title.message}</p>}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-[#54565a]">
              Description{" "}
              <span className="text-[#898a8d] font-normal">(optional)</span>
            </Label>
            <textarea
              id="description"
              rows={4}
              placeholder="What is this event about? What will volunteers be doing?"
              className="w-full px-3 py-2 text-sm border border-[#d0cfcd] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] placeholder:text-[#898a8d] transition-colors"
              {...register("description")}
            />
            {errors.description && <p className="text-xs text-[#e02927]">{errors.description.message}</p>}
          </div>

          {/* Date & Hours */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="event_date" className="text-[#54565a] flex items-center gap-1.5">
                <Calendar size={13} />
                Date & time
              </Label>
              <Input id="event_date" type="datetime-local" className="text-sm" {...register("event_date")} />
              {errors.event_date && <p className="text-xs text-[#e02927]">{errors.event_date.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hours_allocated" className="text-[#54565a] flex items-center gap-1.5">
                <Clock size={13} />
                Hours allocated
              </Label>
              <Input
                id="hours_allocated"
                type="number"
                min="0"
                max="24"
                step="0.5"
                placeholder="0"
                className="text-sm"
                {...register("hours_allocated")}
              />
              {errors.hours_allocated && <p className="text-xs text-[#e02927]">{errors.hours_allocated.message}</p>}
            </div>
          </div>

          {/* Coordinator */}
          <div className="space-y-1.5">
            <Label className="text-[#54565a] flex items-center gap-1.5">
              <Users size={13} />
              Coordinator{" "}
              <span className="text-[#898a8d] font-normal">(optional)</span>
            </Label>
            <Select
              onValueChange={(val) =>
                setValue("coordinator_id", val === "__none__" ? undefined : val)
              }
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    coordinators.length === 0
                      ? "No members in your club yet"
                      : "Assign a coordinator…"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No coordinator</SelectItem>
                {coordinators.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span className="flex items-center gap-2">
                      {formatDisplayName(c)}
                      {c.role === "bod" && (
                        <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-[#17458f] text-white leading-none">BOD</span>
                      )}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {coordinators.length === 0 && (
              <p className="text-xs text-[#898a8d]">No approved members or BOD found in your club yet.</p>
            )}
          </div>

          {/* Collaborating clubs */}
          <CollaboratingClubsPicker
            clubs={clubs}
            hostClubId={profile?.club_id}
            selected={collabClubIds}
            onChange={setCollabClubIds}
          />

          {/* Visibility */}
          <div className="space-y-2">
            <Label className="text-[#54565a] flex items-center gap-1.5">
              <Eye size={13} />
              Visibility
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue("is_public", false)}
                className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                  !isPublic
                    ? "border-[#17458f] bg-[#17458f]/5 text-[#17458f]"
                    : "border-[#d0cfcd] text-[#898a8d] hover:border-[#bfb7b0]"
                }`}
              >
                Club only
              </button>
              <button
                type="button"
                onClick={() => setValue("is_public", true)}
                className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors ${
                  isPublic
                    ? "border-[#17458f] bg-[#17458f]/5 text-[#17458f]"
                    : "border-[#d0cfcd] text-[#898a8d] hover:border-[#bfb7b0]"
                }`}
              >
                Public (all clubs)
              </button>
            </div>
            <p className="text-xs text-[#898a8d]">
              {isPublic ? "Visible to all members across all clubs." : "Only visible to members of your club."}
            </p>
          </div>

          {/* Registration */}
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

          {/* Actions */}
          <div className="flex gap-3 pt-2 border-t border-[#d6d1ca]">
            <Button type="submit" className="flex-1 h-10" disabled={isSubmitting}>
              {isSubmitting ? "Creating event…" : "Create event"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 px-6"
              onClick={() => navigate("/dashboard/bod/events")}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  )
}
