import { useState, useEffect } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Calendar, Check, Clock, Search, UserCheck, UserX, X } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { formatDisplayName } from "@/lib/utils"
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
    prefix?: string | null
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

type BodMember = {
  id: string
  full_name: string
  prefix?: string | null
  email: string
  clubs: { club_name: string; club_type: string } | null
  isBod: boolean
  isCoordinator: boolean
  registration: {
    id: string
    status: RegistrationStatus
    checkin_time: string | null
    checkout_time: string | null
    hours_clocked: number | null
  } | null
}

type Tab = "pending" | "attendees" | "cancellations" | "bod"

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
    pending: "bg-[#f7a81b]/10 text-[#f7a81b] border-[#f7a81b]/30",
    approved: "bg-[#009739]/10 text-[#009739] border-[#009739]/30",
    denied: "bg-[#e02927]/10 text-[#e02927] border-[#e02927]/30",
    attended: "bg-[#0067c8]/10 text-[#17458f] border-[#0067c8]/30",
    absent: "bg-white text-[#898a8d] border-[#d0cfcd]",
    cancellation_requested: "bg-[#ff7600]/10 text-[#ff7600] border-[#ff7600]/30",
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
  const [searchTerm, setSearchTerm] = useState("")

  // Per-row time edit state (coordinator only)
  const [timeEdits, setTimeEdits] = useState<Record<string, { checkin: string; checkout: string }>>({})
  const [savingHours, setSavingHours] = useState<Record<string, boolean>>({})
  const [timeErrors, setTimeErrors] = useState<Record<string, string>>({})
  const [markingAbsent, setMarkingAbsent] = useState<Record<string, boolean>>({})
  const [markedPresent, setMarkedPresent] = useState<Record<string, boolean>>({})

  // Team Hours tab (BOD + assigned coordinator) — keyed by profile id (not registration id,
  // since a registration row may not exist yet until the first present/absent action is taken)
  const [bodMembers, setBodMembers] = useState<BodMember[]>([])
  const [bodTimeEdits, setBodTimeEdits] = useState<Record<string, { checkin: string; checkout: string }>>({})
  const [bodSavingHours, setBodSavingHours] = useState<Record<string, boolean>>({})
  const [bodTimeErrors, setBodTimeErrors] = useState<Record<string, string>>({})
  const [bodMarkingAbsent, setBodMarkingAbsent] = useState<Record<string, boolean>>({})
  const [bodMarkedPresent, setBodMarkedPresent] = useState<Record<string, boolean>>({})

  const eventsPath = `/dashboard/${profile?.role ?? "member"}/events`

  useEffect(() => {
    if (!eventId || !profile) return

    async function load() {
      const [eventResult, regsResult, collabResult] = await Promise.all([
        supabase
          .from("events")
          .select("id, title, event_date, hours_allocated, host_club_id, coordinator_id")
          .eq("id", eventId)
          .single(),
        supabase
          .from("registrations")
          .select("id, status, checkin_time, checkout_time, hours_clocked, cancellation_reason, profiles!volunteer_id(id, full_name, prefix, email, role, clubs!club_id(club_name, club_type))")
          .eq("event_id", eventId)
          .order("created_at"),
        supabase
          .from("event_collaborating_clubs")
          .select("club_id")
          .eq("event_id", eventId),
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
      // Host club + any collaborating clubs — BOD of any of these can manage attendees, same as the host club
      const clubIds = [ev.host_club_id, ...(collabResult.data ?? []).map((r: { club_id: string }) => r.club_id)]
      const isCoordinator = ev.coordinator_id === profile.id
      const isBod = profile.role === "bod" && clubIds.includes(profile.club_id)

      if (!isCoordinator && !isBod && !profile.is_super_admin) {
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

      // Team Hours — BOD of the host club + any collaborating clubs, plus the assigned
      // coordinator (who may not be BOD), all auto-listed with no registration required.
      type ProfileRow = { id: string; full_name: string; prefix?: string | null; email: string; clubs: { club_name: string; club_type: string } | null }

      const { data: bodProfiles } = await supabase
        .from("profiles")
        .select("id, full_name, prefix, email, clubs!club_id(club_name, club_type)")
        .eq("role", "bod")
        .eq("approved", true)
        .in("club_id", clubIds)
        .order("full_name")

      const bodIdSet = new Set((bodProfiles ?? []).map((p: { id: string }) => p.id))
      const profileMap = new Map<string, ProfileRow>()
      for (const p of (bodProfiles ?? []) as ProfileRow[]) profileMap.set(p.id, p)

      if (ev.coordinator_id && !profileMap.has(ev.coordinator_id)) {
        const { data: coordProfile } = await supabase
          .from("profiles")
          .select("id, full_name, prefix, email, clubs!club_id(club_name, club_type)")
          .eq("id", ev.coordinator_id)
          .single()
        if (coordProfile) profileMap.set(coordProfile.id, coordProfile as ProfileRow)
      }

      const teamIds = Array.from(profileMap.keys())
      const teamRegsResult = teamIds.length > 0
        ? await supabase
            .from("registrations")
            .select("id, volunteer_id, status, checkin_time, checkout_time, hours_clocked")
            .eq("event_id", eventId)
            .in("volunteer_id", teamIds)
        : { data: [] }

      type TeamRegRow = { id: string; volunteer_id: string; status: RegistrationStatus; checkin_time: string | null; checkout_time: string | null; hours_clocked: number | null }
      const teamRegsByVolunteer = new Map<string, TeamRegRow>()
      for (const r of (teamRegsResult.data ?? []) as TeamRegRow[]) {
        teamRegsByVolunteer.set(r.volunteer_id, r)
      }

      const members: BodMember[] = teamIds
        .map((id) => {
          const p = profileMap.get(id)!
          const reg = teamRegsByVolunteer.get(id)
          return {
            id: p.id,
            full_name: p.full_name,
            prefix: p.prefix,
            email: p.email,
            clubs: p.clubs,
            isBod: bodIdSet.has(id),
            isCoordinator: ev.coordinator_id === id,
            registration: reg
              ? {
                  id: reg.id,
                  status: reg.status,
                  checkin_time: reg.checkin_time,
                  checkout_time: reg.checkout_time,
                  hours_clocked: reg.hours_clocked,
                }
              : null,
          }
        })
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
      setBodMembers(members)

      const bodEdits: Record<string, { checkin: string; checkout: string }> = {}
      for (const m of members) {
        bodEdits[m.id] = {
          checkin: m.registration?.checkin_time ? toDatetimeLocal(m.registration.checkin_time) : "",
          checkout: m.registration?.checkout_time ? toDatetimeLocal(m.registration.checkout_time) : "",
        }
      }
      setBodTimeEdits(bodEdits)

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
            name: formatDisplayName(reg.profiles),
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
            name: formatDisplayName(reg.profiles),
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

  // BOD Hours — a BOD member has no registration row until the first action, so every write
  // upserts on the (event_id, volunteer_id) unique constraint instead of insert-then-update.
  async function handleMarkAbsentBod(bodId: string) {
    if (!event) return
    setActionError(null)
    setBodMarkingAbsent((prev) => ({ ...prev, [bodId]: true }))
    const { data, error } = await supabase
      .from("registrations")
      .upsert(
        { event_id: event.id, volunteer_id: bodId, status: "absent", hours_clocked: 0, checkin_time: null, checkout_time: null },
        { onConflict: "event_id,volunteer_id" }
      )
      .select("id, status, checkin_time, checkout_time, hours_clocked")
      .single()
    setBodMarkingAbsent((prev) => ({ ...prev, [bodId]: false }))
    if (error || !data) { setActionError(error?.message ?? "Failed to mark absent"); return }
    setBodMembers((prev) =>
      prev.map((m) => m.id === bodId ? { ...m, registration: data as BodMember["registration"] } : m)
    )
    setBodMarkedPresent((prev) => { const n = { ...prev }; delete n[bodId]; return n })
  }

  async function handleUndoAbsentBod(bodId: string) {
    if (!event) return
    const { data, error } = await supabase
      .from("registrations")
      .upsert(
        { event_id: event.id, volunteer_id: bodId, status: "approved", hours_clocked: null, checkin_time: null, checkout_time: null },
        { onConflict: "event_id,volunteer_id" }
      )
      .select("id, status, checkin_time, checkout_time, hours_clocked")
      .single()
    if (error || !data) { setActionError(error?.message ?? "Failed to undo"); return }
    setBodMembers((prev) =>
      prev.map((m) => m.id === bodId ? { ...m, registration: data as BodMember["registration"] } : m)
    )
  }

  async function handleLogHoursBod(bodId: string) {
    const edit = bodTimeEdits[bodId]
    if (!edit?.checkin || !edit?.checkout || !event) return

    const checkinMs = new Date(edit.checkin).getTime()
    const checkoutMs = new Date(edit.checkout).getTime()
    const eventStartMs = new Date(event.event_date).getTime()
    const eventEndMs = eventStartMs + event.hours_allocated * 60 * 60 * 1000

    if (checkinMs < eventStartMs) {
      setBodTimeErrors((prev) => ({
        ...prev,
        [bodId]: `Check-in cannot be before the event starts (${formatTime(event.event_date)}).`,
      }))
      return
    }

    if (checkoutMs <= checkinMs) {
      setBodTimeErrors((prev) => ({ ...prev, [bodId]: "Check-out must be after check-in." }))
      return
    }

    if (checkoutMs > eventEndMs) {
      setBodTimeErrors((prev) => ({
        ...prev,
        [bodId]: `Check-out cannot be after the event ends (${formatTime(new Date(eventEndMs).toISOString())}).`,
      }))
      return
    }

    const hours = Math.round(((checkoutMs - checkinMs) / (1000 * 60 * 60)) * 10) / 10

    if (hours > event.hours_allocated) {
      setBodTimeErrors((prev) => ({
        ...prev,
        [bodId]: `Logged hours (${hours} hrs) cannot exceed the allocated ${event.hours_allocated} hrs.`,
      }))
      return
    }

    setBodTimeErrors((prev) => ({ ...prev, [bodId]: "" }))
    setBodSavingHours((prev) => ({ ...prev, [bodId]: true }))

    const { data, error } = await supabase
      .from("registrations")
      .upsert(
        {
          event_id: event.id,
          volunteer_id: bodId,
          checkin_time: new Date(edit.checkin).toISOString(),
          checkout_time: new Date(edit.checkout).toISOString(),
          hours_clocked: hours,
          status: "attended",
        },
        { onConflict: "event_id,volunteer_id" }
      )
      .select("id, status, checkin_time, checkout_time, hours_clocked")
      .single()

    setBodSavingHours((prev) => ({ ...prev, [bodId]: false }))
    if (error || !data) { setActionError(error?.message ?? "Failed to log hours"); return }

    setBodMembers((prev) =>
      prev.map((m) => m.id === bodId ? { ...m, registration: data as BodMember["registration"] } : m)
    )
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-4 sm:p-6 max-w-3xl mx-auto">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-white rounded w-1/3" />
            <div className="h-64 bg-white rounded-xl" />
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (notFound || !event) {
    return (
      <DashboardLayout>
        <div className="p-4 sm:p-6 max-w-3xl mx-auto text-center py-16">
          <p className="font-medium text-[#54565a]">Event not found</p>
          <Link to={eventsPath} className="mt-4 inline-block text-sm text-[#0067c8] hover:underline">
            Back to events
          </Link>
        </div>
      </DashboardLayout>
    )
  }

  const filterRegistrations = (list: RegistrationRow[]) => {
    const term = searchTerm.toLowerCase().trim()
    if (!term) return list
    return list.filter((reg) => {
      const name = reg.profiles?.full_name?.toLowerCase() ?? ""
      const email = reg.profiles?.email?.toLowerCase() ?? ""
      const club = reg.profiles?.clubs?.club_name?.toLowerCase() ?? ""
      return name.includes(term) || email.includes(term) || club.includes(term)
    })
  }

  const pending = filterRegistrations(registrations.filter((r) => r.status === "pending"))
  const attendees = filterRegistrations(registrations.filter((r) =>
    r.status === "approved" || r.status === "attended" || r.status === "absent"
  ))
  const denied = filterRegistrations(registrations.filter((r) => r.status === "denied"))
  const cancellations = filterRegistrations(registrations.filter((r) => r.status === "cancellation_requested"))

  const bodFiltered = (() => {
    const term = searchTerm.toLowerCase().trim()
    if (!term) return bodMembers
    return bodMembers.filter((m) => {
      const name = m.full_name.toLowerCase()
      const email = m.email.toLowerCase()
      const club = m.clubs?.club_name?.toLowerCase() ?? ""
      return name.includes(term) || email.includes(term) || club.includes(term)
    })
  })()

  // Full management view for coordinator and BOD of host club
  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div>
          <Link
            to={eventsPath}
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] mb-4 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to events
          </Link>
          <h1 className="text-2xl font-bold text-[#17458f]">{event.title}</h1>
          <div className="flex items-center gap-1.5 text-sm text-[#898a8d] mt-1">
            <Calendar size={13} />
            <span>{formatDate(event.event_date)}</span>
            <span className="text-[#b1b1b1]">•</span>
            <Clock size={13} />
            <span>{formatTime(event.event_date)}</span>
          </div>
        </div>

        {actionError && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-4 py-3 text-sm text-[#e02927]">
            {actionError}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex bg-[#17458f]/10 rounded-lg p-1 gap-1 w-fit">
          <button
            onClick={() => setTab("pending")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              tab === "pending" ? "bg-white text-[#17458f] shadow-sm" : "text-[#898a8d] hover:text-[#54565a]"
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
              tab === "attendees" ? "bg-white text-[#17458f] shadow-sm" : "text-[#898a8d] hover:text-[#54565a]"
            }`}
          >
            Attendees
            {attendees.length > 0 && (
              <span className="ml-1.5 bg-[#17458f]/10 text-[#898a8d] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {attendees.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("cancellations")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              tab === "cancellations" ? "bg-white text-[#17458f] shadow-sm" : "text-[#898a8d] hover:text-[#54565a]"
            }`}
          >
            Cancellations
            {cancellations.length > 0 && (
              <span className="ml-1.5 bg-[#e02927]/15 text-[#e02927] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {cancellations.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("bod")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              tab === "bod" ? "bg-white text-[#17458f] shadow-sm" : "text-[#898a8d] hover:text-[#54565a]"
            }`}
          >
            Team Hours
            {bodMembers.length > 0 && (
              <span className="ml-1.5 bg-[#901f93]/15 text-[#901f93] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {bodMembers.length}
              </span>
            )}
          </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d]" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search attendee"
              className="w-full h-10 pl-9 pr-3 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f]"
            />
          </div>
        </div>

        {/* Pending tab */}
        {tab === "pending" && (
          <div className="space-y-3">
            {pending.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-[#d6d1ca]">
                <p className="text-[#898a8d] text-sm">No pending applications</p>
              </div>
            ) : (
              pending.map((reg) => (
                <div
                  key={reg.id}
                  className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm px-5 py-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#54565a]">
                      {reg.profiles ? formatDisplayName(reg.profiles) : "Unknown"}
                    </p>
                    <p className="text-xs text-[#898a8d] mt-0.5">{reg.profiles?.email}</p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {reg.profiles?.clubs?.club_name && (
                        <span className="text-xs text-[#17458f]">{reg.profiles.clubs.club_name}</span>
                      )}
                      {reg.profiles?.role && (
                        <>
                          {reg.profiles.clubs?.club_name && <span className="text-[#b1b1b1] text-xs">·</span>}
                          <span className="text-xs text-[#898a8d] font-medium">
                            {getRoleLabel(reg.profiles.role, reg.profiles.clubs?.club_type)}
                          </span>
                          {reg.profiles.role === "bod" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#901f93]/10 text-[#901f93]">BOD</span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleApprove(reg.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#009739] text-white hover:bg-[#009739] transition-colors"
                    >
                      <Check size={12} />
                      Approve
                    </button>
                    <button
                      onClick={() => handleDeny(reg.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white transition-colors"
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
                <p className="text-xs font-medium text-[#898a8d] mb-2">Denied ({denied.length})</p>
                {denied.map((reg) => (
                  <div
                    key={reg.id}
                    className="bg-white rounded-xl border border-[#d6d1ca] px-5 py-3 flex items-center justify-between opacity-60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-[#898a8d]">{reg.profiles ? formatDisplayName(reg.profiles) : "Unknown"}</p>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {reg.profiles?.clubs?.club_name && (
                          <span className="text-xs text-[#898a8d]">{reg.profiles.clubs.club_name}</span>
                        )}
                        {reg.profiles?.role && (
                          <>
                            {reg.profiles.clubs?.club_name && <span className="text-[#b1b1b1] text-xs">·</span>}
                            <span className="text-xs text-[#898a8d]">
                              {getRoleLabel(reg.profiles.role, reg.profiles.clubs?.club_type)}
                            </span>
                            {reg.profiles.role === "bod" && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#901f93]/10 text-[#901f93]">BOD</span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#e02927] flex-shrink-0">Denied</span>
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
              <div className="text-center py-12 bg-white rounded-xl border border-[#d6d1ca]">
                <p className="text-[#898a8d] text-sm">No cancellation requests</p>
              </div>
            ) : (
              cancellations.map((reg) => (
                <div
                  key={reg.id}
                  className="bg-white rounded-xl border border-[#ff7600]/20 shadow-sm px-5 py-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#54565a]">
                        {reg.profiles ? formatDisplayName(reg.profiles) : "Unknown"}
                      </p>
                      <p className="text-xs text-[#898a8d] mt-0.5">{reg.profiles?.email}</p>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {reg.profiles?.clubs?.club_name && (
                          <span className="text-xs text-[#17458f]">{reg.profiles.clubs.club_name}</span>
                        )}
                        {reg.profiles?.role && (
                          <>
                            {reg.profiles.clubs?.club_name && <span className="text-[#b1b1b1] text-xs">·</span>}
                            <span className="text-xs text-[#898a8d] font-medium">
                              {getRoleLabel(reg.profiles.role, reg.profiles.clubs?.club_type)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-[#ff7600]/10 text-[#ff7600] border-[#ff7600]/30 flex-shrink-0">
                      Cancellation requested
                    </span>
                  </div>
                  {reg.cancellation_reason && (
                    <div className="bg-white rounded-lg px-4 py-3">
                      <p className="text-xs font-medium text-[#898a8d] mb-1">Reason</p>
                      <p className="text-sm text-[#54565a]">{reg.cancellation_reason}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleApproveCancellation(reg.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#e02927] text-white hover:bg-[#e02927] transition-colors"
                    >
                      <Check size={12} />
                      Approve cancellation
                    </button>
                    <button
                      onClick={() => handleDenyCancellation(reg.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#d0cfcd] text-[#898a8d] hover:bg-[#17458f]/5 transition-colors"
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
              <div className="text-center py-12 bg-white rounded-xl border border-[#d6d1ca]">
                <p className="text-[#898a8d] text-sm">No approved attendees yet</p>
                <p className="text-[#898a8d] text-xs mt-1">Approve applications in the Pending tab first</p>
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
                      isAbsent ? "border-[#d6d1ca] opacity-60" : "border-[#d6d1ca]"
                    }`}
                  >
                    {/* Name + status badge row */}
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#54565a]">
                          {reg.profiles ? formatDisplayName(reg.profiles) : "Unknown"}
                        </p>
                        <p className="text-xs text-[#898a8d]">{reg.profiles?.email}</p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {reg.profiles?.clubs?.club_name && (
                            <span className="text-xs text-[#17458f]">{reg.profiles.clubs.club_name}</span>
                          )}
                          {reg.profiles?.role && (
                            <>
                              {reg.profiles.clubs?.club_name && <span className="text-[#b1b1b1] text-xs">·</span>}
                              <span className="text-xs text-[#898a8d] font-medium">
                                {getRoleLabel(reg.profiles.role, reg.profiles.clubs?.club_type)}
                              </span>
                              {reg.profiles.role === "bod" && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#901f93]/10 text-[#901f93]">BOD</span>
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
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white text-[#898a8d] border border-[#d0cfcd]">
                            0 hrs
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                            isAttended
                              ? "bg-[#0067c8]/10 text-[#17458f] border border-[#0067c8]/30"
                              : isAbsent
                              ? "bg-[#e02927]/10 text-[#e02927] border border-[#e02927]/30"
                              : isPresent
                              ? "bg-[#009739]/10 text-[#009739] border border-[#009739]/30"
                              : "bg-[#f7a81b]/10 text-[#f7a81b] border border-[#f7a81b]/30"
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
                      <p className="text-xs text-[#898a8d]">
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
                          <p className="text-xs text-[#898a8d] mr-auto">Mark attendance:</p>
                          <button
                            onClick={() => setMarkedPresent((prev) => ({ ...prev, [reg.id]: true }))}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg bg-[#009739] text-white hover:bg-[#009739] transition-colors"
                          >
                            <UserCheck size={13} />
                            Present
                          </button>
                          <button
                            onClick={() => handleMarkAbsent(reg.id)}
                            disabled={isMarkingAbsent}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white disabled:opacity-50 transition-colors"
                          >
                            <UserX size={13} />
                            {isMarkingAbsent ? "Saving…" : "Absent"}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-[#898a8d] pt-1">
                          Attendance can only be marked on the day of the event ({formatDate(event.event_date)}).
                        </p>
                      )
                    )}

                    {/* Present — show time logging */}
                    {isPresent && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div className="space-y-1">
                            <label className="text-xs text-[#898a8d] font-medium flex items-center gap-1">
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
                              className="w-full px-3 py-1.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs text-[#898a8d] font-medium flex items-center gap-1">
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
                              className="w-full px-3 py-1.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
                            />
                          </div>
                        </div>

                        {timeError && <p className="text-xs text-[#e02927]">{timeError}</p>}

                        <div className="flex items-center justify-between">
                          {previewHours != null && !timeError ? (
                            <p className="text-xs text-[#898a8d]">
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
                                className="text-xs text-[#e02927] hover:text-[#e02927] hover:underline disabled:opacity-50"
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

        {/* Team Hours tab — BOD of the hosting club(s) + the assigned coordinator */}
        {tab === "bod" && (
          <div className="space-y-3">
            {bodFiltered.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-[#d6d1ca]">
                <p className="text-[#898a8d] text-sm">No BOD or coordinator found for the hosting club(s)</p>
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
              return bodFiltered.map((m) => {
                const reg = m.registration
                const isAbsent = reg?.status === "absent"
                const isAttended = reg?.status === "attended"
                const isPresent = isAttended || bodMarkedPresent[m.id]

                const edit = bodTimeEdits[m.id] ?? { checkin: "", checkout: "" }
                const isSaving = bodSavingHours[m.id] ?? false
                const isMarkingAbsent = bodMarkingAbsent[m.id] ?? false
                const timeError = bodTimeErrors[m.id] ?? ""
                const canLog = !!edit.checkin && !!edit.checkout

                let previewHours: number | null = null
                if (canLog) {
                  const diff = new Date(edit.checkout).getTime() - new Date(edit.checkin).getTime()
                  if (diff > 0) previewHours = Math.round((diff / (1000 * 60 * 60)) * 10) / 10
                }

                return (
                  <div
                    key={m.id}
                    className={`bg-white rounded-xl border shadow-sm p-5 space-y-3 transition-opacity ${
                      isAbsent ? "border-[#d6d1ca] opacity-60" : "border-[#d6d1ca]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#54565a]">{formatDisplayName(m)}</p>
                        <p className="text-xs text-[#898a8d]">{m.email}</p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {m.clubs?.club_name && (
                            <span className="text-xs text-[#17458f]">{m.clubs.club_name}</span>
                          )}
                          {m.isBod && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#901f93]/10 text-[#901f93]">BOD</span>
                          )}
                          {m.isCoordinator && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#f7a81b]/15 text-[#17458f]">Coordinator</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-end flex-shrink-0">
                        {isAttended && reg?.hours_clocked != null && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#f7a81b]/15 text-[#17458f]">
                            {reg.hours_clocked} hrs
                          </span>
                        )}
                        {isAbsent && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white text-[#898a8d] border border-[#d0cfcd]">
                            0 hrs
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                            isAttended
                              ? "bg-[#0067c8]/10 text-[#17458f] border border-[#0067c8]/30"
                              : isAbsent
                              ? "bg-[#e02927]/10 text-[#e02927] border border-[#e02927]/30"
                              : isPresent
                              ? "bg-[#009739]/10 text-[#009739] border border-[#009739]/30"
                              : "bg-[#f7a81b]/10 text-[#f7a81b] border border-[#f7a81b]/30"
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

                    {isAbsent && (
                      <p className="text-xs text-[#898a8d]">
                        Marked absent — no volunteer hours recorded.{" "}
                        <button onClick={() => handleUndoAbsentBod(m.id)} className="text-[#0067c8] hover:underline">
                          Undo
                        </button>
                      </p>
                    )}

                    {!reg && !bodMarkedPresent[m.id] && (
                      isEventDay ? (
                        <div className="flex items-center gap-3 pt-1">
                          <p className="text-xs text-[#898a8d] mr-auto">Mark attendance:</p>
                          <button
                            onClick={() => setBodMarkedPresent((prev) => ({ ...prev, [m.id]: true }))}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg bg-[#009739] text-white hover:bg-[#009739] transition-colors"
                          >
                            <UserCheck size={13} />
                            Present
                          </button>
                          <button
                            onClick={() => handleMarkAbsentBod(m.id)}
                            disabled={isMarkingAbsent}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white disabled:opacity-50 transition-colors"
                          >
                            <UserX size={13} />
                            {isMarkingAbsent ? "Saving…" : "Absent"}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-[#898a8d] pt-1">
                          Attendance can only be marked on the day of the event ({formatDate(event.event_date)}).
                        </p>
                      )
                    )}

                    {isPresent && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div className="space-y-1">
                            <label className="text-xs text-[#898a8d] font-medium flex items-center gap-1">
                              <Clock size={11} />
                              Check-in time
                            </label>
                            <input
                              type="datetime-local"
                              value={edit.checkin}
                              min={eventStartLocal}
                              max={eventEndLocal}
                              onChange={(e) =>
                                setBodTimeEdits((prev) => ({
                                  ...prev,
                                  [m.id]: { ...prev[m.id], checkin: e.target.value },
                                }))
                              }
                              className="w-full px-3 py-1.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs text-[#898a8d] font-medium flex items-center gap-1">
                              <Clock size={11} />
                              Check-out time
                            </label>
                            <input
                              type="datetime-local"
                              value={edit.checkout}
                              min={edit.checkin || eventStartLocal}
                              max={eventEndLocal}
                              onChange={(e) =>
                                setBodTimeEdits((prev) => ({
                                  ...prev,
                                  [m.id]: { ...prev[m.id], checkout: e.target.value },
                                }))
                              }
                              className="w-full px-3 py-1.5 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
                            />
                          </div>
                        </div>

                        {timeError && <p className="text-xs text-[#e02927]">{timeError}</p>}

                        <div className="flex items-center justify-between">
                          {previewHours != null && !timeError ? (
                            <p className="text-xs text-[#898a8d]">
                              Calculated:{" "}
                              <span className="font-semibold text-[#17458f]">{previewHours} hrs</span>
                            </p>
                          ) : (
                            <span />
                          )}
                          <div className="flex items-center gap-2">
                            {!isAttended && (
                              <button
                                onClick={() => handleMarkAbsentBod(m.id)}
                                disabled={isMarkingAbsent}
                                className="text-xs text-[#e02927] hover:text-[#e02927] hover:underline disabled:opacity-50"
                              >
                                Mark absent instead
                              </button>
                            )}
                            <button
                              onClick={() => handleLogHoursBod(m.id)}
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
