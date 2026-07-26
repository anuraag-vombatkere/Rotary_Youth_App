import { useState, useEffect } from "react"
import { Users, Calendar, Clock, Building2, TrendingUp, Medal, User, Sparkles } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { formatDisplayName } from "@/lib/utils"
import type { Club } from "@/types"

interface ClubStats {
  club: Club
  memberCount: number
  eventCount: number
  totalHours: number
  attendedCount: number
  projectCount: number
}

interface Totals {
  clubs: number
  members: number
  events: number
  hours: number
  projects: number
}

interface MemberStat {
  id: string
  full_name: string
  prefix?: string | null
  email: string
  role: string
  eventsRegistered: number
  eventsAttended: number
  totalHours: number
  attendanceRate: number
}

type Tab = "overview" | "members"

function fmtHours(h: number) {
  if (h === 0) return "—"
  return h % 1 === 0 ? String(h) : h.toFixed(1)
}

export function GlobalAnalytics() {
  const { profile } = useAuth()
  const isAdvisor = profile?.role === "advisor"

  const [tab, setTab] = useState<Tab>("overview")
  const [loading, setLoading] = useState(true)
  const [clubStats, setClubStats] = useState<ClubStats[]>([])
  const [totals, setTotals] = useState<Totals>({ clubs: 0, members: 0, events: 0, hours: 0, projects: 0 })

  // Members tab state (advisor only)
  const [memberStats, setMemberStats] = useState<MemberStat[]>([])
  const [loadingMembers, setLoadingMembers] = useState(false)
  const [memberSearch, setMemberSearch] = useState("")
  const [memberSort, setMemberSort] = useState<"name" | "hours" | "events" | "rate">("hours")

  // ── Overview data ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isSupabaseConfigured) return

    async function fetchAnalytics() {
      setLoading(true)

      const [clubsRes, profilesRes, eventsRes, registrationsRes, projectsRes] = await Promise.all([
        supabase.from("clubs").select("id, club_name, club_type").order("club_name"),
        supabase.from("profiles").select("id, club_id, role, approved"),
        supabase.from("events").select("id, host_club_id, event_date"),
        supabase.from("registrations").select("event_id, status, hours_clocked"),
        supabase.from("projects").select("id, club_id"),
      ])

      const clubs: Club[] = clubsRes.data ?? []
      const profiles = profilesRes.data ?? []
      const events = eventsRes.data ?? []
      const registrations = registrationsRes.data ?? []
      const projects = projectsRes.data ?? []

      const stats: ClubStats[] = clubs.map((club) => {
        const memberCount = profiles.filter(
          (p) => p.club_id === club.id && (p.role === "member" || p.role === "bod") && p.approved
        ).length
        const clubEvents = events.filter((e) => e.host_club_id === club.id)
        const eventIds = new Set(clubEvents.map((e) => e.id))
        const clubRegs = registrations.filter((r) => eventIds.has(r.event_id))
        const attendedRegs = clubRegs.filter((r) => r.status === "attended")
        const totalHours = attendedRegs.reduce((sum, r) => sum + (r.hours_clocked ?? 0), 0)
        const projectCount = projects.filter((p) => p.club_id === club.id).length

        return { club, memberCount, eventCount: clubEvents.length, totalHours, attendedCount: attendedRegs.length, projectCount }
      })

      const globalHours = registrations
        .filter((r) => r.status === "attended")
        .reduce((sum, r) => sum + (r.hours_clocked ?? 0), 0)

      setClubStats(stats)
      setTotals({
        clubs: clubs.length,
        members: profiles.filter((p) => (p.role === "member" || p.role === "bod") && p.approved).length,
        events: events.length,
        hours: Math.round(globalHours * 10) / 10,
        projects: projects.length,
      })
      setLoading(false)
    }

    fetchAnalytics()
  }, [])

  // ── Members tab data (advisor only, fetched on first switch) ──────────────
  useEffect(() => {
    if (!isSupabaseConfigured || !isAdvisor || !profile?.club_id || tab !== "members" || memberStats.length > 0) return

    async function fetchMembers() {
      setLoadingMembers(true)

      const [profilesRes, registrationsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, prefix, email, role")
          .eq("club_id", profile!.club_id)
          .in("role", ["member", "bod"])
          .eq("approved", true)
          .order("full_name"),
        supabase
          .from("registrations")
          .select("volunteer_id, status, hours_clocked"),
      ])

      const members = profilesRes.data ?? []
      const allRegs = registrationsRes.data ?? []
      const memberIdSet = new Set(members.map((m) => m.id))
      const clubRegs = allRegs.filter((r) => memberIdSet.has(r.volunteer_id))

      const stats: MemberStat[] = members.map((m) => {
        const regs = clubRegs.filter((r) => r.volunteer_id === m.id)
        const attended = regs.filter((r) => r.status === "attended")
        const decided = regs.filter((r) => r.status === "attended" || r.status === "absent")
        const totalHours = attended.reduce((sum, r) => sum + (r.hours_clocked ?? 0), 0)
        const attendanceRate = decided.length > 0 ? Math.round((attended.length / decided.length) * 100) : 0

        return {
          id: m.id,
          full_name: m.full_name,
          prefix: m.prefix,
          email: m.email,
          role: m.role,
          eventsRegistered: regs.length,
          eventsAttended: attended.length,
          totalHours: Math.round(totalHours * 10) / 10,
          attendanceRate,
        }
      })

      setMemberStats(stats)
      setLoadingMembers(false)
    }

    fetchMembers()
  }, [tab, isAdvisor, profile?.club_id, memberStats.length])

  // ── Derived ───────────────────────────────────────────────────────────────
  const topByHours = [...clubStats].sort((a, b) => b.totalHours - a.totalHours).slice(0, 5)
  const maxHours = topByHours[0]?.totalHours ?? 1

  const filteredMembers = memberStats
    .filter((m) => {
      const term = memberSearch.toLowerCase()
      return !term || m.full_name.toLowerCase().includes(term) || m.email.toLowerCase().includes(term)
    })
    .sort((a, b) => {
      if (memberSort === "name") return a.full_name.localeCompare(b.full_name)
      if (memberSort === "events") return b.eventsAttended - a.eventsAttended
      if (memberSort === "rate") return b.attendanceRate - a.attendanceRate
      return b.totalHours - a.totalHours // default: hours
    })

  const TYPE_BADGE: Record<string, string> = {
    Interact: "bg-[#0067c8]/10 text-[#0067c8]",
    Rotaract: "bg-[#901f93]/10 text-[#901f93]",
    Rotary: "bg-[#f7a81b]/10 text-[#17458f]",
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
        {/* Hero */}
        <div className="bg-[#17458f] rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/5" />
          <div className="absolute bottom-0 right-16 w-20 h-20 rounded-full bg-[#f7a81b]/10" />
          <div className="relative">
            <p className="text-white/60 text-sm">Platform Overview</p>
            <h1 className="text-2xl font-bold mt-0.5">Global Analytics</h1>
            <p className="text-white/50 text-sm mt-1">
              Across all Interact, Rotaract &amp; Rotary clubs in Singapore
            </p>
          </div>
        </div>

        {/* Top-level stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <StatCard label="Total Clubs" value={loading ? "—" : totals.clubs} sublabel="Across Singapore" icon={Building2} />
          <StatCard label="Total Members" value={loading ? "—" : totals.members} sublabel="Approved accounts" icon={Users} />
          <StatCard label="Total Events" value={loading ? "—" : totals.events} sublabel="All time" icon={Calendar} />
          <StatCard label="Hours Logged" value={loading ? "—" : totals.hours} sublabel="All clubs combined" icon={Clock} />
          <StatCard label="Projects" value={loading ? "—" : totals.projects} sublabel="Showcase entries" icon={Sparkles} />
        </div>

        {/* Tabs (advisor sees Overview + My Club Members; rotarian sees Overview only) */}
        {isAdvisor && (
          <div className="flex bg-[#17458f]/10 rounded-lg p-1 gap-1 w-fit">
            <button
              onClick={() => setTab("overview")}
              className={`px-5 py-1.5 text-sm font-medium rounded-md transition-colors ${
                tab === "overview" ? "bg-white text-[#17458f] shadow-sm" : "text-[#898a8d] hover:text-[#54565a]"
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setTab("members")}
              className={`px-5 py-1.5 text-sm font-medium rounded-md transition-colors ${
                tab === "members" ? "bg-white text-[#17458f] shadow-sm" : "text-[#898a8d] hover:text-[#54565a]"
              }`}
            >
              My Club Members
            </button>
          </div>
        )}

        {/* ── Overview tab ─────────────────────────────────────────────────── */}
        {tab === "overview" && (
          <>
            {/* Top clubs by hours */}
            {!loading && topByHours.some((s) => s.totalHours > 0) && (
              <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Medal size={16} className="text-[#f7a81b]" />
                  <h2 className="text-sm font-semibold text-[#17458f] uppercase tracking-wide">
                    Top Clubs by Hours Logged
                  </h2>
                </div>
                <div className="space-y-3.5">
                  {topByHours.map((s, i) => (
                    <div key={s.club.id} className="flex items-center gap-3">
                      <span className="w-5 text-xs font-bold text-[#898a8d] text-center">{i + 1}</span>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-[#54565a] truncate pr-2">{s.club.club_name}</span>
                          <span className="text-sm font-bold text-[#17458f] flex-shrink-0">
                            {fmtHours(s.totalHours)}h
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#17458f]/10 rounded-full">
                          <div
                            className="h-1.5 bg-[#f7a81b] rounded-full transition-all duration-500"
                            style={{ width: `${(s.totalHours / maxHours) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Club breakdown table */}
            <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-[#d6d1ca] flex items-center gap-2">
                <TrendingUp size={16} className="text-[#17458f]" />
                <h2 className="text-sm font-semibold text-[#17458f] uppercase tracking-wide">Club Breakdown</h2>
              </div>

              {loading ? (
                <div className="p-10 text-center text-sm text-[#898a8d]">Loading analytics…</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-white text-left">
                        <th className="px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Club</th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Type</th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Members</th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Events</th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Projects</th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Hours</th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Attended</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {clubStats.map((s) => {
                        const isMyClub = s.club.id === profile?.club_id
                        return (
                          <tr key={s.club.id} className={isMyClub ? "bg-[#17458f]/[0.04]" : "hover:bg-[#17458f]/5"}>
                            <td className="px-5 py-3 font-medium text-[#54565a]">
                              <div className="flex items-center gap-2">
                                {s.club.club_name}
                                {isMyClub && (
                                  <span className="text-[9px] bg-[#17458f] text-white px-1.5 py-0.5 rounded font-bold uppercase tracking-wide">
                                    Your Club
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TYPE_BADGE[s.club.club_type] ?? "bg-white text-[#898a8d]"}`}>
                                {s.club.club_type}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right text-[#54565a]">{s.memberCount}</td>
                            <td className="px-4 py-3 text-right text-[#54565a]">{s.eventCount}</td>
                            <td className="px-4 py-3 text-right text-[#54565a]">{s.projectCount || "—"}</td>
                            <td className="px-4 py-3 text-right font-semibold text-[#17458f]">{fmtHours(s.totalHours)}</td>
                            <td className="px-4 py-3 text-right text-[#54565a]">{s.attendedCount || "—"}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {/* ── My Club Members tab (advisor only) ───────────────────────────── */}
        {tab === "members" && isAdvisor && (
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
            {/* Table controls */}
            <div className="px-5 py-4 border-b border-[#d6d1ca] flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 flex-1">
                <User size={16} className="text-[#17458f]" />
                <h2 className="text-sm font-semibold text-[#17458f] uppercase tracking-wide">
                  Club Member Statistics
                </h2>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Search */}
                <input
                  type="text"
                  placeholder="Search members…"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="text-xs border border-[#d0cfcd] rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] w-full sm:w-40"
                />
                {/* Sort */}
                <select
                  value={memberSort}
                  onChange={(e) => setMemberSort(e.target.value as typeof memberSort)}
                  className="text-xs border border-[#d0cfcd] rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] bg-white"
                >
                  <option value="hours">Sort: Hours</option>
                  <option value="events">Sort: Events</option>
                  <option value="rate">Sort: Attendance %</option>
                  <option value="name">Sort: Name</option>
                </select>
              </div>
            </div>

            {loadingMembers ? (
              <div className="p-10 text-center text-sm text-[#898a8d]">Loading member stats…</div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#898a8d]">
                {memberSearch ? `No members match "${memberSearch}"` : "No members found in your club."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-white text-left">
                      <th className="px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Member</th>
                      <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Registered</th>
                      <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Attended</th>
                      <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Hours</th>
                      <th className="px-4 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide text-right">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredMembers.map((m) => (
                      <tr key={m.id} className="hover:bg-[#17458f]/5">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-[#54565a]">{formatDisplayName(m)}</p>
                            {m.role === "bod" && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#901f93]/15 text-[#901f93] uppercase tracking-wide flex-shrink-0">
                                BOD
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#898a8d] mt-0.5">{m.email}</p>
                        </td>
                        <td className="px-4 py-3 text-right text-[#54565a]">{m.eventsRegistered || "—"}</td>
                        <td className="px-4 py-3 text-right text-[#54565a]">{m.eventsAttended || "—"}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[#17458f]">{fmtHours(m.totalHours)}</td>
                        <td className="px-4 py-3 text-right">
                          {m.eventsAttended === 0 && m.eventsRegistered === 0 ? (
                            <span className="text-[#898a8d]">—</span>
                          ) : (
                            <span
                              className={`font-semibold ${
                                m.attendanceRate >= 80
                                  ? "text-[#009739]"
                                  : m.attendanceRate >= 50
                                  ? "text-[#f7a81b]"
                                  : "text-[#e02927]"
                              }`}
                            >
                              {m.attendanceRate}%
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Footer summary */}
            {!loadingMembers && filteredMembers.length > 0 && (
              <div className="px-5 py-3 border-t border-[#d6d1ca]/50 bg-white/50 flex items-center gap-6 text-xs text-[#898a8d]">
                <span>{filteredMembers.length} member{filteredMembers.length !== 1 ? "s" : ""}</span>
                <span>
                  Total hours:{" "}
                  <span className="font-semibold text-[#17458f]">
                    {fmtHours(filteredMembers.reduce((sum, m) => sum + m.totalHours, 0))}
                  </span>
                </span>
                <span>
                  Avg attendance:{" "}
                  <span className="font-semibold text-[#17458f]">
                    {filteredMembers.filter((m) => m.eventsRegistered > 0).length > 0
                      ? Math.round(
                          filteredMembers
                            .filter((m) => m.eventsRegistered > 0)
                            .reduce((sum, m) => sum + m.attendanceRate, 0) /
                            filteredMembers.filter((m) => m.eventsRegistered > 0).length
                        )
                      : 0}%
                  </span>
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
