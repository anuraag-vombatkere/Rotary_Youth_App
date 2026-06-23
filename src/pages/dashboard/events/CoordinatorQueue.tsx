import { useState, useEffect } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Calendar, Check, Clock, UserCheck, UserX, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import type { RegistrationStatus } from "@/types"

type RegistrationRow = {
  id: string
  status: RegistrationStatus
  checkin_time: string | null
  checkout_time: string | null
  hours_clocked: number | null
  cancellation_reason: string | null
  profiles: {
    id: string
    full_name: string
    email: string
    role: string
    clubs: { club_name: string; club_type: string } | null
  } | null
}

function getRoleLabel(role: string, clubType?: string): string {
  if (role === "member" || role === "bod") return clubType === "Rotaract" ? "Rotaractor" : "Interactor"
  if (role === "advisor") return "Teacher Advisor"
  if (role === "rotarian") return "Rotarian"
  if (role === "coordinator") return "Project Coordinator"
  return role
}

type EventInfo = {
  id: string
  title: string
  event_date: string
  hours_allocated: number
  host_club_id: string
  coordinator_id: string | null
}

type Tab = "pending" | "attendees" | "cancellations"

const STATUS_ORDER: Record<RegistrationStatus, number> = {
  pending: 0, approved: 1, attended: 2, absent: 3, denied: 4, cancellation_requested: 5,
}

function toDatetimeLocal(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  })
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })
}

function StatusBadge({ status }: { status: RegistrationStatus }) {
  const styles: Record<RegistrationStatus, string> = {
    pending: "bg-amber-50 text-amber-600 border-amber-200",
    approved: "bg-green-50 text-green-700 border-green-200",
    denied: "bg-red-50 text-red-600 border-red-200",
    attended: "bg-blue-50 text-[#17458f] border-blue-200",
    absent: "bg-gray-100 text-gray-500 border-gray-200",
    cancellation_requested: "bg-orange-50 text-orange-600 border-orange-200",
  }
  const labels: Record<RegistrationStatus, string> = {
    pending: "Pending",
    approved: "Approved",
    denied: "Denied",
    attended: "Attended ✓",
    absent: "Absent",
    cancellation_requested: "Cancellation requested",
  }
  return (
    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${styles[status]}`}>
      {labels[status]}
    </span>
  )
}

export function CoordinatorQueue() {
  const { eventId } = useParams<{ eventId: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [tab, setTab] = useState<Tab>("pending")
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [registrations, setRegistrations] = useState<RegistrationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Per-row time edit state (coordinator only)
  const [timeEdits, setTimeEdits] = useState<Record<string, { checkin: string; checkout: string }>>({})
  const [savingHours, setSavingHours] = useState<Record<string, boolean>>({})
  const [timeErrors, setTimeErrors] = useState<Record<string, string>>({})
  const [markingAbsent, setMarkingAbsent] = useState<Record<string, boolean>>({})
  const [markedPresent, setMarkedPresent] = useState<Record<string, boolean>>({})

  const eventsPath = `/dashboard/${profile?.role ?? "member"}/events`

  useEffect(() => {
    if (!eventId || !profile) return

    async function load() {
      const [eventResult, regsResult] = await Promise.all([
        supabase
          .from("events")
          .select("id, title, event_date, hours_allocated, host_club_id, coordinator_id")
          .eq("id", eventId)
          .single(),
        supabase
          .from("registrations")
          .select("id, status, checkin_time, checkout_time, hours_clocked, cancellation_reason, profiles!volunteer_id(id, full_name, email, role, clubs!club_id(club_name, club_type))")
          .eq("event_id", eventId)
          .order("created_at"),
      ])

      if (eventResult.error || !eventResult.data) {
        setNotFound(true)
        setLoading(false)
        return
      }

      if (!profile) {
        setLoading(false)
        return
      }

      const ev = eventResult.data as EventInfo
      const isCoordinator = ev.coordinator_id === profile.id
      const isBod = profile.role === "bod" && profile.club_id === ev.host_club_id

      if (!isCoordinator && !isBod) {
        navigate(eventsPath, { replace: true })
        return
      }

      setEvent(ev)

      const regs = (regsResult.data ?? []) as RegistrationRow[]
      setRegistrations(regs)

      const edits: Record<string, { checkin: string; checkout: string }> = {}
      for (const r of regs) {
        edits[r.id] = {
          checkin: r.checkin_time ? toDatetimeLocal(r.checkin_time) : "",
          checkout: r.checkout_time ? toDatetimeLocal(r.checkout_time) : "",
        }
      }
      setTimeEdits(edits)
      setLoading(false)
    }

    load()
  }, [eventId, profile, navigate, eventsPath])

  async function handleApprove(regId: string) {
    setActionError(null)
    const { error } = await supabase.from("registrations").update({ status: "approved" }).eq("id", regId)
    if (error) { setActionError(error.message); return }

    const reg = registrations.find((r) => r.id === regId)
    if (reg?.profiles && event) {
      try {
        await supabase.functions.invoke("send-approval-email", {
          body: {
            email: reg.profiles.email,
            name: reg.profiles.full_name,
            decision: "registration_confirmed",
            role: reg.profiles.role,
            event_title: event.title,
            event_date: event.event_date,
          },
        })
      } catch {
        // non-blocking — registration still approved even if email fails
      }
    }

    setRegistrations((prev) => prev.map((r) => r.id === regId ? { ...r, status: "approved" } : r))
  }

  async function handleDeny(regId: string) {
    setActionError(null)
    const { error } = await supabase.from("registrations").update({ status: "denied" }).eq("id", regId)
    if (error) { setActionError(error.message); return }
    setRegistrations((prev) => prev.map((r) => r.id === regId ? { ...r, status: "denied" } : r))
  }

  async function handleApproveCancellation(regId: string) {
    setActionError(null)
    const reg = registrations.find((r) => r.id === regId)

    const { error } = await supabase.from("registrations").delete().eq("id", regId)
    if (error) { setActionError(error.message); return }

    if (reg?.profiles && event) {
      try {
        await supabase.functions.invoke("send-approval-email", {
          body: {
            email: reg.profiles.email,
            name: reg.profiles.full_name,
            decision: "cancellation_approved",
            role: reg.profiles.role,
            event_title: event.title,
            event_date: event.event_date,
            cancellation_reason: reg.cancellation_reason ?? "",
          },
        })
      } catch {
        // non-blocking
      }
    }

    setRegistrations((prev) => prev.filter((r) => r.id !== regId))
  }

  async function handleDenyCancellation(regId: string) {
    setActionError(null)
    const { error } = await supabase
      .from("registrations")
      .update({ status: "approved", cancellation_reason: null })
      .eq("id", regId)
    if (error) { setActionError(error.message); return }
    setRegistrations((prev) =>
      prev.map((r) => r.id === regId ? { ...r, status: "approved", cancellation_reason: null } : r)
    )
  }

  async function handleMarkAbsent(regId: string) {
    setActionError(null)
    setMarkingAbsent((prev) => ({ ...prev, [regId]: true }))
    const { error } = await supabase
      .from("registrations")
      .update({ status: "absent", hours_clocked: 0, checkin_time: null, checkout_time: null })
      .eq("id", regId)
    setMarkingAbsent((prev) => ({ ...prev, [regId]: false }))
    if (error) { setActionError(error.message); return }
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === regId
          ? { ...r, status: "absent", hours_clocked: 0, checkin_time: null, checkout_time: null }
          : r
      )
    )
    setMarkedPresent((prev) => { const n = { ...prev }; delete n[regId]; return n })
  }

  async function handleLogHours(regId: string) {
    const edit = timeEdits[regId]
    if (!edit?.checkin || !edit?.checkout || !event) return

    const checkinMs = new Date(edit.checkin).getTime()
    const checkoutMs = new Date(edit.checkout).getTime()
    const eventStartMs = new Date(event.event_date).getTime()
    const eventEndMs = eventStartMs + event.hours_allocated * 60 * 60 * 1000

    if (checkinMs < eventStartMs) {
      setTimeErrors((prev) => ({
        ...prev,
        [regId]: `Check-in cannot be before the event starts (${formatTime(event.event_date)}).`,
      }))
      return
    }

    if (checkoutMs <= checkinMs) {
      setTimeErrors((prev) => ({ ...prev, [regId]: "Check-out must be after check-in." }))
      return
    }

    if (checkoutMs > eventEndMs) {
      setTimeErrors((prev) => ({
        ...prev,
        [regId]: `Check-out cannot be after the event ends (${formatTime(new Date(eventEndMs).toISOString())}).`,
      }))
      return
    }

    const hours = Math.round(((checkoutMs - checkinMs) / (1000 * 60 * 60)) * 10) / 10

    if (hours > event.hours_allocated) {
      setTimeErrors((prev) => ({
        ...prev,
        [regId]: `Logged hours (${hours} hrs) cannot exceed the allocated ${event.hours_allocated} hrs.`,
      }))
      return
    }

    setTimeErrors((prev) => ({ ...prev, [regId]: "" }))
    setSavingHours((prev) => ({ ...prev, [regId]: true }))

    const { error } = await supabase
      .from("registrations")
      .update({
        checkin_time: new Date(edit.checkin).toISOString(),
        checkout_time: new Date(edit.checkout).toISOString(),
        hours_clocked: hours,
        status: "attended",
      })
      .eq("id", regId)

    setSavingHours((prev) => ({ ...prev, [regId]: false }))
    if (error) { setActionError(error.message); return }

    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === regId
          ? {
              ...r,
              checkin_time: new Date(edit.checkin).toISOString(),
              checkout_time: new Date(edit.checkout).toISOString(),
              hours_clocked: hours,
              status: "attended",
            }
          : r
      )
    )
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-4 sm:p-6 max-w-3xl mx-auto">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-gray-100 rounded w-1/3" />
            <div className="h-64 bg-gray-100 rounded-xl" />
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (notFound || !event) {
    return (
      <DashboardLayout>
        <div className="p-4 sm:p-6 max-w-3xl mx-auto text-center py-16">
          <p className="font-medium text-gray-700">Event not found</p>
          <Link to={eventsPath} className="mt-4 inline-block text-sm text-[#0067c8] hover:underline">
            Back to events
          </Link>
        </div>
      </DashboardLayout>
    )
  }

  const pending = registrations.filter((r) => r.status === "pending")
  const attendees = registrations.filter((r) =>
    r.status === "approved" || r.status === "attended" || r.status === "absent"
  )
  const denied = registrations.filter((r) => r.status === "denied")
  const cancellations = registrations.filter((r) => r.status === "cancellation_requested")

  // Full management view for coordinator and BOD of host club
  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div>
          <Link
            to={eventsPath}
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#17458f] mb-4 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to events
          </Link>
          <h1 className="text-2xl font-bold text-[#17458f]">{event.title}</h1>
          <div className="flex items-center gap-1.5 text-sm text-gray-500 mt-1">
            <Calendar size={13} />
            <span>{formatDate(event.event_date)}</span>
            <span className="text-gray-300">•</span>
            <Clock size={13} />
            <span>{formatTime(event.event_date)}</span>
          </div>
        </div>

        {actionError && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
            {actionError}
          </div>
        )}

        {/* Tabs */}
        <div className="flex bg-gray-100 rounded-lg p-1 gap-1 w-fit">
          <button
            onClick={() => setTab("pending")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              tab === "pending" ? "bg-white text-[#17458f] shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Pending
            {pending.length > 0 && (
              <span className="ml-1.5 bg-[#f7a81b] text-[#17458f] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {pending.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("attendees")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              tab === "attendees" ? "bg-white text-[#17458f] shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Attendees
            {attendees.length > 0 && (
              <span className="ml-1.5 bg-gray-200 text-gray-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {attendees.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("cancellations")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              tab === "cancellations" ? "bg-white text-[#17458f] shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Cancellations
            {cancellations.length > 0 && (
              <span className="ml-1.5 bg-red-100 text-red-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {cancellations.length}
              </span>
            )}
          </button>
        </div>

        {/* Pending tab */}
        {tab === "pending" && (
          <div className="space-y-3">
            {pending.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-100">
                <p className="text-gray-500 text-sm">No pending applications</p>
              </div>
            ) : (
              pending.map((reg) => (
                <div
                  key={reg.id}
                  className="bg-white rounded-xl border border-gray-100 shadow-sm px-5 py-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-800">
                      {reg.profiles?.full_name ?? "Unknown"}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">{reg.profiles?.email}</p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {reg.profiles?.clubs?.club_name && (
                        <span className="text-xs text-[#17458f]">{reg.profiles.clubs.club_name}</span>
                      )}
                      {reg.profiles?.role && (
                        <>
                          {reg.profiles.clubs?.club_name && <span className="text-gray-300 text-xs">·</span>}
                          <span className="text-xs text-gray-500 font-medium">
                            {getRoleLabel(reg.profiles.role, reg.profiles.clubs?.club_type)}
                          </span>
                          {reg.profiles.role === "bod" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">BOD</span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleApprove(reg.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors"
                    >
                      <Check size={12} />
                      Approve
                    </button>
                    <button
                      onClick={() => handleDeny(reg.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                    >
                      <X size={12} />
                      Deny
                    </button>
                  </div>
                </div>
              ))
            )}

            {denied.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-gray-400 mb-2">Denied ({denied.length})</p>
                {denied.map((reg) => (
                  <div
                    key={reg.id}
                    className="bg-white rounded-xl border border-gray-100 px-5 py-3 flex items-center justify-between opacity-60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-gray-600">{reg.profiles?.full_name ?? "Unknown"}</p>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {reg.profiles?.clubs?.club_name && (
                          <span className="text-xs text-gray-400">{reg.profiles.clubs.club_name}</span>
                        )}
                        {reg.profiles?.role && (
                          <>
                            {reg.profiles.clubs?.club_name && <span className="text-gray-300 text-xs">·</span>}
                            <span className="text-xs text-gray-400">
                              {getRoleLabel(reg.profiles.role, reg.profiles.clubs?.club_type)}
                            </span>
                            {reg.profiles.role === "bod" && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">BOD</span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-red-500 flex-shrink-0">Denied</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Cancellation Requests tab */}
        {tab === "cancellations" && (
          <div className="space-y-3">
            {cancellations.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-100">
                <p className="text-gray-500 text-sm">No cancellation requests</p>
              </div>
            ) : (
              cancellations.map((reg) => (
                <div
                  key={reg.id}
                  className="bg-white rounded-xl border border-orange-100 shadow-sm px-5 py-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-800">
                        {reg.profiles?.full_name ?? "Unknown"}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">{reg.profiles?.email}</p>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {reg.profiles?.clubs?.club_name && (
                          <span className="text-xs text-[#17458f]">{reg.profiles.clubs.club_name}</span>
                        )}
                        {reg.profiles?.role && (
                          <>
                            {reg.profiles.clubs?.club_name && <span className="text-gray-300 text-xs">·</span>}
                            <span className="text-xs text-gray-500 font-medium">
                              {getRoleLabel(reg.profiles.role, reg.profiles.clubs?.club_type)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-orange-50 text-orange-600 border-orange-200 flex-shrink-0">
                      Cancellation requested
                    </span>
                  </div>
                  {reg.cancellation_reason && (
                    <div className="bg-gray-50 rounded-lg px-4 py-3">
                      <p className="text-xs font-medium text-gray-500 mb-1">Reason</p>
                      <p className="text-sm text-gray-700">{reg.cancellation_reason}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleApproveCancellation(reg.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                    >
                      <Check size={12} />
                      Approve cancellation
                    </button>
                    <button
                      onClick={() => handleDenyCancellation(reg.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      <X size={12} />
                      Deny — keep registered
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Attendees tab */}
        {tab === "attendees" && (
          <div className="space-y-3">
            {attendees.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-100">
                <p className="text-gray-500 text-sm">No approved attendees yet</p>
                <p className="text-gray-400 text-xs mt-1">Approve applications in the Pending tab first</p>
              </div>
            ) : (() => {
              const eventStartLocal = toDatetimeLocal(event.event_date)
              const eventEndLocal = toDatetimeLocal(
                new Date(new Date(event.event_date).getTime() + event.hours_allocated * 3600 * 1000).toISOString()
              )
              const today = new Date()
              const eventDate = new Date(event.event_date)
              const isEventDay =
                today.getFullYear() === eventDate.getFullYear() &&
                today.getMonth() === eventDate.getMonth() &&
                today.getDate() === eventDate.getDate()
              return attendees.map((reg) => {
                const isAbsent = reg.status === "absent"
                const isAttended = reg.status === "attended"
                const isApproved = reg.status === "approved"
                const isPresent = isAttended || (isApproved && markedPresent[reg.id])

                const edit = timeEdits[reg.id] ?? { checkin: "", checkout: "" }
                const isSaving = savingHours[reg.id] ?? false
                const isMarkingAbsent = markingAbsent[reg.id] ?? false
                const timeError = timeErrors[reg.id] ?? ""
                const canLog = !!edit.checkin && !!edit.checkout

                let previewHours: number | null = null
                if (canLog) {
                  const diff = new Date(edit.checkout).getTime() - new Date(edit.checkin).getTime()
                  if (diff > 0) previewHours = Math.round((diff / (1000 * 60 * 60)) * 10) / 10
                }

                return (
                  <div
                    key={reg.id}
                    className={`bg-white rounded-xl border shadow-sm p-5 space-y-3 transition-opacity ${
                      isAbsent ? "border-gray-100 opacity-60" : "border-gray-100"
                    }`}
                  >
                    {/* Name + status badge row */}
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800">
                          {reg.profiles?.full_name ?? "Unknown"}
                        </p>
                        <p className="text-xs text-gray-400">{reg.profiles?.email}</p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {reg.profiles?.clubs?.club_name && (
                            <span className="text-xs text-[#17458f]">{reg.profiles.clubs.club_name}</span>
                          )}
                          {reg.profiles?.role && (
                            <>
                              {reg.profiles.clubs?.club_name && <span className="text-gray-300 text-xs">·</span>}
                              <span className="text-xs text-gray-500 font-medium">
                                {getRoleLabel(reg.profiles.role, reg.profiles.clubs?.club_type)}
                              </span>
                              {reg.profiles.role === "bod" && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">BOD</span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-end flex-shrink-0">
                        {isAttended && reg.hours_clocked != null && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#f7a81b]/15 text-[#17458f]">
                            {reg.hours_clocked} hrs
                          </span>
                        )}
                        {isAbsent && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                            0 hrs
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                            isAttended
                              ? "bg-blue-50 text-[#17458f] border border-blue-200"
                              : isAbsent
                              ? "bg-red-50 text-red-600 border border-red-200"
                              : isPresent
                              ? "bg-green-50 text-green-700 border border-green-200"
                              : "bg-amber-50 text-amber-600 border border-amber-200"
                          }`}
                        >
                          {isAttended
                            ? "Attended ✓"
                            : isAbsent
                            ? "Absent"
                            : isPresent
                            ? "Present"
                            : "Awaiting attendance"}
                        </span>
                      </div>
                    </div>

                    {/* Absent state */}
                    {isAbsent && (
                      <p className="text-xs text-gray-400">
                        Marked absent — no volunteer hours recorded.{" "}
                        <button
                          onClick={() => {
                            setRegistrations((prev) =>
                              prev.map((r) => r.id === reg.id ? { ...r, status: "approved" } : r)
                            )
                            supabase
                              .from("registrations")
                              .update({ status: "approved", hours_clocked: null })
                              .eq("id", reg.id)
                          }}
                          className="text-[#0067c8] hover:underline"
                        >
                          Undo
                        </button>
                      </p>
                    )}

                    {/* Approved but no attendance decision yet */}
                    {isApproved && !markedPresent[reg.id] && (
                      isEventDay ? (
                        <div className="flex items-center gap-3 pt-1">
                          <p className="text-xs text-gray-500 mr-auto">Mark attendance:</p>
                          <button
                            onClick={() => setMarkedPresent((prev) => ({ ...prev, [reg.id]: true }))}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors"
                          >
                            <UserCheck size={13} />
                            Present
                          </button>
                          <button
                            onClick={() => handleMarkAbsent(reg.id)}
                            disabled={isMarkingAbsent}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-50 transition-colors"
                          >
                            <UserX size={13} />
                            {isMarkingAbsent ? "Saving…" : "Absent"}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-gray-400 pt-1">
                          Attendance can only be marked on the day of the event ({formatDate(event.event_date)}).
                        </p>
                      )
                    )}

                    {/* Present — show time logging */}
                    {isPresent && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div className="space-y-1">
                            <label className="text-xs text-gray-500 font-medium flex items-center gap-1">
                              <Clock size={11} />
                              Check-in time
                            </label>
                            <input
                              type="datetime-local"
                              value={edit.checkin}
                              min={eventStartLocal}
                              max={eventEndLocal}
                              onChange={(e) =>
                                setTimeEdits((prev) => ({
                                  ...prev,
                                  [reg.id]: { ...prev[reg.id], checkin: e.target.value },
                                }))
                              }
                              className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs text-gray-500 font-medium flex items-center gap-1">
                              <Clock size={11} />
                              Check-out time
                            </label>
                            <input
                              type="datetime-local"
                              value={edit.checkout}
                              min={edit.checkin || eventStartLocal}
                              max={eventEndLocal}
                              onChange={(e) =>
                                setTimeEdits((prev) => ({
                                  ...prev,
                                  [reg.id]: { ...prev[reg.id], checkout: e.target.value },
                                }))
                              }
                              className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
                            />
                          </div>
                        </div>

                        {timeError && <p className="text-xs text-red-600">{timeError}</p>}

                        <div className="flex items-center justify-between">
                          {previewHours != null && !timeError ? (
                            <p className="text-xs text-gray-500">
                              Calculated:{" "}
                              <span className="font-semibold text-[#17458f]">{previewHours} hrs</span>
                            </p>
                          ) : (
                            <span />
                          )}
                          <div className="flex items-center gap-2">
                            {isApproved && (
                              <button
                                onClick={() => handleMarkAbsent(reg.id)}
                                disabled={isMarkingAbsent}
                                className="text-xs text-red-500 hover:text-red-700 hover:underline disabled:opacity-50"
                              >
                                Mark absent instead
                              </button>
                            )}
                            <button
                              onClick={() => handleLogHours(reg.id)}
                              disabled={!canLog || isSaving}
                              className="text-xs font-semibold px-4 py-1.5 rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                              {isSaving ? "Saving…" : isAttended ? "Update hours" : "Log hours"}
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )
              })
            })()}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
