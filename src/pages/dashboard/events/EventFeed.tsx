import { useState, useEffect } from "react"
import { Calendar, Clock, Search } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { Input } from "@/components/ui/input"

type EventRow = {
  id: string
  title: string
  description: string
  event_date: string
  host_club_id: string
  coordinator_id: string | null
  is_public: boolean
  hours_allocated: number
  created_at: string
  clubs: { club_name: string; club_type: string } | null
}

type FilterTab = "upcoming" | "past" | "all"

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-SG", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

function EventCardSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 animate-pulse">
      <div className="flex gap-2 mb-3">
        <div className="h-5 bg-gray-100 rounded-full w-44" />
        <div className="h-5 bg-gray-100 rounded-full w-16" />
        <div className="h-5 bg-gray-100 rounded-full w-14" />
      </div>
      <div className="h-6 bg-gray-100 rounded w-2/3 mb-2" />
      <div className="h-4 bg-gray-100 rounded w-1/3 mb-3" />
      <div className="h-4 bg-gray-100 rounded w-full mb-1.5" />
      <div className="h-4 bg-gray-100 rounded w-4/5" />
    </div>
  )
}

function EventCard({ event }: { event: EventRow }) {
  const isPast = new Date(event.event_date) < new Date()

  return (
    <div className={`bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow ${isPast ? "opacity-70" : ""}`}>
      {/* Badges */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span
          className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
            event.clubs?.club_type === "Rotaract"
              ? "bg-purple-100 text-purple-700"
              : "bg-blue-50 text-[#17458f]"
          }`}
        >
          {event.clubs?.club_name ?? "Unknown Club"}
        </span>
        <span
          className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
            event.is_public ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
          }`}
        >
          {event.is_public ? "Public" : "Club only"}
        </span>
        {event.hours_allocated > 0 && (
          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#f7a81b]/15 text-[#17458f]">
            {event.hours_allocated} {event.hours_allocated === 1 ? "hr" : "hrs"}
          </span>
        )}
        {isPast && (
          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-400">
            Past
          </span>
        )}
      </div>

      {/* Title */}
      <h3 className="text-[#17458f] font-semibold text-base mb-1.5 leading-snug">{event.title}</h3>

      {/* Date & time */}
      <div className="flex items-center gap-1.5 text-sm text-gray-500 mb-3">
        <Calendar size={13} className="flex-shrink-0" />
        <span>{formatDate(event.event_date)}</span>
        <span className="text-gray-300">•</span>
        <Clock size={13} className="flex-shrink-0" />
        <span>{formatTime(event.event_date)}</span>
      </div>

      {/* Description */}
      {event.description && (
        <p className="text-sm text-gray-500 line-clamp-2 mb-4">{event.description}</p>
      )}

      {/* Actions */}
      <div className="flex justify-end">
        <button
          disabled
          className="text-xs font-semibold px-4 py-1.5 rounded-lg bg-[#17458f]/8 text-[#17458f]/40 cursor-not-allowed"
          title="Volunteer registration — coming in the next update"
        >
          Register — Coming soon
        </button>
      </div>
    </div>
  )
}

export function EventFeed() {
  const [events, setEvents] = useState<EventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterTab>("upcoming")
  const [search, setSearch] = useState("")

  useEffect(() => {
    supabase
      .from("events")
      .select("*, clubs!host_club_id(club_name, club_type)")
      .order("event_date", { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          setError(error.message)
        } else {
          setEvents((data ?? []) as EventRow[])
        }
        setLoading(false)
      })
  }, [])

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
      <div className="p-6 max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Events</h1>
          <p className="text-sm text-gray-500 mt-0.5">Volunteer opportunities across ICC Singapore</p>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex bg-gray-100 rounded-lg p-1 gap-1 flex-shrink-0">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  filter === tab.key
                    ? "bg-white text-[#17458f] shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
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
            {[1, 2, 3].map((i) => (
              <EventCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-5">
            <p className="text-sm font-semibold text-red-700">Failed to load events</p>
            <p className="text-sm text-red-500 mt-0.5">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Calendar size={24} className="text-gray-400" />
            </div>
            <p className="font-medium text-gray-700">No events found</p>
            <p className="text-sm text-gray-400 mt-1">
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
            <p className="text-xs text-gray-400 font-medium">{filtered.length} event{filtered.length !== 1 ? "s" : ""}</p>
            {filtered.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
