import { useState, useEffect, useCallback } from "react"
import { Navigate } from "react-router-dom"
import { Search, X, Building2, Award } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAuth } from "@/context/AuthContext"
import { formatDisplayName, getInitials } from "@/lib/utils"

type Person = {
  id: string
  full_name: string
  prefix?: string | null
  email: string
  role: string
  is_ilts_organiser: boolean
  clubs: { club_name: string; club_type: string } | null
}

type ActionState = "idle" | "saving"

function Avatar({ name }: { name: string }) {
  const initials = getInitials(name)
  return (
    <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
      {initials}
    </div>
  )
}

export function IltsOrganisers() {
  const { profile, refreshProfile } = useAuth()
  const [members, setMembers] = useState<Person[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionState, setActionState] = useState<Record<string, ActionState>>({})
  const [query, setQuery] = useState("")
  const [clubTypeFilter, setClubTypeFilter] = useState<string>("all")

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, prefix, email, role, is_ilts_organiser, clubs!club_id(club_name, club_type)")
      .eq("approved", true)
      .order("full_name")

    if (error) { setError(error.message); setLoading(false); return }
    setMembers((data ?? []) as unknown as Person[])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  if (profile?.role !== "rotarian") {
    return <Navigate to="/dashboard" replace />
  }

  async function handleToggle(target: Person) {
    setActionState((prev) => ({ ...prev, [target.id]: "saving" }))
    const { error } = await supabase
      .from("profiles")
      .update({ is_ilts_organiser: !target.is_ilts_organiser })
      .eq("id", target.id)

    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [target.id]: "idle" })); return }

    setMembers((prev) => prev.map((m) => (m.id === target.id ? { ...m, is_ilts_organiser: !m.is_ilts_organiser } : m)))
    setActionState((prev) => ({ ...prev, [target.id]: "idle" }))
    if (target.id === profile?.id) await refreshProfile()
  }

  const filtered = members.filter((m) => {
    const term = query.toLowerCase().trim()
    const matchSearch =
      !term ||
      m.full_name.toLowerCase().includes(term) ||
      m.email.toLowerCase().includes(term) ||
      (m.clubs?.club_name ?? "").toLowerCase().includes(term)
    const matchClubType = clubTypeFilter === "all" || m.clubs?.club_type === clubTypeFilter
    return matchSearch && matchClubType
  })

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Manage ILTS Organisers</h1>
          <p className="text-sm text-[#898a8d] mt-1">
            Assign anyone across Singapore — interactors, rotaractors, Teacher Advisors, or Rotarians — as an ILTS
            organiser. They'll be able to create and run ILTS each year.
          </p>
        </div>

        {error && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-4 py-3 text-sm text-[#e02927]">{error}</div>
        )}

        <div className="bg-white border border-[#d6d1ca] rounded-xl shadow-sm p-3 space-y-2">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d] pointer-events-none" />
            <Input
              placeholder="Search by name, email, or club…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 h-10 text-sm bg-white border-[#d0cfcd]"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#898a8d] hover:text-[#898a8d]"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <Select value={clubTypeFilter} onValueChange={(v) => setClubTypeFilter(v)}>
            <SelectTrigger className="h-9 text-xs w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="Interact">Interact</SelectItem>
              <SelectItem value="Rotaract">Rotaract</SelectItem>
              <SelectItem value="Rotary">Rotary</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-[#17458f]/10 rounded-xl animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
            <p className="font-semibold text-[#54565a]">No members match your search</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[calc(100vh-360px)] overflow-y-auto">
            {filtered.map((m) => {
              const state = actionState[m.id] ?? "idle"
              const isOrganiser = m.is_ilts_organiser

              return (
                <div
                  key={m.id}
                  className={`bg-white rounded-xl border shadow-sm px-5 py-4 flex items-center justify-between gap-4 transition-all ${
                    isOrganiser ? "border-[#f7a81b]/40" : "border-[#d6d1ca]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={m.full_name} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#54565a] truncate">{formatDisplayName(m)}</p>
                      <p className="text-xs text-[#898a8d] truncate flex items-center gap-1">
                        <Building2 size={11} /> {m.clubs?.club_name ?? "No club"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isOrganiser && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border bg-[#f7a81b]/10 text-[#17458f] border-[#f7a81b]/40">
                        <Award size={12} className="fill-[#f7a81b] text-[#f7a81b]" />
                        Organiser
                      </span>
                    )}
                    <button
                      onClick={() => handleToggle(m)}
                      disabled={state === "saving"}
                      className={
                        isOrganiser
                          ? "text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white disabled:opacity-50 transition-colors"
                          : "inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#f7a81b]/40 text-[#17458f] hover:bg-[#f7a81b] hover:text-[#17458f] disabled:opacity-50 transition-colors"
                      }
                    >
                      {state === "saving" ? "Saving…" : isOrganiser ? "Remove Organiser" : "Make Organiser"}
                    </button>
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
