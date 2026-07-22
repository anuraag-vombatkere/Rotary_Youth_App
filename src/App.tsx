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
import { RotarianClubMembers } from "@/pages/dashboard/rotarian/ClubMembers"
import { IltsOrganisers } from "@/pages/dashboard/rotarian/IltsOrganisers"
import { Ilts } from "@/pages/dashboard/ilts/Ilts"
import { CreateIlts } from "@/pages/dashboard/ilts/CreateIlts"
import { IltsAttendance } from "@/pages/dashboard/ilts/IltsAttendance"
import { IltsElection } from "@/pages/dashboard/ilts/IltsElection"
import { BodApprovals } from "@/pages/dashboard/advisor/BodApprovals"
import { ClubDirectory } from "@/pages/dashboard/advisor/ClubDirectory"
import { BodClubMembers } from "@/pages/dashboard/bod/ClubMembers"
import { GlobalAnalytics } from "@/pages/dashboard/analytics/GlobalAnalytics"
import { MemberSearch } from "@/pages/dashboard/search/MemberSearch"
import { MemberProfile } from "@/pages/dashboard/profile/MemberProfile"
import { BodProfile } from "@/pages/dashboard/profile/BodProfile"
import { CoordinatorProfile } from "@/pages/dashboard/profile/CoordinatorProfile"
import { AdvisorProfile } from "@/pages/dashboard/profile/AdvisorProfile"
import { RotarianProfile } from "@/pages/dashboard/profile/RotarianProfile"
import { MyHours } from "@/pages/dashboard/member/MyHours"
import { ClubStats } from "@/pages/dashboard/bod/ClubStats"
import { VolunteerQueue } from "@/pages/dashboard/coordinator/VolunteerQueue"
import { HourTracking } from "@/pages/dashboard/coordinator/HourTracking"
import { AuditLog } from "@/pages/dashboard/rotarian/AuditLog"
import { ProjectShowcase } from "@/pages/dashboard/showcase/ProjectShowcase"
import { ProjectDetail } from "@/pages/dashboard/showcase/ProjectDetail"
import { CreateShowcaseProject } from "@/pages/dashboard/showcase/CreateShowcaseProject"
import { EditShowcaseProject } from "@/pages/dashboard/showcase/EditShowcaseProject"
import { CalendarPage } from "@/pages/dashboard/CalendarPage"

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
            path="/dashboard/member/calendar"
            element={
              <ProtectedRoute allowedRoles={["member"]}>
                <CalendarPage />
              </ProtectedRoute>
            }
          />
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
              <ProtectedRoute>
                <CoordinatorQueue />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/calendar"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <CalendarPage />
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
            path="/dashboard/coordinator/calendar"
            element={
              <ProtectedRoute allowedRoles={["coordinator"]}>
                <CalendarPage />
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
            path="/dashboard/advisor/calendar"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <CalendarPage />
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
            path="/dashboard/rotarian/calendar"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <CalendarPage />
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
            path="/dashboard/rotarian/club-members"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <RotarianClubMembers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/rotarian/ilts-organisers"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <IltsOrganisers />
              </ProtectedRoute>
            }
          />

          {/* ILTS — shared across all roles, gating happens in-component */}
          <Route
            path="/dashboard/ilts"
            element={
              <ProtectedRoute>
                <Ilts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/ilts/create"
            element={
              <ProtectedRoute>
                <CreateIlts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/ilts/:eventId"
            element={
              <ProtectedRoute>
                <IltsAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/ilts/:eventId/election"
            element={
              <ProtectedRoute>
                <IltsElection />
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
            path="/dashboard/coordinator/edit-event/:eventId"
            element={
              <ProtectedRoute>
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

          {/* Profile pages */}
          <Route
            path="/dashboard/member/profile"
            element={
              <ProtectedRoute allowedRoles={["member"]}>
                <MemberProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/profile"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <BodProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/coordinator/profile"
            element={
              <ProtectedRoute allowedRoles={["coordinator"]}>
                <CoordinatorProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/advisor/profile"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <AdvisorProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/rotarian/profile"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <RotarianProfile />
              </ProtectedRoute>
            }
          />

          {/* Hours pages */}
          <Route
            path="/dashboard/member/hours"
            element={
              <ProtectedRoute allowedRoles={["member"]}>
                <MyHours />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/hours"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <MyHours />
              </ProtectedRoute>
            }
          />

          {/* Club stats */}
          <Route
            path="/dashboard/bod/stats"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <ClubStats />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/advisor/stats"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <ClubStats />
              </ProtectedRoute>
            }
          />

          {/* Coordinator pages */}
          <Route
            path="/dashboard/coordinator/queue"
            element={
              <ProtectedRoute allowedRoles={["coordinator"]}>
                <VolunteerQueue />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/coordinator/hours"
            element={
              <ProtectedRoute allowedRoles={["coordinator"]}>
                <HourTracking />
              </ProtectedRoute>
            }
          />

          {/* Rotarian pages */}
          <Route
            path="/dashboard/rotarian/audit"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <AuditLog />
              </ProtectedRoute>
            }
          />

          {/* Project Showcase — shared detail + BOD management */}
          <Route
            path="/dashboard/showcase/:projectId"
            element={
              <ProtectedRoute>
                <ProjectDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/showcase/create"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <CreateShowcaseProject />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/showcase/:projectId/edit"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <EditShowcaseProject />
              </ProtectedRoute>
            }
          />

          {/* Project Showcase feed — per role */}
          <Route
            path="/dashboard/member/showcase"
            element={
              <ProtectedRoute allowedRoles={["member"]}>
                <ProjectShowcase />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bod/showcase"
            element={
              <ProtectedRoute allowedRoles={["bod"]}>
                <ProjectShowcase />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/coordinator/showcase"
            element={
              <ProtectedRoute allowedRoles={["coordinator"]}>
                <ProjectShowcase />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/advisor/showcase"
            element={
              <ProtectedRoute allowedRoles={["advisor"]}>
                <ProjectShowcase />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/rotarian/showcase"
            element={
              <ProtectedRoute allowedRoles={["rotarian"]}>
                <ProjectShowcase />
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
