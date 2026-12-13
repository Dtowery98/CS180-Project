"use client";

import { useLayoutEffect, useRef, useState, type TouchEvent as ReactTouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { DAYS, firstHour, renderDayEvents, type CalendarEvent } from "../ui/calendar";
import styles from "./mobileDiscovery.module.css";

const row = 59;
const hours = Array.from({ length: 24 - firstHour }, (_, i) => firstHour + i);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function campusWeek() {
    const zone = "America/Los_Angeles";
    const now = new Date();
    const date = new Date(now.toLocaleDateString("sv-SE", { timeZone: zone }) + "T12:00:00");
    const today = (date.getDay() + 6) % 7;
    date.setDate(date.getDate() - today + (today >= 5 ? 7 : 0));
    const dates = DAYS.map((_, i) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + i).getDate());
    const label = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" })
        .formatToParts(now).find(part => part.type === "timeZoneName")?.value;
    return { dates, today, label };
}

function distance({ touches }: ReactTouchEvent) {
    const a = touches[0], b = touches[1];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

export default function MobileSchedule({ events }: { events: CalendarEvent[] }) {
    const [week] = useState(campusWeek);
    const [{ start, count }, setRange] = useState({ start: week.today >= 5 ? 0 : Math.min(3, week.today), count: 2 });
    const schedule = useRef<HTMLDivElement>(null);
    const body = useRef<HTMLDivElement>(null);
    const columns = useRef<HTMLDivElement>(null);
    const reduced = useReducedMotion();
    // Both strips use the same percentage so resizing never separates dates from classes.
    const offset = useMotionValue(-100 * start / count);
    const x = useTransform(offset, value => value + "%");
    const swipe = useRef<{ x: number; y: number; from?: number } | null>(null);
    const pinch = useRef<{ span: number; focus: number; start: number; count: number } | null>(null);

    useLayoutEffect(() => {
        const area = schedule.current;
        if (!area) return;
        // React's delegated touch listeners are passive. Cancel Safari's native
        // gesture here, while still letting the touch coordinates reach React.
        const options = { passive: false, capture: true };
        function preventGesture(event: Event) {
            if (event.cancelable) event.preventDefault();
        }
        function preventPinch(event: TouchEvent) {
            if (event.touches.length > 1) preventGesture(event);
        }
        const gestures = ["gesturestart", "gesturechange", "gestureend"];
        for (const type of gestures) area.addEventListener(type, preventGesture, options);
        area.addEventListener("touchstart", preventPinch, options);
        area.addEventListener("touchmove", preventPinch, options);
        return () => {
            for (const type of gestures) area.removeEventListener(type, preventGesture, options);
            area.removeEventListener("touchstart", preventPinch, options);
            area.removeEventListener("touchmove", preventPinch, options);
        };
    }, []);

    useLayoutEffect(() => {
        if (body.current) body.current.scrollTop = (9 - firstHour) * row;
        return () => offset.stop();
    }, [offset]);

    function move(delta: number) {
        const next = clamp(start + delta, 0, DAYS.length - count);
        const target = -100 * next / count;
        if (reduced) offset.jump(target);
        else animate(offset, target, { type: "spring", stiffness: 340, damping: 37 });
        setRange({ start: next, count });
    }

    function begin(e: ReactTouchEvent) {
        const a = e.touches[0], b = e.touches[1];
        swipe.current = b ? null : { x: a.clientX, y: a.clientY };
        if (!b || !columns.current) return;
        offset.jump(-100 * start / count);
        const { left, width } = columns.current.getBoundingClientRect();
        const focus = clamp(((a.clientX + b.clientX) / 2 - left) / width, 0, 1);
        pinch.current = { span: distance(e), focus, start, count };
    }

    function panOrZoom(e: ReactTouchEvent) {
        const origin = swipe.current;
        if (origin && columns.current && !reduced) {
            const dx = e.touches[0].clientX - origin.x;
            const dy = e.touches[0].clientY - origin.y;
            if (Math.abs(dx) <= Math.max(5, Math.abs(dy) * 1.3)) return;
            const step = 100 / count;
            origin.from ??= offset.get();
            const drag = clamp(dx * 100 / columns.current.clientWidth, -step, step);
            offset.jump(clamp(origin.from + drag, -(DAYS.length - count) * step, 0));
            return;
        }
        const p = pinch.current;
        if (!p || e.touches.length !== 2) return;
        const next = clamp(Math.round(p.count * p.span / Math.max(1, distance(e))), 2, DAYS.length);
        const first = clamp(Math.round(p.start + p.focus * (p.count - next)), 0, DAYS.length - next);
        offset.jump(-100 * first / next);
        if (count !== next || start !== first) setRange({ start: first, count: next });
    }

    function end(e: ReactTouchEvent) {
        const origin = swipe.current;
        swipe.current = pinch.current = null;
        if (!origin || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - origin.x;
        const dy = e.changedTouches[0].clientY - origin.y;
        if (Math.abs(dx) > Math.max(32, Math.abs(dy) * 1.3)) move(dx < 0 ? 1 : -1);
        else if (origin.from !== undefined) move(0);
    }

    const visible = (index: number) => index >= start && index < start + count;
    const basis = 100 / count + "%";
    return (
        <div ref={schedule} className={styles.schedule} onTouchStart={begin} onTouchMove={panOrZoom} onTouchEnd={end}
            onTouchCancel={() => { swipe.current = pinch.current = null; move(0); }}>
            <div className={styles.heading} data-count={count}>
                <small>{week.label}</small>
                <div className={styles.window}>
                    <motion.div ref={columns} className={styles.days} aria-live="polite" style={{ x }}>
                        {DAYS.map((day, i) => <div key={day} style={{ flexBasis: basis }} aria-hidden={!visible(i)}
                            aria-current={i === week.today ? "date" : undefined}>
                            {count > 3 ? day[0] : day} <span>{week.dates[i]}</span>
                        </div>)}
                    </motion.div>
                </div>
                {count < DAYS.length && <>
                    <button aria-label="Previous day" disabled={!start} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
                    <button aria-label="Next day" disabled={start + count === DAYS.length} onClick={() => move(1)}><ChevronRight size={18} /></button>
                </>}
            </div>
            <div ref={body} className={styles.hours} tabIndex={0} data-lenis-prevent>
                <div style={{ height: row * hours.length, backgroundSize: "100% " + row + "px" }} className={styles.grid}>
                    <div className={styles.times}>
                        {hours.map(h => <div key={h} style={{ height: row }}>{h % 12 || 12} {h < 12 ? "AM" : "PM"}</div>)}
                    </div>
                    <div className={styles.window}>
                        <motion.div className={styles.strip} style={{ x }}>
                            {DAYS.map((day, i) => <div key={day} inert={!visible(i)} style={{ flexBasis: basis }} className={styles.column}>
                                {renderDayEvents(events, day, { rowHeight: row, compact: count > 3 })}
                            </div>)}
                        </motion.div>
                    </div>
                </div>
            </div>
        </div>
    );
}
