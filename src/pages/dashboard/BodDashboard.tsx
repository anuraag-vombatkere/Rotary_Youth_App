import { useState, useEffect } from "react"
import { Calendar, Users, BarChart2, UserCheck, ArrowRight, PlusCircle } from "lucide-react"
import { Link } from "react-router-dom"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"
import { formatDisplayName, stripPronounTag } from "@/lib/utils"

export function BodDashboard() {
  const { profile } = useAuth()
  const [clubName, setClubName] = useState<string | null>(null)
  const [eventsCreated, setEventsCreated] = useState(0)
  const [activeEvents, setActiveEvents] = useState(0)
  const [clubMembers, setClubMembers] = useState(0)
  const [pendingApprovals, setPendingApprovals] = useState(0)

  useEffect(() => {
    if (!profile?.club_id) return
    const clubId = profile.club_id

    supabase
      .from("clubs")
      .select("club_name")
      .eq("id", clubId)
      .single()
      .then(({ data }) => setClubName(data?.club_name ?? null))

    supabase
      .from("events")
      .select("id, event_date", { count: "exact" })
      .eq("host_club_id", clubId)
      .then(({ data, count }) => {
        setEventsCreated(count ?? 0)
        const now = Date.now()
        setActiveEvents((data ?? []).filter((e) => new Date(e.event_date).getTime() >= now).length)
      })

    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("club_id", clubId)
      .eq("approved", true)
      .in("role", ["member", "bod"])
      .then(({ count }) => setClubMembers(count ?? 0))

    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("club_id", clubId)
      .eq("approved", false)
      .eq("role", "member")
      .then(({ count }) => setPendingApprovals(count ?? 0))
  }, [profile?.club_id])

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
                Board of Directors
              </span>
              <span className="text-white/30">•</span>
              <span className="text-white/50 text-xs">{clubName ?? "—"}</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Events Created" value={String(eventsCreated)} sublabel="All time" icon={Calendar} />
          <StatCard label="Active Events" value={String(activeEvents)} sublabel="Upcoming" icon={BarChart2} />
          <StatCard label="Club Members" value={String(clubMembers)} sublabel="In your club" icon={Users} />
          <StatCard label="Pending Approvals" value={String(pendingApprovals)} sublabel="Awaiting your review" icon={UserCheck} />
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Create Event", description: "Schedule a new event for your club", to: "/dashboard/bod/create-event", icon: PlusCircle },
            { label: "Manage Events", description: "View, edit, or cancel club events", to: "/dashboard/bod/events", icon: Calendar },
            { label: "Club Members", description: "Approve sign-ups and view all members in your club", to: "/dashboard/bod/club-members", icon: UserCheck },
            { label: "Club Stats", description: "Hours, attendance, and member breakdown", to: "/dashboard/bod/stats", icon: BarChart2 },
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
