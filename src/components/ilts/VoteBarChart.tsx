import { Crown } from "lucide-react"

type Candidate = {
  id: string
  full_name: string
  clubName?: string | null
}

export function VoteBarChart({
  candidates,
  votes,
}: {
  candidates: Candidate[]
  votes: Map<string, number>
}) {
  const totalVotes = Array.from(votes.values()).reduce((sum, v) => sum + v, 0)
  const maxVotes = Math.max(1, ...candidates.map((c) => votes.get(c.id) ?? 0))
  const sorted = [...candidates].sort((a, b) => (votes.get(b.id) ?? 0) - (votes.get(a.id) ?? 0))
  const leaderVotes = sorted.length > 0 ? votes.get(sorted[0].id) ?? 0 : 0
  const hasLeader = leaderVotes > 0 && sorted.filter((c) => (votes.get(c.id) ?? 0) === leaderVotes).length === 1

  if (candidates.length === 0) {
    return <p className="text-sm text-[#898a8d] py-4 text-center">No candidates yet</p>
  }

  return (
    <div className="space-y-2.5">
      {sorted.map((c) => {
        const count = votes.get(c.id) ?? 0
        const pct = Math.round((count / maxVotes) * 100)
        const isLeader = hasLeader && count === leaderVotes

        return (
          <div key={c.id} className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {isLeader && <Crown size={12} className="text-[#f7a81b] flex-shrink-0" />}
                <span className="text-sm font-medium text-[#54565a] truncate">{c.full_name}</span>
                {c.clubName && <span className="text-xs text-[#898a8d] truncate">· {c.clubName}</span>}
              </div>
              <span className="text-xs font-semibold text-[#17458f] flex-shrink-0 tabular-nums">
                {count} vote{count !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="h-7 rounded-full bg-[#17458f]/8 relative overflow-hidden">
              <div
                className={`h-full rounded-full bg-[#17458f] transition-all duration-500 ease-out ${
                  isLeader ? "ring-2 ring-[#f7a81b] ring-inset" : ""
                }`}
                style={{ width: `${Math.max(pct, count > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        )
      })}
      <p className="text-xs text-[#898a8d] pt-1">{totalVotes} total vote{totalVotes !== 1 ? "s" : ""} cast</p>
    </div>
  )
}
