import { useState, useEffect } from "react"
import { Users, Calendar, Clock, TrendingUp, Sparkles } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"
import { formatDisplayName, getInitials } from "@/lib/utils"

type TopMember = {
  id: string
  full_name: string
  prefix?: string | null
  hours: number
  attended: number
}

type RecentEvent = {
  id: string
  title: string
  event_date: string
  hours_allocated: number | null
}

type RecentProject = {
  id: string
  title: string
  status: string
  volunteers_count: number
  hours_contributed: number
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
  const [projectCount, setProjectCount] = useState(0)
  const [topMembers, setTopMembers] = useState<TopMember[]>([])
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([])
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.club_id) return
    const clubId = profile.club_id

    async function load() {
      // Fetch members and hosted events in parallel
      const [membersRes, eventsRes, projectsRes] = await Promise.all([
        // Get all approved members/BOD in this club (with names for top-members list)
        supabase
          .from("profiles")
          .select("id, full_name, prefix", { count: "exact" })
          .eq("club_id", clubId)
          .eq("approved", true)
          .in("role", ["member", "bod"]),
        // Events hosted by this club — used for event count + recent events panel only
        supabase
          .from("events")
          .select("id, title, event_date, hours_allocated")
          .eq("host_club_id", clubId)
          .order("event_date", { ascending: false }),
        supabase
          .from("projects")
          .select("id, title, status, volunteers_count, hours_contributed")
          .eq("club_id", clubId)
          .order("created_at", { ascending: false }),
      ])

      const members: { id: string; full_name: string; prefix?: string | null }[] = membersRes.data ?? []
      const events: { id: string; title: string; event_date: string; hours_allocated: number | null }[] = eventsRes.data ?? []
      const projects = (projectsRes.data ?? []) as RecentProject[]

      setMemberCount(membersRes.count ?? 0)
      setEventCount(events.length)
      setRecentEvents(events.slice(0, 5) as RecentEvent[])
      setProjectCount(projects.length)
      setRecentProjects(projects.slice(0, 5))

      // Hours are attributed to the volunteer's club, not the hosting club.
      // Query registrations by member IDs so cross-club attendance counts correctly.
      if (members.length > 0) {
        const memberIds = members.map((m: { id: string; full_name: string; prefix?: string | null }) => m.id)

        const { data: regs } = await supabase
          .from("registrations")
          .select("volunteer_id, hours_clocked")
          .in("volunteer_id", memberIds)
          .eq("status", "attended")
          .not("hours_clocked", "is", null)

        const rows: { volunteer_id: string; hours_clocked: number | null }[] = regs ?? []
        const hoursSum = rows.reduce((s: number, r) => s + (r.hours_clocked ?? 0), 0)
        setTotalHours(hoursSum)

        // Build a name lookup from the members list we already fetched
        const nameMap: Record<string, { full_name: string; prefix?: string | null }> = {}
        for (const m of members) nameMap[m.id] = { full_name: m.full_name, prefix: m.prefix }

        const byMember: Record<string, TopMember> = {}
        for (const r of rows) {
          const id = r.volunteer_id
          const nameInfo = nameMap[id]
          if (!nameInfo) continue
          if (!byMember[id]) byMember[id] = { id, full_name: nameInfo.full_name, prefix: nameInfo.prefix, hours: 0, attended: 0 }
          byMember[id].hours += r.hours_clocked ?? 0
          byMember[id].attended += 1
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
      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Club Statistics</h1>
          <p className="text-sm text-[#898a8d] mt-1">Overview of your club's volunteer activity</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <StatCard label="Members" value={memberCount} sublabel="Approved" icon={Users} />
          <StatCard label="Events Hosted" value={eventCount} sublabel="All time" icon={Calendar} />
          <StatCard label="Projects" value={projectCount} sublabel="Showcase entries" icon={Sparkles} />
          <StatCard label="Total Hours" value={totalHours} sublabel="By your members" icon={Clock} />
          <StatCard
            label="Avg Hours / Member"
            value={memberCount > 0 ? Math.round(totalHours / memberCount) : 0}
            sublabel="Per member"
            icon={TrendingUp}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top members */}
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-[#d6d1ca]">
              <h2 className="text-sm font-semibold text-[#54565a]">Top Members by Hours</h2>
            </div>
            {loading ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3].map((i) => <div key={i} className="h-10 bg-[#17458f]/10 rounded animate-pulse" />)}
              </div>
            ) : topMembers.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#898a8d]">No confirmed hours yet</div>
            ) : (
              <ul className="divide-y divide-gray-50">
                {topMembers.map((m, i) => (
                  <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="w-5 text-xs font-bold text-[#898a8d] text-center">{i + 1}</span>
                    <div className="w-8 h-8 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-xs flex-shrink-0">
                      {getInitials(m.full_name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#54565a] truncate">{formatDisplayName(m)}</p>
                      <p className="text-xs text-[#898a8d]">{m.attended} event{m.attended !== 1 ? "s" : ""}</p>
                    </div>
                    <span className="text-sm font-bold text-[#17458f]">{m.hours}h</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recent hosted events */}
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-[#d6d1ca]">
              <h2 className="text-sm font-semibold text-[#54565a]">Recent Hosted Events</h2>
            </div>
            {loading ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3].map((i) => <div key={i} className="h-10 bg-[#17458f]/10 rounded animate-pulse" />)}
              </div>
            ) : recentEvents.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#898a8d]">No events hosted yet</div>
            ) : (
              <ul className="divide-y divide-gray-50">
                {recentEvents.map((ev) => (
                  <li key={ev.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="w-8 h-8 rounded-lg bg-[#f7a81b]/10 flex items-center justify-center flex-shrink-0">
                      <Calendar size={14} className="text-[#f7a81b]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#54565a] truncate">{ev.title}</p>
                      <p className="text-xs text-[#898a8d]">{formatDate(ev.event_date)}</p>
                    </div>
                    {ev.hours_allocated != null && (
                      <span className="text-xs font-semibold text-[#898a8d]">{ev.hours_allocated}h</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Recent projects */}
        <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#d6d1ca] flex items-center gap-2">
            <Sparkles size={15} className="text-[#f7a81b]" />
            <h2 className="text-sm font-semibold text-[#54565a]">Recent Projects</h2>
          </div>
          {loading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3].map((i) => <div key={i} className="h-10 bg-[#17458f]/10 rounded animate-pulse" />)}
            </div>
          ) : recentProjects.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#898a8d]">No projects showcased yet</div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {recentProjects.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-8 h-8 rounded-lg bg-[#f7a81b]/10 flex items-center justify-center flex-shrink-0">
                    <Sparkles size={14} className="text-[#f7a81b]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#54565a] truncate">{p.title}</p>
                    <p className="text-xs text-[#898a8d]">
                      {p.volunteers_count} volunteer{p.volunteers_count !== 1 ? "s" : ""}
                      {p.hours_contributed > 0 ? ` · ${p.hours_contributed}h` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      p.status === "completed"
                        ? "bg-[#009739]/10 text-[#009739]"
                        : "bg-[#0067c8]/10 text-[#0067c8]"
                    }`}
                  >
                    {p.status === "completed" ? "Completed" : "Ongoing"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
