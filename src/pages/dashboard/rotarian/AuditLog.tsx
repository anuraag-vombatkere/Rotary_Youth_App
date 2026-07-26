import { useState, useEffect } from "react"
import { Search, Users, CheckCircle2, XCircle, ChevronDown, Trash2, Check, X } from "lucide-react"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { supabase } from "@/lib/supabase"
import { formatDisplayName, getInitials, extractFunctionErrorMessage } from "@/lib/utils"
import { useAuth } from "@/context/AuthContext"
import type { Role, ClubType } from "@/types"

type UserRow = {
  id: string
  full_name: string
  prefix?: string | null
  email: string
  role: Role
  approved: boolean
  clubs: { club_name: string; club_type: ClubType } | null
}

function getMemberTypeLabel(role: Role, clubType?: ClubType | null): string {
  if (role === "member" || role === "bod") return clubType === "Rotaract" ? "Rotaractor" : "Interactor"
  if (role === "advisor") return "Teacher Advisor"
  if (role === "coordinator") return "Coordinator"
  if (role === "rotarian") return "Rotarian"
  return role
}

const ROLE_COLORS: Record<Role, string> = {
  member: "bg-[#0067c8]/10 text-[#0067c8]",
  bod: "bg-[#0067c8]/10 text-[#0067c8]",
  coordinator: "bg-[#009739]/10 text-[#009739]",
  advisor: "bg-[#17458f]/8 text-[#17458f]",
  rotarian: "bg-[#f7a81b]/10 text-[#17458f]",
}

export function AuditLog() {
  const { profile } = useAuth()
  const [allUsers, setAllUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState<Role | "all">("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "pending">("all")
  const [clubTypeFilter, setClubTypeFilter] = useState<ClubType | "all">("all")
  const [clubFilter, setClubFilter] = useState<string>("all")
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [roleChangingId, setRoleChangingId] = useState<string | null>(null)
  const [roleChangeError, setRoleChangeError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"users" | "roles">("users")
  const isSuperAdmin = !!profile?.is_super_admin

  const ROLE_OPTIONS: { value: Role; label: string }[] = [
    { value: "member", label: "Interactor/Rotaractor" },
    { value: "bod", label: "BOD" },
    { value: "coordinator", label: "Coordinator" },
    { value: "advisor", label: "Teacher Advisor" },
    { value: "rotarian", label: "Rotarian" },
  ]

  useEffect(() => {
    supabase
      .from("profiles")
      .select("id, full_name, prefix, email, role, approved, clubs!club_id(club_name, club_type)")
      .order("role")
      .then(({ data }) => {
        setAllUsers((data ?? []) as UserRow[])
        setLoading(false)
      })
  }, [])

  async function handleRoleChange(u: UserRow, newRole: Role) {
    if (newRole === u.role) return
    setRoleChangingId(u.id)
    setRoleChangeError(null)
    const { error } = await supabase.from("profiles").update({ role: newRole }).eq("id", u.id)
    if (error) {
      setRoleChangeError(error.message)
      setRoleChangingId(null)
      return
    }
    setAllUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, role: newRole } : x)))
    setRoleChangingId(null)
  }

  async function handleDelete(u: UserRow) {
    setDeletingId(u.id)
    setDeleteError(null)
    const { error } = await supabase.functions.invoke("admin-delete-account", {
      body: { profileId: u.id },
    })
    if (error) {
      setDeleteError(await extractFunctionErrorMessage(error))
      setDeletingId(null)
      return
    }
    setAllUsers((prev) => prev.filter((x) => x.id !== u.id))
    setConfirmingId(null)
    setDeletingId(null)
  }

  const clubsForType = Array.from(
    new Map(
      allUsers
        .filter((u) => clubTypeFilter === "all" || u.clubs?.club_type === clubTypeFilter)
        .filter((u) => u.clubs?.club_name)
        .map((u) => [u.clubs!.club_name, u.clubs!.club_name])
    ).values()
  ).sort()

  const filtered = allUsers.filter((u) => {
    const matchSearch =
      !search ||
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.clubs?.club_name ?? "").toLowerCase().includes(search.toLowerCase())
    const matchRole = roleFilter === "all" || u.role === roleFilter
    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "approved" && u.approved) ||
      (statusFilter === "pending" && !u.approved)
    const matchClubType = clubTypeFilter === "all" || u.clubs?.club_type === clubTypeFilter
    const matchClub = clubFilter === "all" || u.clubs?.club_name === clubFilter
    return matchSearch && matchRole && matchStatus && matchClubType && matchClub
  })

  const approvedCount = allUsers.filter((u) => u.approved).length
  const pendingCount = allUsers.filter((u) => !u.approved).length

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Audit Log</h1>
          <p className="text-sm text-[#898a8d] mt-1">
            All user accounts in the system — {allUsers.length} total
          </p>
        </div>

        {deleteError && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 text-[#e02927] text-sm rounded-lg px-4 py-3">
            {deleteError}
          </div>
        )}

        {roleChangeError && (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 text-[#e02927] text-sm rounded-lg px-4 py-3">
            {roleChangeError}
          </div>
        )}

        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-4 text-center">
            <p className="text-2xl font-bold text-[#17458f]">{allUsers.length}</p>
            <p className="text-xs text-[#898a8d] mt-1 font-medium uppercase tracking-wide">Total Users</p>
          </div>
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-4 text-center">
            <p className="text-2xl font-bold text-[#009739]">{approvedCount}</p>
            <p className="text-xs text-[#898a8d] mt-1 font-medium uppercase tracking-wide">Approved</p>
          </div>
          <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-4 text-center">
            <p className="text-2xl font-bold text-[#f7a81b]">{pendingCount}</p>
            <p className="text-xs text-[#898a8d] mt-1 font-medium uppercase tracking-wide">Pending</p>
          </div>
        </div>

        {isSuperAdmin && (
          <div className="flex gap-1 bg-[#17458f]/10 p-1 rounded-xl w-fit">
            {(
              [
                { id: "users", label: "Users" },
                { id: "roles", label: "Manage Roles" },
              ] as { id: "users" | "roles"; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                  activeTab === tab.id
                    ? "bg-white text-[#17458f] shadow-sm"
                    : "text-[#898a8d] hover:text-[#54565a]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white border border-[#d6d1ca] rounded-xl shadow-sm p-4 space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d] pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, email, or club…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 h-10 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] bg-white"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                {
                  value: roleFilter,
                  onChange: (v: string) => setRoleFilter(v as Role | "all"),
                  options: [
                    { value: "all", label: "All Roles" },
                    { value: "member", label: "Interactor" },
                    { value: "bod", label: "BOD" },
                    { value: "coordinator", label: "Coordinator" },
                    { value: "advisor", label: "Teacher Advisor" },
                    { value: "rotarian", label: "Rotarian" },
                  ],
                },
                {
                  value: statusFilter,
                  onChange: (v: string) => setStatusFilter(v as "all" | "approved" | "pending"),
                  options: [
                    { value: "all", label: "All Status" },
                    { value: "approved", label: "Approved" },
                    { value: "pending", label: "Pending" },
                  ],
                },
                {
                  value: clubTypeFilter,
                  onChange: (v: string) => { setClubTypeFilter(v as ClubType | "all"); setClubFilter("all") },
                  options: [
                    { value: "all", label: "All Club Types" },
                    { value: "Interact", label: "Interact" },
                    { value: "Rotaract", label: "Rotaract" },
                    { value: "Rotary", label: "Rotary" },
                  ],
                },
                {
                  value: clubFilter,
                  onChange: (v: string) => setClubFilter(v),
                  options: [
                    { value: "all", label: "All Clubs" },
                    ...clubsForType.map((name) => ({ value: name, label: name })),
                  ],
                },
              ] as { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }[]
            ).map((filter, i) => (
              <div key={i} className="relative">
                <select
                  value={filter.value}
                  onChange={(e) => filter.onChange(e.target.value)}
                  className={`w-full appearance-none h-9 pl-3 pr-8 text-sm rounded-lg border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors ${
                    filter.value !== "all"
                      ? "border-[#17458f] bg-[#17458f]/5 text-[#17458f] font-medium"
                      : "border-[#d0cfcd] bg-white text-[#898a8d]"
                  }`}
                >
                  {filter.options.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <ChevronDown size={13} className={`absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${filter.value !== "all" ? "text-[#17458f]" : "text-[#898a8d]"}`} />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-12 bg-[#17458f]/10 rounded-lg animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center mx-auto mb-3">
                <Users size={20} className="text-[#898a8d]" />
              </div>
              <p className="text-sm font-medium text-[#898a8d]">No users match your filters</p>
            </div>
          ) : activeTab === "roles" ? (
            <div className="divide-y divide-gray-50">
              {filtered.map((u) => (
                <div key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-[#17458f]/5 transition-colors">
                  <div className="w-8 h-8 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-[11px] flex-shrink-0">
                    {getInitials(u.full_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[#54565a] text-sm truncate">{formatDisplayName(u)}</p>
                    <p className="text-xs text-[#898a8d] truncate">{u.email} · {u.clubs?.club_name ?? "No club"}</p>
                  </div>
                  {u.id === profile?.id ? (
                    <span className="text-xs text-[#898a8d] flex-shrink-0">This is you</span>
                  ) : (
                    <div className="relative flex-shrink-0">
                      <select
                        value={u.role}
                        disabled={roleChangingId === u.id}
                        onChange={(e) => handleRoleChange(u, e.target.value as Role)}
                        className="appearance-none text-sm font-medium pl-3 pr-8 py-1.5 rounded-lg border border-[#d0cfcd] bg-white text-[#54565a] cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f]"
                      >
                        {ROLE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                      <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#898a8d]" />
                    </div>
                  )}
                </div>
              ))}
              <div className="px-5 py-3 text-xs text-[#898a8d]">
                Showing {filtered.length} of {allUsers.length} users
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-sm">
                <thead>
                  <tr className="bg-white border-b border-[#d6d1ca]">
                    <th className="text-left px-3 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Name</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide hidden md:table-cell">Email</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide hidden lg:table-cell">Club</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide w-28">Role</th>
                    <th className="text-center px-3 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide w-16">Status</th>
                    <th className="text-right px-3 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide w-20">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map((u) => (
                    <tr key={u.id} className="hover:bg-[#17458f]/5 transition-colors">
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-[10px] flex-shrink-0">
                            {getInitials(u.full_name)}
                          </div>
                          <span className="font-medium text-[#54565a] truncate">{formatDisplayName(u)}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-[#898a8d] hidden md:table-cell truncate">{u.email}</td>
                      <td className="px-3 py-3.5 text-[#898a8d] hidden lg:table-cell truncate">{u.clubs?.club_name ?? "—"}</td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded truncate ${ROLE_COLORS[u.role]}`}>
                            {getMemberTypeLabel(u.role, u.clubs?.club_type)}
                          </span>
                          {u.role === "bod" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#901f93]/10 text-[#901f93]">BOD</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        {u.approved ? (
                          <CheckCircle2 size={16} className="text-[#009739] mx-auto" />
                        ) : (
                          <XCircle size={16} className="text-[#f7a81b] mx-auto" />
                        )}
                      </td>
                      <td className="px-2 py-3.5 text-right">
                        {u.id === profile?.id ? (
                          <span className="text-xs text-[#898a8d]">—</span>
                        ) : confirmingId === u.id ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleDelete(u)}
                              disabled={deletingId === u.id}
                              title="Confirm delete"
                              className="p-1 rounded-lg bg-[#e02927] text-white hover:bg-[#c02220] disabled:opacity-60 transition-colors"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              onClick={() => setConfirmingId(null)}
                              disabled={deletingId === u.id}
                              title="Cancel"
                              className="p-1 rounded-lg border border-[#d0cfcd] text-[#898a8d] hover:bg-white disabled:opacity-60 transition-colors"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmingId(u.id)}
                            title="Delete account"
                            className="p-1.5 text-[#e02927] hover:bg-[#e02927]/10 rounded-lg transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-5 py-3 border-t border-[#d6d1ca] text-xs text-[#898a8d]">
                Showing {filtered.length} of {allUsers.length} users
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
