import { useState, useEffect } from "react"
import { Shield, Users } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { DashboardLayout } from "@/layouts/DashboardLayout"
import { useAuth } from "@/context/AuthContext"

type MemberProfile = {
  id: string
  full_name: string
  email: string
  role: "member" | "bod"
}

type Tab = "members" | "bod"

function Avatar({ name }: { name: string }) {
  const initials = name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
  return (
    <div className="w-9 h-9 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-sm flex-shrink-0">
      {initials}
    </div>
  )
}

export function BodClubMembers() {
  const { profile } = useAuth()
  const [profiles, setProfiles] = useState<MemberProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>("members")

  useEffect(() => {
    if (!profile?.club_id) return
    supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .eq("club_id", profile.club_id)
      .eq("approved", true)
      .in("role", ["member", "bod"])
      .order("full_name")
      .then(({ data, error: err }) => {
        if (err) setError(err.message)
        else setProfiles((data ?? []) as MemberProfile[])
        setLoading(false)
      })
  }, [profile?.club_id])

  const members = profiles.filter((p) => p.role === "member")
  const bod = profiles.filter((p) => p.role === "bod")

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "members", label: "Members", count: members.length },
    { id: "bod", label: "BOD", count: bod.length },
  ]

  function renderRow(p: MemberProfile) {
    const isBod = p.role === "bod"
    return (
      <div
        key={p.id}
        className="bg-white rounded-xl border border-gray-100 shadow-sm px-5 py-4 flex items-center gap-3"
      >
        <Avatar name={p.full_name} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-800 truncate">{p.full_name}</p>
          <p className="text-xs text-gray-400 truncate">{p.email}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-blue-50 text-blue-700 border-blue-200">
            {profile?.club_type === "Rotaract" ? "Rotaractor" : "Interactor"}
          </span>
          {isBod && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-purple-50 text-purple-700 border-purple-200">BOD</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17458f]">Club Members</h1>
          <p className="text-sm text-gray-500 mt-1">All approved members and BOD in your club</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
                activeTab === tab.id
                  ? "bg-white text-[#17458f] shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                    activeTab === tab.id
                      ? "bg-[#17458f]/10 text-[#17458f]"
                      : "bg-gray-300 text-gray-600"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {activeTab === "members" && (
              <div className="space-y-2">
                {members.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-gray-100 shadow-sm">
                    <Users size={28} className="text-gray-300 mx-auto mb-3" />
                    <p className="font-semibold text-gray-700">No approved members yet</p>
                    <p className="text-sm text-gray-400 mt-1">
                      Pending sign-ups appear in Pending Members
                    </p>
                  </div>
                ) : (
                  members.map(renderRow)
                )}
              </div>
            )}

            {activeTab === "bod" && (
              <div className="space-y-2">
                {bod.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-gray-100 shadow-sm">
                    <Shield size={28} className="text-gray-300 mx-auto mb-3" />
                    <p className="font-semibold text-gray-700">No BOD members found</p>
                  </div>
                ) : (
                  bod.map(renderRow)
                )}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
