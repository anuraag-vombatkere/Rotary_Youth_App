import { useState, useEffect } from "react"
import { Clock, Users, CheckCircle2, Calendar } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"

type EventSummary = {
  id: string
  title: string
  event_date: string
  totalVolunteers: number
  attended: number
  hoursConfirmed: number
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "numeric", month: "short", year: "numeric",
  })
}

export function HourTracking() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventSummary[]>([])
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
        .select("event_id, status, hours_clocked")
        .in("event_id", eventIds)

      const summaryMap: Record<string, EventSummary> = {}
      for (const ev of eventsData) {
        summaryMap[ev.id] = {
          id: ev.id,
          title: ev.title,
          event_date: ev.event_date,
          totalVolunteers: 0,
          attended: 0,
          hoursConfirmed: 0,
        }
      }
      for (const r of regs ?? []) {
        summaryMap[r.event_id].totalVolunteers++
        if (r.status === "attended") {
          summaryMap[r.event_id].attended++
          summaryMap[r.event_id].hoursConfirmed += r.hours_clocked ?? 0
        }
      }

      setEvents(Object.values(summaryMap))
      setLoading(false)
    }
    load()
  }, [profile?.id])

  const totalHours = events.reduce((s, e) => s + e.hoursConfirmed, 0)
  const totalAttended = events.reduce((s, e) => s + e.attended, 0)

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Hour Tracking</h1>
          <p className="text-sm text-[#898a8d] mt-1">Hours confirmed across your managed events</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard label="Hours Confirmed" value={totalHours} sublabel="Across all events" icon={Clock} />
          <StatCard label="Volunteers Attended" value={totalAttended} sublabel="Attendance logged" icon={CheckCircle2} />
          <StatCard label="Events Managed" value={events.length} sublabel="All time" icon={Calendar} />
        </div>

        <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#d6d1ca]">
            <h2 className="text-sm font-semibold text-[#54565a]">Event Breakdown</h2>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-12 bg-[#17458f]/10 rounded-lg animate-pulse" />)}
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center mx-auto mb-3">
                <Clock size={20} className="text-[#898a8d]" />
              </div>
              <p className="text-sm font-medium text-[#898a8d]">No events assigned yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-white border-b border-[#d6d1ca]">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Event</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Date</th>
                    <th className="text-center px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Volunteers</th>
                    <th className="text-center px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Attended</th>
                    <th className="text-right px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-[#17458f]/5 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-[#54565a]">{ev.title}</td>
                      <td className="px-5 py-3.5 text-[#898a8d]">{formatDate(ev.event_date)}</td>
                      <td className="px-5 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 text-[#898a8d]">
                          <Users size={12} />
                          {ev.totalVolunteers}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 text-[#009739] font-medium">
                          <CheckCircle2 size={12} />
                          {ev.attended}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-[#17458f]">
                        {ev.hoursConfirmed > 0 ? `${ev.hoursConfirmed}h` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {events.length > 1 && (
                  <tfoot>
                    <tr className="bg-white border-t border-[#d0cfcd]">
                      <td colSpan={4} className="px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">
                        Total
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-[#17458f]">{totalHours}h</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
