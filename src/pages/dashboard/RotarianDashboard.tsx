import { useState, useEffect } from "react"
import { Users, Calendar, Shield, BarChart2 } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"

export function RotarianDashboard() {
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
              <span className="bg-[#f7a81b]/20 text-[#f7a81b] text-xs px-2.5 py-0.5 rounded-full font-medium">
                Rotarian
              </span>
              <span className="text-white/30">•</span>
              <span className="text-white/50 text-xs">{clubName ?? "—"}</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Clubs" value="20" sublabel="Interact clubs" icon={Users} />
          <StatCard label="Active Events" value="0" sublabel="Platform-wide" icon={Calendar} />
          <StatCard label="Pending Approvals" value="0" sublabel="BOD + Advisors" icon={Shield} />
          <StatCard label="Total Hours Logged" value="0" sublabel="All clubs" icon={BarChart2} />
        </div>

        {/* Coming soon */}
        <div className="bg-[#f7a81b]/10 border border-[#f7a81b]/30 rounded-xl p-5">
          <p className="text-sm font-semibold text-[#17458f]">Features coming soon</p>
          <p className="text-sm text-gray-600 mt-1">
            Global analytics, advisor approval workflow, recommendation letter generation, and full audit log are being
            built. You'll have complete platform oversight here.
          </p>
        </div>
      </div>
    </DashboardLayout>
  )
}
