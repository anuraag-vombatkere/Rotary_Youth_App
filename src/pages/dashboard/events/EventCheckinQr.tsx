import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import QRCode from "qrcode"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { supabase } from "@/lib/supabase"

type EventInfo = {
  id: string
  title: string
  event_date: string
  clubs: { club_name: string } | null
}

export function EventCheckinQr() {
  const { eventId } = useParams<{ eventId: string }>()
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [qrImage, setQrImage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!eventId) return

    async function load() {
      const { data, error } = await supabase
        .from("events")
        .select("id, title, event_date, clubs!host_club_id(club_name)")
        .eq("id", eventId)
        .single()

      if (error || !data) {
        setError("Unable to load event details.")
        setLoading(false)
        return
      }

      const link = `${window.location.origin}/event-checkin/${eventId}`

      try {
        const dataUrl = await QRCode.toDataURL(link, {
          width: 300,
          margin: 1,
          color: {
            dark: "#17458f",
            light: "#ffffff",
          },
        })

        setEvent(data)
        setQrImage(dataUrl)
      } catch (err) {
        setError("Failed to generate QR code.")
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [eventId])

  return (
    <DashboardLayout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <Link
            to="/dashboard/coordinator/events"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#17458f] transition-colors"
          >
            ← Back to events
          </Link>
          <h1 className="text-2xl font-bold text-[#17458f] mt-4">Event check-in QR</h1>
          <p className="text-sm text-gray-500 mt-1">
            Display this QR on-screen so approved volunteers can scan it and check in automatically.
          </p>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-gray-100 bg-white shadow-sm p-8 animate-pulse" />
        ) : error ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 px-6 py-5 text-sm text-red-700">
            {error}
          </div>
        ) : event && qrImage ? (
          <div className="rounded-3xl border border-gray-100 bg-white shadow-sm p-6 space-y-6">
            <div className="space-y-1">
              <p className="text-sm text-gray-500">Event</p>
              <h2 className="text-xl font-semibold text-[#17458f]">{event.title}</h2>
              {event.clubs?.club_name && (
                <p className="text-sm text-gray-400">{event.clubs.club_name}</p>
              )}
            </div>

            <div className="flex flex-col items-center gap-4">
              <img src={qrImage} alt="Event check-in QR code" className="w-72 h-72 object-contain rounded-2xl bg-white p-4" />
              <p className="text-sm text-gray-500 text-center">
                Scan this code on the member app to check in for this event.
              </p>
            </div>

            <div className="rounded-2xl bg-[#f7f7ff] border border-[#e6e9ff] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#17458f]">Check-in URL</p>
              <p className="mt-2 text-sm text-gray-700 break-all">{`${window.location.origin}/event-checkin/${eventId}`}</p>
            </div>
          </div>
        ) : null}
      </div>
    </DashboardLayout>
  )
}
