import { useState, useEffect, useCallback } from "react"
import { ChevronDown, Check, X, Users, Mail, Building2, Shield, ArrowUpCircle, ArrowDownCircle } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"

type MemberProfile = {
  id: string
  full_name: string
  email: string
  role: "member" | "bod"
  approved: boolean
  clubs: { club_name: string; club_type: string } | null
}

type Tab = "pending" | "members" | "bod"
type ActionState = "idle" | "approving" | "denying" | "promoting" | "demoting" | "done-approved" | "done-denied" | "done-promoted" | "done-demoted"

async function sendEmail(
  email: string,
  name: string,
  decision: "approved" | "denied" | "promoted",
  role: string
) {
  try {
    await supabase.functions.invoke("send-approval-email", {
      body: { email, name, decision, role },
    })
  } catch {
    // non-blocking
  }
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
  return (
    <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
      {initials}
    </div>
  )
}

export function ClubDirectory() {
  const { profile } = useAuth()
  const [profiles, setProfiles] = useState<MemberProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>("pending")
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [actionState, setActionState] = useState<Record<string, ActionState>>({})

  const load = useCallback(async () => {
    if (!profile?.club_id) return
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, role, approved, clubs!club_id(club_name, club_type)")
      .eq("club_id", profile.club_id)
      .in("role", ["member", "bod"])
      .order("full_name")

    if (error) { setError(error.message); setLoading(false); return }
    setProfiles((data ?? []) as MemberProfile[])
    setLoading(false)
  }, [profile?.club_id])

  useEffect(() => { load() }, [load])

  const pending = profiles.filter((p) => !p.approved)
  const members = profiles.filter((p) => p.approved && p.role === "member")
  const bod = profiles.filter((p) => p.approved && p.role === "bod")

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  async function handleApprove(p: MemberProfile) {
    setActionState((prev) => ({ ...prev, [p.id]: "approving" }))
    const { error } = await supabase.from("profiles").update({ approved: true }).eq("id", p.id)
    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [p.id]: "idle" })); return }
    await sendEmail(p.email, p.full_name, "approved", p.role)
    setActionState((prev) => ({ ...prev, [p.id]: "done-approved" }))
    setTimeout(() => {
      setProfiles((prev) => prev.map((x) => x.id === p.id ? { ...x, approved: true } : x))
      setActionState((prev) => ({ ...prev, [p.id]: "idle" }))
    }, 1200)
  }

  async function handleDeny(p: MemberProfile) {
    setActionState((prev) => ({ ...prev, [p.id]: "denying" }))
    const { error } = await supabase.from("profiles").delete().eq("id", p.id)
    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [p.id]: "idle" })); return }
    await sendEmail(p.email, p.full_name, "denied", p.role)
    setActionState((prev) => ({ ...prev, [p.id]: "done-denied" }))
    setTimeout(() => {
      setProfiles((prev) => prev.filter((x) => x.id !== p.id))
      setActionState((prev) => ({ ...prev, [p.id]: "idle" }))
    }, 1200)
  }

  async function handlePromote(p: MemberProfile) {
    setActionState((prev) => ({ ...prev, [p.id]: "promoting" }))
    const { error } = await supabase.from("profiles").update({ role: "bod" }).eq("id", p.id)
    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [p.id]: "idle" })); return }
    await sendEmail(p.email, p.full_name, "promoted", "bod")
    setActionState((prev) => ({ ...prev, [p.id]: "done-promoted" }))
    setTimeout(() => {
      setProfiles((prev) => prev.map((x) => x.id === p.id ? { ...x, role: "bod" } : x))
      setActionState((prev) => ({ ...prev, [p.id]: "idle" }))
    }, 1200)
  }

  async function handleDemote(p: MemberProfile) {
    setActionState((prev) => ({ ...prev, [p.id]: "demoting" }))
    const { error } = await supabase.from("profiles").update({ role: "member" }).eq("id", p.id)
    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [p.id]: "idle" })); return }
    setActionState((prev) => ({ ...prev, [p.id]: "done-demoted" }))
    setTimeout(() => {
      setProfiles((prev) => prev.map((x) => x.id === p.id ? { ...x, role: "member" } : x))
      setActionState((prev) => ({ ...prev, [p.id]: "idle" }))
    }, 1200)
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "pending", label: "Pending", count: pending.length },
    { id: "members", label: "Members", count: members.length },
    { id: "bod", label: "BOD", count: bod.length },
  ]

  function renderPendingCard(p: MemberProfile) {
    const isOpen = !!expanded[p.id]
    const state = actionState[p.id] ?? "idle"
    const isActing = state === "approving" || state === "denying"
    const isDoneApproved = state === "done-approved"
    const isDoneDenied = state === "done-denied"
    const roleBadge = p.role === "bod"
      ? "bg-purple-50 text-purple-700 border-purple-200"
      : "bg-blue-50 text-blue-700 border-blue-200"
    const memberTypeLabel = p.clubs?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"

    return (
      <div
        key={p.id}
        className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all ${
          isDoneApproved ? "border-green-200" : isDoneDenied ? "border-red-200" : "border-gray-100"
        }`}
      >
        <button
          onClick={() => toggleExpand(p.id)}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={p.full_name} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-800 truncate">{p.full_name}</p>
              <p className="text-xs text-gray-400 truncate">{p.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {isDoneApproved && <span className="text-xs font-semibold text-green-600 bg-green-50 border border-green-200 px-2.5 py-1 rounded-full">Approved ✓</span>}
            {isDoneDenied && <span className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">Denied</span>}
            {!isDoneApproved && !isDoneDenied && (
              <div className="flex items-center gap-1.5">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${roleBadge}`}>{memberTypeLabel}</span>
                {p.role === "bod" && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-purple-50 text-purple-700 border-purple-200">BOD</span>
                )}
              </div>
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
                  <p className="text-sm text-gray-700">{p.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Shield size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">Requested role</p>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${roleBadge}`}>{memberTypeLabel}</span>
                    {p.role === "bod" && (
                      <span className="text-xs font-semibold px-1.5 py-0.5 rounded border bg-purple-50 text-purple-700 border-purple-200">BOD</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Building2 size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium mb-0.5">Club</p>
                  <p className="text-sm text-gray-700">{p.clubs?.club_name ?? "—"}</p>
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
                <p className="text-xs text-gray-400 ml-auto">Deny removes this account.</p>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  function renderMemberRow(p: MemberProfile) {
    const state = actionState[p.id] ?? "idle"
    const isDonePromoted = state === "done-promoted"

    return (
      <div key={p.id} className={`bg-white rounded-xl border shadow-sm px-5 py-4 flex items-center justify-between gap-4 transition-all ${isDonePromoted ? "border-purple-200" : "border-gray-100"}`}>
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={p.full_name} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 truncate">{p.full_name}</p>
            <p className="text-xs text-gray-400 truncate">{p.email}</p>
          </div>
        </div>
        {isDonePromoted ? (
          <span className="text-xs font-semibold text-purple-600 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-full flex-shrink-0">
            Promoted to BOD ✓
          </span>
        ) : (
          <button
            onClick={() => handlePromote(p)}
            disabled={state === "promoting"}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-purple-200 text-purple-700 hover:bg-purple-600 hover:text-white hover:border-purple-600 disabled:opacity-50 transition-colors flex-shrink-0"
          >
            <ArrowUpCircle size={13} />
            {state === "promoting" ? "Promoting…" : "Promote to BOD"}
          </button>
        )}
      </div>
    )
  }

  function renderBodRow(p: MemberProfile) {
    const state = actionState[p.id] ?? "idle"
    const isDemoted = state === "done-demoted"

    return (
      <div key={p.id} className={`bg-white rounded-xl border shadow-sm px-5 py-4 flex items-center justify-between gap-4 transition-all ${isDemoted ? "border-orange-200" : "border-gray-100"}`}>
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={p.full_name} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 truncate">{p.full_name}</p>
            <p className="text-xs text-gray-400 truncate">{p.email}</p>
          </div>
        </div>
        {isDemoted ? (
          <span className="text-xs font-semibold text-orange-600 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-full flex-shrink-0">
            Demoted to Member ✓
          </span>
        ) : (
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-purple-50 text-purple-700 border-purple-200">
              BOD
            </span>
            <button
              onClick={() => handleDemote(p)}
              disabled={state === "demoting"}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-orange-200 text-orange-700 hover:bg-orange-600 hover:text-white hover:border-orange-600 disabled:opacity-50 transition-colors"
            >
              <ArrowDownCircle size={13} />
              {state === "demoting" ? "Demoting…" : "Demote to Member"}
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Club Members</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage interactor sign-ups and BOD promotions for your club
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
                activeTab === tab.id
                  ? "bg-white text-[#17458f] shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.id
                    ? tab.id === "pending" ? "bg-[#f7a81b] text-[#17458f]" : "bg-[#17458f]/10 text-[#17458f]"
                    : "bg-gray-300 text-gray-600"
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <>
            {activeTab === "pending" && (
              <div className="space-y-2">
                {pending.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-gray-100 shadow-sm">
                    <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-3">
                      <Check size={22} className="text-green-500" />
                    </div>
                    <p className="font-semibold text-gray-700">No pending requests</p>
                    <p className="text-sm text-gray-400 mt-1">All sign-ups have been reviewed</p>
                  </div>
                ) : pending.map(renderPendingCard)}
              </div>
            )}

            {activeTab === "members" && (
              <div className="space-y-2">
                {members.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-gray-100 shadow-sm">
                    <Users size={28} className="text-gray-300 mx-auto mb-3" />
                    <p className="font-semibold text-gray-700">No approved members yet</p>
                  </div>
                ) : members.map(renderMemberRow)}
              </div>
            )}

            {activeTab === "bod" && (
              <div className="space-y-2">
                {bod.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-gray-100 shadow-sm">
                    <Shield size={28} className="text-gray-300 mx-auto mb-3" />
                    <p className="font-semibold text-gray-700">No BOD members yet</p>
                  </div>
                ) : bod.map(renderBodRow)}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
