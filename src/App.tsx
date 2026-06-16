import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { Toaster } from "@/components/ui/toaster"
import { AuthProvider } from "@/context/AuthContext"
import { ProtectedRoute } from "@/components/ProtectedRoute"
import { SignUp } from "@/pages/SignUp"
import { Login } from "@/pages/Login"
import { AwaitingApproval } from "@/pages/AwaitingApproval"
import { ResetPassword } from "@/pages/ResetPassword"
import { DashboardRedirect } from "@/pages/dashboard/DashboardRedirect"
import { MemberDashboard } from "@/pages/dashboard/MemberDashboard"
import { BodDashboard } from "@/pages/dashboard/BodDashboard"
import { CoordinatorDashboard } from "@/pages/dashboard/CoordinatorDashboard"
import { AdvisorDashboard } from "@/pages/dashboard/AdvisorDashboard"
import { RotarianDashboard } from "@/pages/dashboard/RotarianDashboard"
import { EventFeed } from "@/pages/dashboard/events/EventFeed"
import { CreateEvent } from "@/pages/dashboard/events/CreateEvent"
import { EditEvent } from "@/pages/dashboard/events/EditEvent"
import { CoordinatorQueue } from "@/pages/dashboard/events/CoordinatorQueue"
import { PendingApprovals } from "@/pages/dashboard/rotarian/PendingApprovals"
import { BodApprovals } from "@/pages/dashboard/advisor/BodApprovals"
import { ClubDirectory } from "@/pages/dashboard/advisor/ClubDirectory"
import { PendingMembers } from "@/pages/dashboard/bod/PendingMembers"
import { BodClubMembers } from "@/pages/dashboard/bod/ClubMembers"
import { GlobalAnalytics } from "@/pages/dashboard/analytics/GlobalAnalytics"
import { MemberSearch } from "@/pages/dashboard/search/MemberSearch"

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/awaiting-approval" element={<AwaitingApproval />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardRedirect />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/member"
            element={
              <ProtectedRoute allowedRoles={["member"]}>
                <MemberDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <BodDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/coordinator"
            element={
              <ProtectedRoute allowedRoles={["coordinator"]}>
                <CoordinatorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/advisor"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <AdvisorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/rotarian"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <RotarianDashboard />
              </ProtectedRoute>
            }
          />

          {/* Events feed — available to all approved roles */}
          <Route
            path="/dashboard/member/events"
            element={
              <ProtectedRoute allowedRoles={["member"]}>
                <EventFeed />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/coordinator-queue/:eventId"
            element={
              <ProtectedRoute allowedRoles={["member", "bod"]}>
                <CoordinatorQueue />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/events"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <EventFeed />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/create-event"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <CreateEvent />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/edit-event/:eventId"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <EditEvent />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/coordinator/events"
            element={
              <ProtectedRoute allowedRoles={["coordinator"]}>
                <EventFeed />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/advisor/events"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <EventFeed />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/rotarian/events"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <EventFeed />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/rotarian/advisor-approvals"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <PendingApprovals />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/advisor/approvals"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <BodApprovals />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/advisor/club-members"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <ClubDirectory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/club-members"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <BodClubMembers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/pending-members"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <PendingMembers />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/coordinator/edit-event/:eventId"
            element={
              <ProtectedRoute allowedRoles={["coordinator", "member"]}>
                <EditEvent />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/advisor/analytics"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <GlobalAnalytics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/rotarian/analytics"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <GlobalAnalytics />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/advisor/search"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <MemberSearch />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/rotarian/search"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <MemberSearch />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
        <Toaster />
      </BrowserRouter>
    </AuthProvider>
  )
}
