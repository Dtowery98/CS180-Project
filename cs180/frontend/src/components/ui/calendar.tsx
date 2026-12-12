"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Lenis from "lenis";
import styles from "@/app/onboarding/step2/schedule.module.css";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";

// ---- Types ------------------------------------------------------------
type Day = "Mon" | "Tue" | "Wed" | "Thu" | "Fri";

export interface CalendarEvent {
  id: string;
  day: Day;
  start: number; // 0–23, inclusive
  end: number;   // 1–24, exclusive (9–11 AM = start 9, end 11)
  title: string;
  courseCode?: string;
  location?: string;
  color: string;
  onRemove?: () => void;
}

interface CalendarProps {
  initialEvents?: CalendarEvent[];
  extraEvents?: CalendarEvent[];// events passed in from outside
  fillHeight?: boolean;
  hideScrollbar?: boolean;
  scheduleMode?: boolean;
  eventLayerKey?: string | null;
  eventLayerScope?: string;
}

// ---- Layout constants -------------------------------------------------
export const DAYS: Day[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];
export const firstHour = 6;
const HOURS: number[] = Array.from({ length: 24 - firstHour }, (_, i) => firstHour + i); // 6 AM ... 11 PM
const ROW_HEIGHT = 56;   // px per hour slot (matches h-14)
const VISIBLE_ROWS = 9; // only 10 slots visible at once    
const FOCUS_START = 7;   // 7 AM
const FOCUS_END = 20;    // 8 PM
const SCHEDULE_START = 9;
const SCHEDULE_END = 21;
const SCHEDULE_ROW_HEIGHT = 54;
const MIN_EVENT_HEIGHT = 18;
const SCHEDULE_HOURS = Array.from({ length: SCHEDULE_END - SCHEDULE_START }, (_, index) => SCHEDULE_START + index);
const assets = "/onboarding/schedule";

function formatHour(h: number): string {
  const minutes = Math.round((h%1) * 60);
  const h24 = Math.floor(h) % 24; // so 24 (end of day) reads as 12 AM
  const suffix = h24 < 12 ? "AM" : "PM";
  const hour = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${hour}:${String(minutes).padStart(2,"0")} ${suffix}`;
}

function formatRange(start: number, end: number): string {
  const startLabel = formatHour(start);
  const endLabel = formatHour(end);
  return `${startLabel.slice(-2) === endLabel.slice(-2) ? startLabel.slice(0, -3) : startLabel}–${endLabel}`;
}

function layoutDayEvents(events: CalendarEvent[], day: Day, rowHeight: number, inset: number) {
  const sorted = events.filter((event) => event.day === day).sort((a, b) => a.start - b.start || b.end - a.end);
  const groups: { entries: { event: CalendarEvent; lane: number }[]; laneEnds: number[] }[] = [];
  let group: (typeof groups)[number] | undefined;
  let groupEnd = -Infinity;

  for (const event of sorted) {
    if (!group || event.start >= groupEnd) {
      group = { entries: [], laneEnds: [] };
      groups.push(group);
    }

    // A short class can still collide because its block has a minimum height.
    const end = Math.max(event.end, event.start + MIN_EVENT_HEIGHT / rowHeight);
    const availableLane = group.laneEnds.findIndex((laneEnd) => laneEnd <= event.start);
    const lane = availableLane === -1 ? group.laneEnds.length : availableLane;
    group.laneEnds[lane] = end;
    group.entries.push({ event, lane });
    groupEnd = Math.max(groupEnd, end);
  }

  return groups.flatMap(({ entries, laneEnds }) => {
    const laneCount = laneEnds.length;
    const gap = `min(2px, ${5 / laneCount}%)`;
    const laneInset = (lanes: number) => lanes === 0
      ? `${inset}px`
      : `calc(${inset}px + (100% - ${2 * inset}px) * ${lanes / laneCount} + ${gap})`;

    return entries.map(({ event, lane }) => ({
      event,
      position: {
        insetInlineStart: laneInset(lane),
        insetInlineEnd: laneInset(laneCount - lane - 1),
      },
    }));
  });
}

function CalendarEventBlock({ event, position, top, height, mobile }: {
  event: CalendarEvent;
  mobile?: boolean;
  position: CSSProperties;
  top: number;
  height: number;
}) {
  const time = formatRange(event.start, event.end);
  const [tip, setTip] = useState<"hover" | "tap" | null>(null);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const findDialog = useCallback((element: HTMLDivElement | null) => {
    if (element) setDialog(element.closest("dialog"));
  }, []);
  useEffect(() => {
    if (tip !== "tap") return;
    const close = () => setTip(null);
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("scroll", close, true);
    };
  }, [tip]);

  return (
    <Tooltip open={mobile ? tip !== null : undefined} onOpenChange={mobile ? (open, details) => {
      // Touch browsers can send a synthetic hover exit immediately after a tap.
      if (tip !== "tap" || details.reason === "escape-key") setTip(open ? "hover" : null);
    } : undefined}>
      <TooltipTrigger
        render={<div ref={mobile ? findDialog : undefined} tabIndex={0} role="group" aria-label={event.title} />}
        closeOnClick={!mobile}
        onClick={mobile ? e => {
          if (!(e.target as Element).closest("button")) setTip("tap");
        } : undefined}
        onBlur={mobile ? () => setTip(null) : undefined}
        className={`${styles.classBlock} ${event.color}`}
        style={{ ...position, top, height }}
      >
        <strong className={event.onRemove ? styles.removableTitle : undefined}>{mobile ? event.courseCode ?? event.title : event.title}</strong>
        {/* The block has 1px of top padding, a 15px title and 13px detail rows. */}
        {height >= 29 && <div>{mobile ? time.replace("–", "–\u200b") : time}</div>}
        {!mobile && height >= 42 && event.location && <div>{event.location}</div>}
        {event.onRemove && (
          <button type="button" className={styles.removeClass} aria-label={`Remove ${event.title}`} onClick={event.onRemove}>
            <Image src={`${assets}/class-close.svg`} alt="" width={13} height={13} />
          </button>
        )}
      </TooltipTrigger>
      <TooltipContent className="block wrap-anywhere" portalContainer={dialog}>
        <div className="font-semibold">{event.title}</div>
        <div>{time}</div>
        {event.location && <div>{event.location}</div>}
      </TooltipContent>
    </Tooltip>
  );
}

export function renderDayEvents(events: CalendarEvent[], day: Day, mobile?: { rowHeight: number; compact: boolean }) {
  const { rowHeight = ROW_HEIGHT, compact = false } = mobile ?? {};
  const inset = compact ? 2 : 4;
  return layoutDayEvents(events, day, rowHeight, inset).map(({ event, position }) => (
    <CalendarEventBlock
      key={event.id}
      event={event}
      mobile={Boolean(mobile)}
      position={position}
      top={(event.start - firstHour) * rowHeight + 2}
      height={Math.max(MIN_EVENT_HEIGHT, (event.end - event.start) * rowHeight - 4)}
    />
  ));
}

function CalendarEventLayer({ events }: { events: CalendarEvent[] }) {
  const present = useIsPresent();
  const reduce = useReducedMotion();

  return (
    <motion.div
      aria-hidden={!present || undefined}
      inert={!present}
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.18 }}
      className={`pointer-events-none absolute inset-0 grid grid-cols-(--calendar-columns) ${present ? "z-10 [&_[role=group]]:pointer-events-auto" : ""}`}
    >
      <div aria-hidden="true" />
      {DAYS.map((day) => (
        <div key={day} className="relative border-l border-transparent">
          {renderDayEvents(events, day)}
        </div>
      ))}
    </motion.div>
  );
}

// ---- Component --------------------------------------------------------
export default function Calendar({ initialEvents = [], extraEvents = [], fillHeight = false, hideScrollbar = false, scheduleMode = false, eventLayerKey, eventLayerScope }: CalendarProps) {
  const [startingEvents] = useState(initialEvents);
  const scrollRef = useRef<HTMLDivElement>(null);
  const allEvents = [...startingEvents, ...extraEvents];
  const scheduleStart = Math.min(SCHEDULE_START, ...allEvents.map((event) => Math.floor(event.start)));
  const scheduleEnd = Math.max(SCHEDULE_END, ...allEvents.map((event) => Math.ceil(event.end)));
  const scheduleHours = scheduleStart === SCHEDULE_START && scheduleEnd === SCHEDULE_END
    ? SCHEDULE_HOURS
    : Array.from({ length: scheduleEnd - scheduleStart }, (_, index) => scheduleStart + index);

  // Center the 7 AM – 8 PM range in the visible window on first render.
  useEffect(() => {
    if (scheduleMode) return;
    const el = scrollRef.current;
    if (!el) return;
    let scroll: Lenis | undefined;
    // The profile's native dialog becomes measurable after its parent opens it.
    const frame = requestAnimationFrame(() => {
      const center = ((FOCUS_START + FOCUS_END) / 2 - firstHour) * ROW_HEIGHT;
      el.scrollTo({ top: center - el.clientHeight / 2, behavior: "instant" });
      scroll = new Lenis({
        wrapper: el,
        content: el.firstElementChild ?? el,
        autoRaf: true,
        respectReducedMotion: true,
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      scroll?.destroy();
    };
  }, [scheduleMode]);

  if (scheduleMode) {
    return (
      <div className={`${styles.calendarScroll} panel-scrollbar`}>
        <div className={styles.calendar}>
          <div className={styles.calendarHead}>
            <span>Time</span>
            {DAYS.map((day) => <strong key={day}>{day}</strong>)}
          </div>
          <div className={styles.calendarBody}>
            <div className={styles.hourLabels}>
              {[...scheduleHours, scheduleEnd].map((hour) => <div key={hour}>{formatHour(hour)}</div>)}
            </div>
            {DAYS.map((day) => (
              <div key={day} className={styles.day}>
                {scheduleHours.map((hour) => <div key={hour} className={styles.hour} />)}
                {layoutDayEvents(allEvents, day, SCHEDULE_ROW_HEIGHT, 6).map(({ event, position }) => (
                  <CalendarEventBlock
                    key={event.id}
                    event={event}
                    position={position}
                    top={(event.start - scheduleStart) * SCHEDULE_ROW_HEIGHT + 2}
                    height={Math.max(MIN_EVENT_HEIGHT, (event.end - event.start) * SCHEDULE_ROW_HEIGHT - 2)}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full rounded-xl p-4 text-white [--calendar-columns:clamp(4rem,12%,5rem)_repeat(5,minmax(0,1fr))] ${fillHeight ? "flex h-full min-h-0 flex-col" : "max-w-5xl bg-calendar-surface"}`}>
      {/* Header row: "Time" + weekdays (stays fixed while the body scrolls) */}
      <div className="panel-scrollbar grid shrink-0 grid-cols-(--calendar-columns) overflow-y-hidden border-b border-field-border pb-2">
        <div className="text-sm text-label">Time</div>
        {DAYS.map((d) => (
          <div key={d} className="text-center font-semibold">
            {d}
          </div>
        ))}
      </div>

      <div
        ref={scrollRef}
        data-hide-thumb={hideScrollbar || undefined}
        className={`panel-scrollbar overflow-y-auto overscroll-y-contain ${fillHeight ? "min-h-0 flex-1" : ""}`}
        style={fillHeight ? undefined : { height: VISIBLE_ROWS * ROW_HEIGHT }}
      >
        <div className="relative grid grid-cols-(--calendar-columns)">
          {/* Column 1: time labels */}
          <div>
            {HOURS.map((h) => (
              <div
                key={h}
                className="h-14 pr-2 pt-1 text-right text-xs text-label"
              >
                {formatHour(h)}
              </div>
            ))}
          </div>

          {/* Columns 2–6: weekday columns */}
          {DAYS.map((day) => (
            <div key={day} className="relative border-l border-field-border">
              {/* Layer 1: hour slots */}
              {HOURS.map((hour) => (
                <div key={hour} className="h-14 border-t border-field-border" />
              ))}

              {/* Layer 2: events, positioned over the slots they cover */}
              {eventLayerKey === undefined && renderDayEvents(allEvents, day)}
            </div>
          ))}
          {eventLayerKey !== undefined && (
            <AnimatePresence key={eventLayerScope} initial={false}>
              {eventLayerKey !== null && <CalendarEventLayer key={eventLayerKey} events={allEvents} />}
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}
