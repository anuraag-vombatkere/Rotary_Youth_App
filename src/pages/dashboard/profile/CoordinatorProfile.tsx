import { useState, useEffect } from "react"
import { Calendar, Users } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"
import { formatDisplayName } from "@/lib/utils"
import { ProfileCard } from "./ProfileCard"

export function CoordinatorProfile() {
  const { profile } = useAuth()
  const [eventsAssigned, setEventsAssigned] = useState<number>(0)
  const [volunteersManaged, setVolunteersManaged] = useState<number>(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.id) return
    async function load() {
      const { data: events, count } = await supabase
        .from("events")
        .select("id", { count: "exact" })
        .eq("coordinator_id", profile!.id)

      setEventsAssigned(count ?? 0)

      if (events && events.length > 0) {
        const eventIds = events.map((e) => e.id)
        const { count: volCount } = await supabase
          .from("registrations")
          .select("id", { count: "exact", head: true })
          .in("event_id", eventIds)
        setVolunteersManaged(volCount ?? 0)
      }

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
            <p className="text-white/50 text-xs mt-1">Project Coordinator</p>
          </div>
        </div>

        {!loading && (
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Events Assigned" value={eventsAssigned} sublabel="As coordinator" icon={Calendar} />
            <StatCard label="Volunteers Managed" value={volunteersManaged} sublabel="Across all events" icon={Users} />
          </div>
        )}

        <ProfileCard />
      </div>
    </DashboardLayout>
  )
}
