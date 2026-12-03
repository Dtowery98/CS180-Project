"use client";
import Button from "@/components/ui/button";
import { highlightMatch, matchesSearch, normalizeSearch } from "@/utils/search-highlight";
type ClubCircleProps = {
    clubs: string[];          // NEW: the clubs to show (up to 6)
    totalMatches?: number;    // NEW: how many clubs match in total (for the "found N results" text)
    searchQuery?: string;
    selectedClubs: string[];
    onToggleClub?: (club: string) => void;  // leave out to show the circles read-only
    showResultCount?: boolean;              // false = hide the "found N results" text
    wave?: boolean;
};

export const CLUBS_PER_PAGE = 6;
export const LONG_CLUB_NAME_LENGTH = 30;

function ClubCircle({ clubs, totalMatches, searchQuery = "", selectedClubs, onToggleClub, showResultCount = true, wave = false }: ClubCircleProps){

     const query = normalizeSearch(searchQuery);
     const matchingClubs = clubs.filter((club) => matchesSearch(club, query));
     const slots = wave ? Array.from({ length: CLUBS_PER_PAGE }, (_, index) => clubs[index] ?? "") : clubs;

    return(
        <>
        <div className="grid min-h-0 w-full flex-1 place-items-center [container-type:size]">
        <div className="relative w-[min(100cqw,100cqh,560px)] aspect-square mx-auto [container-type:inline-size]">{
            slots.map((club, index) => {
                if (!wave && !matchingClubs.includes(club)) return null;
                const angle = (index * 60 - 90) * Math.PI / 180;
                const selected = selectedClubs.includes(club);
                const background = wave ? "bg-gray-50 data-selected:bg-[#73BBFF]" : selected ? "bg-[#73BBFF]" : "bg-gray-50";
                const circleClass = `w-full h-full rounded-full ${background} text-black text-[clamp(0.625rem,4.2cqw,1.25rem)] leading-tight px-[10%] flex items-center justify-center text-center`;
                const label = highlightMatch(club, query, selected);
                const WaveCircle = onToggleClub ? "button" : "div";
                return (
                    <div
                        key={wave ? index : club}
                        data-club-wave-slot={wave || undefined}
                        hidden={wave && !club}
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-[36%] h-[36%] hover:z-10"
                        style={{
                            left: `${50 + Math.cos(angle) * 32}%`,
                            top: `${50 + Math.sin(angle) * 32}%`,
                        }}
                    >
                        <div className="size-full">
                            {wave ? (
                                <WaveCircle
                                    type={onToggleClub ? "button" : undefined}
                                    onClick={onToggleClub && (() => onToggleClub(club))}
                                    aria-pressed={onToggleClub ? selected : undefined}
                                    data-club-wave-circle
                                    data-selected={selected || undefined}
                                    className={`${circleClass} ${onToggleClub ? "cursor-pointer" : ""}`}
                                >
                                    <span
                                        data-club-wave-label
                                        data-long={club.length > LONG_CLUB_NAME_LENGTH || undefined}
                                        className="min-w-0 wrap-anywhere data-long:text-[clamp(0.5rem,3.2cqw,0.95rem)]"
                                    >
                                        <span data-club-wave-text hidden={Boolean(query)}>{club}</span>
                                        {query && <span data-club-wave-highlight>{label}</span>}
                                    </span>
                                </WaveCircle>
                            ) : onToggleClub ? (
                                <Button
                                    text={label}
                                    onClick={() => onToggleClub(club)}
                                    className={circleClass}
                                />
                            ) : (
                                <div className={circleClass}>{label}</div>
                            )}
                        </div>
                    </div>
                );
            })
        }
        </div>
        </div>
        {showResultCount && (
               <h6 aria-live="polite" className="flex w-full shrink-0 flex-col justify-center text-sm text-[#B0B2B8] sm:text-base">
            {(totalMatches ?? matchingClubs.length) === 1
                ? "found only one result"
                : `found ${totalMatches ?? matchingClubs.length} results`}
        </h6>
        )}
        </>
    )
}

export default ClubCircle;
