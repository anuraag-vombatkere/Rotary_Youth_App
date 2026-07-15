import { ReactNode, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  LayoutDashboard, Calendar, Clock, BarChart2, Search,
  UserCheck, FileText, Shield, User, Plus, LogOut,
  ClipboardList, TrendingUp, Menu, X, Sparkles, Star,
  GraduationCap, Users,
} from "lucide-react"
import { cn, getInitials, stripPronounTag } from "@/lib/utils"
import { useAuth } from "@/context/AuthContext"
import type { Role } from "@/types"

interface NavItemDef {
  label: string
  icon: React.ElementType
  path: string
  comingSoon?: boolean
}

export function getMemberLabel(role: Role, clubType?: string | null): string {
  if (role === "member" || role === "bod") return clubType === "Rotaract" ? "Rotaractor" : "Interactor"
  if (role === "advisor") return "Teacher Advisor"
  if (role === "coordinator") return "Coordinator"
  return "Rotarian"
}

const ROLE_BADGE: Record<Role, string> = {
  member: "bg-[#f7a81b]/20 text-[#f7a81b]",
  bod: "bg-[#901f93]/20 text-[#c6bcd0]",
  coordinator: "bg-[#009739]/20 text-white",
  advisor: "bg-white/15 text-white/80",
  rotarian: "bg-[#f7a81b]/20 text-[#f7a81b]",
}

const ROLE_NAV: Record<Role, NavItemDef[]> = {
  member: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard/member" },
    { label: "Calendar", icon: Calendar, path: "/dashboard/member/calendar" },
    { label: "Events", icon: Calendar, path: "/dashboard/member/events" },
    { label: "Project Showcase", icon: Sparkles, path: "/dashboard/member/showcase" },
    { label: "ILTS", icon: GraduationCap, path: "/dashboard/ilts" },
    { label: "My Hours", icon: Clock, path: "/dashboard/member/hours" },
    { label: "Profile", icon: User, path: "/dashboard/member/profile" },
  ],
  bod: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard/bod" },
    { label: "Calendar", icon: Calendar, path: "/dashboard/bod/calendar" },
    { label: "Events", icon: Calendar, path: "/dashboard/bod/events" },
    { label: "Create Event", icon: Plus, path: "/dashboard/bod/create-event" },
    { label: "Project Showcase", icon: Sparkles, path: "/dashboard/bod/showcase" },
    { label: "Club Members", icon: UserCheck, path: "/dashboard/bod/club-members" },
    { label: "ILTS", icon: GraduationCap, path: "/dashboard/ilts" },
    { label: "My Hours", icon: Clock, path: "/dashboard/bod/hours" },
    { label: "Club Stats", icon: BarChart2, path: "/dashboard/bod/stats" },
    { label: "Profile", icon: User, path: "/dashboard/bod/profile" },
  ],
  coordinator: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard/coordinator" },
    { label: "Calendar", icon: Calendar, path: "/dashboard/coordinator/calendar" },
    { label: "My Events", icon: Calendar, path: "/dashboard/coordinator/events" },
    { label: "Project Showcase", icon: Sparkles, path: "/dashboard/coordinator/showcase" },
    { label: "Volunteer Queue", icon: ClipboardList, path: "/dashboard/coordinator/queue" },
    { label: "Hour Tracking", icon: TrendingUp, path: "/dashboard/coordinator/hours" },
    { label: "ILTS", icon: GraduationCap, path: "/dashboard/ilts" },
    { label: "Profile", icon: User, path: "/dashboard/coordinator/profile" },
  ],
  advisor: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard/advisor" },
    { label: "Calendar", icon: Calendar, path: "/dashboard/advisor/calendar" },
    { label: "All Events", icon: Calendar, path: "/dashboard/advisor/events" },
    { label: "Project Showcase", icon: Sparkles, path: "/dashboard/advisor/showcase" },
    { label: "Club Members", icon: UserCheck, path: "/dashboard/advisor/club-members" },
    { label: "Club Stats", icon: BarChart2, path: "/dashboard/advisor/stats" },
    { label: "Analytics", icon: BarChart2, path: "/dashboard/advisor/analytics" },
    { label: "Member Search", icon: Search, path: "/dashboard/advisor/search" },
    { label: "ILTS", icon: GraduationCap, path: "/dashboard/ilts" },
    { label: "Profile", icon: User, path: "/dashboard/advisor/profile" },
  ],
  rotarian: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard/rotarian" },
    { label: "Calendar", icon: Calendar, path: "/dashboard/rotarian/calendar" },
    { label: "All Events", icon: Calendar, path: "/dashboard/rotarian/events" },
    { label: "Project Showcase", icon: Sparkles, path: "/dashboard/rotarian/showcase" },
    { label: "Analytics", icon: BarChart2, path: "/dashboard/rotarian/analytics" },
    { label: "Member Search", icon: Search, path: "/dashboard/rotarian/search" },
    { label: "Approvals", icon: Shield, path: "/dashboard/rotarian/advisor-approvals" },
    { label: "My Rotary Club", icon: Star, path: "/dashboard/rotarian/club-members" },
    { label: "ILTS", icon: GraduationCap, path: "/dashboard/ilts" },
    { label: "Audit Log", icon: FileText, path: "/dashboard/rotarian/audit" },
    { label: "Profile", icon: User, path: "/dashboard/rotarian/profile" },
  ],
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
}: {
  label: string
  value: string | number
  sublabel?: string
  icon: React.ElementType
}) {
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-[#d6d1ca]">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-[#898a8d] uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-[#17458f] mt-1">{value}</p>
          {sublabel && <p className="text-xs text-[#898a8d] mt-0.5">{sublabel}</p>}
        </div>
        <div className="w-10 h-10 rounded-lg bg-[#17458f]/10 flex items-center justify-center flex-shrink-0">
          <Icon size={20} className="text-[#17458f]" />
        </div>
      </div>
    </div>
  )
}

function NavItems({
  navItems,
  location,
  onNavClick,
}: {
  navItems: NavItemDef[]
  location: { pathname: string }
  onNavClick?: () => void
}) {
  return (
    <>
      {navItems.map((item) => {
        const isActive = location.pathname === item.path

        if (item.comingSoon) {
          return (
            <div
              key={item.label}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/30 cursor-not-allowed select-none"
            >
              <item.icon size={16} />
              <span className="text-sm flex-1">{item.label}</span>
              <span className="text-[9px] bg-white/10 px-1.5 py-0.5 rounded font-medium">Soon</span>
            </div>
          )
        }

        return (
          <Link
            key={item.label}
            to={item.path}
            onClick={onNavClick}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors",
              isActive
                ? "bg-white text-[#17458f] font-semibold"
                : "text-white/75 hover:bg-white/10 hover:text-white"
            )}
          >
            <item.icon size={16} />
            <span className="text-sm">{item.label}</span>
          </Link>
        )
      })}
    </>
  )
}

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const role = profile?.role ?? "member"
  const navItems =
    role === "rotarian" && profile?.is_youth_services_director
      ? [...ROLE_NAV.rotarian, { label: "Manage ICC", icon: Users, path: "/dashboard/rotarian/icc-members" }]
      : ROLE_NAV[role]

  async function handleSignOut() {
    await signOut()
    navigate("/login")
  }

  const initials = getInitials(profile?.full_name ?? "?")

  return (
    <div className="flex h-screen overflow-hidden bg-white">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-60 bg-[#17458f] flex-col flex-shrink-0">
        {/* Logo */}
        <div className="px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <img src="/rotary-logo.png" alt="Rotary" className="w-9 h-9 object-contain flex-shrink-0" />
            <div>
              <div className="text-white font-bold text-sm leading-tight">Rotary Youth App</div>
              <div className="text-[#f7a81b] text-[10px] font-semibold uppercase tracking-widest">ICC Singapore</div>
            </div>
          </div>
          <div className="mt-4 h-px bg-white/10" />
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          <NavItems navItems={navItems} location={location} />
        </nav>

        {/* User footer */}
        <div className="px-3 pb-5">
          <div className="h-px bg-white/10 mb-3" />
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-8 h-8 rounded-full bg-[#f7a81b] flex items-center justify-center text-[#17458f] font-bold text-xs flex-shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-white text-sm font-medium truncate">{stripPronounTag(profile?.full_name ?? "")}</div>
              <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                <span className={cn("text-[10px] font-semibold px-2 py-0.5 rounded-full border border-white/10", ROLE_BADGE[role])}>
                  {getMemberLabel(role, profile?.club_type)}
                </span>
                {role === "bod" && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#901f93]/20 text-[#c6bcd0]">BOD</span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="mt-2 w-full flex items-center gap-2 px-3 py-2 rounded-lg text-white/50 hover:bg-white/10 hover:text-white transition-colors text-sm"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile nav drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 bg-[#17458f] flex flex-col lg:hidden transition-transform duration-300",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Drawer header */}
        <div className="px-5 pt-5 pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src="/rotary-logo.png" alt="Rotary" className="w-9 h-9 object-contain flex-shrink-0" />
              <div>
                <div className="text-white font-bold text-sm leading-tight">Rotary Youth App</div>
                <div className="text-[#f7a81b] text-[10px] font-semibold uppercase tracking-widest">ICC Singapore</div>
              </div>
            </div>
            <button
              onClick={() => setMobileNavOpen(false)}
              className="text-white/60 hover:text-white p-1"
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </div>
          <div className="mt-4 h-px bg-white/10" />
        </div>

        {/* Drawer nav */}
        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          <NavItems navItems={navItems} location={location} onNavClick={() => setMobileNavOpen(false)} />
        </nav>

        {/* Drawer user footer */}
        <div className="px-3 pb-6">
          <div className="h-px bg-white/10 mb-3" />
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-9 h-9 rounded-full bg-[#f7a81b] flex items-center justify-center text-[#17458f] font-bold text-xs flex-shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-white text-sm font-medium truncate">{stripPronounTag(profile?.full_name ?? "")}</div>
              <span className={cn("text-[10px] font-semibold px-2 py-0.5 rounded-full border border-white/10", ROLE_BADGE[role])}>
                {getMemberLabel(role, profile?.club_type)}
              </span>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="mt-2 w-full flex items-center gap-2 px-3 py-3 rounded-lg text-white/50 hover:bg-white/10 hover:text-white transition-colors text-sm"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile top bar */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#17458f]">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="text-white/80 hover:text-white p-1 -ml-1 mr-1"
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
            <img src="/rotary-logo.png" alt="Rotary" className="w-7 h-7 object-contain" />
            <span className="text-white font-bold text-sm">Rotary Youth App</span>
          </div>
          <div className="w-8 h-8 rounded-full bg-[#f7a81b] flex items-center justify-center text-[#17458f] font-bold text-xs">
            {initials}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}
