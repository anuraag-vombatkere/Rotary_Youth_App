import { useState, useEffect } from "react"
import { Calendar, Clock, CheckCircle2, TrendingUp } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"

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
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        {/* Welcome hero */}
        <div className="bg-[#17458f] rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/5" />
          <div className="absolute bottom-0 right-16 w-20 h-20 rounded-full bg-[#f7a81b]/10" />
          <div className="relative">
            <p className="text-white/60 text-sm">Welcome back,</p>
            <h1 className="text-2xl font-bold mt-0.5">{profile?.full_name}</h1>
            <div className="flex items-center gap-2 mt-2">
              <span className="bg-white/10 text-white/80 text-xs px-2.5 py-0.5 rounded-full font-medium">
                Youth Member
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

        {/* Coming soon */}
        <div className="bg-[#f7a81b]/10 border border-[#f7a81b]/30 rounded-xl p-5">
          <p className="text-sm font-semibold text-[#17458f]">Features coming soon</p>
          <p className="text-sm text-gray-600 mt-1">
            The events feed, volunteer registration, and your hours dashboard are actively being built. Check back soon!
          </p>
        </div>
      </div>
    </DashboardLayout>
  )
}
