import { useState, useEffect } from "react"
import { Search, Users, CheckCircle2, XCircle, ChevronDown } from "lucide-react"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { supabase } from "@/lib/supabase"
import type { Role, ClubType } from "@/types"

type UserRow = {
  id: string
  full_name: string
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
  member: "bg-blue-50 text-blue-700",
  bod: "bg-blue-50 text-blue-700",
  coordinator: "bg-green-50 text-green-700",
  advisor: "bg-[#17458f]/8 text-[#17458f]",
  rotarian: "bg-[#f7a81b]/10 text-[#17458f]",
}

export function AuditLog() {
  const [allUsers, setAllUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState<Role | "all">("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "pending">("all")
  const [clubTypeFilter, setClubTypeFilter] = useState<ClubType | "all">("all")
  const [clubFilter, setClubFilter] = useState<string>("all")

  useEffect(() => {
    supabase
      .from("profiles")
      .select("id, full_name, email, role, approved, clubs!club_id(club_name, club_type)")
      .order("role")
      .then(({ data }) => {
        setAllUsers((data ?? []) as UserRow[])
        setLoading(false)
      })
  }, [])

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
          <p className="text-sm text-gray-500 mt-1">
            All user accounts in the system — {allUsers.length} total
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-center">
            <p className="text-2xl font-bold text-[#17458f]">{allUsers.length}</p>
            <p className="text-xs text-gray-500 mt-1 font-medium uppercase tracking-wide">Total Users</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-center">
            <p className="text-2xl font-bold text-green-600">{approvedCount}</p>
            <p className="text-xs text-gray-500 mt-1 font-medium uppercase tracking-wide">Approved</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-center">
            <p className="text-2xl font-bold text-amber-500">{pendingCount}</p>
            <p className="text-xs text-gray-500 mt-1 font-medium uppercase tracking-wide">Pending</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-gray-100 rounded-xl shadow-sm p-4 space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, email, or club…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 h-10 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] bg-gray-50"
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
                      : "border-gray-200 bg-white text-gray-600"
                  }`}
                >
                  {filter.options.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <ChevronDown size={13} className={`absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${filter.value !== "all" ? "text-[#17458f]" : "text-gray-400"}`} />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
                <Users size={20} className="text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-600">No users match your filters</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden md:table-cell">Email</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide hidden lg:table-cell">Club</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Role</th>
                    <th className="text-center px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-[10px] flex-shrink-0">
                            {u.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                          </div>
                          <span className="font-medium text-gray-800">{u.full_name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-gray-500 hidden md:table-cell">{u.email}</td>
                      <td className="px-5 py-3.5 text-gray-500 hidden lg:table-cell">{u.clubs?.club_name ?? "—"}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded ${ROLE_COLORS[u.role]}`}>
                            {getMemberTypeLabel(u.role, u.clubs?.club_type)}
                          </span>
                          {u.role === "bod" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">BOD</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        {u.approved ? (
                          <CheckCircle2 size={16} className="text-green-500 mx-auto" />
                        ) : (
                          <XCircle size={16} className="text-amber-400 mx-auto" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-5 py-3 border-t border-gray-100 text-xs text-gray-400">
                Showing {filtered.length} of {allUsers.length} users
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
