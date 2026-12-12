"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { UsersRound, X } from "lucide-react";
import NumberFlow from "@number-flow/react";
import ChatBubble from "../ui/chatBubble";
import type { DiscoveryCircleProps } from "./discoveryCircle";
import styles from "./mobileDiscovery.module.css";

type Drag = { id: number; x: number; origin: number; step: number; moved: boolean };

function Arc({ people, selectedId, onSelect, onHover, onRevealMore, onPrefetchMore }: DiscoveryCircleProps) {
    const active = Math.max(0, people.findIndex(person => person.id === selectedId));
    const selected = people[active];
    const reduced = useReducedMotion();
    const position = useMotionValue(active);
    const [offset, setOffset] = useState(active);
    const [replay, setReplay] = useState(0);
    const [bubble, setBubble] = useState(true);
    const drag = useRef<Drag | null>(null);
    const ignoreClick = useRef(false);
    const nearest = Math.round(offset);

    useMotionValueEvent(position, "change", setOffset);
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
            animate(position, index, { type: "spring", stiffness: 420, damping: 36, restDelta: 0.005, onComplete: settle });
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
        const momentum = e.type === "pointercancel" ? 0 : Math.max(-2, Math.min(2, position.getVelocity() * 0.13));
        snap(position.get() + momentum);
    }

    const first = Math.max(0, Math.floor(offset) - 1);
    return <>
        <div className={styles.track} role="region" aria-label="Your Circle portraits"
            onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
            onKeyDown={e => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.preventDefault();
                    snap(nearest + (e.key === "ArrowRight" ? 1 : -1));
                }
            }}>
            {people.slice(first, first + 7).map((person, i) => {
                const index = first + i;
                const t = index - offset;
                // A parabola through the two low ends and the two raised middle slots.
                const rise = Math.max(0, t * (3 - t) / 2);
                const scale = 1 + 0.15 * Math.max(0, 1 - Math.abs(t));
                return <button key={person.id} aria-label={person.name} aria-pressed={index === active}
                    tabIndex={index < nearest || index > nearest + 3 ? -1 : 0}
                    style={{ transform: `translate3d(${t * 132}%, ${-rise * 59}%, 0) scale(${scale})` }}
                    onClick={e => { if (!ignoreClick.current || !e.detail) snap(index); }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img draggable={false} alt="" src={person.avatarUrl || `/Circular-visual-0${index % 6 + 1}.svg`} />
                </button>;
            })}
            <motion.div key={replay} className={styles.ring} aria-hidden
                initial={false} animate={{ scale: reduced ? 1 : [1, 1.055, 1] }} transition={{ duration: 0.25 }} />
        </div>
        <AnimatePresence>
            {bubble && selected && <motion.div className={styles.bubble} key={selected.id + replay}
                initial={{ opacity: 0, y: reduced ? 0 : 8 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }} transition={reduced ? { duration: 0 } :
                    { opacity: { duration: 0.14 }, y: { type: "spring", stiffness: 440, damping: 24 } }}>
                <ChatBubble className="w-full">
                    {selected.sharedCourses.length > 0 && <p className="truncate text-[0.875em]">{selected.sharedCourses.slice(0, 2).join(" + ")} together :)</p>}
                    <p className="whitespace-nowrap"><NumberFlow value={selected.sharedFreeHours} />
                        {selected.sharedFreeHours === 1 ? " shared free hour" : " shared free hours"}</p>
                </ChatBubble>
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
        <button className={styles.toggle} aria-label={open ? "Hide profiles" : "Show profiles"}
            aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={18} strokeWidth={3} /> : <UsersRound size={19} />}
        </button>
    </div>;
}
