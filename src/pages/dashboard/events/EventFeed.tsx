import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Calendar, Clock, ClipboardList, Mail, Pencil, Search, Trash2, User } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/context/AuthContext"
import { formatDisplayName } from "@/lib/utils"
import type { RegistrationStatus } from "@/types"

type EventRow = {
  id: string
  title: string
  description: string
  event_date: string
  host_club_id: string
  coordinator_id: string | null
  coordinator: { id: string; full_name: string; prefix?: string | null; email: string } | null
  is_public: boolean
  hours_allocated: number
  registration_open: boolean
  registration_deadline: string | null
  created_at: string
  clubs: { club_name: string; club_type: string } | null
  event_collaborating_clubs: { club_id: string; clubs: { club_name: string; club_type: string } | null }[]
}

type FilterTab = "upcoming" | "past" | "all"

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  })
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })
}

function isEffectivelyOpen(event: EventRow): boolean {
  if (!event.registration_open) return false
  if (!event.registration_deadline) return true
  return new Date(event.registration_deadline) > new Date()
}

function EventCardSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5 animate-pulse">
      <div className="flex gap-2 mb-3">
        <div className="h-5 bg-white rounded-full w-44" />
        <div className="h-5 bg-white rounded-full w-16" />
        <div className="h-5 bg-white rounded-full w-14" />
      </div>
      <div className="h-6 bg-white rounded w-2/3 mb-2" />
      <div className="h-4 bg-white rounded w-1/3 mb-3" />
      <div className="h-4 bg-white rounded w-full mb-1.5" />
      <div className="h-4 bg-white rounded w-4/5" />
    </div>
  )
}

function EventCard({
  event,
  myRegistrationStatus,
  myRegistrationId,
  registrationEffectivelyOpen,
  onDelete,
  onToggleReg,
  onRegister,
  onCancel,
  onCancellationRequested,
  hasFeedback,
  onFeedbackSubmitted,
}: {
  event: EventRow
  myRegistrationStatus: RegistrationStatus | null
  myRegistrationId: string | null
  registrationEffectivelyOpen: boolean
  onDelete: (id: string) => void
  onToggleReg: (id: string, open: boolean) => void
  onRegister: (eventId: string, registrationId: string) => void
  onCancel: (eventId: string) => void
  onCancellationRequested: (eventId: string) => void
  hasFeedback: boolean
  onFeedbackSubmitted: (eventId: string) => void
}) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isTogglingReg, setIsTogglingReg] = useState(false)
  const [isRegistering, setIsRegistering] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [showFeedbackModal, setShowFeedbackModal] = useState(false)
  const [feedbackLearnings, setFeedbackLearnings] = useState("")
  const [feedbackMessage, setFeedbackMessage] = useState("")
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)

  const eventDate = new Date(event.event_date)
  const isPast = eventDate < new Date()
  const feedbackDeadline = new Date(eventDate.getTime() + 7 * 24 * 60 * 60 * 1000)
  const feedbackWindowOpen = isPast && new Date() <= feedbackDeadline
  const feedbackEligible = isPast && (myRegistrationStatus === "approved" || myRegistrationStatus === "attended") && feedbackWindowOpen
  const canManage =
    (profile?.role === "bod" && profile?.club_id === event.host_club_id) || !!profile?.is_super_admin
  const isCoordinator = !!profile && profile.id === event.coordinator_id
  const isCollabBod =
    !canManage &&
    profile?.role === "bod" &&
    event.event_collaborating_clubs?.some((c) => c.club_id === profile?.club_id)

  async function handleDelete() {
    setIsDeleting(true)
    const { error } = await supabase.from("events").delete().eq("id", event.id)
    setIsDeleting(false)
    if (!error) onDelete(event.id)
  }

  async function handleToggleReg() {
    const newOpen = !event.registration_open
    setIsTogglingReg(true)
    const { error } = await supabase
      .from("events")
      .update({ registration_open: newOpen })
      .eq("id", event.id)
    setIsTogglingReg(false)
    if (!error) onToggleReg(event.id, newOpen)
  }

  async function handleRegister() {
    if (!profile) return
    setIsRegistering(true)
    const { data, error } = await supabase
      .from("registrations")
      .insert({ event_id: event.id, volunteer_id: profile.id, status: "pending" })
      .select("id")
      .single()
    setIsRegistering(false)
    if (!error && data) onRegister(event.id, data.id)
  }

  async function handleCancel() {
    if (!myRegistrationId) return
    setIsCancelling(true)
    const { error } = await supabase.from("registrations").delete().eq("id", myRegistrationId)
    setIsCancelling(false)
    if (!error) onCancel(event.id)
  }

  async function handleRequestCancellation() {
    if (!myRegistrationId || !cancelReason.trim()) return
    setCancelError(null)
    setIsSubmittingCancel(true)
    const { error } = await supabase
      .from("registrations")
      .update({ status: "cancellation_requested", cancellation_reason: cancelReason.trim() })
      .eq("id", myRegistrationId)
    setIsSubmittingCancel(false)
    if (error) {
      console.error("Cancellation request failed:", error)
      setCancelError(error.message)
    } else {
      setShowCancelModal(false)
      setCancelReason("")
      onCancellationRequested(event.id)
    }
  }

  async function handleSubmitFeedback() {
    if (!profile || (!feedbackLearnings.trim() && !feedbackMessage.trim())) return
    setFeedbackError(null)
    setIsSubmittingFeedback(true)
    const { error } = await supabase.from("event_feedback").insert({
      event_id: event.id,
      volunteer_id: profile.id,
      learnings: feedbackLearnings.trim(),
      feedback: feedbackMessage.trim(),
    })
    setIsSubmittingFeedback(false)
    if (error) {
      console.error("Feedback submission failed:", error)
      setFeedbackError(error.message)
      return
    }
    setShowFeedbackModal(false)
    setFeedbackLearnings("")
    setFeedbackMessage("")
    onFeedbackSubmitted(event.id)
  }

  return (
    <div
      className={`bg-white rounded-xl border border-[#d6d1ca] shadow-sm p-5 hover:shadow-md transition-shadow ${
        isPast ? "opacity-70" : ""
      }`}
    >
      {/* Badges */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span
          className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
            event.clubs?.club_type === "Rotaract"
              ? "bg-[#901f93]/15 text-[#901f93]"
              : "bg-[#0067c8]/10 text-[#17458f]"
          }`}
        >
          {event.clubs?.club_name ?? "Unknown Club"}
        </span>
        {event.event_collaborating_clubs?.filter((c) => c.clubs).map((c, i) => (
          <span
            key={i}
            className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#f7a81b]/15 text-[#17458f]"
          >
            + {c.clubs!.club_name}
          </span>
        ))}
        <span
          className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
            event.is_public ? "bg-[#009739]/15 text-[#009739]" : "bg-white text-[#898a8d]"
          }`}
        >
          {event.is_public ? "Public" : "Club only"}
        </span>
        {event.hours_allocated > 0 && (
          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#f7a81b]/15 text-[#17458f]">
            {event.hours_allocated} {event.hours_allocated === 1 ? "hr" : "hrs"}
          </span>
        )}
        {/* Registration status badge */}
        <span
          className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
            registrationEffectivelyOpen
              ? "bg-[#009739]/15 text-[#009739]"
              : "bg-white text-[#898a8d]"
          }`}
        >
          {registrationEffectivelyOpen ? "Registration open" : "Registration closed"}
        </span>
        {isPast && (
          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-white text-[#898a8d]">
            Past
          </span>
        )}
      </div>

      {/* Title */}
      <h3 className="text-[#17458f] font-semibold text-base mb-1.5 leading-snug">{event.title}</h3>

      {/* Date & time */}
      <div className="flex items-center gap-1.5 text-sm text-[#898a8d] mb-3">
        <Calendar size={13} className="flex-shrink-0" />
        <span>{formatDate(event.event_date)}</span>
        <span className="text-[#b1b1b1]">•</span>
        <Clock size={13} className="flex-shrink-0" />
        <span>{formatTime(event.event_date)}</span>
      </div>

      {/* Coordinator */}
      {event.coordinator && (
        <div className="flex items-center gap-1.5 text-xs text-[#898a8d] mb-2">
          <User size={12} className="flex-shrink-0 mt-0.5" />
          <span>
            Coordinator:{" "}
            <span className="text-[#54565a] font-medium">{formatDisplayName(event.coordinator)}</span>
            <span className="text-[#898a8d]"> · {event.coordinator.email}</span>
          </span>
        </div>
      )}

      {/* Description */}
      {event.description && (
        <p className="text-sm text-[#898a8d] line-clamp-2 mb-4">{event.description}</p>
      )}

      {/* Actions */}
      <div className="mt-3 pt-3 border-t border-[#d6d1ca]/50">
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#898a8d] flex-1">Delete this event?</span>
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#e02927] text-white hover:bg-[#e02927] disabled:opacity-50 transition-colors"
            >
              {isDeleting ? "Deleting…" : "Yes, delete"}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-xs text-[#898a8d] hover:text-[#54565a] px-2"
            >
              Cancel
            </button>
          </div>
        ) : canManage ? (
          /* BOD management row */
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              onClick={handleToggleReg}
              disabled={isTogglingReg}
              className={`text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
                event.registration_open
                  ? "border-[#f7a81b]/30 text-[#f7a81b] hover:bg-[#f7a81b] hover:text-white hover:border-[#f7a81b]"
                  : "border-[#009739]/30 text-[#009739] hover:bg-[#009739] hover:text-white hover:border-[#009739]"
              }`}
            >
              {isTogglingReg
                ? "Updating…"
                : event.registration_open
                ? "Close registration"
                : "Open registration"}
            </button>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => navigate(`/dashboard/coordinator-queue/${event.id}`)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg bg-[#f7a81b] text-[#17458f] hover:bg-[#f7a81b]/90 transition-colors"
              >
                <ClipboardList size={12} />
                Manage Attendees
              </button>
              <button
                onClick={() => navigate(`/dashboard/bod/edit-event/${event.id}`)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg border border-[#17458f] text-[#17458f] hover:bg-[#17458f] hover:text-white transition-colors"
              >
                <Pencil size={12} />
                Edit
              </button>
              <button
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg border border-[#e02927]/30 text-[#e02927] hover:bg-[#e02927] hover:text-white transition-colors"
              >
                <Trash2 size={12} />
                Delete
              </button>
            </div>
          </div>
        ) : isCoordinator ? (
          /* Assigned coordinator — toggle, manage, edit (no delete) */
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              onClick={handleToggleReg}
              disabled={isTogglingReg}
              className={`text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
                event.registration_open
                  ? "border-[#f7a81b]/30 text-[#f7a81b] hover:bg-[#f7a81b] hover:text-white hover:border-[#f7a81b]"
                  : "border-[#009739]/30 text-[#009739] hover:bg-[#009739] hover:text-white hover:border-[#009739]"
              }`}
            >
              {isTogglingReg
                ? "Updating…"
                : event.registration_open
                ? "Close registration"
                : "Open registration"}
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate(`/dashboard/coordinator-queue/${event.id}`)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg bg-[#f7a81b] text-[#17458f] hover:bg-[#f7a81b]/90 transition-colors"
              >
                <ClipboardList size={12} />
                Manage Attendees
              </button>
              <button
                onClick={() => navigate(`/dashboard/coordinator/edit-event/${event.id}`)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg border border-[#17458f] text-[#17458f] hover:bg-[#17458f] hover:text-white transition-colors"
              >
                <Pencil size={12} />
                Edit
              </button>
            </div>
          </div>
        ) : isCollabBod ? (
          /* Collaborating club's BOD — manage attendees only; event edit/registration toggle stays with the host club */
          <div className="flex items-center justify-end">
            <button
              onClick={() => navigate(`/dashboard/coordinator-queue/${event.id}`)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 sm:py-1.5 rounded-lg bg-[#f7a81b] text-[#17458f] hover:bg-[#f7a81b]/90 transition-colors"
            >
              <ClipboardList size={12} />
              Manage Attendees
            </button>
          </div>
        ) : (profile?.role === "member" || profile?.role === "bod") ? (
          /* Member / BOD registration row */
          <div className="flex flex-col items-end gap-1.5">
            {!registrationEffectivelyOpen && myRegistrationStatus === null ? (
              <span className="text-xs text-[#898a8d] font-medium px-3 py-1.5">
                Registration closed
              </span>
            ) : myRegistrationStatus === null ? (
              <button
                onClick={handleRegister}
                disabled={isRegistering}
                className="text-xs font-semibold px-4 py-1.5 rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] disabled:opacity-50 transition-colors"
              >
                {isRegistering ? "Registering…" : "Register"}
              </button>
            ) : myRegistrationStatus === "pending" ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#f7a81b]/10 text-[#f7a81b] border border-[#f7a81b]/30">
                  Pending approval ⏳
                </span>
                <button
                  onClick={handleCancel}
                  disabled={isCancelling}
                  className="text-xs font-medium text-[#898a8d] hover:text-[#e02927] disabled:opacity-50 transition-colors underline underline-offset-2"
                >
                  {isCancelling ? "Cancelling…" : "Cancel"}
                </button>
              </div>
            ) : myRegistrationStatus === "approved" ? (
              <div className="flex flex-col items-end gap-1">
                <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#009739]/10 text-[#009739] border border-[#009739]/30">
                  Registered ✓
                </span>
                {feedbackEligible ? (
                  <button
                    onClick={() => setShowFeedbackModal(true)}
                    className="text-[11px] font-medium text-[#0067c8] hover:underline underline-offset-2"
                  >
                    Share feedback
                  </button>
                ) : isPast && !hasFeedback ? (
                  <span className="text-[11px] font-medium text-[#898a8d]">Feedback closed</span>
                ) : null}
                <button
                  onClick={() => setShowCancelModal(true)}
                  className="text-[11px] text-[#898a8d] hover:text-[#e02927] transition-colors underline underline-offset-2"
                >
                  Request cancellation
                </button>
              </div>
            ) : myRegistrationStatus === "cancellation_requested" ? (
              <div className="flex flex-col items-end gap-1">
                <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#f7a81b]/10 text-[#f7a81b] border border-[#f7a81b]/30">
                  Cancellation pending ⏳
                </span>
                <p className="text-[11px] text-[#898a8d] text-right leading-snug max-w-[220px]">
                  Your cancellation request is being reviewed by the coordinator.
                </p>
              </div>
            ) : myRegistrationStatus === "attended" ? (
              <div className="flex flex-col items-end gap-1.5">
                <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#0067c8]/10 text-[#17458f] border border-[#0067c8]/30">
                  Attended ✓
                </span>
                {isPast && (
                  hasFeedback ? (
                    <span className="text-[11px] font-medium text-[#009739]">Feedback submitted ✓</span>
                  ) : feedbackEligible ? (
                    <button
                      onClick={() => setShowFeedbackModal(true)}
                      className="text-[11px] font-medium text-[#0067c8] hover:underline underline-offset-2"
                    >
                      Share feedback
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-[#898a8d]">Feedback closed</span>
                  )
                )}
              </div>
            ) : myRegistrationStatus === "absent" ? (
              <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white text-[#898a8d] border border-[#d0cfcd]">
                Absent
              </span>
            ) : (
              <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#e02927]/10 text-[#e02927] border border-[#e02927]/30">
                Not accepted
              </span>
            )}
          </div>
        ) : null}
      </div>

      {/* Feedback modal */}
      {showFeedbackModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) { setShowFeedbackModal(false); setFeedbackLearnings(""); setFeedbackMessage(""); setFeedbackError(null) } }}
        >
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#17458f]">Event feedback</h2>
              <p className="text-sm text-[#898a8d] mt-1">Share what you learned and your overall feedback for <span className="font-semibold text-[#54565a]">{event.title}</span>.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#898a8d]">What did you learn?</label>
              <textarea
                value={feedbackLearnings}
                onChange={(e) => setFeedbackLearnings(e.target.value)}
                placeholder="Share the key lessons or takeaways from the event…"
                rows={4}
                className="w-full px-3 py-2 text-sm border border-[#d0cfcd] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#898a8d]">Feedback</label>
              <textarea
                value={feedbackMessage}
                onChange={(e) => setFeedbackMessage(e.target.value)}
                placeholder="Tell us what went well or what could be improved…"
                rows={4}
                className="w-full px-3 py-2 text-sm border border-[#d0cfcd] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
              />
            </div>
            {feedbackError && (
              <p className="text-xs text-[#e02927] bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-3 py-2">
                {feedbackError}
              </p>
            )}
            <div className="flex gap-2 justify-end pt-1">
              <button
                onClick={() => { setShowFeedbackModal(false); setFeedbackLearnings(""); setFeedbackMessage(""); setFeedbackError(null) }}
                className="text-sm px-4 py-2 rounded-lg border border-[#d0cfcd] text-[#898a8d] hover:bg-[#17458f]/5 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitFeedback}
                disabled={isSubmittingFeedback || (!feedbackLearnings.trim() && !feedbackMessage.trim())}
                className="text-sm font-semibold px-4 py-2 rounded-lg bg-[#17458f] text-white hover:bg-[#0067c8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {isSubmittingFeedback ? "Submitting…" : "Submit feedback"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation request modal */}
      {showCancelModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) { setShowCancelModal(false); setCancelReason(""); setCancelError(null) } }}
        >
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h2 className="text-base font-bold text-[#17458f]">Request Cancellation</h2>
            <p className="text-sm text-[#898a8d]">
              <span className="font-medium text-[#54565a]">{event.title}</span> —{" "}
              {formatDate(event.event_date)}
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#898a8d]">
                Reason for cancellation <span className="text-[#e02927]">*</span>
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Please explain why you are unable to attend…"
                rows={4}
                className="w-full px-3 py-2 text-sm border border-[#d0cfcd] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
              />
            </div>
            {cancelError && (
              <p className="text-xs text-[#e02927] bg-[#e02927]/10 border border-[#e02927]/30 rounded-lg px-3 py-2">
                {cancelError}
              </p>
            )}
            <div className="flex gap-2 justify-end pt-1">
              <button
                onClick={() => { setShowCancelModal(false); setCancelReason(""); setCancelError(null) }}
                className="text-sm px-4 py-2 rounded-lg border border-[#d0cfcd] text-[#898a8d] hover:bg-[#17458f]/5 transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleRequestCancellation}
                disabled={!cancelReason.trim() || isSubmittingCancel}
                className="text-sm font-semibold px-4 py-2 rounded-lg bg-[#e02927] text-white hover:bg-[#e02927] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {isSubmittingCancel ? "Submitting…" : "Submit request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function EventFeed() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventRow[]>([])
  const [myRegistrations, setMyRegistrations] = useState<Map<string, { id: string; status: RegistrationStatus }>>(new Map())
  const [feedbackSubmittedEventIds, setFeedbackSubmittedEventIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterTab>("upcoming")
  const [search, setSearch] = useState("")

  useEffect(() => {
    async function load() {
      const [eventsResult, regsResult, feedbackResult] = await Promise.all([
        supabase
          .from("events")
          .select("*, clubs!host_club_id(club_name, club_type), coordinator:profiles!coordinator_id(id, full_name, prefix, email), event_collaborating_clubs(club_id, clubs!club_id(club_name, club_type))")
          .order("event_date", { ascending: true }),
        profile
          ? supabase
              .from("registrations")
              .select("id, event_id, status")
              .eq("volunteer_id", profile.id)
          : Promise.resolve({ data: [] as { id: string; event_id: string; status: string }[], error: null }),
        profile
          ? supabase.from("event_feedback").select("event_id").eq("volunteer_id", profile.id)
          : Promise.resolve({ data: [] as { event_id: string }[], error: null }),
      ])

      if (eventsResult.error) {
        setError(eventsResult.error.message)
      } else {
        setEvents((eventsResult.data ?? []) as EventRow[])
      }

      if (regsResult.data) {
        const map = new Map<string, { id: string; status: RegistrationStatus }>()
        for (const r of regsResult.data) {
          map.set(r.event_id, { id: r.id, status: r.status as RegistrationStatus })
        }
        setMyRegistrations(map)
      }

      if (feedbackResult.error && feedbackResult.error.code !== "42P01") {
        console.error("Feedback lookup failed:", feedbackResult.error)
      } else if (feedbackResult.data) {
        setFeedbackSubmittedEventIds(new Set(feedbackResult.data.map((item) => item.event_id)))
      }

      setLoading(false)
    }
    load()
  }, [profile])

  function handleDelete(id: string) {
    setEvents((prev) => prev.filter((e) => e.id !== id))
  }

  function handleToggleReg(id: string, open: boolean) {
    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, registration_open: open } : e)))
  }

  function handleRegister(eventId: string, registrationId: string) {
    setMyRegistrations((prev) => {
      const next = new Map(prev)
      next.set(eventId, { id: registrationId, status: "pending" })
      return next
    })
  }

  function handleCancel(eventId: string) {
    setMyRegistrations((prev) => {
      const next = new Map(prev)
      next.delete(eventId)
      return next
    })
  }

  function handleCancellationRequested(eventId: string) {
    setMyRegistrations((prev) => {
      const next = new Map(prev)
      const existing = next.get(eventId)
      if (existing) next.set(eventId, { ...existing, status: "cancellation_requested" })
      return next
    })
  }

  function handleFeedbackSubmitted(eventId: string) {
    setFeedbackSubmittedEventIds((prev) => new Set(prev).add(eventId))
  }

  const now = new Date()

  const filtered = events.filter((e) => {
    const date = new Date(e.event_date)
    const matchesFilter =
      filter === "all" ||
      (filter === "upcoming" && date >= now) ||
      (filter === "past" && date < now)
    const term = search.toLowerCase()
    const matchesSearch =
      !search ||
      e.title.toLowerCase().includes(term) ||
      (e.clubs?.club_name ?? "").toLowerCase().includes(term) ||
      e.description.toLowerCase().includes(term)
    return matchesFilter && matchesSearch
  })

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "upcoming", label: "Upcoming" },
    { key: "past", label: "Past" },
    { key: "all", label: "All" },
  ]

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Events</h1>
          <p className="text-sm text-[#898a8d] mt-0.5">Volunteer opportunities across ICC Singapore</p>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex bg-[#17458f]/10 rounded-lg p-1 gap-1 flex-shrink-0">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  filter === tab.key
                    ? "bg-white text-[#17458f] shadow-sm"
                    : "text-[#898a8d] hover:text-[#54565a]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d] pointer-events-none"
            />
            <Input
              placeholder="Search by title or club…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => <EventCardSkeleton key={i} />)}
          </div>
        ) : error ? (
          <div className="bg-[#e02927]/10 border border-[#e02927]/30 rounded-xl p-5">
            <p className="text-sm font-semibold text-[#e02927]">Failed to load events</p>
            <p className="text-sm text-[#e02927] mt-0.5">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
              <Calendar size={24} className="text-[#898a8d]" />
            </div>
            <p className="font-medium text-[#54565a]">No events found</p>
            <p className="text-sm text-[#898a8d] mt-1">
              {search
                ? "Try a different search term."
                : filter === "upcoming"
                ? "No upcoming events right now — check back soon!"
                : filter === "past"
                ? "No past events to show."
                : "No events available."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-[#898a8d] font-medium">
              {filtered.length} event{filtered.length !== 1 ? "s" : ""}
            </p>
            {filtered.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                myRegistrationStatus={myRegistrations.get(event.id)?.status ?? null}
                myRegistrationId={myRegistrations.get(event.id)?.id ?? null}
                registrationEffectivelyOpen={isEffectivelyOpen(event)}
                onDelete={handleDelete}
                onToggleReg={handleToggleReg}
                onRegister={handleRegister}
                onCancel={handleCancel}
                onCancellationRequested={handleCancellationRequested}
                hasFeedback={feedbackSubmittedEventIds.has(event.id)}
                onFeedbackSubmitted={handleFeedbackSubmitted}
              />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
