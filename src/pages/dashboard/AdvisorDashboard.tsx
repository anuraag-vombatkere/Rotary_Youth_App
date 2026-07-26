import { useState, useEffect } from "react"
import { Users, Calendar, UserCheck, Clock, BarChart2, Search, ArrowRight } from "lucide-react"
import { Link } from "react-router-dom"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { formatDisplayName, stripPronounTag } from "@/lib/utils"

interface DashStats {
  clubName: string
  clubType: string
  memberCount: number
  pendingBod: number
  activeEvents: number
  totalHours: number
}

export function AdvisorDashboard() {
  const { profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<DashStats>({
    clubName: "",
    clubType: "",
    memberCount: 0,
    pendingBod: 0,
    activeEvents: 0,
    totalHours: 0,
  })

  useEffect(() => {
    if (!isSupabaseConfigured || !profile?.club_id) return

    async function fetchStats() {
      setLoading(true)

      const [clubRes, profilesRes, eventsRes, registrationsRes] = await Promise.all([
        supabase.from("clubs").select("club_name, club_type").eq("id", profile!.club_id).single(),
        supabase.from("profiles").select("id, role, approved").eq("club_id", profile!.club_id),
        supabase.from("events").select("id").eq("host_club_id", profile!.club_id),
        supabase
          .from("registrations")
          .select("event_id, status, hours_clocked"),
      ])

      const clubProfiles = profilesRes.data ?? []
      const clubEventIds = new Set((eventsRes.data ?? []).map((e) => e.id))
      const clubRegs = (registrationsRes.data ?? []).filter((r) => clubEventIds.has(r.event_id))
      const totalHours = clubRegs
        .filter((r) => r.status === "attended")
        .reduce((sum, r) => sum + (r.hours_clocked ?? 0), 0)

      setStats({
        clubName: clubRes.data?.club_name ?? "",
        clubType: clubRes.data?.club_type ?? "",
        memberCount: clubProfiles.filter((p) => (p.role === "member" || p.role === "bod") && p.approved).length,
        pendingBod: clubProfiles.filter((p) => p.role === "bod" && !p.approved).length,
        activeEvents: clubEventIds.size,
        totalHours: Math.round(totalHours * 10) / 10,
      })
      setLoading(false)
    }

    fetchStats()
  }, [profile?.club_id])

  const fmt = (n: number) => (loading ? "—" : n % 1 === 0 ? String(n) : n.toFixed(1))

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
        {/* Welcome hero */}
        <div className="bg-[#17458f] rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/5" />
          <div className="absolute bottom-0 right-16 w-20 h-20 rounded-full bg-[#f7a81b]/10" />
          <div className="relative">
            <p className="text-white/60 text-sm">Welcome back,</p>
            <h1 className="text-2xl font-bold mt-0.5">{formatDisplayName({ full_name: stripPronounTag(profile?.full_name ?? ""), prefix: profile?.prefix })}</h1>
            <div className="flex items-center gap-2 mt-2">
              <span className="bg-white/10 text-white/80 text-xs px-2.5 py-0.5 rounded-full font-medium">
                Teacher Advisor
              </span>
              <span className="text-white/30">•</span>
              <span className="text-white/50 text-xs">{stats.clubName || "—"}</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Club Members"
            value={fmt(stats.memberCount)}
            sublabel={`Approved ${stats.clubType === "Rotaract" ? "rotaractors" : stats.clubType === "Rotary" ? "rotarians" : "interactors"}`}
            icon={Users}
          />
          <StatCard label="Club Events" value={fmt(stats.activeEvents)} sublabel="All time" icon={Calendar} />
          <StatCard label="Pending BOD" value={fmt(stats.pendingBod)} sublabel="Awaiting your review" icon={UserCheck} />
          <StatCard label="Hours Logged" value={fmt(stats.totalHours)} sublabel="Your club" icon={Clock} />
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Club Members", description: "Approve, deny, and promote members in your club", to: "/dashboard/advisor/club-members", icon: Users },
            { label: "Events Feed", description: "View all upcoming and past events", to: "/dashboard/advisor/events", icon: Calendar },
            { label: "Analytics", description: "Club hours, attendance, and member breakdown", to: "/dashboard/advisor/analytics", icon: BarChart2 },
            { label: "Member Search", description: "Look up any member's participation history", to: "/dashboard/advisor/search", icon: Search },
          ].map(({ label, description, to, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="group flex flex-col gap-3 bg-white border border-[#d0cfcd] rounded-xl p-5 hover:border-[#17458f]/40 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-lg bg-[#17458f]/8 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#17458f]" />
                </div>
                <ArrowRight className="w-4 h-4 text-[#b1b1b1] group-hover:text-[#17458f] transition-colors" />
              </div>
              <div>
                <p className="font-semibold text-[#17458f] text-sm">{label}</p>
                <p className="text-xs text-[#898a8d] mt-0.5">{description}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </DashboardLayout>
  )
}
