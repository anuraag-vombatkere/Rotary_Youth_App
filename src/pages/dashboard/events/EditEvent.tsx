import { useState, useEffect } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeft, Calendar, Clock, Eye, Trash2, Users } from "lucide-react"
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

function toDatetimeLocal(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EditEvent() {
  const { eventId } = useParams<{ eventId: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [isBod, setIsBod] = useState(false)
  const [hostClubId, setHostClubId] = useState<string | null>(null)
  const [coordinators, setCoordinators] = useState<Coordinator[]>([])
  const [clubs, setClubs] = useState<Club[]>([])
  const [collabClubIds, setCollabClubIds] = useState<string[]>([])
  const [originalCollabClubIds, setOriginalCollabClubIds] = useState<string[]>([])
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { description: "", is_public: false, hours_allocated: 0, registration_open: false },
  })

  const isPublic = watch("is_public")
  const registrationOpen = watch("registration_open")

  // Role-aware back path
  const backPath = profile?.role === "bod"
    ? "/dashboard/bod/events"
    : profile?.role === "coordinator"
    ? "/dashboard/coordinator/events"
    : profile?.role === "rotarian"
    ? "/dashboard/rotarian/events"
    : profile?.role === "advisor"
    ? "/dashboard/advisor/events"
    : "/dashboard/member/events"

  useEffect(() => {
    supabase
      .from("clubs")
      .select("id, club_name, club_type")
      .order("club_name")
      .then(({ data }) => setClubs((data ?? []) as Club[]))
  }, [])

  useEffect(() => {
    if (!eventId || !profile) return

    async function load() {
      // Fetch event by ID — RLS ensures only BOD of host club or assigned coordinator can read/update
      const { data: event, error } = await supabase
        .from("events")
        .select("*")
        .eq("id", eventId)
        .single()

      if (error || !event) {
        setNotFound(true)
        setLoading(false)
        return
      }

      if (!profile) {
        setLoading(false)
        return
      }

      const bodAccess = profile.role === "bod" && profile.club_id === event.host_club_id
      const coordAccess = profile.id === event.coordinator_id
      const superAdminAccess = !!profile.is_super_admin

      if (!bodAccess && !coordAccess && !superAdminAccess) {
        setNotFound(true)
        setLoading(false)
        return
      }

      setIsBod(bodAccess || superAdminAccess)
      setHostClubId(event.host_club_id)

      const { data: collabRows } = await supabase
        .from("event_collaborating_clubs")
        .select("club_id")
        .eq("event_id", eventId)
      const collabIds = (collabRows ?? []).map((r: { club_id: string }) => r.club_id)
      setCollabClubIds(collabIds)
      setOriginalCollabClubIds(collabIds)

      // Load coordinators from the event's host club plus any collaborating clubs
      const { data: coords } = await supabase
        .from("profiles")
        .select("id, full_name, prefix, role")
        .in("club_id", [event.host_club_id, ...collabIds])
        .in("role", ["member", "bod"])
        .eq("approved", true)
        .order("full_name")

      reset({
        title: event.title,
        description: event.description ?? "",
        event_date: toDatetimeLocal(event.event_date),
        hours_allocated: event.hours_allocated ?? 0,
        is_public: event.is_public,
        coordinator_id: event.coordinator_id ?? undefined,
        registration_open: event.registration_open ?? false,
        registration_deadline: event.registration_deadline
          ? toDatetimeLocal(event.registration_deadline)
          : undefined,
      })
      setCoordinators((coords ?? []) as Coordinator[])
      setLoading(false)
    }

    load()
  }, [eventId, profile, reset])

  async function onSubmit(values: FormValues) {
    if (!eventId || !profile) return
    setIsSubmitting(true)
    setSubmitError(null)

    const updatePayload: Record<string, unknown> = {
      title: values.title,
      description: values.description,
      event_date: new Date(values.event_date).toISOString(),
      is_public: values.is_public,
      hours_allocated: values.hours_allocated,
      registration_open: values.registration_open,
      registration_deadline: values.registration_deadline
        ? new Date(values.registration_deadline).toISOString()
        : null,
    }

    if (isBod) {
      updatePayload.coordinator_id = values.coordinator_id || null
    }

    // BOD/super admin match on host_club_id; coordinator matches on coordinator_id
    const query = isBod
      ? supabase.from("events").update(updatePayload).eq("id", eventId).eq("host_club_id", hostClubId)
      : supabase.from("events").update(updatePayload).eq("id", eventId).eq("coordinator_id", profile.id)

    const { error } = await query

    if (error) {
      setIsSubmitting(false)
      setSubmitError(error.message)
      return
    }

    if (isBod) {
      const added = collabClubIds.filter((id) => !originalCollabClubIds.includes(id))
      const removed = originalCollabClubIds.filter((id) => !collabClubIds.includes(id))

      if (added.length > 0) {
        const { error: addError } = await supabase
          .from("event_collaborating_clubs")
          .insert(added.map((club_id) => ({ event_id: eventId, club_id })))
        if (addError) {
          setIsSubmitting(false)
          setSubmitError(addError.message)
          return
        }
      }
      if (removed.length > 0) {
        const { error: removeError } = await supabase
          .from("event_collaborating_clubs")
          .delete()
          .eq("event_id", eventId)
          .in("club_id", removed)
        if (removeError) {
          setIsSubmitting(false)
          setSubmitError(removeError.message)
          return
        }
      }
    }

    setIsSubmitting(false)
    navigate(backPath)
  }

  async function handleDelete() {
    if (!eventId || !profile) return
    setIsDeleting(true)

    const deleteQuery = isBod
      ? supabase.from("events").delete().eq("id", eventId).eq("host_club_id", hostClubId)
      : supabase.from("events").delete().eq("id", eventId).eq("coordinator_id", profile.id)

    const { error } = await deleteQuery

    setIsDeleting(false)

    if (error) {
      setSubmitError(error.message)
      setConfirmDelete(false)
      return
    }

    navigate(backPath)
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-4 sm:p-6 max-w-2xl mx-auto">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-white rounded w-1/3" />
            <div className="h-96 bg-white rounded-xl" />
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (notFound) {
    return (
      <DashboardLayout>
        <div className="p-4 sm:p-6 max-w-2xl mx-auto text-center py-16">
          <p className="font-medium text-[#54565a]">Event not found</p>
          <p className="text-sm text-[#898a8d] mt-1">This event doesn't exist or you don't have access to edit it.</p>
          <Link to={backPath} className="mt-4 inline-block text-sm text-[#0067c8] hover:underline">
            Back to events
          </Link>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] mb-4 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to events
          </Link>
          <h1 className="text-2xl font-bold text-[#17458f]">Edit Event</h1>
          <p className="text-sm text-[#898a8d] mt-0.5">Update the details for this event</p>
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

          {/* Coordinator — only BOD can reassign */}
          {isBod && (
            <div className="space-y-1.5">
              <Label className="text-[#54565a] flex items-center gap-1.5">
                <Users size={13} />
                Coordinator{" "}
                <span className="text-[#898a8d] font-normal">(optional)</span>
              </Label>
              <Select
                value={watch("coordinator_id") ?? "__none__"}
                onValueChange={(val) =>
                  setValue("coordinator_id", val === "__none__" ? undefined : val)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Assign a coordinator…" />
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
            </div>
          )}

          {/* Collaborating clubs — only BOD can edit */}
          {isBod && (
            <CollaboratingClubsPicker
              clubs={clubs}
              hostClubId={hostClubId ?? undefined}
              selected={collabClubIds}
              onChange={setCollabClubIds}
            />
          )}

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

          {/* Save / Cancel */}
          <div className="flex gap-3 pt-2 border-t border-[#d6d1ca]">
            <Button type="submit" className="flex-1 h-10" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 px-6"
              onClick={() => navigate(backPath)}
            >
              Cancel
            </Button>
          </div>
        </form>

        {/* Danger zone */}
        {(
          <div className="bg-white rounded-xl border border-[#e02927]/20 shadow-sm p-6">
            <p className="text-sm font-semibold text-[#e02927] mb-1">Danger zone</p>
            <p className="text-sm text-[#898a8d] mb-4">
              Deleting an event is permanent. All volunteer registrations for this event will also be removed.
            </p>
            {confirmDelete ? (
              <div className="flex items-center gap-3">
                <Button variant="destructive" className="h-9" onClick={handleDelete} disabled={isDeleting}>
                  <Trash2 size={14} />
                  {isDeleting ? "Deleting…" : "Yes, delete event"}
                </Button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-sm text-[#898a8d] hover:text-[#54565a]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <Button
                variant="outline"
                className="h-9 border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white hover:border-[#e02927]"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} />
                Delete event
              </Button>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
