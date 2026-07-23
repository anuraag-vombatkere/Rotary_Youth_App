import { useState, useEffect, useCallback, useMemo } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { ArrowLeft, Calendar, Building2, CheckCircle2, XCircle, Search, X, Vote, UserCheck, Star } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAuth } from "@/context/AuthContext"
import type { IltsEvent, IltsAttendanceStatus, IltsAttendanceRecord, IltsVotingDelegate } from "@/types"

type Roster = {
  id: string
  volunteer_id: string
  approved: boolean
  profiles: { full_name: string; email: string; club_id: string | null; clubs: { club_name: string } | null } | null
}

type SubTab = "attendance" | "registrations"

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-SG", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  })
}

function dayDate(event: IltsEvent, day: number) {
  const d = new Date(event.event_date)
  d.setDate(d.getDate() + day - 1)
  return d.toLocaleDateString("en-SG", { day: "numeric", month: "short" })
}

const STATUS_STYLES: Record<IltsAttendanceStatus, string> = {
  present: "bg-[#009739]/10 text-[#009739] border-[#009739]/30",
  absent: "bg-white text-[#898a8d] border-[#d0cfcd]",
}

const STATUS_LABELS: Record<IltsAttendanceStatus, string> = {
  present: "Present ✓",
  absent: "Absent",
}

export function IltsAttendance() {
  const { profile } = useAuth()
  const { eventId } = useParams<{ eventId: string }>()
  const [event, setEvent] = useState<IltsEvent | null>(null)
  const [roster, setRoster] = useState<Roster[]>([])
  const [attendance, setAttendance] = useState<IltsAttendanceRecord[]>([])
  const [delegates, setDelegates] = useState<IltsVotingDelegate[]>([])
  const [delegatePendingId, setDelegatePendingId] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [clubFilter, setClubFilter] = useState<string>("all")
  const [subTab, setSubTab] = useState<SubTab>("attendance")

  const canManage = !!(profile?.is_ilts_organiser || profile?.is_youth_services_director)

  const load = useCallback(async () => {
    if (!eventId) return
    setLoading(true)

    const [
      { data: eventData, error: eventError },
      { data: rosterData, error: rosterError },
      { data: attendanceData, error: attendanceError },
      { data: delegatesData, error: delegatesError },
    ] = await Promise.all([
      supabase.from("ilts_events").select("*").eq("id", eventId).single(),
      supabase
        .from("ilts_registrations")
        .select("id, volunteer_id, approved, profiles!volunteer_id(full_name, email, club_id, clubs!club_id(club_name))")
        .eq("ilts_event_id", eventId)
        .order("created_at"),
      supabase.from("ilts_attendance").select("*").eq("ilts_event_id", eventId),
      supabase.from("ilts_voting_delegates").select("*").eq("ilts_event_id", eventId),
    ])

    if (eventError) { setError(eventError.message); setLoading(false); return }
    if (rosterError) { setError(rosterError.message); setLoading(false); return }
    if (attendanceError) { setError(attendanceError.message); setLoading(false); return }
    if (delegatesError) { setError(delegatesError.message); setLoading(false); return }

    setEvent(eventData as IltsEvent)
    setRoster((rosterData ?? []) as unknown as Roster[])
    setAttendance((attendanceData ?? []) as IltsAttendanceRecord[])
    setDelegates((delegatesData ?? []) as IltsVotingDelegate[])
    setLoading(false)
  }, [eventId])

  useEffect(() => { load() }, [load])

  if (!canManage) {
    return <Navigate to="/dashboard/ilts" replace />
  }

  const attendanceByVolunteer = useMemo(() => {
    const map = new Map<string, IltsAttendanceStatus>()
    for (const a of attendance) {
      if (a.day_number === selectedDay) map.set(a.volunteer_id, a.status)
    }
    return map
  }, [attendance, selectedDay])

  async function handleMark(volunteerId: string, status: IltsAttendanceStatus) {
    if (!eventId) return
    setPendingId(volunteerId)
    const { data, error } = await supabase
      .from("ilts_attendance")
      .upsert(
        { ilts_event_id: eventId, volunteer_id: volunteerId, day_number: selectedDay, status },
        { onConflict: "ilts_event_id,volunteer_id,day_number" }
      )
      .select("*")
      .single()
    setPendingId(null)
    if (error) { setError(error.message); return }
    if (data) {
      setAttendance((prev) => [
        ...prev.filter((a) => !(a.volunteer_id === volunteerId && a.day_number === selectedDay)),
        data as IltsAttendanceRecord,
      ])
    }
  }

  async function handleSetDelegate(clubId: string, volunteerId: string) {
    if (!eventId) return
    setDelegatePendingId(volunteerId)
    const { data, error } = await supabase
      .from("ilts_voting_delegates")
      .upsert(
        { ilts_event_id: eventId, club_id: clubId, volunteer_id: volunteerId },
        { onConflict: "ilts_event_id,club_id" }
      )
      .select("*")
      .single()
    setDelegatePendingId(null)
    if (error) { setError(error.message); return }
    if (data) {
      setDelegates((prev) => [...prev.filter((d) => d.club_id !== clubId), data as IltsVotingDelegate])
    }
  }

  async function handleUnassignDelegate(delegateId: string, clubId: string) {
    setDelegatePendingId(delegateId)
    const { error } = await supabase.from("ilts_voting_delegates").delete().eq("id", delegateId)
    setDelegatePendingId(null)
    if (error) { setError(error.message); return }
    setDelegates((prev) => prev.filter((d) => d.club_id !== clubId))
  }

  async function handleApproveRegistration(id: string) {
    setPendingId(id)
    const { error } = await supabase.from("ilts_registrations").update({ approved: true }).eq("id", id)
    setPendingId(null)
    if (error) { setError(error.message); return }
    setRoster((prev) => prev.map((r) => (r.id === id ? { ...r, approved: true } : r)))
  }

  async function handleRejectRegistration(id: string) {
    setPendingId(id)
    const { error } = await supabase.from("ilts_registrations").delete().eq("id", id)
    setPendingId(null)
    if (error) { setError(error.message); return }
    setRoster((prev) => prev.filter((r) => r.id !== id))
  }

  const statusFor = (volunteerId: string): IltsAttendanceStatus => attendanceByVolunteer.get(volunteerId) ?? "absent"

  const delegateByClub = useMemo(() => new Map(delegates.map((d) => [d.club_id, d])), [delegates])

  const approvedRoster = roster.filter((r) => r.approved)
  const pendingRegistrations = roster.filter((r) => !r.approved)

  const presentCount = approvedRoster.filter((r) => statusFor(r.volunteer_id) === "present").length
  const absentCount = approvedRoster.length - presentCount

  const clubOptions = Array.from(
    new Map(
      approvedRoster
        .filter((r) => r.profiles?.clubs?.club_name)
        .map((r) => [r.profiles!.clubs!.club_name, r.profiles!.clubs!.club_name])
    ).values()
  ).sort()

  const filteredRoster = approvedRoster.filter((r) => {
    const term = query.toLowerCase().trim()
    const matchSearch =
      !term ||
      (r.profiles?.full_name ?? "").toLowerCase().includes(term) ||
      (r.profiles?.email ?? "").toLowerCase().includes(term)
    const matchClub = clubFilter === "all" || r.profiles?.clubs?.club_name === clubFilter
    return matchSearch && matchClub
  })

  const days = event ? Array.from({ length: event.num_days }, (_, i) => i + 1) : []

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <Link
            to="/dashboard/ilts"
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] mb-4 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to ILTS
          </Link>
          {loading ? (
            <div className="h-8 w-64 bg-[#17458f]/10 rounded animate-pulse" />
          ) : event ? (
            <>
              <h1 className="text-2xl font-bold text-[#17458f]">{event.title}</h1>
              <div className="flex items-center gap-1.5 mt-1 text-sm text-[#898a8d]">
                <Calendar size={13} />
                {formatDate(event.event_date)}
                {event.num_days > 1 && <span>· {event.num_days} days</span>}
              </div>
            </>
          ) : null}
        </div>

        {error && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-4 py-3 text-sm text-[#e02927]">{error}</div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSubTab("attendance")}
            className={`text-sm font-semibold px-4 py-2 rounded-lg transition-colors ${
              subTab === "attendance" ? "bg-[#17458f] text-white" : "bg-white border border-[#d6d1ca] text-[#54565a] hover:border-[#17458f]/40"
            }`}
          >
            Attendance
          </button>
          <button
            onClick={() => setSubTab("registrations")}
            className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg transition-colors ${
              subTab === "registrations" ? "bg-[#17458f] text-white" : "bg-white border border-[#d6d1ca] text-[#54565a] hover:border-[#17458f]/40"
            }`}
          >
            <UserCheck size={14} /> Registrations
            {pendingRegistrations.length > 0 && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                  subTab === "registrations" ? "bg-white/20 text-white" : "bg-[#f7a81b]/15 text-[#f7a81b]"
                }`}
              >
                {pendingRegistrations.length}
              </span>
            )}
          </button>
        </div>

        {subTab === "registrations" ? (
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[#d6d1ca]/50">
              <p className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide">
                {loading
                  ? "Loading…"
                  : `${pendingRegistrations.length} pending registration${pendingRegistrations.length !== 1 ? "s" : ""}`}
              </p>
            </div>
            {loading ? (
              <div className="p-4 space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="animate-pulse flex items-center gap-3 p-2">
                    <div className="w-9 h-9 bg-white rounded-full flex-shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 bg-white rounded w-1/2" />
                      <div className="h-3 bg-white rounded w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : pendingRegistrations.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-[#898a8d]">No pending registrations — everyone who signed up has been reviewed</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {pendingRegistrations.map((r) => (
                  <div key={r.id} className="px-4 py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#54565a] truncate">
                        {r.profiles?.full_name ?? "Unknown"}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Building2 size={10} className="text-[#898a8d] flex-shrink-0" />
                        <span className="text-xs text-[#898a8d] truncate">
                          {r.profiles?.clubs?.club_name ?? "No club"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleApproveRegistration(r.id)}
                        disabled={pendingId === r.id}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#009739]/30 text-[#009739] hover:bg-[#009739] hover:text-white disabled:opacity-50 transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleRejectRegistration(r.id)}
                        disabled={pendingId === r.id}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white disabled:opacity-50 transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
        <>
        {!loading && days.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {days.map((day) => {
              const isElection = event?.election_day_number === day
              const isActive = selectedDay === day
              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(day)}
                  className={`inline-flex items-center gap-1.5 flex-shrink-0 text-xs font-semibold px-3.5 py-2 rounded-lg border transition-colors ${
                    isActive
                      ? "bg-[#17458f] border-[#17458f] text-white"
                      : "bg-white border-[#d6d1ca] text-[#54565a] hover:border-[#17458f]/40"
                  }`}
                >
                  Day {day}
                  <span className={isActive ? "text-white/60" : "text-[#898a8d]"}>({dayDate(event!, day)})</span>
                  {isElection && <Vote size={12} className={isActive ? "text-[#f7a81b]" : "text-[#f7a81b]"} />}
                </button>
              )
            })}
          </div>
        )}

        {!loading && (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-4 text-center">
              <p className="text-xl font-bold text-[#009739]">{presentCount}</p>
              <p className="text-[10px] text-[#898a8d] uppercase tracking-wide mt-0.5 font-medium">Present — Day {selectedDay}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-4 text-center">
              <p className="text-xl font-bold text-[#898a8d]">{absentCount}</p>
              <p className="text-[10px] text-[#898a8d] uppercase tracking-wide mt-0.5 font-medium">Absent — Day {selectedDay}</p>
            </div>
          </div>
        )}

        {!loading && event?.election_day_number != null && (
          <div className="bg-[#f7a81b]/10 border border-[#f7a81b]/30 rounded-lg px-4 py-3 text-sm text-[#17458f] flex items-start gap-2">
            <Star size={14} className="text-[#f7a81b] flex-shrink-0 mt-0.5" />
            <span>
              Each school gets exactly one vote in the election. Use <strong>Set as delegate</strong> below to choose who casts it — assigning a new person for a school replaces its current delegate.
            </span>
          </div>
        )}

        {!loading && roster.length > 0 && (
          <div className="bg-white border border-[#d6d1ca] rounded-xl shadow-sm p-3 flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d] pointer-events-none" />
              <Input
                placeholder="Search by name or email…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9 h-9 text-sm bg-white border-[#d0cfcd]"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898a8d] hover:text-[#898a8d]"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <Select value={clubFilter} onValueChange={(v) => setClubFilter(v)}>
              <SelectTrigger className="h-9 text-xs w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Clubs</SelectItem>
                {clubOptions.map((name) => (
                  <SelectItem key={name} value={name}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-[#d6d1ca]/50">
            <p className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide">
              {loading
                ? "Loading…"
                : `${filteredRoster.length} of ${approvedRoster.length} approved registrant${approvedRoster.length !== 1 ? "s" : ""}`}
            </p>
          </div>

          {loading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse flex items-center gap-3 p-2">
                  <div className="w-9 h-9 bg-white rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 bg-white rounded w-1/2" />
                    <div className="h-3 bg-white rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : approvedRoster.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-[#898a8d]">No approved registrants yet</p>
            </div>
          ) : filteredRoster.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-[#898a8d]">No registrants match your search</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filteredRoster.map((r) => {
                const status = statusFor(r.volunteer_id)
                const clubId = r.profiles?.club_id ?? null
                const delegate = clubId ? delegateByClub.get(clubId) : undefined
                const isDelegate = !!delegate && delegate.volunteer_id === r.volunteer_id
                const delegateBusy = delegatePendingId === r.volunteer_id || (isDelegate && delegatePendingId === delegate?.id)
                return (
                  <div key={r.id} className="px-4 py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#54565a] truncate">
                        {r.profiles?.full_name ?? "Unknown"}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Building2 size={10} className="text-[#898a8d] flex-shrink-0" />
                        <span className="text-xs text-[#898a8d] truncate">
                          {r.profiles?.clubs?.club_name ?? "No club"}
                        </span>
                        {isDelegate && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#f7a81b]/10 text-[#f7a81b] border border-[#f7a81b]/30 flex-shrink-0">
                            <Star size={9} /> Voting delegate
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {clubId && (
                        isDelegate ? (
                          <button
                            onClick={() => handleUnassignDelegate(delegate!.id, clubId)}
                            disabled={delegateBusy}
                            className="text-[10px] font-semibold px-2 py-1 rounded-lg border border-[#f7a81b]/40 text-[#f7a81b] hover:bg-[#f7a81b] hover:text-white disabled:opacity-50 transition-colors"
                          >
                            {delegateBusy ? "…" : "Unassign"}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleSetDelegate(clubId, r.volunteer_id)}
                            disabled={delegateBusy}
                            className="text-[10px] font-semibold px-2 py-1 rounded-lg border border-[#d6d1ca] text-[#898a8d] hover:border-[#f7a81b]/40 hover:text-[#f7a81b] disabled:opacity-50 transition-colors"
                            title={delegate ? "Reassign this school's voting delegate to this person" : "Set as this school's voting delegate"}
                          >
                            {delegateBusy ? "…" : delegate ? "Reassign delegate" : "Set as delegate"}
                          </button>
                        )
                      )}
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[status]}`}>
                        {STATUS_LABELS[status]}
                      </span>
                      <button
                        onClick={() => handleMark(r.volunteer_id, "present")}
                        disabled={pendingId === r.volunteer_id || status === "present"}
                        className="p-1.5 rounded-lg text-[#009739] hover:bg-[#009739]/10 disabled:opacity-30 transition-colors"
                        title="Mark present"
                      >
                        <CheckCircle2 size={16} />
                      </button>
                      <button
                        onClick={() => handleMark(r.volunteer_id, "absent")}
                        disabled={pendingId === r.volunteer_id || status === "absent"}
                        className="p-1.5 rounded-lg text-[#e02927] hover:bg-[#e02927]/10 disabled:opacity-30 transition-colors"
                        title="Mark absent"
                      >
                        <XCircle size={16} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
        </>
        )}
      </div>
    </DashboardLayout>
  )
}
