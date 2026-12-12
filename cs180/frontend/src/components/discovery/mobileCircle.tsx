"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { UsersRound, X } from "lucide-react";
import NumberFlow from "@number-flow/react";
import ChatBubble from "../ui/chatBubble";
import { ActionSwapText } from "../ui/action-swap-cascade-utils/action-swap";
import type { CirclePerson, DiscoveryCircleProps } from "./discoveryCircle";
import styles from "./mobileDiscovery.module.css";

type Drag = { id: number; x: number; origin: number; step: number; moved: boolean };

// Motion updates the transforms directly. React only changes the portrait window
// when a different person is closest to the selection ring.
function Portrait({ position, index, person, ...props }: {
    position: MotionValue<number>;
    index: number;
    person: CirclePerson;
    "aria-pressed": boolean;
    tabIndex: number;
    onClick: React.MouseEventHandler<HTMLButtonElement>;
}) {
    const transform = useTransform(position, offset => {
        const t = index - offset;
        const rise = Math.max(0, t * (3 - t) / 2);
        const scale = 1 + 0.15 * Math.max(0, 1 - Math.abs(t));
        return `translate3d(${t * 132}%, ${-rise * 59}%, 0) scale(${scale})`;
    });
    return <motion.button aria-label={person.name} style={{ transform }} {...props}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img draggable={false} alt="" src={person.avatarUrl || `/Circular-visual-0${index % 6 + 1}.svg`} />
    </motion.button>;
}

function SharedTime({ person }: { person: CirclePerson }) {
    const reduced = useReducedMotion();
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const frame = requestAnimationFrame(() => setReady(true));
        return () => cancelAnimationFrame(frame);
    }, []);
    const courses = person.sharedCourses.slice(0, 2).join(" + ");
    return <ChatBubble className="w-full">
        {courses && <p className="truncate text-[0.875em]">
            <ActionSwapText animation="roll" animateOnMount value={courses}>{courses} together :)</ActionSwapText>
        </p>}
        <p className="whitespace-nowrap">
            <NumberFlow className="font-semibold tabular-nums" value={ready || reduced ? person.sharedFreeHours : 0} />{" "}
            <ActionSwapText animation="roll" animateOnMount value={person.id}>
                {person.sharedFreeHours === 1 ? "shared free hour" : "shared free hours"}
            </ActionSwapText>
        </p>
    </ChatBubble>;
}

function Arc({ people, selectedId, onSelect, onHover, onRevealMore, onPrefetchMore }: DiscoveryCircleProps) {
    const active = Math.max(0, people.findIndex(person => person.id === selectedId));
    const selected = people[active];
    const reduced = useReducedMotion();
    const position = useMotionValue(active);
    const [nearest, setNearest] = useState(active);
    const [replay, setReplay] = useState(0);
    const [bubble, setBubble] = useState(true);
    const drag = useRef<Drag | null>(null);
    const ignoreClick = useRef(false);
    useMotionValueEvent(position, "change", value => {
        const next = Math.round(value);
        if (next !== nearest) setNearest(next);
    });
    useEffect(() => () => position.stop(), [position]);
    useEffect(() => {
        if (nearest !== active) onHover?.(people[nearest]?.id ?? null);
        return () => onHover?.(null);
    }, [nearest, active, people, onHover]);
    useEffect(() => {
        const remaining = people.length - nearest;
        if (remaining <= 5) onRevealMore?.();
        else if (remaining <= 9) onPrefetchMore?.();
    }, [nearest, people.length, onPrefetchMore, onRevealMore]);

    useEffect(() => {
        if (!bubble) return;
        const timer = setTimeout(() => setBubble(false), 3000);
        return () => clearTimeout(timer);
    }, [bubble, replay]);

    const bound = (value: number) => Math.max(0, Math.min(people.length - 1, value));

    function snap(value: number) {
        const index = bound(Math.round(value));
        const person = people[index];
        if (!person) return;
        setBubble(false);
        position.stop();
        function settle() {
            onSelect(person.id);
            setReplay(n => n + 1);
            setBubble(true);
        }
        if (reduced || position.get() === index) {
            position.jump(index);
            settle();
        } else {
            animate(position, index, {
                type: "spring", stiffness: 290, damping: 32,
                velocity: Math.max(-9, Math.min(9, position.getVelocity())),
                restDelta: 0.01, restSpeed: 0.15, onComplete: settle,
            });
        }
    }

    function down(e: PointerEvent<HTMLDivElement>) {
        if (!e.isPrimary || e.button !== 0) return;
        position.stop();
        ignoreClick.current = false;
        drag.current = { id: e.pointerId, x: e.clientX, origin: position.get(), step: e.currentTarget.clientWidth / 4, moved: false };
        (e.target as Element).setPointerCapture(e.pointerId);
    }

    function move(e: PointerEvent<HTMLDivElement>) {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = d.x - e.clientX;
        if (!d.moved && Math.abs(dx) < 5) return;
        if (!d.moved) {
            e.currentTarget.setPointerCapture(e.pointerId);
            setBubble(false);
            d.moved = true;
        }
        position.set(bound(d.origin + dx / d.step));
    }

    function release(e: PointerEvent<HTMLDivElement>) {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        drag.current = null;
        ignoreClick.current = d.moved;
        if (!d.moved && e.type !== "pointercancel" && (e.target as Element).closest("button")) return;
        const momentum = e.type === "pointercancel" ? 0 : Math.max(-2, Math.min(2, position.getVelocity() * 0.16));
        snap(position.get() + momentum);
    }

    const first = Math.max(0, nearest - 2);
    return <>
        <div className={styles.track} role="region" aria-label="Your Circle portraits"
            onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
            onKeyDown={e => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.preventDefault();
                    snap(nearest + (e.key === "ArrowRight" ? 1 : -1));
                }
            }}>
            {people.slice(first, first + 9).map((person, i) => {
                const index = first + i;
                return <Portrait key={person.id} person={person} index={index} position={position} aria-pressed={index === active}
                    tabIndex={index < nearest || index > nearest + 3 ? -1 : 0}
                    onClick={e => { if (!ignoreClick.current || !e.detail) snap(index); }} />;
            })}
            <motion.div key={replay} className={styles.ring} aria-hidden
                initial={false} animate={{ scale: reduced ? 1 : [1, 1.055, 1] }} transition={{ duration: 0.25 }} />
        </div>
        <AnimatePresence>
            {bubble && selected && <motion.div className={styles.bubble} key={selected.id + replay}
                initial={{ opacity: 0, y: reduced ? 0 : 8 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }} transition={reduced ? { duration: 0 } :
                    { opacity: { duration: 0.14 }, y: { type: "spring", stiffness: 440, damping: 24 } }}>
                <SharedTime person={selected} />
            </motion.div>}
        </AnimatePresence>
    </>;
}

export default function MobileCircle(props: DiscoveryCircleProps) {
    const [open, setOpen] = useState(true);
    const reduced = useReducedMotion();
    const { people, loading, filtered, view, feedVersion, onAddClasses } = props;
    if (!people.length) return loading ? null : (
        <div className={styles.empty}>
            <p role="status">{filtered ? "No people match this search." : view === "friends"
                ? "No friends yet. Add people from For You!" : "Add your classes to see people in For You."}</p>
            {!filtered && view === "forYou" && onAddClasses && <button onClick={onAddClasses}>Add classes</button>}
        </div>
    );

    return <div className={styles.overlay}>
        <AnimatePresence initial={false}>
            {open && <motion.div className={styles.fade} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.18 }}>
                <Arc key={feedVersion} {...props} />
            </motion.div>}
        </AnimatePresence>
        <motion.button layout={reduced ? false : "position"} transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className={styles.toggle} aria-label={open ? "Hide profiles" : "Show profiles"}
            aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={18} strokeWidth={3} /> : <UsersRound size={19} />}
        </motion.button>
    </div>;
}
