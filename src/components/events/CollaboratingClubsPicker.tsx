import { useState } from "react"
import { Search, Users2 } from "lucide-react"
import type { Club } from "@/types"

interface CollaboratingClubsPickerProps {
  clubs: Club[]
  hostClubId: string | undefined
  selected: string[]
  onChange: (ids: string[]) => void
}

const TYPE_ORDER: Club["club_type"][] = ["Interact", "Rotaract", "Rotary"]

export function CollaboratingClubsPicker({ clubs, hostClubId, selected, onChange }: CollaboratingClubsPickerProps) {
  const [search, setSearch] = useState("")

  const selectable = clubs.filter((c) => c.id !== hostClubId)
  const term = search.toLowerCase().trim()
  const filtered = term ? selectable.filter((c) => c.club_name.toLowerCase().includes(term)) : selectable

  function toggle(clubId: string) {
    if (selected.includes(clubId)) {
      onChange(selected.filter((id) => id !== clubId))
    } else {
      onChange([...selected, clubId])
    }
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-[#54565a] flex items-center gap-1.5">
        <Users2 size={13} />
        Collaborating clubs{" "}
        <span className="text-[#898a8d] font-normal">(optional)</span>
      </label>

      <div className="relative">
        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#898a8d]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search clubs…"
          className="w-full h-9 pl-8 pr-3 text-sm border border-[#d0cfcd] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17458f]/20 focus:border-[#17458f] transition-colors"
        />
      </div>

      <div className="border border-[#d0cfcd] rounded-lg max-h-56 overflow-y-auto divide-y divide-gray-100">
        {filtered.length === 0 ? (
          <p className="text-sm text-[#898a8d] text-center py-6">No clubs match your search.</p>
        ) : (
          TYPE_ORDER.map((type) => {
            const group = filtered.filter((c) => c.club_type === type)
            if (group.length === 0) return null
            return (
              <div key={type} className="p-2">
                <p className="text-[10px] font-semibold text-[#17458f] uppercase tracking-wide px-1 py-1">
                  {type} Clubs
                </p>
                {group.map((c) => (
                  <label
                    key={c.id}
                    className="flex items-center gap-2 px-1.5 py-1.5 rounded-md hover:bg-[#17458f]/5 cursor-pointer text-sm text-[#54565a]"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(c.id)}
                      onChange={() => toggle(c.id)}
                      className="h-4 w-4 rounded border-[#d0cfcd] text-[#17458f] focus:ring-[#17458f]/30"
                    />
                    {c.club_name}
                  </label>
                ))}
              </div>
            )
          })
        )}
      </div>

      {selected.length > 0 && (
        <p className="text-xs text-[#898a8d]">
          {selected.length} collaborating club{selected.length !== 1 ? "s" : ""} selected — their members will see this event and can be assigned as coordinator; their BOD are eligible for auto-listed volunteer hours.
        </p>
      )}
    </div>
  )
}
