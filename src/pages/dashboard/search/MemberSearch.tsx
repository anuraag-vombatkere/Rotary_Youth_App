import { useState, useEffect, useCallback } from "react"
import {
  Search, User, Calendar, Clock, ChevronRight, BarChart2, X, Building2, Crown,
} from "lucide-react"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { supabase, isSupabaseConfigured } from "@/lib/supabase"
import { formatDisplayName, getInitials } from "@/lib/utils"
import { useAuth } from "@/context/AuthContext"
import type { RegistrationStatus } from "@/types"

type MemberRow = {
  id: string
  full_name: string
  prefix?: string | null
  email: string
  role: string
  approved: boolean
  clubs: { club_name: string; club_type: string } | null
}

type RegistrationDetail = {
  id: string
  status: RegistrationStatus
  hours_clocked: number | null
  checkin_time: string | null
  checkout_time: string | null
  events: {
    id: string
    title: string
    event_date: string
    hours_allocated: number
    clubs: { club_name: string } | null
  } | null
}

function getRoleLabel(role: string, clubType?: string): string {
  if (role === "member" || role === "bod") return clubType === "Rotaract" ? "Rotaractor" : "Interactor"
  if (role === "advisor") return "Teacher Advisor"
  if (role === "rotarian") return "Rotarian"
  if (role === "coordinator") return "Project Coordinator"
  return role
}

const ROLE_BADGE: Record<string, string> = {
  member: "bg-[#0067c8]/10 text-[#0067c8]",
  bod: "bg-[#0067c8]/10 text-[#0067c8]",
  coordinator: "bg-[#009739]/10 text-[#009739]",
  advisor: "bg-[#17458f]/8 text-[#17458f]",
  rotarian: "bg-[#f7a81b]/10 text-[#17458f]",
}

const STATUS_STYLES: Record<RegistrationStatus, string> = {
  pending: "bg-[#f7a81b]/10 text-[#f7a81b] border-[#f7a81b]/30",
  approved: "bg-[#009739]/10 text-[#009739] border-[#009739]/30",
  denied: "bg-[#e02927]/10 text-[#e02927] border-[#e02927]/30",
  attended: "bg-[#0067c8]/10 text-[#17458f] border-[#0067c8]/30",
  absent: "bg-white text-[#898a8d] border-[#d0cfcd]",
  cancellation_requested: "bg-[#ff7600]/10 text-[#ff7600] border-[#ff7600]/30",
}

const STATUS_LABELS: Record<RegistrationStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  denied: "Denied",
  attended: "Attended ✓",
  absent: "Absent",
  cancellation_requested: "Cancellation requested",
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "numeric", month: "short", year: "numeric",
  })
}

function MemberDetail({
  member,
  onClose,
  canPromote,
  onPromote,
}: {
  member: MemberRow
  onClose: () => void
  canPromote: boolean
  onPromote: (member: MemberRow) => void
}) {
  const [registrations, setRegistrations] = useState<RegistrationDetail[]>([])
  const [loading, setLoading] = useState(true)
  const [promoting, setPromoting] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    setLoading(true)
    supabase
      .from("registrations")
      .select(
        "id, status, hours_clocked, checkin_time, checkout_time, events!event_id(id, title, event_date, hours_allocated, clubs!host_club_id(club_name))"
      )
      .eq("volunteer_id", member.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setRegistrations((data ?? []) as RegistrationDetail[])
        setLoading(false)
      })
  }, [member.id])

  const attended = registrations.filter((r) => r.status === "attended")
  const totalHours = attended.reduce((sum, r) => sum + (r.hours_clocked ?? 0), 0)
  const attendanceRate =
    registrations.length > 0
      ? Math.round(
          (registrations.filter((r) => r.status === "attended" || r.status === "absent").length > 0
            ? (attended.length /
                registrations.filter(
                  (r) => r.status === "attended" || r.status === "absent"
                ).length) *
              100
            : 0)
        )
      : 0

  return (
    <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden flex flex-col">
      {/* Header */}
      <div className="bg-[#17458f] p-5 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-white/50 hover:text-white transition-colors"
        >
          <X size={18} />
        </button>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[#f7a81b] flex items-center justify-center text-[#17458f] font-bold text-lg flex-shrink-0">
            {getInitials(member.full_name)}
          </div>
          <div className="min-w-0">
            <p className="text-white font-bold text-base truncate">{formatDisplayName(member)}</p>
            <p className="text-white/60 text-xs truncate">{member.email}</p>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <span className="text-[10px] bg-white/15 text-white px-2 py-0.5 rounded-full font-medium">
                {getRoleLabel(member.role, member.clubs?.club_type)}
              </span>
              {member.role === "bod" && (
                <span className="text-[10px] bg-[#901f93]/20 text-[#c6bcd0] px-2 py-0.5 rounded-full font-medium">BOD</span>
              )}
              {member.clubs?.club_name && (
                <span className="text-[10px] text-white/50 truncate">{member.clubs.club_name}</span>
              )}
            </div>
          </div>
        </div>
        {canPromote && member.role === "member" && (
          <button
            onClick={async () => {
              setPromoting(true)
              await onPromote(member)
              setPromoting(false)
            }}
            disabled={promoting}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#f7a81b] text-[#17458f] hover:bg-[#f7a81b]/90 disabled:opacity-60 transition-colors"
          >
            <Crown size={12} />
            {promoting ? "Promoting…" : "Promote to BOD"}
          </button>
        )}
      </div>

      {/* Summary stats */}
      {!loading && (
        <div className="grid grid-cols-3 divide-x divide-gray-100 border-b border-[#d6d1ca]">
          <div className="p-4 text-center">
            <p className="text-xl font-bold text-[#17458f]">{registrations.length}</p>
            <p className="text-[10px] text-[#898a8d] uppercase tracking-wide mt-0.5 font-medium">Events</p>
          </div>
          <div className="p-4 text-center">
            <p className="text-xl font-bold text-[#17458f]">
              {totalHours % 1 === 0 ? totalHours : totalHours.toFixed(1)}
            </p>
            <p className="text-[10px] text-[#898a8d] uppercase tracking-wide mt-0.5 font-medium">Hours</p>
          </div>
          <div className="p-4 text-center">
            <p className="text-xl font-bold text-[#17458f]">{attendanceRate}%</p>
            <p className="text-[10px] text-[#898a8d] uppercase tracking-wide mt-0.5 font-medium">Attendance</p>
          </div>
        </div>
      )}

      {/* Registration history */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 py-3 border-b border-[#d6d1ca]/50">
          <p className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Participation History</p>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-lg flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 bg-white rounded w-2/3" />
                  <div className="h-3 bg-white rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : registrations.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center mx-auto mb-3">
              <Calendar size={18} className="text-[#898a8d]" />
            </div>
            <p className="text-sm text-[#898a8d]">No event history yet</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {registrations.map((reg) => (
              <div key={reg.id} className="px-4 py-3 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center flex-shrink-0">
                  <Calendar size={14} className="text-[#898a8d]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#54565a] truncate">
                    {reg.events?.title ?? "Unknown event"}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    {reg.events?.event_date && (
                      <span className="text-xs text-[#898a8d]">{formatDate(reg.events.event_date)}</span>
                    )}
                    {reg.events?.clubs?.club_name && (
                      <>
                        <span className="text-[#b1b1b1] text-xs">·</span>
                        <span className="text-xs text-[#898a8d]">{reg.events.clubs.club_name}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {reg.status === "attended" && reg.hours_clocked != null && (
                    <span className="text-xs font-semibold text-[#17458f]">
                      {reg.hours_clocked % 1 === 0 ? reg.hours_clocked : reg.hours_clocked.toFixed(1)}h
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[reg.status]}`}
                  >
                    {STATUS_LABELS[reg.status]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function MemberSearch() {
  const { profile } = useAuth()
  const isSuperAdmin = !!profile?.is_super_admin
  const [query, setQuery] = useState("")
  const [members, setMembers] = useState<MemberRow[]>([])
  const [loadingMembers, setLoadingMembers] = useState(true)
  const [selected, setSelected] = useState<MemberRow | null>(null)
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [clubTypeFilter, setClubTypeFilter] = useState<string>("all")
  const [clubFilter, setClubFilter] = useState<string>("all")

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase
      .from("profiles")
      .select("id, full_name, prefix, email, role, approved, clubs!club_id(club_name, club_type)")
      .eq("approved", true)
      .order("full_name")
      .then(({ data }) => {
        setMembers((data ?? []) as MemberRow[])
        setLoadingMembers(false)
      })
  }, [])

  const clubsForType = Array.from(
    new Map(
      members
        .filter((m) => clubTypeFilter === "all" || m.clubs?.club_type === clubTypeFilter)
        .filter((m) => m.clubs?.club_name)
        .map((m) => [m.clubs!.club_name, m.clubs!.club_name])
    ).values()
  ).sort()

  const filtered = members.filter((m) => {
    const term = query.toLowerCase().trim()
    const matchSearch =
      !term ||
      m.full_name.toLowerCase().includes(term) ||
      m.email.toLowerCase().includes(term) ||
      (m.clubs?.club_name ?? "").toLowerCase().includes(term)
    const matchRole = roleFilter === "all" || m.role === roleFilter
    const matchClubType = clubTypeFilter === "all" || m.clubs?.club_type === clubTypeFilter
    const matchClub = clubFilter === "all" || m.clubs?.club_name === clubFilter
    return matchSearch && matchRole && matchClubType && matchClub
  })

  const handleSelect = useCallback((m: MemberRow) => {
    setSelected((prev) => (prev?.id === m.id ? null : m))
  }, [])

  const handlePromote = useCallback(async (m: MemberRow) => {
    const { error } = await supabase.from("profiles").update({ role: "bod" }).eq("id", m.id)
    if (error) return
    setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, role: "bod" } : x)))
    setSelected((prev) => (prev && prev.id === m.id ? { ...prev, role: "bod" } : prev))
  }, [])

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
        {/* Hero */}
        <div className="bg-[#17458f] rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/5" />
          <div className="absolute bottom-0 right-16 w-20 h-20 rounded-full bg-[#f7a81b]/10" />
          <div className="relative">
            <p className="text-white/60 text-sm">Member Search</p>
            <h1 className="text-2xl font-bold mt-0.5">Find a Member</h1>
            <p className="text-white/50 text-sm mt-1">
              Search across all clubs — view participation history and hours
            </p>
          </div>
        </div>

        <div className={`grid gap-5 ${selected ? "lg:grid-cols-[1fr_420px]" : "grid-cols-1"}`}>
          {/* Left: search + list */}
          <div className="space-y-4">
            {/* Search + filters */}
            <div className="bg-white border border-[#d6d1ca] rounded-xl shadow-sm p-3 space-y-2">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d] pointer-events-none" />
                <Input
                  placeholder="Search by name, email, or club…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-9 h-10 text-sm bg-white border-[#d0cfcd]"
                  autoFocus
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v)}>
                  <SelectTrigger className="h-10 sm:h-8 text-sm sm:text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="member">Interactor / Rotaractor</SelectItem>
                    <SelectItem value="bod">BOD</SelectItem>
                    <SelectItem value="coordinator">Coordinator</SelectItem>
                    <SelectItem value="advisor">Teacher Advisor</SelectItem>
                    <SelectItem value="rotarian">Rotarian</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={clubTypeFilter} onValueChange={(v) => { setClubTypeFilter(v); setClubFilter("all") }}>
                  <SelectTrigger className="h-10 sm:h-8 text-sm sm:text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="Interact">Interact</SelectItem>
                    <SelectItem value="Rotaract">Rotaract</SelectItem>
                    <SelectItem value="Rotary">Rotary</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={clubFilter} onValueChange={(v) => setClubFilter(v)}>
                  <SelectTrigger className="h-10 sm:h-8 text-sm sm:text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Clubs</SelectItem>
                    {clubsForType.map((name) => (
                      <SelectItem key={name} value={name}>{name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Results */}
            <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-[#d6d1ca]/50 flex items-center justify-between">
                <p className="text-xs font-semibold text-[#898a8d] uppercase tracking-wide">
                  {loadingMembers ? "Loading…" : `${filtered.length} member${filtered.length !== 1 ? "s" : ""}`}
                </p>
                {!loadingMembers && (
                  <div className="flex items-center gap-1.5 text-xs text-[#898a8d]">
                    <BarChart2 size={12} />
                    <span>{members.length} total approved</span>
                  </div>
                )}
              </div>

              {loadingMembers ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="animate-pulse flex items-center gap-3 p-2">
                      <div className="w-9 h-9 bg-white rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 bg-white rounded w-1/2" />
                        <div className="h-3 bg-white rounded w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-10 text-center">
                  <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center mx-auto mb-3">
                    <User size={18} className="text-[#898a8d]" />
                  </div>
                  <p className="text-sm text-[#898a8d]">No members match "{query}"</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50 max-h-[calc(100vh-320px)] overflow-y-auto">
                  {filtered.map((m) => {
                    const isSelected = selected?.id === m.id
                    return (
                      <button
                        key={m.id}
                        onClick={() => handleSelect(m)}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                          isSelected
                            ? "bg-[#17458f]/5 border-l-2 border-[#17458f]"
                            : "hover:bg-[#17458f]/5 border-l-2 border-transparent"
                        }`}
                      >
                        <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-xs flex-shrink-0">
                          {getInitials(m.full_name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#54565a] truncate">{formatDisplayName(m)}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Building2 size={10} className="text-[#898a8d] flex-shrink-0" />
                            <span className="text-xs text-[#898a8d] truncate">
                              {m.clubs?.club_name ?? "No club"}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${ROLE_BADGE[m.role] ?? "bg-white text-[#898a8d]"}`}
                          >
                            {getRoleLabel(m.role, m.clubs?.club_type)}
                          </span>
                          {m.role === "bod" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#901f93]/10 text-[#901f93]">BOD</span>
                          )}
                          <ChevronRight
                            size={14}
                            className={`transition-colors ${isSelected ? "text-[#17458f]" : "text-[#b1b1b1]"}`}
                          />
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: member detail — modal on mobile, sticky panel on desktop */}
          {selected && (
            <>
              {/* Mobile overlay */}
              <div
                className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                onClick={() => setSelected(null)}
              />
              <div className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-2xl lg:hidden">
                <MemberDetail
                  member={selected}
                  onClose={() => setSelected(null)}
                  canPromote={isSuperAdmin}
                  onPromote={handlePromote}
                />
              </div>
              {/* Desktop sticky panel */}
              <div className="hidden lg:block lg:sticky lg:top-6 lg:self-start">
                <MemberDetail
                  member={selected}
                  onClose={() => setSelected(null)}
                  canPromote={isSuperAdmin}
                  onPromote={handlePromote}
                />
              </div>
            </>
          )}
        </div>

        {/* Empty state when nothing selected */}
        {!selected && !loadingMembers && filtered.length > 0 && (
          <div className="text-center py-4">
            <p className="text-xs text-[#898a8d]">Select a member to view their participation history</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
