import { useState, useEffect } from "react"
import { Calendar, Users, ArrowRight, ClipboardList } from "lucide-react"
import { Link } from "react-router-dom"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"

type AssignedEvent = {
  id: string
  title: string
  event_date: string
  pending: number
  approved: number
  attended: number
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "numeric", month: "short", year: "numeric",
  })
}

function isUpcoming(iso: string) {
  return new Date(iso) >= new Date()
}

export function VolunteerQueue() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<AssignedEvent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.id) return
    async function load() {
      const { data: eventsData } = await supabase
        .from("events")
        .select("id, title, event_date")
        .eq("coordinator_id", profile!.id)
        .order("event_date", { ascending: false })

      if (!eventsData || eventsData.length === 0) {
        setLoading(false)
        return
      }

      const eventIds = eventsData.map((e) => e.id)
      const { data: regs } = await supabase
        .from("registrations")
        .select("event_id, status")
        .in("event_id", eventIds)

      const countMap: Record<string, { pending: number; approved: number; attended: number }> = {}
      for (const ev of eventsData) {
        countMap[ev.id] = { pending: 0, approved: 0, attended: 0 }
      }
      for (const r of regs ?? []) {
        if (r.status === "pending") countMap[r.event_id].pending++
        else if (r.status === "approved") countMap[r.event_id].approved++
        else if (r.status === "attended") countMap[r.event_id].attended++
      }

      setEvents(
        eventsData.map((ev) => ({
          id: ev.id,
          title: ev.title,
          event_date: ev.event_date,
          ...countMap[ev.id],
        }))
      )
      setLoading(false)
    }
    load()
  }, [profile?.id])

  const upcoming = events.filter((e) => isUpcoming(e.event_date))
  const past = events.filter((e) => !isUpcoming(e.event_date))

  function renderGroup(title: string, items: AssignedEvent[]) {
    if (items.length === 0) return null
    return (
      <div className="space-y-2">
        <h2 className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide">{title}</h2>
        {items.map((ev) => (
          <div key={ev.id} className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-[#17458f]/10 flex items-center justify-center flex-shrink-0">
              <Calendar size={16} className="text-[#17458f]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#54565a] truncate">{ev.title}</p>
              <p className="text-xs text-[#898a8d] mt-0.5">{formatDate(ev.event_date)}</p>
              <div className="flex items-center gap-3 mt-1.5">
                <span className="text-xs text-[#f7a81b] font-medium">{ev.pending} pending</span>
                <span className="text-xs text-[#0067c8] font-medium">{ev.approved} approved</span>
                <span className="text-xs text-[#009739] font-medium">{ev.attended} attended</span>
              </div>
            </div>
            <Link
              to={`/dashboard/coordinator-queue/${ev.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] transition-colors flex-shrink-0"
            >
              Manage
              <ArrowRight size={12} />
            </Link>
          </div>
        ))}
      </div>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Volunteer Queue</h1>
          <p className="text-sm text-[#898a8d] mt-1">Events you're coordinating — approve volunteers and log attendance</p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-[#17458f]/10 rounded-xl animate-pulse" />)}
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center mx-auto mb-3">
              <ClipboardList size={20} className="text-[#898a8d]" />
            </div>
            <p className="text-sm font-medium text-[#898a8d]">No events assigned</p>
            <p className="text-xs text-[#898a8d] mt-1">You'll appear here once a BOD member assigns you to an event</p>
          </div>
        ) : (
          <div className="space-y-6">
            {renderGroup("Upcoming", upcoming)}
            {renderGroup("Past Events", past)}
          </div>
        )}

        {!loading && events.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-[#898a8d] bg-white rounded-lg px-4 py-3">
            <Users size={13} />
            {events.length} event{events.length !== 1 ? "s" : ""} assigned to you
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
