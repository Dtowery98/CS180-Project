"use client";

import { useLayoutEffect, useRef, useState, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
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

function distance({ touches }: TouchEvent) {
    const a = touches[0], b = touches[1];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

export default function MobileSchedule({ events }: { events: CalendarEvent[] }) {
    const [week] = useState(campusWeek);
    const [{ start, count }, setRange] = useState({ start: week.today >= 5 ? 0 : Math.min(3, week.today), count: 2 });
    const body = useRef<HTMLDivElement>(null);
    const columns = useRef<HTMLDivElement>(null);
    const swipe = useRef<{ x: number; y: number } | null>(null);
    const pinch = useRef<{ span: number; focus: number; start: number; count: number } | null>(null);

    useLayoutEffect(() => {
        if (body.current) body.current.scrollTop = (9 - firstHour) * row;
    }, []);

    function move(delta: number) {
        setRange({ start: clamp(start + delta, 0, DAYS.length - count), count });
    }

    function begin(e: TouchEvent) {
        const a = e.touches[0], b = e.touches[1];
        swipe.current = b ? null : { x: a.clientX, y: a.clientY };
        if (!b || !columns.current) return;
        const { left, width } = columns.current.getBoundingClientRect();
        const focus = clamp(((a.clientX + b.clientX) / 2 - left) / width, 0, 1);
        pinch.current = { span: distance(e), focus, start, count };
    }

    function zoom(e: TouchEvent) {
        const p = pinch.current;
        if (!p || e.touches.length !== 2) return;
        const next = clamp(Math.round(p.count * p.span / Math.max(1, distance(e))), 2, DAYS.length);
        const first = Math.round(p.start + p.focus * (p.count - next));
        setRange({ start: clamp(first, 0, DAYS.length - next), count: next });
    }

    function end(e: TouchEvent) {
        const origin = swipe.current;
        swipe.current = pinch.current = null;
        if (!origin || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - origin.x;
        const dy = e.changedTouches[0].clientY - origin.y;
        if (Math.abs(dx) > Math.max(32, Math.abs(dy) * 1.3)) move(dx < 0 ? 1 : -1);
    }

    const days = DAYS.slice(start, start + count);
    return (
        <div className={styles.schedule} onTouchStart={begin} onTouchMove={zoom} onTouchEnd={end}
            onTouchCancel={() => { swipe.current = pinch.current = null; }}>
            <div className={styles.heading}>
                <small>{week.label}</small>
                <div ref={columns} className={styles.days} aria-live="polite">
                    {days.map((day, i) => <div key={day} aria-current={start + i === week.today ? "date" : undefined}>
                        {count > 3 ? day[0] : day} <span>{week.dates[start + i]}</span>
                    </div>)}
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
                    {days.map(day => <div key={day} className={styles.column}>
                        {renderDayEvents(events, day, row, count > 3)}
                    </div>)}
                </div>
            </div>
        </div>
    );
}
