"use client";

import { useCallback, useState } from "react";
import NumberFlow from "@number-flow/react";
import { useReducedMotion } from "motion/react";
import ChatBubble from "../ui/chatBubble";
import DiscoveryPortrait, { createPortraitMotion, EmptyPortraitSpot, type PortraitSpot } from "./discoveryPortrait";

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

function CirclePattern({ people, selectedId, onSelect, reducedMotion }: CirclePatternProps) {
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
            {circleSpots.map((spot, slot) => (
                placements.some((placement) => placement.slot === slot) ? null : <EmptyPortraitSpot key={slot} spot={spot} />
            ))}
            {placements.map((placement) => {
                const person = visible.get(placement.id);
                if (!person) return null;
                return (
                    <DiscoveryPortrait
                        key={person.id}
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
                        onPointerEnter={() => setHoveredId(person.id)}
                        onPointerLeave={() => setHoveredId(null)}
                        onFocus={(event) => {
                            if (event.currentTarget.matches(":focus-visible")) setFocusedId(person.id);
                        }}
                        onBlur={() => setFocusedId(null)}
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
}
export default function DiscoveryCircle({ people, selectedId, onSelect }: CircleProps) {
    const reducedMotion = Boolean(useReducedMotion());
    const uniquePeople = [...new Map(people.map((person) => [person.id, person])).values()];
    const activeId = uniquePeople.find((person) => person.id === selectedId)?.id ?? uniquePeople[0]?.id ?? null;
    const groups = [];
    for (let offset = 0; offset < Math.max(1, uniquePeople.length); offset += circleSpots.length) {
        groups.push(
            <CirclePattern
                key={offset}
                people={uniquePeople.slice(offset, offset + circleSpots.length)}
                selectedId={activeId}
                onSelect={onSelect}
                reducedMotion={reducedMotion}
            />
        );
    }

    return (
        <section className="min-h-0 min-w-0">
            <div className="mx-auto flex h-full w-full max-w-[520px] flex-col">
                <div className="flex min-h-0 flex-1 items-start justify-center [container-type:size]">
                    <div className="@container relative aspect-[471/555] w-[min(100%,84.86cqh)] overflow-hidden rounded-[min(50px,8cqh)] bg-circle-surface">
                        <div
                            role="region"
                            aria-label="Your Circle portraits"
                            tabIndex={0}
                            className="panel-scrollbar absolute top-0 right-1 bottom-[10%] left-0 overflow-x-hidden overflow-y-auto overscroll-y-contain [&>*+*]:-mt-[8cqw]"
                        >
                            {groups}
                        </div>
                        {groups.length > 1 && (
                            <div aria-hidden="true" className="pointer-events-none absolute right-4 bottom-[10%] left-0 h-[8%] bg-linear-to-b from-transparent to-circle-surface" />
                        )}
                        <p className="absolute inset-x-0 bottom-0 flex h-[10%] items-center justify-center bg-circle-surface text-center text-[5.096cqw] leading-tight text-label">
                            click to view schedule
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}

