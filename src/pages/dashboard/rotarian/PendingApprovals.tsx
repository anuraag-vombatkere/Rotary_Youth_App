import { useState, useEffect } from "react"
import { ChevronDown, Check, X, Shield, Mail, Building2, Users, UserPlus, Crown } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { formatDisplayName, getInitials, extractFunctionErrorMessage } from "@/lib/utils"
import type { Role, ClubType } from "@/types"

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

type PendingProfile = {
  id: string
  full_name: string
  prefix?: string | null
  email: string
  role: Role
  approved: boolean
  club_id: string
  clubs: { club_name: string; club_type: ClubType } | null
}

const ROLE_LABELS: Record<string, string> = {
  member: "Member",
  bod: "BOD",
  advisor: "Teacher Advisor",
  rotarian: "Rotarian",
}

const ROLE_COLORS: Record<string, string> = {
  member: "bg-[#0067c8]/10 text-[#0067c8] border-[#0067c8]/30",
  bod: "bg-[#901f93]/10 text-[#901f93] border-[#901f93]/30",
  advisor: "bg-[#ff7600]/10 text-[#ff7600] border-[#ff7600]/30",
  rotarian: "bg-[#f7a81b]/10 text-[#17458f] border-[#f7a81b]/30",
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "numeric", month: "short", year: "numeric",
  })
}

type ActionState = "idle" | "approving" | "denying" | "done-approved" | "done-denied"

export function PendingApprovals() {
  const { profile } = useAuth()
  const [profiles, setProfiles] = useState<PendingProfile[]>([])
  const [sponsoredClubIds, setSponsoredClubIds] = useState<Set<string>>(new Set())
  const [clubHasYsd, setClubHasYsd] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [actionState, setActionState] = useState<Record<string, ActionState>>({})

  const isSuperAdmin = !!profile?.is_super_admin

  useEffect(() => {
    if (!profile?.club_id) return

    async function load() {
      const pendingRoles = isSuperAdmin ? ["member", "bod", "advisor", "rotarian"] : ["advisor", "rotarian"]
      const [pendingRes, sponsorshipsRes, ysdRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, prefix, email, role, approved, club_id, clubs!club_id(club_name, club_type)")
          .eq("approved", false)
          .in("role", pendingRoles)
          .order("role"),
        supabase
          .from("club_sponsorships")
          .select("sponsored_club_id")
          .eq("rotary_club_id", profile!.club_id),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("club_id", profile!.club_id)
          .eq("role", "rotarian")
          .eq("approved", true)
          .eq("is_youth_services_director", true),
      ])

      if (pendingRes.error) { setError(pendingRes.error.message); setLoading(false); return }
      setProfiles((pendingRes.data ?? []) as PendingProfile[])
      setSponsoredClubIds(new Set((sponsorshipsRes.data ?? []).map((s) => s.sponsored_club_id)))
      setClubHasYsd((ysdRes.count ?? 0) > 0)
      setLoading(false)
    }
    load()
  }, [profile?.club_id, isSuperAdmin])

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  async function handleApprove(profile: PendingProfile) {
    setActionState((prev) => ({ ...prev, [profile.id]: "approving" }))
    const { error } = await supabase
      .from("profiles")
      .update({ approved: true })
      .eq("id", profile.id)

    if (error) {
      setError(error.message)
      setActionState((prev) => ({ ...prev, [profile.id]: "idle" }))
      return
    }

    await sendApprovalEmail(profile.email, formatDisplayName(profile), "approved", profile.role)
    setActionState((prev) => ({ ...prev, [profile.id]: "done-approved" }))
    setTimeout(() => {
      setProfiles((prev) => prev.filter((p) => p.id !== profile.id))
    }, 1200)
  }

  async function handleDeny(profile: PendingProfile) {
    setActionState((prev) => ({ ...prev, [profile.id]: "denying" }))
    const { error } = await supabase.functions.invoke("admin-delete-account", {
      body: { profileId: profile.id },
    })

    if (error) {
      setError(await extractFunctionErrorMessage(error))
      setActionState((prev) => ({ ...prev, [profile.id]: "idle" }))
      return
    }

    await sendApprovalEmail(profile.email, formatDisplayName(profile), "denied", profile.role)
    setActionState((prev) => ({ ...prev, [profile.id]: "done-denied" }))
    setTimeout(() => {
      setProfiles((prev) => prev.filter((p) => p.id !== profile.id))
    }, 1200)
  }

  const amIYsd = !!profile?.is_youth_services_director
  const canApproveAdvisors = amIYsd || !clubHasYsd

  const memberPending = isSuperAdmin ? profiles.filter((p) => p.role === "member") : []
  const bodPending = isSuperAdmin ? profiles.filter((p) => p.role === "bod") : []
  const advisorPending = isSuperAdmin
    ? profiles.filter((p) => p.role === "advisor")
    : profiles.filter((p) => p.role === "advisor" && sponsoredClubIds.has(p.club_id) && canApproveAdvisors)
  const rotarianPending = isSuperAdmin
    ? profiles.filter((p) => p.role === "rotarian")
    : profiles.filter((p) => p.role === "rotarian" && p.club_id === profile?.club_id)

  function renderSection(title: string, items: PendingProfile[], icon: React.ElementType) {
    const Icon = icon
    if (items.length === 0) return null

    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 mb-3">
          <Icon size={15} className="text-[#17458f]" />
          <h2 className="text-sm font-semibold text-[#17458f] uppercase tracking-wide">{title}</h2>
          <span className="ml-1 text-xs font-bold bg-[#f7a81b] text-[#17458f] px-2 py-0.5 rounded-full">
            {items.length}
          </span>
        </div>

        {items.map((p) => {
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
                  ? "border-[#009739]/30"
                  : isDoneDenied
                  ? "border-[#e02927]/30"
                  : "border-[#d6d1ca]"
              }`}
            >
              {/* Collapsed header — always visible */}
              <button
                onClick={() => toggleExpand(p.id)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#17458f]/5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Avatar initials */}
                  <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
                    {getInitials(p.full_name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#54565a] truncate">{formatDisplayName(p)}</p>
                    <p className="text-xs text-[#898a8d] truncate">{p.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {isDoneApproved && (
                    <span className="text-xs font-semibold text-[#009739] bg-[#009739]/10 border border-[#009739]/30 px-2.5 py-1 rounded-full">
                      Approved ✓
                    </span>
                  )}
                  {isDoneDenied && (
                    <span className="text-xs font-semibold text-[#e02927] bg-[#e02927]/10 border border-[#e02927]/30 px-2.5 py-1 rounded-full">
                      Denied
                    </span>
                  )}
                  {!isDoneApproved && !isDoneDenied && (
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${ROLE_COLORS[p.role]}`}>
                      {ROLE_LABELS[p.role]}
                    </span>
                  )}
                  <ChevronDown
                    size={15}
                    className={`text-[#898a8d] transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </div>
              </button>

              {/* Expanded details */}
              {isOpen && (
                <div className="border-t border-[#d6d1ca] px-5 py-4 space-y-4">
                  {/* Detail grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-start gap-2.5">
                      <Mail size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Email</p>
                        <p className="text-sm text-[#54565a]">{p.email}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Shield size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Requested role</p>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${ROLE_COLORS[p.role]}`}>
                          {ROLE_LABELS[p.role]}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Building2 size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Club</p>
                        <p className="text-sm text-[#54565a]">{p.clubs?.club_name ?? "—"}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Users size={14} className="text-[#898a8d] mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-[10px] text-[#898a8d] uppercase tracking-wide font-medium mb-0.5">Club type</p>
                        <p className="text-sm text-[#54565a]">{p.clubs?.club_type ?? "—"}</p>
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  {!isDoneApproved && !isDoneDenied && (
                    <div className="flex items-center gap-3 pt-1 border-t border-[#d6d1ca]">
                      <button
                        onClick={() => handleApprove(p)}
                        disabled={isActing}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg bg-[#009739] text-white hover:bg-[#009739] disabled:opacity-50 transition-colors"
                      >
                        <Check size={14} />
                        {state === "approving" ? "Approving…" : "Approve"}
                      </button>
                      <button
                        onClick={() => handleDeny(p)}
                        disabled={isActing}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold px-5 py-2 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white disabled:opacity-50 transition-colors"
                      >
                        <X size={14} />
                        {state === "denying" ? "Denying…" : "Deny"}
                      </button>
                      <p className="text-xs text-[#898a8d] ml-auto">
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
    )
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-[#17458f] flex items-center gap-2">
            Pending Approvals
            {isSuperAdmin && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f7a81b]/15 text-[#f7a81b] border border-[#f7a81b]/30">
                <Crown size={11} /> Super Admin
              </span>
            )}
          </h1>
          <p className="text-sm text-[#898a8d] mt-1">
            {isSuperAdmin
              ? "Every pending member, BOD, Teacher Advisor, and Rotarian sign-up, across all clubs."
              : `Rotarian requests from your own club, and Teacher Advisor requests for schools your club sponsors ${amIYsd ? "(you are the Youth Services Director)" : ""}`}
          </p>
        </div>

        {error && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-4 py-3 text-sm text-[#e02927]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-[#17458f]/10 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : memberPending.length === 0 && bodPending.length === 0 && advisorPending.length === 0 && rotarianPending.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
            <div className="w-12 h-12 rounded-full bg-[#009739]/10 flex items-center justify-center mx-auto mb-3">
              <Check size={22} className="text-[#009739]" />
            </div>
            <p className="font-semibold text-[#54565a]">All caught up</p>
            <p className="text-sm text-[#898a8d] mt-1">No pending approvals at this time</p>
          </div>
        ) : (
          <>
            {renderSection("Member Requests", memberPending, UserPlus)}
            {renderSection("BOD Requests", bodPending, Users)}
            {renderSection("Teacher Advisor Requests", advisorPending, Shield)}
            {renderSection("Rotarian Activation Requests", rotarianPending, Users)}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
