import { useState, useEffect, useCallback } from "react"
import { Link } from "react-router-dom"
import { GraduationCap, Calendar, Plus, ClipboardList, Vote, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import type { IltsEvent, IltsRegistrationStatus } from "@/types"

type MyRegistration = { id: string; status: IltsRegistrationStatus; approved: boolean }

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-SG", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  })
}

function formatDayRange(event: IltsEvent) {
  const start = new Date(event.event_date)
  if (event.num_days <= 1) return formatDate(event.event_date)
  const end = new Date(start)
  end.setDate(end.getDate() + event.num_days - 1)
  const startLabel = start.toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })
  const endLabel = end.toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })
  return `${startLabel} – ${endLabel} (${event.num_days} days)`
}

export function Ilts() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<IltsEvent[]>([])
  const [myRegistrations, setMyRegistrations] = useState<Map<string, MyRegistration>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const canManage = !!(profile?.is_ilts_organiser || profile?.is_youth_services_director || profile?.is_super_admin)
  const canDelete = !!(profile?.is_ilts_organiser || profile?.is_super_admin)

  const load = useCallback(async () => {
    if (!profile) return
    setLoading(true)

    const [{ data: eventData, error: eventError }, { data: regData }] = await Promise.all([
      supabase.from("ilts_events").select("*").order("event_date", { ascending: false }),
      supabase.from("ilts_registrations").select("id, ilts_event_id, status, approved").eq("volunteer_id", profile.id),
    ])

    if (eventError) { setError(eventError.message); setLoading(false); return }

    setEvents((eventData ?? []) as IltsEvent[])
    setMyRegistrations(
      new Map(
        (regData ?? []).map((r) => [r.ilts_event_id as string, { id: r.id, status: r.status, approved: r.approved } as MyRegistration])
      )
    )
    setLoading(false)
  }, [profile])

  useEffect(() => { load() }, [load])

  async function handleRegister(event: IltsEvent) {
    if (!profile) return
    setPendingId(event.id)
    const { data, error } = await supabase
      .from("ilts_registrations")
      .insert({ ilts_event_id: event.id, volunteer_id: profile.id })
      .select("id, status, approved")
      .single()
    setPendingId(null)
    if (error) { setError(error.message); return }
    if (data) setMyRegistrations((prev) => new Map(prev).set(event.id, { id: data.id, status: data.status, approved: data.approved }))
  }

  async function handleCancel(event: IltsEvent) {
    const reg = myRegistrations.get(event.id)
    if (!reg) return
    setPendingId(event.id)
    const { error } = await supabase.from("ilts_registrations").delete().eq("id", reg.id)
    setPendingId(null)
    if (error) { setError(error.message); return }
    setMyRegistrations((prev) => {
      const next = new Map(prev)
      next.delete(event.id)
      return next
    })
  }

  async function handleDelete(event: IltsEvent) {
    setDeletingId(event.id)
    const { error } = await supabase.from("ilts_events").delete().eq("id", event.id)
    setDeletingId(null)
    setConfirmDeleteId(null)
    if (error) { setError(error.message); return }
    setEvents((prev) => prev.filter((e) => e.id !== event.id))
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        <div className="bg-[#17458f] rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/5" />
          <div className="absolute bottom-0 right-16 w-20 h-20 rounded-full bg-[#f7a81b]/10" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-white/60 text-sm">Interact Leadership Training Seminar</p>
              <h1 className="text-2xl font-bold mt-0.5 flex items-center gap-2">
                <GraduationCap size={22} className="text-[#f7a81b]" /> ILTS
              </h1>
              <p className="text-white/50 text-sm mt-1">
                Singapore-wide annual leadership training for interactors
              </p>
            </div>
            {(profile?.is_ilts_organiser || profile?.is_super_admin) && (
              <Link
                to="/dashboard/ilts/create"
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg bg-[#f7a81b] text-[#17458f] hover:bg-[#f7a81b]/90 transition-colors flex-shrink-0"
              >
                <Plus size={14} /> Create ILTS Event
              </Link>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-4 py-3 text-sm text-[#e02927]">{error}</div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <div key={i} className="h-28 bg-[#17458f]/10 rounded-xl animate-pulse" />)}
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
            <GraduationCap size={28} className="text-[#b1b1b1] mx-auto mb-3" />
            <p className="font-semibold text-[#54565a]">No ILTS events yet</p>
            <p className="text-sm text-[#898a8d] mt-1">
              {(profile?.is_ilts_organiser || profile?.is_super_admin) ? "Create this year's ILTS event to get started." : "Check back once an ILTS organiser schedules this year's event."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((event) => {
              const reg = myRegistrations.get(event.id)
              const isPending = pendingId === event.id
              const deadlinePassed = event.registration_deadline
                ? new Date() > new Date(event.registration_deadline)
                : false
              const effectivelyOpen = event.registration_open && !deadlinePassed

              return (
                <div key={event.id} className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#17458f]">{event.title}</p>
                      <div className="flex items-center gap-1.5 mt-1 text-xs text-[#898a8d] flex-wrap">
                        <Calendar size={12} />
                        {formatDayRange(event)}
                        {event.election_day_number != null && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f7a81b]/10 text-[#f7a81b] border border-[#f7a81b]/30">
                            <Vote size={10} /> Election Day: Day {event.election_day_number}
                          </span>
                        )}
                      </div>
                      {event.description && (
                        <p className="text-sm text-[#54565a] mt-2 whitespace-pre-wrap">{event.description}</p>
                      )}
                    </div>
                    {canDelete && (
                      confirmDeleteId === event.id ? (
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            onClick={() => handleDelete(event)}
                            disabled={deletingId === event.id}
                            className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#e02927] text-white hover:bg-[#e02927]/90 disabled:opacity-50 transition-colors"
                          >
                            {deletingId === event.id ? "Deleting…" : "Confirm"}
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === event.id}
                            className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-[#d6d1ca] text-[#54565a] hover:bg-gray-50 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(event.id)}
                          className="flex-shrink-0 p-1.5 rounded-lg text-[#898a8d] hover:text-[#e02927] hover:bg-[#e02927]/10 transition-colors"
                          title="Delete ILTS event"
                        >
                          <Trash2 size={15} />
                        </button>
                      )
                    )}
                  </div>
                  {confirmDeleteId === event.id && (
                    <p className="text-xs text-[#e02927] -mt-1">
                      This permanently deletes the event and all registrations, attendance, election roles, candidates, and votes tied to it.
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#d6d1ca]/60">
                    <div className="flex items-center gap-2">
                      {canManage ? (
                        <Link
                          to={`/dashboard/ilts/${event.id}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-1.5 rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] transition-colors"
                        >
                          <ClipboardList size={13} /> Manage Attendance
                        </Link>
                      ) : (
                        <span className="text-xs text-[#898a8d]">
                          {effectivelyOpen ? "Registration open" : "Registration closed"}
                        </span>
                      )}
                      {event.election_day_number != null && (
                        <Link
                          to={`/dashboard/ilts/${event.id}/election`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-1.5 rounded-lg border border-[#f7a81b]/40 text-[#17458f] hover:bg-[#f7a81b]/10 transition-colors"
                        >
                          <Vote size={13} /> Election
                        </Link>
                      )}
                    </div>

                    {!canManage && (
                      !reg ? (
                        effectivelyOpen ? (
                          <button
                            onClick={() => handleRegister(event)}
                            disabled={isPending}
                            className="text-xs font-semibold px-4 py-1.5 rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] disabled:opacity-50 transition-colors"
                          >
                            {isPending ? "Registering…" : "Register"}
                          </button>
                        ) : (
                          <span className="text-xs text-[#898a8d] font-medium px-3 py-1.5">Registration closed</span>
                        )
                      ) : reg.status === "registered" ? (
                        <div className="flex items-center gap-2">
                          {reg.approved ? (
                            <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#009739]/10 text-[#009739] border border-[#009739]/30">
                              Registered ✓
                            </span>
                          ) : (
                            <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#f7a81b]/10 text-[#f7a81b] border border-[#f7a81b]/30">
                              Pending approval
                            </span>
                          )}
                          <button
                            onClick={() => handleCancel(event)}
                            disabled={isPending}
                            className="text-xs text-[#898a8d] hover:text-[#e02927] transition-colors disabled:opacity-50"
                          >
                            {isPending ? "Cancelling…" : "Cancel"}
                          </button>
                        </div>
                      ) : reg.status === "present" ? (
                        <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#0067c8]/10 text-[#17458f] border border-[#0067c8]/30">
                          Present ✓
                        </span>
                      ) : (
                        <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white text-[#898a8d] border border-[#d0cfcd]">
                          Absent
                        </span>
                      )
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
