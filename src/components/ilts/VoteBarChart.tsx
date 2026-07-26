import { Crown } from "lucide-react"
import { formatDisplayName, getInitials } from "@/lib/utils"

type Candidate = {
  id: string
  full_name: string
  prefix?: string | null
  clubName?: string | null
}

const RANK_BADGE = [
  "bg-[#f7a81b] text-[#17458f]",
  "bg-[#17458f]/15 text-[#17458f]",
  "bg-[#17458f]/10 text-[#17458f]",
]

export function VoteBarChart({
  candidates,
  votes,
}: {
  candidates: Candidate[]
  votes: Map<string, number>
}) {
  const totalVotes = Array.from(votes.values()).reduce((sum, v) => sum + v, 0)
  const sorted = [...candidates].sort((a, b) => (votes.get(b.id) ?? 0) - (votes.get(a.id) ?? 0))
  const leaderVotes = sorted.length > 0 ? votes.get(sorted[0].id) ?? 0 : 0
  const hasLeader = leaderVotes > 0 && sorted.filter((c) => (votes.get(c.id) ?? 0) === leaderVotes).length === 1

  if (candidates.length === 0) {
    return <p className="text-sm text-[#898a8d] py-4 text-center">No candidates yet</p>
  }

  return (
    <div>
      <div className="divide-y divide-[#d6d1ca]/60">
        {sorted.map((c, i) => {
          const count = votes.get(c.id) ?? 0
          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0
          const isLeader = hasLeader && count === leaderVotes

          return (
            <div key={c.id} className="flex items-center gap-3 py-2.5">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 ${
                  RANK_BADGE[i] ?? "bg-[#f2f0ed] text-[#898a8d]"
                }`}
              >
                {i + 1}
              </div>
              <div className="w-8 h-8 rounded-full bg-[#17458f]/10 flex items-center justify-center text-[#17458f] font-bold text-[11px] flex-shrink-0">
                {getInitials(c.full_name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-[#54565a] truncate">{formatDisplayName(c)}</span>
                  {isLeader && <Crown size={13} className="text-[#f7a81b] flex-shrink-0" />}
                </div>
                {c.clubName && <p className="text-xs text-[#898a8d] truncate">{c.clubName}</p>}
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-sm font-bold text-[#17458f] tabular-nums">{count}</p>
                <p className="text-[10px] text-[#898a8d] tabular-nums">{pct}%</p>
              </div>
            </div>
          )
        })}
      </div>
      <p className="text-xs text-[#898a8d] pt-2.5">{totalVotes} total vote{totalVotes !== 1 ? "s" : ""} cast</p>
    </div>
  )
}
