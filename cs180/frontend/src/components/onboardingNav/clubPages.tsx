"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ArrowRight } from "lucide-react";
import ClubCircle, { CLUBS_PER_PAGE, LONG_CLUB_NAME_LENGTH } from "./clubCircle";
import styles from "./clubPages.module.css";
type ClubPagesProps = {
    clubs: string[];
    selectedClubs?: string[];
    onToggleClub?: (club: string) => void;
    searchQuery?: string;
    modal?: boolean;
};

export default function ClubPages({ clubs, selectedClubs = [], onToggleClub, searchQuery = "", modal = false }: ClubPagesProps) {
    const [page, setPage] = useState(0);
    const ring = useRef<HTMLDivElement>(null);
    const animation = useRef<gsap.Context | null>(null);
    const pageCount = Math.ceil(clubs.length / CLUBS_PER_PAGE);
    const currentPage = Math.min(page, Math.max(0, pageCount - 1));
    const paginated = pageCount > 1;

    useLayoutEffect(() => () => {
        animation.current?.revert();
        animation.current = null;
    }, []);

    useLayoutEffect(() => {
        ring.current?.querySelectorAll<HTMLElement>("[data-club-wave-highlight]").forEach((highlight) => {
            highlight.previousElementSibling?.setAttribute("hidden", "");
            highlight.hidden = false;
        });
    }, [currentPage]);

    function changePage(direction: -1 | 1) {
        if (animation.current || !ring.current) return;

        const nextPage = (currentPage + direction + pageCount) % pageCount;
        const nextClubs = clubs.slice(nextPage * CLUBS_PER_PAGE, (nextPage + 1) * CLUBS_PER_PAGE);
        const slots = Array.from(ring.current.querySelectorAll<HTMLElement>("[data-club-wave-slot]")).map((slot) => ({
            slot,
            circle: slot.querySelector<HTMLElement>("[data-club-wave-circle]")!,
            label: slot.querySelector<HTMLElement>("[data-club-wave-label]")!,
            text: slot.querySelector<HTMLElement>("[data-club-wave-text]")!,
            highlight: slot.querySelector<HTMLElement>("[data-club-wave-highlight]"),
        }));

        function swapLabel(index: number) {
            const { slot, circle, label, text, highlight } = slots[index];
            const club = nextClubs[index] ?? "";
            const selected = selectedClubs.includes(club);
            text.textContent = club;
            if (highlight) {
                highlight.hidden = true;
                text.hidden = false;
            }
            label.toggleAttribute("data-long", club.length > LONG_CLUB_NAME_LENGTH);
            circle.toggleAttribute("data-selected", selected);
            if (onToggleClub) circle.setAttribute("aria-pressed", String(selected));
            slot.hidden = !club;
        }

        function finish() {
            for (const { circle, label } of slots) {
                circle.style.removeProperty("transform");
                label.style.removeProperty("transform");
                label.style.removeProperty("opacity");
            }
            animation.current = null;
            setPage(nextPage);
        }

        animation.current = gsap.context(() => {
            if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
                slots.forEach((_, index) => swapLabel(index));
                setPage(nextPage);
                gsap.fromTo(slots.slice(0, nextClubs.length).map(({ label }) => label),
                    { opacity: 0 }, { opacity: 1, duration: 0.15, onComplete: finish });
                return;
            }

            const timeline = gsap.timeline({ onComplete: finish });
            slots.forEach(({ slot, circle, label }, index) => {
                const start = (direction === 1 ? index : slots.length - 1 - index) * 0.1;
                const swap = start + 0.2;
                if (!nextClubs[index]) {
                    if (!slot.hidden) timeline.call(swapLabel, [index], swap);
                    return;
                }

                timeline.to(circle, { scale: 1.14, duration: 0.2, ease: "power2.out" }, start);
                if (!slot.hidden) timeline.to(label, { y: -16, opacity: 0, duration: 0.18 }, start);
                timeline.call(swapLabel, [index], swap)
                    .fromTo(label, { y: 16, opacity: 0 }, {
                        y: 0, opacity: 1, duration: 0.3, ease: "power2.out", immediateRender: false,
                    }, swap)
                    .to(circle, { scale: 1, duration: 0.8, ease: "elastic.out(1, 0.5)" }, swap);
            });
        }, ring.current);
    }

    return (
        <>
            <div className={`flex min-h-0 w-full flex-1 flex-col ${modal && paginated ? `${styles.modalSpacing} pb-[68px] sm:pb-[72px]` : ""}`}>
                <div ref={ring} className="relative flex min-h-0 flex-1 items-stretch">
                    {paginated && <ClubPageArrow direction={-1} onNavigate={changePage} />}
                    <div className="flex min-w-0 flex-1 flex-col">
                        <ClubCircle
                            clubs={clubs.slice(currentPage * CLUBS_PER_PAGE, (currentPage + 1) * CLUBS_PER_PAGE)}
                            totalMatches={clubs.length}
                            searchQuery={searchQuery}
                            selectedClubs={selectedClubs}
                            onToggleClub={onToggleClub && ((club) => {
                                if (!animation.current) onToggleClub(club);
                            })}
                            showResultCount={!modal}
                            wave
                        />
                    </div>
                    {paginated && <ClubPageArrow direction={1} onNavigate={changePage} />}
                </div>
            </div>
            {paginated && (
                <p className="shrink-0 text-sm text-[#B0B2B8]" aria-live="polite" aria-atomic="true">
                    <span className="sr-only">Page </span>{currentPage + 1} / {pageCount}
                </p>
            )}
        </>
    );
}

function ClubPageArrow({ direction, onNavigate }: { direction: -1 | 1; onNavigate: (direction: -1 | 1) => void }) {
    const [playing, setPlaying] = useState(false);
    const tapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const previous = direction === -1;

    useEffect(() => () => clearTimeout(tapTimer.current), []);

    return (
        <div className={`${styles.arrowSlot} ${previous ? styles.previous : styles.next}`}>
            <button
                type="button"
                aria-label={previous ? "Previous clubs" : "Next clubs"}
                className={`${styles.arrowButton} ${playing ? styles.play : ""}`}
                onClick={(event) => {
                    const pointerType = (event.nativeEvent as PointerEvent).pointerType;
                    if (pointerType === "touch" || pointerType === "pen") {
                        clearTimeout(tapTimer.current);
                        setPlaying(true);
                        tapTimer.current = setTimeout(() => setPlaying(false), 900);
                    }
                    onNavigate(direction);
                }}
            >
                <span className={styles.line} aria-hidden="true" />
                <ArrowRight className={styles.arrow} size={16} strokeWidth={2.7} aria-hidden="true" />
            </button>
        </div>
    );
}

