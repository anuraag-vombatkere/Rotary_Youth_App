import { useEffect, useState } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"

export function EventCheckinPage() {
  const { eventId } = useParams<{ eventId: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [status, setStatus] = useState<"pending" | "success" | "denied" | "error" | null>(null)
  const [message, setMessage] = useState<string>("")

  useEffect(() => {
    if (!eventId || !profile) return

    async function checkIn(currentProfile: NonNullable<typeof profile>) {
      const { data: registration, error } = await supabase
        .from("registrations")
        .select("id, status")
        .eq("event_id", eventId)
        .eq("volunteer_id", currentProfile.id)
        .single()

      if (error || !registration) {
        setStatus("denied")
        setMessage("No registration found for this event.")
        return
      }

      if (registration.status !== "approved") {
        setStatus("denied")
        setMessage(
          registration.status === "pending"
            ? "Your registration is still pending approval."
            : registration.status === "denied"
            ? "Your registration was denied."
            : "You are not authorized to check in yet."
        )
        return
      }

      const { error: updateError } = await supabase
        .from("registrations")
        .update({ status: "attended", checkin_time: new Date().toISOString() })
        .eq("id", registration.id)

      if (updateError) {
        setStatus("error")
        setMessage("Unable to check in right now. Please try again.")
        return
      }

      setStatus("success")
      setMessage("Check-in successful. Your attendance has been recorded.")
    }

    checkIn(profile)
  }, [eventId, profile])

  if (!profile) {
    return null
  }

  return (
    <DashboardLayout>
      <div className="p-6 max-w-2xl mx-auto space-y-6">
        <Link
          to="/dashboard/member/events"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#17458f] transition-colors"
        >
          <ArrowLeft size={16} /> Back to events
        </Link>

        <div className="rounded-3xl border border-gray-100 bg-white shadow-sm p-8 text-center">
          {status === "success" ? (
            <div className="space-y-4">
              <CheckCircle2 size={48} className="mx-auto text-green-600" />
              <h1 className="text-2xl font-bold text-[#17458f]">Checked in</h1>
              <p className="text-sm text-gray-600">{message}</p>
              <button
                onClick={() => navigate("/dashboard/member/events")}
                className="mt-4 inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#17458f] text-white text-sm font-semibold hover:bg-[#0067c8] transition-colors"
              >
                Return to events
              </button>
            </div>
          ) : status === "denied" || status === "error" ? (
            <div className="space-y-4">
              <XCircle size={48} className="mx-auto text-red-600" />
              <h1 className="text-2xl font-bold text-[#17458f]">Check-in failed</h1>
              <p className="text-sm text-gray-600">{message}</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-12 w-12 mx-auto rounded-full bg-[#17458f]/10 animate-pulse" />
              <h1 className="text-2xl font-bold text-[#17458f]">Checking you in…</h1>
              <p className="text-sm text-gray-600">Please wait while we verify your registration.</p>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
