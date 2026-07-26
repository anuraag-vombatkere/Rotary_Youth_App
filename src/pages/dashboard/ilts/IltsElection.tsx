import { useState, useEffect, useCallback } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, Vote, Plus, CheckCircle2, Trophy, Power, ShieldCheck, Clock, XCircle, Trash2, Users } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/context/AuthContext"
import { VoteBarChart } from "@/components/ilts/VoteBarChart"
import { formatDisplayName } from "@/lib/utils"
import type { IltsEvent, IltsElectionRole, IltsCandidate, IltsVoterStatusRow } from "@/types"

type CandidateWithProfile = IltsCandidate & {
  profiles: { full_name: string; prefix?: string | null; clubs: { club_name: string } | null } | null
}

type RoleWithCandidates = IltsElectionRole & { candidates: CandidateWithProfile[] }

type VoterRosterEntry = {
  id: string
  club_id: string
  volunteer_id: string
  profiles: { full_name: string; prefix?: string | null } | null
  clubs: { club_name: string } | null
}

const INTERACTOR_ROLES = ["member", "bod", "coordinator"]
type Tab = "vote" | "leaderboard" | "approval" | "voters"

const CANDIDACY_STATUS_STYLES: Record<string, string> = {
  pending: "bg-[#f7a81b]/10 text-[#f7a81b] border-[#f7a81b]/30",
  approved: "bg-[#009739]/10 text-[#009739] border-[#009739]/30",
  denied: "bg-[#e02927]/10 text-[#e02927] border-[#e02927]/30",
}

export function IltsElection() {
  const { profile } = useAuth()
  const { eventId } = useParams<{ eventId: string }>()
  const [event, setEvent] = useState<IltsEvent | null>(null)
  const [roles, setRoles] = useState<RoleWithCandidates[]>([])
  const [voteCounts, setVoteCounts] = useState<Record<string, Map<string, number>>>({})
  const [myVotes, setMyVotes] = useState<Record<string, string>>({})
  const [attendedAnyDay, setAttendedAnyDay] = useState(false)
  const [isVoter, setIsVoter] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newRoleTitle, setNewRoleTitle] = useState("")
  const [newRoleDesc, setNewRoleDesc] = useState("")
  const [addingRole, setAddingRole] = useState(false)
  const [pendingAction, setPendingAction] = useState<string | null>(null)
  const [selectedCandidate, setSelectedCandidate] = useState<Record<string, string>>({})
  const [tab, setTab] = useState<Tab>("vote")
  const [togglingElection, setTogglingElection] = useState(false)
  const [confirmDeleteRoleId, setConfirmDeleteRoleId] = useState<string | null>(null)
  const [voterRoster, setVoterRoster] = useState<VoterRosterEntry[]>([])
  const [voterStatus, setVoterStatus] = useState<IltsVoterStatusRow[]>([])

  const load = useCallback(async () => {
    if (!eventId || !profile) return
    setLoading(true)

    const [
      { data: eventData, error: eventError },
      { data: attendanceData },
      { data: voterData },
      { data: rolesData, error: rolesError },
    ] = await Promise.all([
      supabase.from("ilts_events").select("*").eq("id", eventId).single(),
      supabase
        .from("ilts_attendance")
        .select("status")
        .eq("ilts_event_id", eventId)
        .eq("volunteer_id", profile.id),
      supabase
        .from("ilts_voters")
        .select("id")
        .eq("ilts_event_id", eventId)
        .eq("volunteer_id", profile.id)
        .maybeSingle(),
      supabase
        .from("ilts_election_roles")
        .select(
          "*, ilts_candidates(id, role_id, candidate_id, status, created_at, profiles!candidate_id(full_name, prefix, clubs!club_id(club_name)))"
        )
        .eq("ilts_event_id", eventId)
        .order("created_at"),
    ])

    if (eventError) { setError(eventError.message); setLoading(false); return }
    if (rolesError) { setError(rolesError.message); setLoading(false); return }

    setEvent(eventData as IltsEvent)
    setAttendedAnyDay((attendanceData ?? []).some((a) => a.status === "present"))
    setIsVoter(!!voterData)

    const rolesList = ((rolesData ?? []) as unknown as (IltsElectionRole & { ilts_candidates: CandidateWithProfile[] })[]).map(
      (r) => ({ ...r, candidates: r.ilts_candidates ?? [] })
    )
    setRoles(rolesList)

    const { data: voteData } = await supabase
      .from("ilts_votes")
      .select("role_id, candidate_id")
      .eq("voter_id", profile.id)
    const myVoteMap: Record<string, string> = {}
    for (const v of voteData ?? []) myVoteMap[v.role_id] = v.candidate_id
    setMyVotes(myVoteMap)

    const countsEntries = await Promise.all(
      rolesList.map(async (r) => {
        const { data } = await supabase.rpc("ilts_vote_counts", { p_role_id: r.id })
        const map = new Map<string, number>()
        for (const row of (data ?? []) as { candidate_id: string; votes: number }[]) {
          map.set(row.candidate_id, Number(row.votes))
        }
        return [r.id, map] as const
      })
    )
    setVoteCounts(Object.fromEntries(countsEntries))

    const organiser = !!(profile.is_ilts_organiser || profile.is_super_admin)
    if (organiser) {
      const [{ data: voterRosterData }, { data: voterStatusData }] = await Promise.all([
        supabase
          .from("ilts_voters")
          .select("id, club_id, volunteer_id, profiles!volunteer_id(full_name, prefix), clubs!club_id(club_name)")
          .eq("ilts_event_id", eventId),
        supabase.rpc("ilts_voter_status", { p_event_id: eventId }),
      ])
      setVoterRoster((voterRosterData ?? []) as unknown as VoterRosterEntry[])
      setVoterStatus((voterStatusData ?? []) as IltsVoterStatusRow[])
    }

    setLoading(false)
  }, [eventId, profile])

  useEffect(() => { load() }, [load])

  async function handleAddRole(e: React.FormEvent) {
    e.preventDefault()
    if (!eventId || !profile || !newRoleTitle.trim()) return
    setAddingRole(true)
    const { error } = await supabase.from("ilts_election_roles").insert({
      ilts_event_id: eventId,
      title: newRoleTitle.trim(),
      description: newRoleDesc.trim(),
      created_by: profile.id,
    })
    setAddingRole(false)
    if (error) { setError(error.message); return }
    setNewRoleTitle("")
    setNewRoleDesc("")
    load()
  }

  async function handleRun(roleId: string) {
    if (!profile) return
    setPendingAction(`${roleId}-run`)
    const staleDenied = roles
      .find((r) => r.id === roleId)
      ?.candidates.find((c) => c.candidate_id === profile.id && c.status === "denied")
    if (staleDenied) {
      const { error: deleteError } = await supabase.from("ilts_candidates").delete().eq("id", staleDenied.id)
      if (deleteError) { setPendingAction(null); setError(deleteError.message); return }
    }
    const { error } = await supabase.from("ilts_candidates").insert({ role_id: roleId, candidate_id: profile.id })
    setPendingAction(null)
    if (error) { setError(error.message); return }
    load()
  }

  async function handleReviewCandidacy(candidateRowId: string, status: "approved" | "denied") {
    setPendingAction(`${candidateRowId}-review`)
    const { error } = await supabase.from("ilts_candidates").update({ status }).eq("id", candidateRowId)
    setPendingAction(null)
    if (error) { setError(error.message); return }
    load()
  }

  async function handleDeleteRole(roleId: string) {
    setPendingAction(`${roleId}-delete`)
    const { error } = await supabase.from("ilts_election_roles").delete().eq("id", roleId)
    setPendingAction(null)
    setConfirmDeleteRoleId(null)
    if (error) { setError(error.message); return }
    load()
  }

  async function handleVote(roleId: string) {
    const candidateRowId = selectedCandidate[roleId]
    if (!profile || !candidateRowId) return
    setPendingAction(`${roleId}-vote`)
    const { error } = await supabase
      .from("ilts_votes")
      .insert({ role_id: roleId, voter_id: profile.id, candidate_id: candidateRowId })
    setPendingAction(null)
    if (error) { setError(error.message); return }
    load()
  }

  const isRotarian = profile?.role === "rotarian"
  const isOrganiser = !!(profile?.is_ilts_organiser || profile?.is_super_admin)
  const electionEnabled = event?.election_enabled ?? false
  const canRun = !!(profile && INTERACTOR_ROLES.includes(profile.role)) && electionEnabled
  const canAddRole = isRotarian
  const canDeleteRole = isOrganiser
  const canToggleElection = isOrganiser
  const canVote = (isVoter || isRotarian || isOrganiser) && electionEnabled
  const myCandidacyRole = roles.find((r) =>
    r.candidates.some((c) => c.candidate_id === profile?.id && c.status !== "denied")
  )
  const pendingCandidacyCount = roles.reduce((n, r) => n + r.candidates.filter((c) => c.status === "pending").length, 0)

  async function handleToggleElection() {
    if (!event) return
    setTogglingElection(true)
    const { error } = await supabase
      .from("ilts_events")
      .update({ election_enabled: !event.election_enabled })
      .eq("id", event.id)
    setTogglingElection(false)
    if (error) { setError(error.message); return }
    setEvent((prev) => (prev ? { ...prev, election_enabled: !prev.election_enabled } : prev))
  }

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <Link
            to="/dashboard/ilts"
            className="inline-flex items-center gap-1.5 text-sm text-[#898a8d] hover:text-[#17458f] mb-4 transition-colors"
          >
            <ArrowLeft size={14} />
            Back to ILTS
          </Link>
          {loading ? (
            <div className="h-8 w-64 bg-[#17458f]/10 rounded animate-pulse" />
          ) : event ? (
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h1 className="text-2xl font-bold text-[#17458f] flex items-center gap-2">
                  <Vote size={22} className="text-[#f7a81b]" /> {event.title} — ILTS Election
                </h1>
                <p className="text-sm text-[#898a8d] mt-1">
                  {event.election_day_number != null
                    ? `Election Day: Day ${event.election_day_number}`
                    : "No election day configured for this ILTS"}
                  {" · "}
                  <span className={electionEnabled ? "text-[#009739] font-medium" : "text-[#898a8d] font-medium"}>
                    Elections {electionEnabled ? "open" : "closed"}
                  </span>
                </p>
              </div>
              {canToggleElection && (
                <button
                  onClick={handleToggleElection}
                  disabled={togglingElection}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg border transition-colors disabled:opacity-50 ${
                    electionEnabled
                      ? "border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white"
                      : "border-[#009739]/40 text-[#009739] hover:bg-[#009739] hover:text-white"
                  }`}
                >
                  <Power size={13} />
                  {togglingElection ? "Saving…" : electionEnabled ? "Close elections" : "Open elections"}
                </button>
              )}
            </div>
          ) : null}
        </div>

        {error && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-4 py-3 text-sm text-[#e02927]">{error}</div>
        )}

        {!loading && !electionEnabled && (
          <div className="bg-[#898a8d]/10 border border-[#898a8d]/30 rounded-lg px-4 py-3 text-sm text-[#54565a]">
            Elections are currently closed by a member of the Organising Team. You can still view results below.
          </div>
        )}

        {!loading && electionEnabled && !canVote && (
          <div className="bg-[#f7a81b]/10 border border-[#f7a81b]/30 rounded-lg px-4 py-3 text-sm text-[#17458f]">
            Only interactors marked present on at least one day of ILTS can run for a role. Each school gets one vote, cast by the voter an ILTS organiser assigns from the attendance roster — Rotarians can vote regardless, but everyone else (including ILTS organisers) needs to be assigned as their school's voter for this event. You can still view results below.
          </div>
        )}

        {!loading && event?.election_day_number == null ? (
          <div className="text-center py-16 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
            <Vote size={28} className="text-[#b1b1b1] mx-auto mb-3" />
            <p className="font-semibold text-[#54565a]">No election configured for this ILTS</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setTab("vote")}
                className={`text-sm font-semibold px-4 py-2 rounded-lg transition-colors ${
                  tab === "vote" ? "bg-[#17458f] text-white" : "bg-white border border-[#d6d1ca] text-[#54565a] hover:border-[#17458f]/40"
                }`}
              >
                Vote
              </button>
              <button
                onClick={() => setTab("leaderboard")}
                className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg transition-colors ${
                  tab === "leaderboard" ? "bg-[#17458f] text-white" : "bg-white border border-[#d6d1ca] text-[#54565a] hover:border-[#17458f]/40"
                }`}
              >
                <Trophy size={14} /> Leaderboard
              </button>
              {isOrganiser && (
                <button
                  onClick={() => setTab("approval")}
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg transition-colors ${
                    tab === "approval" ? "bg-[#17458f] text-white" : "bg-white border border-[#d6d1ca] text-[#54565a] hover:border-[#17458f]/40"
                  }`}
                >
                  <ShieldCheck size={14} /> Election Approval
                  {pendingCandidacyCount > 0 && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        tab === "approval" ? "bg-white/20 text-white" : "bg-[#f7a81b]/15 text-[#f7a81b]"
                      }`}
                    >
                      {pendingCandidacyCount}
                    </span>
                  )}
                </button>
              )}
              {isOrganiser && (
                <button
                  onClick={() => setTab("voters")}
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg transition-colors ${
                    tab === "voters" ? "bg-[#17458f] text-white" : "bg-white border border-[#d6d1ca] text-[#54565a] hover:border-[#17458f]/40"
                  }`}
                >
                  <Users size={14} /> Voter Status
                </button>
              )}
            </div>

            {tab === "vote" && canAddRole && (
              <form
                onSubmit={handleAddRole}
                className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5 space-y-3"
              >
                <Label className="text-[#54565a] font-medium">Add an election role</Label>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                  <Input
                    placeholder="e.g. ICC Chairperson"
                    value={newRoleTitle}
                    onChange={(e) => setNewRoleTitle(e.target.value)}
                  />
                  <Input
                    placeholder="Description (optional)"
                    value={newRoleDesc}
                    onChange={(e) => setNewRoleDesc(e.target.value)}
                  />
                  <Button type="submit" disabled={addingRole || !newRoleTitle.trim()} className="h-10">
                    <Plus size={14} className="mr-1" /> {addingRole ? "Adding…" : "Add role"}
                  </Button>
                </div>
              </form>
            )}

            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => <div key={i} className="h-40 bg-[#17458f]/10 rounded-xl animate-pulse" />)}
              </div>
            ) : tab === "voters" ? (
              <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-[#d6d1ca]/50">
                  <p className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide">
                    {voterRoster.length} assigned voter{voterRoster.length !== 1 ? "s" : ""}
                  </p>
                </div>
                {voterRoster.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="text-sm text-[#898a8d]">No voters assigned yet — assign one per school from the Attendance page.</p>
                  </div>
                ) : roles.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="text-sm text-[#898a8d]">No election roles have been added yet, so there's nothing to vote on.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#d6d1ca]/60 text-left">
                          <th className="px-4 py-2.5 text-[10px] font-semibold text-[#898a8d] uppercase tracking-wide">School</th>
                          <th className="px-4 py-2.5 text-[10px] font-semibold text-[#898a8d] uppercase tracking-wide">Voter</th>
                          {roles.map((role) => (
                            <th key={role.id} className="px-4 py-2.5 text-[10px] font-semibold text-[#898a8d] uppercase tracking-wide">
                              {role.title}
                            </th>
                          ))}
                          <th className="px-4 py-2.5 text-[10px] font-semibold text-[#898a8d] uppercase tracking-wide">Progress</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {voterRoster
                          .slice()
                          .sort((a, b) => (a.clubs?.club_name ?? "").localeCompare(b.clubs?.club_name ?? ""))
                          .map((v) => {
                            const votedCount = roles.filter((role) =>
                              voterStatus.some((s) => s.volunteer_id === v.volunteer_id && s.role_id === role.id && s.has_voted)
                            ).length
                            return (
                              <tr key={v.id}>
                                <td className="px-4 py-2.5 text-[#54565a] font-medium whitespace-nowrap">
                                  {v.clubs?.club_name ?? "—"}
                                </td>
                                <td className="px-4 py-2.5 text-[#54565a] whitespace-nowrap">
                                  {v.profiles ? formatDisplayName(v.profiles) : "Unknown"}
                                </td>
                                {roles.map((role) => {
                                  const hasVoted = voterStatus.some(
                                    (s) => s.volunteer_id === v.volunteer_id && s.role_id === role.id && s.has_voted
                                  )
                                  return (
                                    <td key={role.id} className="px-4 py-2.5">
                                      {hasVoted ? (
                                        <CheckCircle2 size={16} className="text-[#009739]" />
                                      ) : (
                                        <XCircle size={16} className="text-[#d0cfcd]" />
                                      )}
                                    </td>
                                  )
                                })}
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                      votedCount === roles.length
                                        ? "bg-[#009739]/10 text-[#009739] border-[#009739]/30"
                                        : votedCount === 0
                                        ? "bg-white text-[#898a8d] border-[#d0cfcd]"
                                        : "bg-[#f7a81b]/10 text-[#f7a81b] border-[#f7a81b]/30"
                                    }`}
                                  >
                                    {votedCount}/{roles.length}
                                  </span>
                                </td>
                              </tr>
                            )
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : roles.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-xl border border-[#d6d1ca] shadow-sm">
                <p className="font-semibold text-[#54565a]">No roles have been added yet</p>
                <p className="text-sm text-[#898a8d] mt-1">
                  {canAddRole ? "Add a role above to get started." : "Check back once a Rotarian sets up the election roles."}
                </p>
              </div>
            ) : tab === "leaderboard" ? (
              <div className="space-y-4">
                {roles.map((role) => (
                  <div key={role.id} className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5 space-y-4">
                    <div>
                      <p className="font-semibold text-[#17458f]">{role.title}</p>
                      {role.description && <p className="text-xs text-[#898a8d] mt-0.5">{role.description}</p>}
                    </div>
                    <VoteBarChart
                      candidates={role.candidates
                        .filter((c) => c.status === "approved")
                        .map((c) => ({
                          id: c.id,
                          full_name: c.profiles?.full_name ?? "Unknown",
                          prefix: c.profiles?.prefix,
                          clubName: c.profiles?.clubs?.club_name,
                        }))}
                      votes={voteCounts[role.id] ?? new Map()}
                    />
                  </div>
                ))}
              </div>
            ) : tab === "approval" ? (
              <div className="space-y-4">
                {roles.map((role) => (
                  <div key={role.id} className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5 space-y-4">
                    <div>
                      <p className="font-semibold text-[#17458f]">{role.title}</p>
                      {role.description && <p className="text-xs text-[#898a8d] mt-0.5">{role.description}</p>}
                    </div>
                    {role.candidates.length === 0 ? (
                      <p className="text-sm text-[#898a8d]">No candidates yet</p>
                    ) : (
                      <div className="space-y-2">
                        {role.candidates.map((c) => {
                          const isReviewing = pendingAction === `${c.id}-review`
                          return (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-[#d6d1ca]/60"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#54565a] truncate">
                                  {c.profiles ? formatDisplayName(c.profiles) : "Unknown"}
                                </p>
                                {c.profiles?.clubs?.club_name && (
                                  <p className="text-xs text-[#898a8d] truncate">{c.profiles.clubs.club_name}</p>
                                )}
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${CANDIDACY_STATUS_STYLES[c.status]}`}
                                >
                                  {c.status === "pending" && <Clock size={10} />}
                                  {c.status === "approved" && <CheckCircle2 size={10} />}
                                  {c.status === "denied" && <XCircle size={10} />}
                                  {c.status}
                                </span>
                                {c.status !== "approved" && (
                                  <button
                                    onClick={() => handleReviewCandidacy(c.id, "approved")}
                                    disabled={isReviewing}
                                    className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-[#009739]/30 text-[#009739] hover:bg-[#009739] hover:text-white disabled:opacity-50 transition-colors"
                                  >
                                    Approve
                                  </button>
                                )}
                                {c.status !== "denied" && (
                                  <button
                                    onClick={() => handleReviewCandidacy(c.id, "denied")}
                                    disabled={isReviewing}
                                    className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white disabled:opacity-50 transition-colors"
                                  >
                                    Deny
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {roles.map((role) => {
                  const myCandidacyForRole = role.candidates.find((c) => c.candidate_id === profile?.id)
                  const myCandidacy = myCandidacyForRole?.status === "denied" ? undefined : myCandidacyForRole
                  const approvedCandidates = role.candidates.filter((c) => c.status === "approved")
                  const myVoteCandidateId = myVotes[role.id]
                  const votedCandidate = role.candidates.find((c) => c.id === myVoteCandidateId)
                  const isRunning = pendingAction === `${role.id}-run`
                  const isVoting = pendingAction === `${role.id}-vote`

                  return (
                    <div key={role.id} className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#17458f]">{role.title}</p>
                          {role.description && <p className="text-xs text-[#898a8d] mt-0.5">{role.description}</p>}
                        </div>
                        {canDeleteRole && confirmDeleteRoleId === role.id ? (
                          <div className="flex-shrink-0 flex items-center gap-1.5">
                            <button
                              onClick={() => handleDeleteRole(role.id)}
                              disabled={pendingAction === `${role.id}-delete`}
                              className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#e02927] text-white hover:bg-[#e02927]/90 disabled:opacity-50 transition-colors"
                            >
                              {pendingAction === `${role.id}-delete` ? "Deleting…" : "Confirm"}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteRoleId(null)}
                              className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-[#d6d1ca] text-[#54565a] hover:bg-[#f7f6f4] transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : canDeleteRole ? (
                          <button
                            onClick={() => setConfirmDeleteRoleId(role.id)}
                            title="Delete role"
                            className="flex-shrink-0 text-[#898a8d] hover:text-[#e02927] transition-colors p-1"
                          >
                            <Trash2 size={15} />
                          </button>
                        ) : myCandidacy ? (
                          <span
                            className={`flex-shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border ${CANDIDACY_STATUS_STYLES[myCandidacy.status]}`}
                          >
                            {myCandidacy.status === "pending" && <><Clock size={13} /> Pending approval</>}
                            {myCandidacy.status === "approved" && <><CheckCircle2 size={13} /> You're running</>}
                            {myCandidacy.status === "denied" && <><XCircle size={13} /> Not approved to run</>}
                          </span>
                        ) : canRun && attendedAnyDay && !myCandidacyRole ? (
                          <button
                            onClick={() => handleRun(role.id)}
                            disabled={isRunning}
                            className="flex-shrink-0 text-xs font-semibold px-3.5 py-1.5 rounded-lg border border-[#17458f]/30 text-[#17458f] hover:bg-[#17458f]/5 disabled:opacity-50 transition-colors"
                          >
                            {isRunning ? "Submitting…" : "Run for this role"}
                          </button>
                        ) : canRun && attendedAnyDay && myCandidacyRole ? (
                          <span className="flex-shrink-0 text-xs text-[#898a8d]">
                            Already running for {myCandidacyRole.title}
                          </span>
                        ) : null}
                      </div>

                      {approvedCandidates.length === 0 ? (
                        <p className="text-sm text-[#898a8d]">No approved candidates yet</p>
                      ) : canVote ? (
                        votedCandidate ? (
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#009739]">
                            <CheckCircle2 size={14} /> You voted for {votedCandidate.profiles ? formatDisplayName(votedCandidate.profiles) : "Unknown"}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="space-y-1.5">
                              {approvedCandidates.map((c) => (
                                <label
                                  key={c.id}
                                  className="flex items-center gap-2 text-sm text-[#54565a] cursor-pointer"
                                >
                                  <input
                                    type="radio"
                                    name={`vote-${role.id}`}
                                    checked={selectedCandidate[role.id] === c.id}
                                    onChange={() => setSelectedCandidate((prev) => ({ ...prev, [role.id]: c.id }))}
                                  />
                                  {c.profiles ? formatDisplayName(c.profiles) : "Unknown"}
                                  {c.profiles?.clubs?.club_name && (
                                    <span className="text-xs text-[#898a8d]">· {c.profiles.clubs.club_name}</span>
                                  )}
                                </label>
                              ))}
                            </div>
                            <Button
                              onClick={() => handleVote(role.id)}
                              disabled={isVoting || !selectedCandidate[role.id]}
                              className="h-9"
                            >
                              {isVoting ? "Casting vote…" : "Cast Vote"}
                            </Button>
                          </div>
                        )
                      ) : (
                        <div className="space-y-1">
                          {approvedCandidates.map((c) => (
                            <p key={c.id} className="text-sm text-[#54565a]">
                              {c.profiles ? formatDisplayName(c.profiles) : "Unknown"}
                              {c.profiles?.clubs?.club_name && (
                                <span className="text-xs text-[#898a8d]"> · {c.profiles.clubs.club_name}</span>
                              )}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
