import { useState, useEffect } from "react"
import { ChevronDown, Check, X, Users, Mail, Building2, Shield } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"

type PendingBod = {
  id: string
  full_name: string
  email: string
  clubs: { club_name: string; club_type: string } | null
}

type ActionState = "idle" | "approving" | "denying" | "done-approved" | "done-denied"

async function sendApprovalEmail(
  email: string,
  name: string,
  decision: "approved" | "denied",
  role: string
) {
  try {
    await supabase.functions.invoke("send-approval-email", {
      body: { email, name, decision, role },
    })
  } catch {
    // email failure is non-blocking
  }
}

export function BodApprovals() {
  const { profile } = useAuth()
  const [profiles, setProfiles] = useState<PendingBod[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [actionState, setActionState] = useState<Record<string, ActionState>>({})

  useEffect(() => {
    if (!profile?.club_id) return

    async function load() {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, clubs!club_id(club_name, club_type)")
        .eq("approved", false)
        .eq("role", "bod")
        .eq("club_id", profile!.club_id)
        .order("full_name")

      if (error) { setError(error.message); setLoading(false); return }
      setProfiles((data ?? []) as PendingBod[])
      setLoading(false)
    }
    load()
  }, [profile?.club_id])

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  async function handleApprove(p: PendingBod) {
    setActionState((prev) => ({ ...prev, [p.id]: "approving" }))
    const { error } = await supabase
      .from("profiles")
      .update({ approved: true })
      .eq("id", p.id)

    if (error) {
      setError(error.message)
      setActionState((prev) => ({ ...prev, [p.id]: "idle" }))
      return
    }

    await sendApprovalEmail(p.email, p.full_name, "approved", "bod")
    setActionState((prev) => ({ ...prev, [p.id]: "done-approved" }))
    setTimeout(() => setProfiles((prev) => prev.filter((x) => x.id !== p.id)), 1200)
  }

  async function handleDeny(p: PendingBod) {
    setActionState((prev) => ({ ...prev, [p.id]: "denying" }))
    const { error } = await supabase
      .from("profiles")
      .delete()
      .eq("id", p.id)

    if (error) {
      setError(error.message)
      setActionState((prev) => ({ ...prev, [p.id]: "idle" }))
      return
    }

    await sendApprovalEmail(p.email, p.full_name, "denied", "bod")
    setActionState((prev) => ({ ...prev, [p.id]: "done-denied" }))
    setTimeout(() => setProfiles((prev) => prev.filter((x) => x.id !== p.id)), 1200)
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">BOD Approvals</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review and approve Board of Directors account requests from your club
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : profiles.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-3">
              <Check size={22} className="text-green-500" />
            </div>
            <p className="font-semibold text-gray-700">All caught up</p>
            <p className="text-sm text-gray-400 mt-1">No pending BOD requests from your club</p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-3">
              <Users size={15} className="text-[#17458f]" />
              <h2 className="text-sm font-semibold text-[#17458f] uppercase tracking-wide">
                BOD Requests
              </h2>
              <span className="ml-1 text-xs font-bold bg-[#f7a81b] text-[#17458f] px-2 py-0.5 rounded-full">
                {profiles.length}
              </span>
            </div>

            {profiles.map((p) => {
              const isOpen = !!expanded[p.id]
              const state = actionState[p.id] ?? "idle"
              const isActing = state === "approving" || state === "denying"
              const isDoneApproved = state === "done-approved"
              const isDoneDenied = state === "done-denied"

              return (
                <div
                  key={p.id}
                  className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${
                    isDoneApproved
                      ? "border-green-200"
                      : isDoneDenied
                      ? "border-red-200"
                      : "border-gray-100"
                  }`}
                >
                  <button
                    onClick={() => toggleExpand(p.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
                        {p.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{p.full_name}</p>
                        <p className="text-xs text-gray-400 truncate">{p.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isDoneApproved && (
                        <span className="text-xs font-semibold text-green-600 bg-green-50 border border-green-200 px-2.5 py-1 rounded-full">
                          Approved ✓
                        </span>
                      )}
                      {isDoneDenied && (
                        <span className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">
                          Denied
                        </span>
                      )}
                      {!isDoneApproved && !isDoneDenied && (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-purple-50 text-purple-700 border-purple-200">
                          BOD
                        </span>
                      )}
                      <ChevronDown
                        size={15}
                        className={`text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-gray-100 px-5 py-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex items-start gap-2.5">
                          <Mail size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">Email</p>
                            <p className="text-sm text-gray-700">{p.email}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <Shield size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">Requested role</p>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded border bg-purple-50 text-purple-700 border-purple-200">
                              Board of Directors
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <Building2 size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">Club</p>
                            <p className="text-sm text-gray-700">{p.clubs?.club_name ?? "—"}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <Users size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">Club type</p>
                            <p className="text-sm text-gray-700">{p.clubs?.club_type ?? "—"}</p>
                          </div>
                        </div>
                      </div>

                      {!isDoneApproved && !isDoneDenied && (
                        <div className="flex items-center gap-3 pt-1 border-t border-gray-100">
                          <button
                            onClick={() => handleApprove(p)}
                            disabled={isActing}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                          >
                            <Check size={14} />
                            {state === "approving" ? "Approving…" : "Approve"}
                          </button>
                          <button
                            onClick={() => handleDeny(p)}
                            disabled={isActing}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white disabled:opacity-50 transition-colors"
                          >
                            <X size={14} />
                            {state === "denying" ? "Denying…" : "Deny"}
                          </button>
                          <p className="text-xs text-gray-400 ml-auto">
                            Deny removes this account entirely.
                          </p>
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
