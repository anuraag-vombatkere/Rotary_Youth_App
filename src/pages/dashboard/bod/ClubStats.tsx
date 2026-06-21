import { useState, useEffect } from "react"
import { Users, Calendar, Clock, TrendingUp } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"

type TopMember = {
  id: string
  full_name: string
  hours: number
  attended: number
}

type RecentEvent = {
  id: string
  title: string
  event_date: string
  hours_allocated: number | null
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "numeric", month: "short", year: "numeric",
  })
}

export function ClubStats() {
  const { profile } = useAuth()
  const [memberCount, setMemberCount] = useState(0)
  const [eventCount, setEventCount] = useState(0)
  const [totalHours, setTotalHours] = useState(0)
  const [topMembers, setTopMembers] = useState<TopMember[]>([])
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.club_id) return
    const clubId = profile.club_id

    async function load() {
      const [membersRes, eventsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("club_id", clubId)
          .eq("approved", true)
          .in("role", ["member", "bod"]),
        supabase
          .from("events")
          .select("id, title, event_date, hours_allocated")
          .eq("host_club_id", clubId)
          .order("event_date", { ascending: false }),
      ])

      const events = eventsRes.data ?? []
      setMemberCount(membersRes.count ?? 0)
      setEventCount(events.length)
      setRecentEvents(events.slice(0, 5) as RecentEvent[])

      if (events.length > 0) {
        const eventIds = events.map((e) => e.id)
        const { data: regs } = await supabase
          .from("registrations")
          .select("volunteer_id, hours_clocked, status, profiles(id, full_name)")
          .in("event_id", eventIds)
          .eq("status", "attended")
          .not("hours_clocked", "is", null)

        const rows = regs ?? []
        const hoursSum = rows.reduce((s, r) => s + (r.hours_clocked ?? 0), 0)
        setTotalHours(hoursSum)

        const byMember: Record<string, TopMember> = {}
        for (const r of rows) {
          const p = r.profiles as { id: string; full_name: string } | null
          if (!p) continue
          if (!byMember[p.id]) byMember[p.id] = { id: p.id, full_name: p.full_name, hours: 0, attended: 0 }
          byMember[p.id].hours += r.hours_clocked ?? 0
          byMember[p.id].attended += 1
        }
        const sorted = Object.values(byMember).sort((a, b) => b.hours - a.hours).slice(0, 5)
        setTopMembers(sorted)
      }

      setLoading(false)
    }

    load()
  }, [profile?.club_id])

  return (
    <DashboardLayout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Club Statistics</h1>
          <p className="text-sm text-gray-500 mt-1">Overview of your club's volunteer activity</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Members" value={memberCount} sublabel="Approved" icon={Users} />
          <StatCard label="Events" value={eventCount} sublabel="All time" icon={Calendar} />
          <StatCard label="Total Hours" value={totalHours} sublabel="Confirmed" icon={Clock} />
          <StatCard
            label="Avg Hours / Event"
            value={eventCount > 0 ? Math.round(totalHours / eventCount) : 0}
            sublabel="Per event"
            icon={TrendingUp}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top members */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-700">Top Members by Hours</h2>
            </div>
            {loading ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3].map((i) => <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />)}
              </div>
            ) : topMembers.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-gray-400">No confirmed hours yet</div>
            ) : (
              <ul className="divide-y divide-gray-50">
                {topMembers.map((m, i) => (
                  <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="w-5 text-xs font-bold text-gray-400 text-center">{i + 1}</span>
                    <div className="w-8 h-8 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-xs flex-shrink-0">
                      {m.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{m.full_name}</p>
                      <p className="text-xs text-gray-400">{m.attended} event{m.attended !== 1 ? "s" : ""}</p>
                    </div>
                    <span className="text-sm font-bold text-[#17458f]">{m.hours}h</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recent events */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-700">Recent Events</h2>
            </div>
            {loading ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3].map((i) => <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />)}
              </div>
            ) : recentEvents.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-gray-400">No events created yet</div>
            ) : (
              <ul className="divide-y divide-gray-50">
                {recentEvents.map((ev) => (
                  <li key={ev.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="w-8 h-8 rounded-lg bg-[#f7a81b]/10 flex items-center justify-center flex-shrink-0">
                      <Calendar size={14} className="text-[#f7a81b]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{ev.title}</p>
                      <p className="text-xs text-gray-400">{formatDate(ev.event_date)}</p>
                    </div>
                    {ev.hours_allocated != null && (
                      <span className="text-xs font-semibold text-gray-500">{ev.hours_allocated}h</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
