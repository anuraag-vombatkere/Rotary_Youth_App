import { useState, useEffect } from "react"
import { Calendar, Clock, CheckCircle2, TrendingUp, ArrowRight } from "lucide-react"
import { Link } from "react-router-dom"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"
import { formatDisplayName, stripPronounTag } from "@/lib/utils"

export function MemberDashboard() {
  const { profile } = useAuth()
  const [clubName, setClubName] = useState<string | null>(null)

  useEffect(() => {
    if (!profile?.club_id) return
    supabase
      .from("clubs")
      .select("club_name")
      .eq("id", profile.club_id)
      .single()
      .then(({ data }) => setClubName(data?.club_name ?? null))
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
                {profile?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"}
              </span>
              <span className="text-white/30">•</span>
              <span className="text-white/50 text-xs">{clubName ?? "—"}</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Hours Clocked" value="0" sublabel="This year" icon={Clock} />
          <StatCard label="Events Attended" value="0" sublabel="All time" icon={CheckCircle2} />
          <StatCard label="Upcoming Events" value="0" sublabel="Registered" icon={Calendar} />
          <StatCard label="Hours This Month" value="0" sublabel="Current month" icon={TrendingUp} />
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "Browse Events", description: "View upcoming events and register to volunteer", to: "/dashboard/member/events", icon: Calendar },
            { label: "My Hours", description: "Track your volunteer hours and attendance history", to: "/dashboard/member/hours", icon: Clock },
            { label: "My Profile", description: "Update your name and change your password", to: "/dashboard/member/profile", icon: CheckCircle2 },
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
