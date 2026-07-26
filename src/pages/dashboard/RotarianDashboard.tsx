import { useState, useEffect } from "react"
import { Users, Calendar, Shield, Clock, BarChart2, Search, ClipboardList, ArrowRight, Star } from "lucide-react"
import { Link } from "react-router-dom"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { formatDisplayName, stripPronounTag } from "@/lib/utils"

interface DashStats {
  clubName: string
  totalClubs: number
  totalEvents: number
  pendingApprovals: number
  totalHours: number
}

export function RotarianDashboard() {
  const { profile } = useAuth()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<DashStats>({
    clubName: "",
    totalClubs: 0,
    totalEvents: 0,
    pendingApprovals: 0,
    totalHours: 0,
  })

  useEffect(() => {
    if (!isSupabaseConfigured) return

    async function fetchStats() {
      setLoading(true)

      const [clubRes, clubsRes, profilesRes, eventsRes, registrationsRes] = await Promise.all([
        profile?.club_id
          ? supabase.from("clubs").select("club_name").eq("id", profile.club_id).single()
          : Promise.resolve({ data: null }),
        supabase.from("clubs").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id, role, approved").eq("approved", false),
        supabase.from("events").select("id", { count: "exact", head: true }),
        supabase.from("registrations").select("status, hours_clocked").eq("status", "attended"),
      ])

      const pendingProfiles = profilesRes.data ?? []
      const totalHours = (registrationsRes.data ?? []).reduce(
        (sum, r) => sum + (r.hours_clocked ?? 0),
        0
      )

      setStats({
        clubName: (clubRes as { data: { club_name: string } | null }).data?.club_name ?? "",
        totalClubs: clubsRes.count ?? 0,
        totalEvents: eventsRes.count ?? 0,
        pendingApprovals: pendingProfiles.filter(
          (p) => p.role === "advisor" || p.role === "rotarian"
        ).length,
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
              <span className="bg-[#f7a81b]/20 text-[#f7a81b] text-xs px-2.5 py-0.5 rounded-full font-medium">
                Rotarian
              </span>
              <span className="text-white/30">•</span>
              <span className="text-white/50 text-xs">{stats.clubName || "—"}</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Clubs" value={fmt(stats.totalClubs)} sublabel="Across Singapore" icon={Users} />
          <StatCard label="Total Events" value={fmt(stats.totalEvents)} sublabel="Platform-wide" icon={Calendar} />
          <StatCard label="Pending Approvals" value={fmt(stats.pendingApprovals)} sublabel="Advisors &amp; Rotarians" icon={Shield} />
          <StatCard label="Hours Logged" value={fmt(stats.totalHours)} sublabel="All clubs" icon={Clock} />
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Pending Approvals", description: "Approve or deny advisor and rotarian accounts", to: "/dashboard/rotarian/advisor-approvals", icon: Shield },
            { label: "My Rotary Club", description: "Assign your club's Youth Services Director", to: "/dashboard/rotarian/club-members", icon: Star },
            { label: "Global Analytics", description: "Platform-wide stats, hours, and club breakdown", to: "/dashboard/rotarian/analytics", icon: BarChart2 },
            { label: "Member Search", description: "Look up any member's full participation history", to: "/dashboard/rotarian/search", icon: Search },
            { label: "Audit Log", description: "View all users across every club and role", to: "/dashboard/rotarian/audit", icon: ClipboardList },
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
