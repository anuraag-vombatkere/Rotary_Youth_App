import { useState, useEffect } from "react"
import { Clock, CheckCircle2, TrendingUp, Calendar } from "lucide-react"
import { DashboardLayout, StatCard } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"
import { supabase } from "@/lib/supabase"

type HoursRow = {
  id: string
  hours_clocked: number | null
  checkin_time: string | null
  checkout_time: string | null
  events: {
    id: string
    title: string
    event_date: string
  } | null
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "numeric", month: "short", year: "numeric",
  })
}

export function MyHours() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<HoursRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.id) return
    supabase
      .from("registrations")
      .select("id, hours_clocked, checkin_time, checkout_time, events(id, title, event_date)")
      .eq("volunteer_id", profile.id)
      .eq("status", "attended")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setRows((data ?? []) as HoursRow[])
        setLoading(false)
      })
  }, [profile?.id])

  const totalHours = rows.reduce((sum, r) => sum + (r.hours_clocked ?? 0), 0)
  const eventsAttended = rows.length

  const thisMonth = new Date()
  const hoursThisMonth = rows
    .filter((r) => {
      const d = new Date(r.events?.event_date ?? "")
      return d.getMonth() === thisMonth.getMonth() && d.getFullYear() === thisMonth.getFullYear()
    })
    .reduce((sum, r) => sum + (r.hours_clocked ?? 0), 0)

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">My Hours</h1>
          <p className="text-sm text-[#898a8d] mt-1">Your volunteer participation history</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard label="Total Hours" value={totalHours} sublabel="All time" icon={Clock} />
          <StatCard label="Events Attended" value={eventsAttended} sublabel="All time" icon={CheckCircle2} />
          <StatCard label="Hours This Month" value={hoursThisMonth} sublabel="Current month" icon={TrendingUp} />
        </div>

        <div className="bg-white rounded-xl border border-[#d6d1ca] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#d6d1ca]">
            <h2 className="text-sm font-semibold text-[#54565a]">Attendance History</h2>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-[#17458f]/10 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center mx-auto mb-3">
                <Calendar size={20} className="text-[#898a8d]" />
              </div>
              <p className="text-sm font-medium text-[#898a8d]">No attended events yet</p>
              <p className="text-xs text-[#898a8d] mt-1">Hours will appear here once you attend events</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-white border-b border-[#d6d1ca]">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Event</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Date</th>
                    <th className="text-right px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-[#17458f]/5 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-[#54565a]">
                        {row.events?.title ?? "—"}
                      </td>
                      <td className="px-5 py-3.5 text-[#898a8d]">
                        {row.events?.event_date ? formatDate(row.events.event_date) : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {row.hours_clocked != null ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#17458f]">
                            <Clock size={12} />
                            {row.hours_clocked}h
                          </span>
                        ) : (
                          <span className="text-[#898a8d] text-xs">Pending</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-white border-t border-[#d0cfcd]">
                    <td colSpan={2} className="px-5 py-3 text-xs font-semibold text-[#898a8d] uppercase tracking-wide">
                      Total
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-[#17458f]">
                      {totalHours}h
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
