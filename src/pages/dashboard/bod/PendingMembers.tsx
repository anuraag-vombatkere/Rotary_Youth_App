import { useState, useEffect } from "react"
import { ChevronDown, Check, X, Users, Mail, Building2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"

type PendingMember = {
  id: string
  full_name: string
  email: string
  clubs: { club_name: string } | null
}

type ActionState = "idle" | "approving" | "denying" | "done-approved" | "done-denied"

async function sendEmail(email: string, name: string, decision: "approved" | "denied") {
  try {
    await supabase.functions.invoke("send-approval-email", {
      body: { email, name, decision, role: "member" },
    })
  } catch {
    // non-blocking
  }
}

export function PendingMembers() {
  const { profile } = useAuth()
  const [members, setMembers] = useState<PendingMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [actionState, setActionState] = useState<Record<string, ActionState>>({})

  useEffect(() => {
    if (!profile?.club_id) return

    async function load() {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, clubs!club_id(club_name)")
        .eq("approved", false)
        .eq("role", "member")
        .eq("club_id", profile!.club_id)
        .order("full_name")

      if (error) { setError(error.message); setLoading(false); return }
      setMembers((data ?? []) as PendingMember[])
      setLoading(false)
    }
    load()
  }, [profile?.club_id])

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  async function handleApprove(m: PendingMember) {
    setActionState((prev) => ({ ...prev, [m.id]: "approving" }))
    const { error } = await supabase.from("profiles").update({ approved: true }).eq("id", m.id)
    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [m.id]: "idle" })); return }
    await sendEmail(m.email, m.full_name, "approved")
    setActionState((prev) => ({ ...prev, [m.id]: "done-approved" }))
    setTimeout(() => setMembers((prev) => prev.filter((x) => x.id !== m.id)), 1200)
  }

  async function handleDeny(m: PendingMember) {
    setActionState((prev) => ({ ...prev, [m.id]: "denying" }))
    const { error } = await supabase.from("profiles").delete().eq("id", m.id)
    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [m.id]: "idle" })); return }
    await sendEmail(m.email, m.full_name, "denied")
    setActionState((prev) => ({ ...prev, [m.id]: "done-denied" }))
    setTimeout(() => setMembers((prev) => prev.filter((x) => x.id !== m.id)), 1200)
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Pending Members</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review and approve new Interactor sign-ups from your club
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-3">
              <Check size={22} className="text-green-500" />
            </div>
            <p className="font-semibold text-gray-700">All caught up</p>
            <p className="text-sm text-gray-400 mt-1">No pending member requests from your club</p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-3">
              <Users size={15} className="text-[#17458f]" />
              <h2 className="text-sm font-semibold text-[#17458f] uppercase tracking-wide">{profile?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"} Requests</h2>
              <span className="ml-1 text-xs font-bold bg-[#f7a81b] text-[#17458f] px-2 py-0.5 rounded-full">
                {members.length}
              </span>
            </div>

            {members.map((m) => {
              const isOpen = !!expanded[m.id]
              const state = actionState[m.id] ?? "idle"
              const isActing = state === "approving" || state === "denying"
              const isDoneApproved = state === "done-approved"
              const isDoneDenied = state === "done-denied"

              return (
                <div
                  key={m.id}
                  className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${
                    isDoneApproved ? "border-green-200" : isDoneDenied ? "border-red-200" : "border-gray-100"
                  }`}
                >
                  <button
                    onClick={() => toggleExpand(m.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
                        {m.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{m.full_name}</p>
                        <p className="text-xs text-gray-400 truncate">{m.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isDoneApproved && <span className="text-xs font-semibold text-green-600 bg-green-50 border border-green-200 px-2.5 py-1 rounded-full">Approved ✓</span>}
                      {isDoneDenied && <span className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">Denied</span>}
                      {!isDoneApproved && !isDoneDenied && (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-blue-50 text-blue-700 border-blue-200">
                          {profile?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"}
                        </span>
                      )}
                      <ChevronDown size={15} className={`text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-gray-100 px-5 py-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex items-start gap-2.5">
                          <Mail size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">Email</p>
                            <p className="text-sm text-gray-700">{m.email}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Building2 size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">Club</p>
                            <p className="text-sm text-gray-700">{m.clubs?.club_name ?? "—"}</p>
                          </div>
                        </div>
                      </div>

                      {!isDoneApproved && !isDoneDenied && (
                        <div className="flex items-center gap-3 pt-1 border-t border-gray-100">
                          <button
                            onClick={() => handleApprove(m)}
                            disabled={isActing}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                          >
                            <Check size={14} />
                            {state === "approving" ? "Approving…" : "Approve"}
                          </button>
                          <button
                            onClick={() => handleDeny(m)}
                            disabled={isActing}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-50 transition-colors"
                          >
                            <X size={14} />
                            {state === "denying" ? "Denying…" : "Deny"}
                          </button>
                          <p className="text-xs text-gray-400 ml-auto">Deny removes this account.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
