import { XIcon } from "./icons";

// Colors cycle by position. Full strings so Tailwind sees them.
const CLUB_COLORS = ["bg-lime-300", "bg-indigo-300", "bg-orange-500", "bg-red-500", "bg-teal-400"];

type ClubChipsProps = {
  clubs: string[];
  onRemove?: (club: string) => void;
  emptyText?: string;
};

export default function ClubChips({ clubs, onRemove, emptyText = "No clubs yet." }: ClubChipsProps) {
  return (
    <div className="panel-scrollbar max-h-56 overflow-y-auto rounded-3xl bg-[#111] p-4">
      {clubs.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">{emptyText}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {clubs.map((club, i) => (
            <li
              key={club}
              className={`relative flex min-w-0 items-center justify-center rounded-full px-5 py-3 text-sm font-medium text-black ${CLUB_COLORS[i % CLUB_COLORS.length]} ${onRemove ? "pr-9" : ""}`}
            >
              <span className="truncate">{club}</span>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(club)}
                  aria-label={`Remove ${club}`}
                  className="absolute right-2 rounded-full p-1 hover:bg-black/10"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}