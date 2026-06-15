import { Navigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import type { Role } from "@/types"

const ROLE_PATHS: Record<Role, string> = {
  member: "/dashboard/member",
  bod: "/dashboard/bod",
  coordinator: "/dashboard/coordinator",
  advisor: "/dashboard/advisor",
  rotarian: "/dashboard/rotarian",
}

export function DashboardRedirect() {
  const { profile, loading } = useAuth()

  if (loading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-10 h-10 rounded-full border-4 border-[#17458f] border-t-transparent animate-spin" />
      </div>
    )
  }

  return <Navigate to={ROLE_PATHS[profile.role]} replace />
}
