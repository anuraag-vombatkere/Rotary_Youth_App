import { useEffect, useMemo, useState } from "react"
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, MapPin } from "lucide-react"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"
import type { ClubType, Role } from "@/types"

type EventCalendarItem = {
  id: string
  title: string
  event_date: string
  host_club_id: string
  is_public: boolean
  clubs: { club_name: string; club_type: string } | null
}

type IltsEventRow = {
  id: string
  title: string
  event_date: string
  num_days: number
  election_day_number: number | null
}

type CalendarItem = {
  id: string
  title: string
  date: Date
  kind: "event" | "ilts"
  is_public?: boolean
  clubName?: string
  dayLabel?: string
}

function formatMonthLabel(date: Date) {
  return date.toLocaleDateString("en-SG", { month: "long", year: "numeric" })
}

function isSameDay(dateA: Date, dateB: Date) {
  return dateA.getFullYear() === dateB.getFullYear() && dateA.getMonth() === dateB.getMonth() && dateA.getDate() === dateB.getDate()
}

function getLocalDateKey(date: Date) {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, "0")
  const day = `${date.getDate()}`.padStart(2, "0")
  return `${year}-${month}-${day}`
}

function getVisibleEventsForRole(events: EventCalendarItem[], profile: { role: Role; club_id: string; club_type?: ClubType | null } | null) {
  if (!profile) return []

  return events.filter((event) => {
    if (profile.role === "advisor" || profile.role === "rotarian") return true
    if (profile.role === "bod") {
      return event.host_club_id === profile.club_id || event.is_public
    }
    if (profile.role === "coordinator") {
      return event.host_club_id === profile.club_id || event.is_public
    }
    return event.is_public || event.host_club_id === profile.club_id
  })
}

function expandIltsDays(iltsEvents: IltsEventRow[]): CalendarItem[] {
  return iltsEvents.flatMap((ilts) => {
    const items: CalendarItem[] = []
    for (let day = 1; day <= ilts.num_days; day += 1) {
      const date = new Date(ilts.event_date)
      date.setDate(date.getDate() + (day - 1))
      items.push({
        id: `ilts-${ilts.id}-day${day}`,
        title: ilts.title,
        date,
        kind: "ilts",
        dayLabel: ilts.num_days > 1 ? `Day ${day} of ${ilts.num_days}${day === ilts.election_day_number ? " · Election" : ""}` : ilts.election_day_number ? "Election Day" : undefined,
      })
    }
    return items
  })
}

export function CalendarPage() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<EventCalendarItem[]>([])
  const [iltsEvents, setIltsEvents] = useState<IltsEventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date())

  useEffect(() => {
    async function load() {
      const [eventsRes, iltsRes] = await Promise.all([
        supabase
          .from("events")
          .select("id, title, event_date, host_club_id, is_public, clubs!host_club_id(club_name, club_type)")
          .order("event_date", { ascending: true }),
        supabase
          .from("ilts_events")
          .select("id, title, event_date, num_days, election_day_number")
          .order("event_date", { ascending: true }),
      ])

      if (!eventsRes.error) setEvents((eventsRes.data ?? []) as EventCalendarItem[])
      if (!iltsRes.error) setIltsEvents((iltsRes.data ?? []) as IltsEventRow[])
      setLoading(false)
    }

    load()
  }, [])

  const visibleEvents = useMemo(() => {
    const clubEventItems: CalendarItem[] = getVisibleEventsForRole(events, profile).map((event) => ({
      id: event.id,
      title: event.title,
      date: new Date(event.event_date),
      kind: "event",
      is_public: event.is_public,
      clubName: event.clubs?.club_name,
    }))
    const iltsItems = profile ? expandIltsDays(iltsEvents) : []
    return [...clubEventItems, ...iltsItems].sort((a, b) => a.date.getTime() - b.date.getTime())
  }, [events, iltsEvents, profile])

  const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1)
  const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0)
  const firstDay = new Date(monthStart)
  firstDay.setDate(1 - monthStart.getDay())
  const days: Date[] = []
  for (let i = 0; i < 42; i += 1) {
    const day = new Date(firstDay)
    day.setDate(firstDay.getDate() + i)
    days.push(day)
  }

  const selectedDayEvents = useMemo(() => {
    if (!selectedDate) return []
    return visibleEvents.filter((item) => isSameDay(item.date, selectedDate))
  }, [selectedDate, visibleEvents])

  const dayEventsMap = useMemo(() => {
    const map = new Map<string, CalendarItem[]>()
    for (const item of visibleEvents) {
      const dayKey = getLocalDateKey(item.date)
      const existing = map.get(dayKey) ?? []
      existing.push(item)
      map.set(dayKey, existing)
    }
    return map
  }, [visibleEvents])

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Calendar</h1>
          <p className="text-sm text-[#898a8d] mt-1">See your upcoming and past events on the calendar.</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#d6d1ca] shadow-sm p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold text-[#17458f]">{formatMonthLabel(currentMonth)}</p>
              <p className="text-xs text-[#898a8d]">Events visible based on your role and club access.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}
                className="p-2 rounded-lg border border-[#d0cfcd] text-[#54565a] hover:bg-[#17458f]/5"
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => setCurrentMonth(new Date())}
                className="px-3 py-2 text-sm rounded-lg border border-[#d0cfcd] text-[#54565a] hover:bg-[#17458f]/5"
              >
                Today
              </button>
              <button
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}
                className="p-2 rounded-lg border border-[#d0cfcd] text-[#54565a] hover:bg-[#17458f]/5"
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase tracking-wide text-[#898a8d] mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="py-1">{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {days.map((day) => {
              const dayKey = getLocalDateKey(day)
              const dayEvents = dayEventsMap.get(dayKey) ?? []
              const isCurrentMonth = day.getMonth() === currentMonth.getMonth()
              const isSelected = selectedDate ? isSameDay(day, selectedDate) : false
              return (
                <button
                  key={dayKey}
                  onClick={() => setSelectedDate(day)}
                  className={`min-h-24 rounded-xl border p-2 text-left transition ${
                    isSelected ? "border-[#17458f] bg-[#17458f]/5" : "border-[#d6d1ca] bg-white"
                  } ${!isCurrentMonth ? "opacity-50" : "opacity-100"}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-semibold ${isCurrentMonth ? "text-[#54565a]" : "text-[#898a8d]"}`}>{day.getDate()}</span>
                    {dayEvents.length > 0 && <span className="text-[10px] font-semibold text-[#17458f]">{dayEvents.length}</span>}
                  </div>
                  <div className="mt-2 space-y-1">
                    {dayEvents.slice(0, 2).map((item) => (
                      <div
                        key={item.id}
                        className={`text-[10px] rounded px-1.5 py-0.5 truncate ${
                          item.kind === "ilts" ? "bg-[#f7a81b]/20 text-[#17458f] font-semibold" : "bg-[#17458f]/10 text-[#17458f]"
                        }`}
                      >
                        {item.kind === "ilts" ? "ILTS · " : ""}
                        {item.title}
                      </div>
                    ))}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#d6d1ca] shadow-sm p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarIcon size={16} className="text-[#17458f]" />
            <h2 className="text-sm font-semibold text-[#17458f]">
              {selectedDate ? selectedDate.toLocaleDateString("en-SG", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Select a date"}
            </h2>
          </div>

          {loading ? (
            <div className="text-sm text-[#898a8d]">Loading events…</div>
          ) : selectedDayEvents.length === 0 ? (
            <div className="text-sm text-[#898a8d]">No events on this date.</div>
          ) : (
            <div className="space-y-3">
              {selectedDayEvents.map((item) => (
                <div key={item.id} className="rounded-xl border border-[#d6d1ca] p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#54565a]">{item.title}</p>
                      {item.kind === "ilts" ? (
                        item.dayLabel && <p className="text-xs text-[#0067c8] font-medium mt-1">{item.dayLabel}</p>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs text-[#898a8d] mt-1">
                          <Clock size={12} />
                          <span>{item.date.toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                      )}
                    </div>
                    {item.kind === "ilts" ? (
                      <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-[#f7a81b]/20 text-[#17458f]">ILTS</span>
                    ) : (
                      <span className={`text-[10px] font-semibold px-2 py-1 rounded-full ${item.is_public ? "bg-[#009739]/10 text-[#009739]" : "bg-[#f7a81b]/10 text-[#17458f]"}`}>
                        {item.is_public ? "Public" : "Club only"}
                      </span>
                    )}
                  </div>
                  {item.clubName && (
                    <div className="flex items-center gap-1.5 text-xs text-[#898a8d] mt-2">
                      <MapPin size={12} />
                      <span>{item.clubName}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
