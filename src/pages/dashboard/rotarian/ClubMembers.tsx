import { useState, useEffect, useCallback } from "react"
import { Star, Users, Mail } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { getInitials } from "@/lib/utils"

type RotarianMember = {
  id: string
  full_name: string
  email: string
  approved: boolean
  is_youth_services_director: boolean
}

type ActionState = "idle" | "assigning"

function Avatar({ name }: { name: string }) {
  const initials = getInitials(name)
  return (
    <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
      {initials}
    </div>
  )
}

export function RotarianClubMembers() {
  const { profile, refreshProfile } = useAuth()
  const [members, setMembers] = useState<RotarianMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionState, setActionState] = useState<Record<string, ActionState>>({})

  const load = useCallback(async () => {
    if (!profile?.club_id) return
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, approved, is_youth_services_director")
      .eq("club_id", profile.club_id)
      .eq("role", "rotarian")
      .eq("approved", true)
      .order("full_name")

    if (error) { setError(error.message); setLoading(false); return }
    setMembers((data ?? []) as RotarianMember[])
    setLoading(false)
  }, [profile?.club_id])

  useEffect(() => { load() }, [load])

  const hasYsd = members.some((m) => m.is_youth_services_director)
  const canManageYsd = !!profile?.is_youth_services_director || !hasYsd

  async function handleAssign(target: RotarianMember) {
    setActionState((prev) => ({ ...prev, [target.id]: "assigning" }))

    const previousYsd = members.find((m) => m.is_youth_services_director && m.id !== target.id)
    if (previousYsd) {
      const { error } = await supabase
        .from("profiles")
        .update({ is_youth_services_director: false })
        .eq("id", previousYsd.id)
      if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [target.id]: "idle" })); return }
    }

    const { error } = await supabase
      .from("profiles")
      .update({ is_youth_services_director: true })
      .eq("id", target.id)

    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [target.id]: "idle" })); return }

    setMembers((prev) => prev.map((m) => ({ ...m, is_youth_services_director: m.id === target.id })))
    setActionState((prev) => ({ ...prev, [target.id]: "idle" }))
    if (target.id === profile?.id) await refreshProfile()
  }

  async function handleUnassign(target: RotarianMember) {
    setActionState((prev) => ({ ...prev, [target.id]: "assigning" }))
    const { error } = await supabase
      .from("profiles")
      .update({ is_youth_services_director: false })
      .eq("id", target.id)

    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [target.id]: "idle" })); return }

    setMembers((prev) => prev.map((m) => (m.id === target.id ? { ...m, is_youth_services_director: false } : m)))
    setActionState((prev) => ({ ...prev, [target.id]: "idle" }))
    if (target.id === profile?.id) await refreshProfile()
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">My Rotary Club</h1>
          <p className="text-sm text-[#898a8d] mt-1">
            Assign a Youth Services Director — they alone approve Teacher Advisor sign-ups for
            the Interact/Rotaract clubs your club sponsors.
            {!canManageYsd && " Only the current Youth Services Director can reassign this role."}
          </p>
        </div>

        {error && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-4 py-3 text-sm text-[#e02927]">{error}</div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-[#17458f]/10 rounded-xl animate-pulse" />)}
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
            <Users size={28} className="text-[#b1b1b1] mx-auto mb-3" />
            <p className="font-semibold text-[#54565a]">No approved Rotarians in your club yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {members.map((m) => {
              const state = actionState[m.id] ?? "idle"
              const isYsd = m.is_youth_services_director

              return (
                <div
                  key={m.id}
                  className={`bg-white rounded-xl border shadow-sm px-5 py-4 flex items-center justify-between gap-4 transition-all ${
                    isYsd ? "border-[#f7a81b]/40" : "border-[#d6d1ca]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={m.full_name} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#54565a] truncate">{m.full_name}</p>
                      <p className="text-xs text-[#898a8d] truncate flex items-center gap-1">
                        <Mail size={11} /> {m.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isYsd && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border bg-[#f7a81b]/10 text-[#17458f] border-[#f7a81b]/40">
                        <Star size={12} className="fill-[#f7a81b] text-[#f7a81b]" />
                        Youth Services Director
                      </span>
                    )}
                    {canManageYsd && (isYsd ? (
                      <button
                        onClick={() => handleUnassign(m)}
                        disabled={state === "assigning"}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white disabled:opacity-50 transition-colors"
                      >
                        {state === "assigning" ? "Removing…" : "Remove"}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleAssign(m)}
                        disabled={state === "assigning"}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#f7a81b]/40 text-[#17458f] hover:bg-[#f7a81b] hover:text-[#17458f] disabled:opacity-50 transition-colors"
                      >
                        <Star size={13} />
                        {state === "assigning" ? "Assigning…" : "Make YSD"}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
