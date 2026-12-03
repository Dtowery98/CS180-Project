"use client";
// Pop-up listing a student's clubs in the same circle layout as onboarding step 3.
// 6 clubs per page; "Show more" moves to the next set of circles.
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import ClubCircle from "@/components/onboardingNav/clubCircle";
import ProfileModal from "@/components/profilePage/profileModal";

const CLUBS_PER_PAGE = 6;

type ClubsModalProps = {
    open: boolean;
    onClose: () => void;
    name: string | null;   // whose clubs these are
    clubs: string[];       // club names
    loading: boolean;
};

export default function ClubsModal({ open, onClose, name, clubs, loading }: ClubsModalProps) {
    return (
        <ProfileModal
            open={open}
            onClose={onClose}
            title={name ? `${name}'s clubs` : "Clubs"}
            className="max-w-[690px]"
        >
            <div className="flex h-[min(62dvh,560px)] flex-col items-center gap-3 text-center">
                {loading ? (
                    <p className="m-auto text-[#B0B2B8]">Loading…</p>
                ) : clubs.length === 0 ? (
                    <p className="m-auto text-[#B0B2B8]">No clubs yet</p>
                ) : (
                    // ProfileModal only renders this while open, so the page starts at 1 on every open
                    <ClubPages clubs={clubs} />
                )}
            </div>
        </ProfileModal>
    );
}

function ClubPages({ clubs }: { clubs: string[] }) {
    const [page, setPage] = useState(0);

    const pages: string[][] = [];
    for (let i = 0; i < clubs.length; i += CLUBS_PER_PAGE) {
        pages.push(clubs.slice(i, i + CLUBS_PER_PAGE));
    }
    const pageCount = pages.length;
    const isLastPage = page === pageCount - 1;

    return (
        <>
            <AnimatePresence mode="wait" initial={false}>
                <motion.div
                    key={page}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    variants={{
                        hidden: {},
                        show: {},
                        // let every circle finish leaving before the next set comes in
                        exit: { transition: { when: "afterChildren" } },
                    }}
                    className="flex min-h-0 w-full flex-1 flex-col"
                >
                    <ClubCircle clubs={pages[page]} selectedClubs={[]} showResultCount={false} />
                </motion.div>
            </AnimatePresence>

            {pageCount > 1 && (
                <>
                    <button
                        type="button"
                        onClick={() => setPage((previous) => (previous + 1) % pageCount)}
                        className="group flex shrink-0 cursor-pointer flex-col items-center gap-1 text-sm font-medium text-[#fafafa] sm:text-base"
                    >
                        <span>{isLastPage ? "Back to start" : "Show more"}</span>
                        {/* arrow shape: shaft + head, cut out with a clip-path */}
                        <span
                            aria-hidden="true"
                            className="block h-8 w-20 bg-control-light transition-transform duration-200 group-hover:translate-x-1.5 [clip-path:polygon(0_32%,64%_32%,64%_0,100%_50%,64%_100%,64%_68%,0_68%)]"
                        />
                    </button>
                    <p aria-live="polite" className="shrink-0 text-sm text-[#B0B2B8]">
                        {page + 1} / {pageCount}
                    </p>
                </>
            )}
        </>
    );
}
