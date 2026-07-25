import { useEffect } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import type { Role } from "@/types"

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-full border-4 border-[#17458f] border-t-transparent animate-spin" />
        <p className="text-sm text-[#898a8d]">Loading…</p>
      </div>
    </div>
  )
}

interface ProtectedRouteProps {
  children: React.ReactNode
  allowedRoles?: Role[]
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { session, profile, loading, signOut } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && session && !profile) {
      signOut().then(() => navigate("/login?error=deleted", { replace: true }))
    }
  }, [loading, session, profile, signOut, navigate])

  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) return <LoadingScreen />
  if (!profile.approved) return <Navigate to="/awaiting-approval" replace />
  if (allowedRoles && !allowedRoles.includes(profile.role) && !profile.is_super_admin) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
