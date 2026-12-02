"use client";
// "Clubs" heading + chips. In edit mode: a + button that opens the same
// SearchBar + ClubCircle picker as onboarding step 3, and an x on each chip.
import { useState } from "react";
import { Plus, X } from "lucide-react";
import ClubCircle from "@/components/onboardingNav/clubCircle";
import SearchBar from "@/components/ui/searchBar";
import { SCHEDULE_EVENT_COLORS } from "@/utils/schedule";
import ProfileModal from "./profileModal";

type ProfileClubsProps = {
  clubs: string[];    // the user's club names
  allClubs: string[]; // every club name, for the picker
  editing: boolean;
  onChange: (clubs: string[]) => void;
};

export default function ProfileClubs({ clubs, allClubs, editing, onChange }: ProfileClubsProps) {
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");

  // Same as onboarding: clubs containing the search text; the circle shows the first 6
  const q = query.trim().toLowerCase();
  const matches = allClubs.filter((club) => club.toLowerCase().includes(q));

  function toggle(club: string) {
    onChange(clubs.includes(club) ? clubs.filter((c) => c !== club) : [...clubs, club]);
  }

  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-2xl font-semibold text-[#fefefe]">Clubs</h2>
        {editing && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setPicking(true);
            }}
            aria-label="Add clubs"
            className="grid size-8 place-items-center rounded-full bg-control-light text-control-ink"
          >
            <Plus className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="panel-scrollbar max-h-56 overflow-y-auto rounded-3xl bg-calendar-surface p-4">
        {clubs.length === 0 ? (
          <p className="py-6 text-center text-sm text-label">{editing ? "Press + to add your clubs." : "No clubs yet."}</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {clubs.map((club, i) => (
              <li
                key={club}
                className={`relative flex min-w-0 items-center justify-center rounded-full px-5 py-3 text-sm font-semibold ${SCHEDULE_EVENT_COLORS[i % SCHEDULE_EVENT_COLORS.length]} ${editing ? "pr-9" : ""}`}
              >
                <span className="truncate">{club}</span>
                {editing && (
                  <button
                    type="button"
                    onClick={() => toggle(club)}
                    aria-label={`Remove ${club}`}
                    className="absolute right-2 rounded-full p-1 hover:bg-black/10"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Same picker as onboarding step 3 */}
      <ProfileModal open={picking} onClose={() => setPicking(false)} title="Pick clubs" className="max-w-[690px]">
        <div className="flex h-[min(620px,75dvh)] flex-col items-center gap-2 text-center">
          <SearchBar onQueryChange={setQuery} className="w-full max-w-[520px] shrink-0" />
          <ClubCircle
            clubs={matches.slice(0, 6)}
            totalMatches={matches.length}
            searchQuery={query}
            selectedClubs={clubs}
            onToggleClub={toggle}
          />
          <button
            type="button"
            onClick={() => setPicking(false)}
            className="mx-auto flex min-h-12 w-full max-w-[520px] shrink-0 items-center justify-center rounded-full border border-control-border bg-control-light px-4 py-3 text-base text-control-ink sm:text-xl"
          >
            Done ({clubs.length} {clubs.length === 1 ? "club" : "clubs"})
          </button>
        </div>
      </ProfileModal>
    </section>
  );
}