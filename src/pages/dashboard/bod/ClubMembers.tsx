import { useState, useEffect, useCallback } from "react"
import { ChevronDown, Check, X, Users, Mail, Building2, Shield } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { formatDisplayName, getInitials, extractFunctionErrorMessage } from "@/lib/utils"

type MemberProfile = {
  id: string
  full_name: string
  prefix?: string | null
  email: string
  role: "member" | "bod"
  approved: boolean
  clubs: { club_name: string; club_type: string } | null
}

type Tab = "pending" | "members" | "bod"
type ActionState = "idle" | "approving" | "denying" | "promoting" | "done-approved" | "done-denied" | "done-promoted"

async function sendEmail(email: string, name: string, decision: "approved" | "denied" | "promoted") {
  try {
    await supabase.functions.invoke("send-approval-email", {
      body: { email, name, decision, role: decision === "promoted" ? "bod" : "member" },
    })
  } catch {
    // non-blocking
  }
}

function Avatar({ name }: { name: string }) {
  const initials = getInitials(name)
  return (
    <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
      {initials}
    </div>
  )
}

export function BodClubMembers() {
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
      .select("id, full_name, prefix, email, role, approved, clubs!club_id(club_name, club_type)")
      .eq("club_id", profile.club_id)
      .in("role", ["member", "bod"])
      .order("full_name")

    if (error) { setError(error.message); setLoading(false); return }
    setProfiles((data ?? []) as MemberProfile[])
    setLoading(false)
  }, [profile?.club_id])

  useEffect(() => { load() }, [load])

  const pending = profiles.filter((p) => !p.approved && p.role === "member")
  const members = profiles.filter((p) => p.approved && p.role === "member")
  const bod = profiles.filter((p) => p.approved && p.role === "bod")

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  async function handleApprove(m: MemberProfile) {
    setActionState((prev) => ({ ...prev, [m.id]: "approving" }))
    const { error } = await supabase.from("profiles").update({ approved: true }).eq("id", m.id)
    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [m.id]: "idle" })); return }
    await sendEmail(m.email, formatDisplayName(m), "approved")
    setActionState((prev) => ({ ...prev, [m.id]: "done-approved" }))
    setTimeout(() => {
      setProfiles((prev) => prev.map((x) => x.id === m.id ? { ...x, approved: true } : x))
      setActionState((prev) => ({ ...prev, [m.id]: "idle" }))
    }, 1200)
  }

  async function handleDeny(m: MemberProfile) {
    setActionState((prev) => ({ ...prev, [m.id]: "denying" }))
    const { error } = await supabase.functions.invoke("admin-delete-account", { body: { profileId: m.id } })
    if (error) { setError(await extractFunctionErrorMessage(error)); setActionState((prev) => ({ ...prev, [m.id]: "idle" })); return }
    await sendEmail(m.email, formatDisplayName(m), "denied")
    setActionState((prev) => ({ ...prev, [m.id]: "done-denied" }))
    setTimeout(() => {
      setProfiles((prev) => prev.filter((x) => x.id !== m.id))
      setActionState((prev) => ({ ...prev, [m.id]: "idle" }))
    }, 1200)
  }

  async function handlePromote(m: MemberProfile) {
    setActionState((prev) => ({ ...prev, [m.id]: "promoting" }))
    const { error } = await supabase.from("profiles").update({ role: "bod" }).eq("id", m.id)
    if (error) { setError(error.message); setActionState((prev) => ({ ...prev, [m.id]: "idle" })); return }
    await sendEmail(m.email, formatDisplayName(m), "promoted")
    setActionState((prev) => ({ ...prev, [m.id]: "done-promoted" }))
    setTimeout(() => {
      setProfiles((prev) => prev.map((x) => x.id === m.id ? { ...x, role: "bod" } : x))
      setActionState((prev) => ({ ...prev, [m.id]: "idle" }))
    }, 1200)
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "pending", label: "Pending", count: pending.length },
    { id: "members", label: "Members", count: members.length },
    { id: "bod", label: "BOD", count: bod.length },
  ]

  function renderPendingCard(m: MemberProfile) {
    const isOpen = !!expanded[m.id]
    const state = actionState[m.id] ?? "idle"
    const isActing = state === "approving" || state === "denying"
    const isDoneApproved = state === "done-approved"
    const isDoneDenied = state === "done-denied"
    const memberTypeLabel = m.clubs?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"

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
            <Avatar name={m.full_name} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#54565a] truncate">{formatDisplayName(m)}</p>
              <p className="text-xs text-[#898a8d] truncate">{m.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {isDoneApproved && <span className="text-xs font-semibold text-[#009739] bg-[#009739]/10 border border-[#009739]/30 px-2.5 py-1 rounded-full">Approved ✓</span>}
            {isDoneDenied && <span className="text-xs font-semibold text-[#e02927] bg-[#e02927]/10 border border-[#e02927]/30 px-2.5 py-1 rounded-full">Denied</span>}
            {!isDoneApproved && !isDoneDenied && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-[#0067c8]/10 text-[#0067c8] border-[#0067c8]/30">
                {memberTypeLabel}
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
  }

  function renderMemberRow(m: MemberProfile) {
    const isBod = m.role === "bod"
    const state = actionState[m.id] ?? "idle"
    const isDonePromoted = state === "done-promoted"
    return (
      <div
        key={m.id}
        className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={m.full_name} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#54565a] truncate">{formatDisplayName(m)}</p>
            <p className="text-xs text-[#898a8d] truncate">{m.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap sm:flex-shrink-0 sm:ml-auto">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-[#0067c8]/10 text-[#0067c8] border-[#0067c8]/30">
            {profile?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"}
          </span>
          {isBod && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-[#901f93]/10 text-[#901f93] border-[#901f93]/30">BOD</span>
          )}
          {!isBod && isDonePromoted && (
            <span className="text-xs font-semibold text-[#901f93] bg-[#901f93]/10 border border-[#901f93]/30 px-2.5 py-1 rounded-full">Promoted ✓</span>
          )}
          {!isBod && !isDonePromoted && (
            <button
              onClick={() => handlePromote(m)}
              disabled={state === "promoting"}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#901f93]/30 text-[#901f93] hover:bg-[#901f93] hover:text-white disabled:opacity-50 transition-colors"
            >
              <Shield size={12} />
              {state === "promoting" ? "Promoting…" : "Promote to BOD"}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Club Members</h1>
          <p className="text-sm text-[#898a8d] mt-1">Manage interactor sign-ups and view your club's members</p>
        </div>

        {error && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-4 py-3 text-sm text-[#e02927]">{error}</div>
        )}

        <div className="flex gap-1 bg-[#17458f]/10 p-1 rounded-xl w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
                activeTab === tab.id
                  ? "bg-white text-[#17458f] shadow-sm"
                  : "text-[#898a8d] hover:text-[#54565a]"
              }`}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.id
                    ? tab.id === "pending" ? "bg-[#f7a81b] text-[#17458f]" : "bg-[#17458f]/10 text-[#17458f]"
                    : "bg-[#17458f]/10 text-[#898a8d]"
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-[#17458f]/10 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {activeTab === "pending" && (
              <div className="space-y-2">
                {pending.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
                    <div className="w-12 h-12 rounded-full bg-[#009739]/10 flex items-center justify-center mx-auto mb-3">
                      <Check size={22} className="text-[#009739]" />
                    </div>
                    <p className="font-semibold text-[#54565a]">No pending requests</p>
                    <p className="text-sm text-[#898a8d] mt-1">All sign-ups have been reviewed</p>
                  </div>
                ) : pending.map(renderPendingCard)}
              </div>
            )}

            {activeTab === "members" && (
              <div className="space-y-2">
                {members.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
                    <Users size={28} className="text-[#b1b1b1] mx-auto mb-3" />
                    <p className="font-semibold text-[#54565a]">No approved members yet</p>
                    <p className="text-sm text-[#898a8d] mt-1">Pending sign-ups appear in the Pending tab</p>
                  </div>
                ) : members.map(renderMemberRow)}
              </div>
            )}

            {activeTab === "bod" && (
              <div className="space-y-2">
                {bod.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
                    <Shield size={28} className="text-[#b1b1b1] mx-auto mb-3" />
                    <p className="font-semibold text-[#54565a]">No BOD members found</p>
                  </div>
                ) : bod.map(renderMemberRow)}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
