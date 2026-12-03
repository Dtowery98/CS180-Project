"use client";
import { motion, useReducedMotion, type Variants } from "motion/react";
import Button from "@/components/ui/button";
import { highlightMatch, matchesSearch, normalizeSearch } from "@/utils/search-highlight";
type ClubCircleProps = {
    clubs: string[];          // NEW: the clubs to show (up to 6)
    totalMatches?: number;    // NEW: how many clubs match in total (for the "found N results" text)
    searchQuery?: string;
    selectedClubs: string[];
    onToggleClub?: (club: string) => void;  // leave out to show the circles read-only
    showResultCount?: boolean;              // false = hide the "found N results" text
};

// Each circle pops in/out one after another around the ring.
// Only plays when a parent motion element sets initial/animate/exit (e.g. the Clubs pop-up).
const circleVariants: Variants = {
    hidden: { opacity: 0, scale: 0.4 },
    show: (index: number) => ({
        opacity: 1,
        scale: 1,
        transition: { type: "spring", stiffness: 320, damping: 24, delay: index * 0.06 },
    }),
    exit: (index: number) => ({
        opacity: 0,
        scale: 0.4,
        transition: { duration: 0.18, ease: "easeIn", delay: index * 0.04 },
    }),
};

const fadeVariants: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { duration: 0.2 } },
    exit: { opacity: 0, transition: { duration: 0.15 } },
};

function ClubCircle({ clubs, totalMatches, searchQuery = "", selectedClubs, onToggleClub, showResultCount = true }: ClubCircleProps){

     const query = normalizeSearch(searchQuery);
     const matchingClubs = clubs.filter((club) => matchesSearch(club, query));
     const reduceMotion = useReducedMotion();

    return(
        <>
        <div className="grid min-h-0 w-full flex-1 place-items-center [container-type:size]">
        <div className="relative w-[min(100cqw,100cqh,560px)] aspect-square mx-auto [container-type:inline-size]">{
            clubs.map((club, index) => {
                if (!matchingClubs.includes(club)) return null;
                const angle = (index * 60 - 90) * Math.PI / 180;
                const circleClass = `w-full h-full rounded-full ${selectedClubs.includes(club) ? "bg-[#73BBFF]" : "bg-gray-50"} text-black text-[clamp(0.625rem,4.2cqw,1.25rem)] leading-tight px-[10%] flex items-center justify-center text-center`;
                const label = highlightMatch(club, query, selectedClubs.includes(club));
                return (
                    <div
                        key={club}
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-[36%] h-[36%] hover:z-10"
                        style={{
                            left: `${50 + Math.cos(angle) * 32}%`,
                            top: `${50 + Math.sin(angle) * 32}%`,
                        }}
                    >
                        <motion.div
                            custom={index}
                            variants={reduceMotion ? fadeVariants : circleVariants}
                            className="size-full"
                        >
                            {onToggleClub ? (
                                <Button
                                    text={label}
                                    onClick={() => onToggleClub(club)}
                                    className={circleClass}
                                />
                            ) : (
                                <div className={circleClass}>{label}</div>
                            )}
                        </motion.div>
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
