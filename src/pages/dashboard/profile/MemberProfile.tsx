import { useState, useEffect } from "react"
import { Clock, CheckCircle2 } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"
import { formatDisplayName } from "@/lib/utils"
import { ProfileCard } from "./ProfileCard"

export function MemberProfile() {
  const { profile } = useAuth()
  const [totalHours, setTotalHours] = useState<number>(0)
  const [eventsAttended, setEventsAttended] = useState<number>(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.id) return
    async function load() {
      const { data } = await supabase
        .from("registrations")
        .select("hours_clocked, status")
        .eq("volunteer_id", profile!.id)
        .eq("status", "attended")

      const rows = data ?? []
      setEventsAttended(rows.length)
      setTotalHours(rows.reduce((sum, r) => sum + (r.hours_clocked ?? 0), 0))
      setLoading(false)
    }
    load()
  }, [profile?.id])

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6">
        <div className="bg-[#17458f] rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/5" />
          <div className="absolute bottom-0 right-16 w-20 h-20 rounded-full bg-[#f7a81b]/10" />
          <div className="relative">
            <p className="text-white/60 text-sm">Profile</p>
            <h1 className="text-2xl font-bold mt-0.5">{profile && formatDisplayName(profile)}</h1>
            <p className="text-white/50 text-xs mt-1">{profile?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"}</p>
          </div>
        </div>

        {!loading && (
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Total Hours" value={totalHours} sublabel="All time" icon={Clock} />
            <StatCard label="Events Attended" value={eventsAttended} sublabel="All time" icon={CheckCircle2} />
          </div>
        )}

        <ProfileCard />
      </div>
    </DashboardLayout>
  )
}
