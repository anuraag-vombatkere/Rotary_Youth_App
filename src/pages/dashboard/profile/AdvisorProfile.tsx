import { useState, useEffect } from "react"
import { Users, Clock } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"
import { formatDisplayName } from "@/lib/utils"
import { ProfileCard } from "./ProfileCard"

export function AdvisorProfile() {
  const { profile } = useAuth()
  const [memberCount, setMemberCount] = useState<number>(0)
  const [pendingCount, setPendingCount] = useState<number>(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.club_id) return
    async function load() {
      const [membersRes, pendingRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("club_id", profile!.club_id)
          .eq("approved", true),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("club_id", profile!.club_id)
          .eq("approved", false)
          .in("role", ["member", "bod"]),
      ])
      setMemberCount(membersRes.count ?? 0)
      setPendingCount(pendingRes.count ?? 0)
      setLoading(false)
    }
    load()
  }, [profile?.club_id])

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6">
        <div className="bg-[#17458f] rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/5" />
          <div className="absolute bottom-0 right-16 w-20 h-20 rounded-full bg-[#f7a81b]/10" />
          <div className="relative">
            <p className="text-white/60 text-sm">Profile</p>
            <h1 className="text-2xl font-bold mt-0.5">{profile && formatDisplayName(profile)}</h1>
            <p className="text-white/50 text-xs mt-1">Teacher Advisor</p>
          </div>
        </div>

        {!loading && (
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Club Members" value={memberCount} sublabel="Approved" icon={Users} />
            <StatCard label="Pending Approvals" value={pendingCount} sublabel="Awaiting review" icon={Clock} />
          </div>
        )}

        <ProfileCard />
      </div>
    </DashboardLayout>
  )
}
