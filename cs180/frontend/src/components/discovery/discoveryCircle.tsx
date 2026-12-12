"use client";

import { Fragment, memo, useMemo, useCallback, useEffect, useRef, useState } from "react";
import NumberFlow from "@number-flow/react";
import { useReducedMotion } from "motion/react";
import Image from "next/image";
import Button from "../ui/button";
import ChatBubble from "../ui/chatBubble";
import DiscoveryPortrait, { createPortraitMotion, type PortraitSpot } from "./discoveryPortrait";

// One person shown in the circle
export type CirclePerson = {
    id: string;
    name: string;
    avatarUrl: string | null;
    sharedCourses: string[];
    sharedFreeHours: number;
};

// The 6 spots on Ahmed's card (percentages of the 471 × 555 Figma card).
// Spot 2 is the big, highlighted one.
const circleSpots: PortraitSpot[] = [
    { left: 35.142, top: 67.706, placeholder: "/Circular-visual-01.svg" },
    { left: 32.794, top: 2.831,  placeholder: "/Circular-visual-02.svg" },
    { left: 50.318, top: 36.488, placeholder: "/Circular-visual-03.svg", big: true },
    { left: 59.361, top: 10.959, placeholder: "/Circular-visual-04.svg" },
    { left: 10.293, top: 49.378, placeholder: "/Circular-visual-05.svg" },
    { left: 6.408,  top: 17.4,   placeholder: "/Circular-visual-06.svg" },
];

const HIGHLIGHTED_SPOT = 2;
const FILL_ORDER = [HIGHLIGHTED_SPOT, 0, 1, 3, 4, 5];

type CircleProps = {
    people: CirclePerson[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    onHover?: (id: string | null) => void;
};

type Placement = {
    id: string;
    slot: number;
    placeholder: string;
    values: ReturnType<typeof createPortraitMotion>;
};

function createPlacement(id: string, slot: number): Placement {
    const spot = circleSpots[slot];
    return { id, slot, placeholder: spot.placeholder, values: createPortraitMotion(spot) };
}

function arrange(previous: Placement[], visible: Map<string, CirclePerson>, featuredId: string | undefined) {
    const retained = previous.filter(({ id }) => visible.has(id));
    const incoming = retained.find(({ id }) => id === featuredId);
    const placements = retained.map((portrait) => {
        if (portrait === incoming) return { ...portrait, slot: HIGHLIGHTED_SPOT };
        if (portrait.slot === HIGHLIGHTED_SPOT) {
            const slot = incoming?.slot ?? FILL_ORDER.find((candidate) => !retained.some((entry) => entry.slot === candidate));
            if (slot !== undefined) return { ...portrait, slot };
        }
        return portrait;
    });
    if (featuredId !== undefined && !incoming) placements.push(createPlacement(featuredId, HIGHLIGHTED_SPOT));
    const openSlots = FILL_ORDER.filter((slot) => !placements.some((portrait) => portrait.slot === slot));
    for (const id of visible.keys()) {
        if (!placements.some((portrait) => portrait.id === id)) {
            const slot = openSlots.shift();
            if (slot !== undefined) placements.push(createPlacement(id, slot));
        }
    }
    return placements;
}

type CirclePatternProps = CircleProps & {
    reducedMotion: boolean;
};

const CirclePattern = memo(function CirclePattern({ people, selectedId, onSelect, onHover, reducedMotion }: CirclePatternProps) {
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const [focusedId, setFocusedId] = useState<string | null>(null);
    const [movingPortraits, setMovingPortraits] = useState(0);
    const onAnimationChange = useCallback((delta: 1 | -1) => {
        setMovingPortraits((count) => count + delta);
    }, []);
    const visible = new Map(people.map((person) => [person.id, person]));
    const selected = selectedId === null ? undefined : visible.get(selectedId);
    const [placements, setPlacements] = useState(() => arrange([], visible, selected?.id ?? people[0]?.id));
    const featured = placements.find(({ slot }) => slot === HIGHLIGHTED_SPOT);
    const featuredId = selected?.id ?? (featured && visible.has(featured.id) ? featured.id : people[0]?.id);
    if (featured?.id !== featuredId || placements.length !== visible.size || placements.some(({ id }) => !visible.has(id))) {
        setPlacements(arrange(placements, visible, featuredId));
    }
    const showBubble = movingPortraits === 0 && selected && (hoveredId === selected.id || focusedId === selected.id);

    return (
        <div className="relative h-full w-full [container-type:size]">
            {placements.map((placement) => {
                const person = visible.get(placement.id);
                if (!person) return null;
                return (
                    <DiscoveryPortrait
                        key={person.id}
                        profileId={person.id}
                        name={person.name}
                        image={person.avatarUrl ?? placement.placeholder}
                        spot={circleSpots[placement.slot]}
                        values={placement.values}
                        selected={person.id === selectedId}
                        showRing={selected !== undefined}
                        reducedMotion={reducedMotion}
                        onAnimationChange={onAnimationChange}
                        onClick={() => {
                            if (person.id !== selectedId) onSelect(person.id);
                        }}
                        onPointerEnter={() => {
                            setHoveredId(person.id);
                            onHover?.(person.id);
                        }}
                        onPointerLeave={() => {
                            setHoveredId(null);
                            onHover?.(null);
                        }}
                        onFocus={(event) => {
                            if (event.currentTarget.matches(":focus-visible")) {
                                setFocusedId(person.id);
                                onHover?.(person.id);
                            }
                        }}
                        onBlur={() => { setFocusedId(null); onHover?.(null); }}
                    />
                );
            })}
            {selected && (
                <ChatBubble className={`pointer-events-none absolute left-[0.64%] top-[30.63%] z-10 w-[51.9%] ${showBubble ? "" : "invisible"}`}>
                    {selected.sharedCourses.length > 0 && (
                        <p className="text-[0.875em]">{selected.sharedCourses.slice(0, 2).join(" + ")} together :)</p>
                    )}
                    <p className="whitespace-nowrap">
                        <NumberFlow value={showBubble ? selected.sharedFreeHours : 0} className="font-semibold tabular-nums" />
                        {selected.sharedFreeHours === 1 ? " shared free hour" : " shared free hours"}
                    </p>
                </ChatBubble>
            )}
        </div>
    );
}, (prev, next) =>
    prev.selectedId === next.selectedId && prev.reducedMotion === next.reducedMotion &&
    prev.onSelect === next.onSelect && prev.onHover === next.onHover &&
    prev.people.length === next.people.length && prev.people.every((p, i) => {
        const other = next.people[i];
        return p.id === other.id && p.name === other.name && p.avatarUrl === other.avatarUrl &&
            p.sharedCourses === other.sharedCourses && p.sharedFreeHours === other.sharedFreeHours;
    })
);

type ReusedPortrait = { id: string; image: string };

// Which people the circle shows: everyone ranked for you, or only your friends
export type CircleView = "forYou" | "friends";

const VIEW_TABS: { value: CircleView; label: string }[] = [
    { value: "forYou", label: "For You" },
    { value: "friends", label: "Friends" },
];

export type DiscoveryCircleProps = CircleProps & {
    view?: CircleView;
    onViewChange?: (view: CircleView) => void;
    feedVersion?: number;
    loading?: boolean;
    onRevealMore?: () => void;
    onPrefetchMore?: () => void;
    onFriendsLoadRetry?: () => void;
    onAddClasses?: () => void;
    filtered?: boolean;
};

export default function DiscoveryCircle({
    people, selectedId, onSelect, onHover, view = "forYou", onViewChange, feedVersion = 0, loading = false, onRevealMore, onPrefetchMore, onFriendsLoadRetry, onAddClasses, filtered = false,
}: DiscoveryCircleProps) {
    const reducedMotion = Boolean(useReducedMotion());
    const peopleById = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
    const uniquePeople = useMemo(() => [...peopleById.values()], [peopleById]);
    const activeIndex = Math.max(0, uniquePeople.findIndex((person) => person.id === selectedId));
    const activeId = uniquePeople[activeIndex]?.id ?? null;
    const scrollRef = useRef<HTMLDivElement>(null);
    const revealRef = useRef<HTMLSpanElement>(null);
    const viewed = useRef<{ scroller: HTMLDivElement; groups: Set<Element> } | null>(null);
    const [reused, setReused] = useState<{ feed: string; lastId: string; gapCount: number; portraits: ReusedPortrait[] }>();
    const [selectedCopyId, setSelectedCopyId] = useState<string | null>(null);
    const feed = `${view}:${feedVersion}`;
    const hasMore = onRevealMore !== undefined;
    const showEmpty = !loading && !hasMore && !onFriendsLoadRetry && uniquePeople.length === 0;
    const groupSize = circleSpots.length;
    const groupCount = Math.ceil(uniquePeople.length / groupSize);
    const finalGroupSize = uniquePeople.length % groupSize;
    const gapCount = finalGroupSize ? groupSize - finalGroupSize : 0;
    const lastId = !hasMore && groupCount > 1 && gapCount ? uniquePeople.at(-1)?.id : undefined;

    useEffect(() => {
        const scroller = scrollRef.current;
        const marker = revealRef.current;
        if (!scroller || !marker || !onRevealMore || typeof IntersectionObserver === "undefined") return;

        let watching = true;
        const observer = new IntersectionObserver((entries) => {
            if (!watching || !entries.some((entry) => entry.isIntersecting)) return;
            watching = false;
            observer.disconnect();
            onRevealMore();
        }, { root: scroller, rootMargin: "0px 0px 600px 0px" });
        observer.observe(marker);
        return () => {
            watching = false;
            observer.disconnect();
        };
    }, [feed, groupCount, onRevealMore]);

    useEffect(() => {
        const scroller = scrollRef.current;
        const marker = revealRef.current;
        if (!scroller || !marker || !onPrefetchMore || typeof IntersectionObserver === "undefined") return;

        let watching = true;
        const observer = new IntersectionObserver((entries) => {
            if (!watching || !entries.some((entry) => entry.isIntersecting)) return;
            watching = false;
            observer.disconnect();
            onPrefetchMore();
        }, { root: scroller, rootMargin: "0px 0px 1500px 0px" });
        observer.observe(marker);
        return () => {
            watching = false;
            observer.disconnect();
        };
    }, [feed, groupCount, onPrefetchMore]);

    useEffect(() => {
        const scroller = scrollRef.current;
        if (!scroller || (!hasMore && lastId === undefined) || typeof IntersectionObserver === "undefined") return;

        const groups = Array.from(scroller.children).filter((child) => child !== revealRef.current);
        const finalGroup = lastId === undefined ? undefined : groups.at(-1);
        if (viewed.current?.scroller !== scroller) viewed.current = { scroller, groups: new Set() };
        const viewedGroups = viewed.current.groups;
        let watching = true;
        let finalGroupVisible = false;
        const visibleThreshold = 0.5;
        const observer = new IntersectionObserver((entries) => {
            if (!watching) return;
            for (const { target, intersectionRatio } of entries) {
                const isVisible = intersectionRatio >= visibleThreshold;
                if (target === finalGroup) finalGroupVisible = isVisible;
                else if (isVisible) viewedGroups.add(target);
            }
            if (!finalGroupVisible || viewedGroups.size === 0) return;

            // Use the displayed photos, including the fallback art for profiles without an upload.
            const available: ReusedPortrait[] = [];
            for (const group of viewedGroups) {
                if (group === finalGroup || !scroller.contains(group)) continue;
                for (const button of group.querySelectorAll<HTMLButtonElement>("button[data-profile-id]")) {
                    const id = button.dataset.profileId;
                    const image = button.querySelector("img")?.src;
                    if (id && image) available.push({ id, image });
                }
            }
            if (!available.length || lastId === undefined) return;
            const portraits: ReusedPortrait[] = [];
            while (available.length > 0 && portraits.length < gapCount) {
                const index = Math.floor(Math.random() * available.length);
                portraits.push(available.splice(index, 1)[0]);
            }

            watching = false;
            setReused({ feed, lastId, gapCount, portraits });
            observer.disconnect();
        }, { root: scroller, threshold: visibleThreshold });

        for (const group of groups) observer.observe(group);
        return () => {
            watching = false;
            observer.disconnect();
        };
    }, [feed, gapCount, groupCount, hasMore, lastId]);

    const finalOffset = Math.floor((uniquePeople.length - 1) / groupSize) * groupSize;
    const finalIds = new Set(uniquePeople.slice(finalOffset).map((person) => person.id));
    const repeatedPeople: CirclePerson[] = [];
    if (reused && reused.feed === feed && reused.lastId === lastId && reused.gapCount === gapCount) {
        for (const { id, image } of reused.portraits) {
            const person = peopleById.get(id);
            if (person && !finalIds.has(id)) repeatedPeople.push({ ...person, avatarUrl: person.avatarUrl ?? image });
        }
    }
    const repeatedIds = new Set(repeatedPeople.map((person) => person.id));
    const selectedOffset = selectedCopyId !== null && selectedCopyId === activeId && repeatedIds.has(selectedCopyId)
        ? finalOffset
        : Math.floor(activeIndex / groupSize) * groupSize;
    const selectOriginal = useCallback((id: string) => {
        setSelectedCopyId(null);
        onSelect(id);
    }, [onSelect]);
    const groups = [];
    for (let offset = 0; offset < uniquePeople.length; offset += groupSize) {
        const isFinalGroup = offset === finalOffset;
        const groupPeople = uniquePeople.slice(offset, offset + groupSize);
        if (isFinalGroup) groupPeople.push(...repeatedPeople);
        groups.push(
            <CirclePattern
                key={offset}
                people={groupPeople}
                selectedId={offset === selectedOffset ? activeId : null}
                onSelect={!repeatedIds.size ? selectOriginal : (id) => {
                    setSelectedCopyId(isFinalGroup && repeatedIds.has(id) ? id : null);
                    if (id !== activeId) onSelect(id);
                }}
                onHover={onHover}
                reducedMotion={reducedMotion}
            />
        );
    }

    return (
        <section className="min-h-0 min-w-0">
            <div className="mx-auto flex h-full w-full max-w-[520px] flex-col md:max-w-none">
                {onViewChange && (
                    <div role="tablist" aria-label="Circle view" className="mx-auto mb-2 flex shrink-0 gap-1 rounded-full border border-field-border bg-field p-1">
                        {VIEW_TABS.map((tab, index) => {
                            const active = tab.value === view;
                            return (
                                <Fragment key={tab.value}>
                                {index > 0 && <span aria-hidden="true" className="my-1 w-px self-stretch bg-field-border" />}
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => {
                                        if (!active) onViewChange(tab.value);
                                    }}
                                    className={`rounded-full px-4 py-1 text-sm font-medium transition-colors ${active ? "bg-background text-foreground shadow-sm" : "text-label hover:text-foreground"}`}
                                >
                                    {tab.label}
                                </button>
                                </Fragment>
                            );
                        })}
                    </div>
                )}
                <div className="flex min-h-0 flex-1 items-start justify-center [container-type:size]">
                    <div className="@container relative h-full w-[min(100%,84.86cqh)] overflow-hidden rounded-[min(50px,8cqh)] border border-field-border bg-circle-surface">
                        {onFriendsLoadRetry && (
                            <div className="absolute inset-0 z-10 grid place-content-center gap-2 px-4 text-center text-sm text-label">
                                <p role="status">Couldn&apos;t load your friends.</p>
                                <button type="button" onClick={onFriendsLoadRetry} className="underline">Retry</button>
                            </div>
                        )}
                        {showEmpty && (
                            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-[10cqw] text-center">
                                <Image src="/onboarding/schedule/brand-symbol.svg" alt="" width={30} height={33} className="h-auto w-[clamp(26px,11cqw,52px)] opacity-25" />
                                <p className="text-balance text-[clamp(13px,4.5cqw,20px)] text-label">
                                    {filtered ? "No people match this search." : view === "friends"
                                        ? "No friends yet. Add people from For You!"
                                        : "Add your classes to see people in For You."}
                                </p>
                                {view === "forYou" && !filtered && onAddClasses && (
                                    <Button text="Add classes" onClick={onAddClasses} className="min-h-10 rounded-full bg-control-light px-5 text-sm font-semibold text-control-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground" />
                                )}
                            </div>
                        )}
                        <div
                            key={feed}
                            ref={scrollRef}
                            role="region"
                            aria-label="Your Circle portraits"
                            tabIndex={uniquePeople.length > 0 ? 0 : -1}
                            className="panel-scrollbar absolute inset-0 right-1 overflow-x-hidden overflow-y-auto overscroll-y-contain pb-[18cqw] [&>div+div]:-mt-[8cqw]"
                        >
                            {groups}
                            {hasMore && <span ref={revealRef} aria-hidden="true" className="block h-px" />}
                        </div>
                        {uniquePeople.length > 0 && <p className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-[18cqw] items-end justify-center bg-linear-to-b from-transparent via-background/85 to-background pb-[3cqw] text-center text-[clamp(13px,4.5cqw,22px)] leading-tight text-label">
                            click to view schedule
                        </p>}
                    </div>
                </div>
            </div>
        </section>
    );
}

