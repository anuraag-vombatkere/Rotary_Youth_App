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
          <p className="text-sm text-[#898a8d] mt-1">
            Review and approve new Interactor sign-ups from your club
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
          <div className="text-center py-20 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
            <div className="w-12 h-12 rounded-full bg-[#009739]/10 flex items-center justify-center mx-auto mb-3">
              <Check size={22} className="text-[#009739]" />
            </div>
            <p className="font-semibold text-[#54565a]">All caught up</p>
            <p className="text-sm text-[#898a8d] mt-1">No pending member requests from your club</p>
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
                    isDoneApproved ? "border-[#009739]/30" : isDoneDenied ? "border-[#e02927]/30" : "border-[#d6d1ca]"
                  }`}
                >
                  <button
                    onClick={() => toggleExpand(m.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#17458f]/5 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
                        {m.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#54565a] truncate">{m.full_name}</p>
                        <p className="text-xs text-[#898a8d] truncate">{m.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isDoneApproved && <span className="text-xs font-semibold text-[#009739] bg-[#009739]/10 border border-[#009739]/30 px-2.5 py-1 rounded-full">Approved ✓</span>}
                      {isDoneDenied && <span className="text-xs font-semibold text-[#e02927] bg-[#e02927]/10 border border-[#e02927]/30 px-2.5 py-1 rounded-full">Denied</span>}
                      {!isDoneApproved && !isDoneDenied && (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-[#0067c8]/10 text-[#0067c8] border-[#0067c8]/30">
                          {profile?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"}
                        </span>
                      )}
                      <ChevronDown size={15} className={`text-[#898a8d] transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[#d6d1ca] px-5 py-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex items-start gap-2.5">
                          <Mail size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Email</p>
                            <p className="text-sm text-[#54565a]">{m.email}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Building2 size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Club</p>
                            <p className="text-sm text-[#54565a]">{m.clubs?.club_name ?? "—"}</p>
                          </div>
                        </div>
                      </div>

                      {!isDoneApproved && !isDoneDenied && (
                        <div className="flex items-center gap-3 pt-1 border-t border-[#d6d1ca]">
                          <button
                            onClick={() => handleApprove(m)}
                            disabled={isActing}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg bg-[#009739] text-white hover:bg-[#009739] disabled:opacity-50 transition-colors"
                          >
                            <Check size={14} />
                            {state === "approving" ? "Approving…" : "Approve"}
                          </button>
                          <button
                            onClick={() => handleDeny(m)}
                            disabled={isActing}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white disabled:opacity-50 transition-colors"
                          >
                            <X size={14} />
                            {state === "denying" ? "Denying…" : "Deny"}
                          </button>
                          <p className="text-xs text-[#898a8d] ml-auto">Deny removes this account.</p>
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
