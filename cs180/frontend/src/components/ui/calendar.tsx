"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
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
  location?: string;
  color: string;
  onRemove?: () => void;
}

interface CalendarProps {
  initialEvents?: CalendarEvent[];
  extraEvents?: CalendarEvent[];// events passed in from outside
  fillHeight?: boolean;
  fitHours?: boolean;
  scheduleMode?: boolean;
  eventLayerKey?: string | null;
  eventLayerScope?: string;
}

// ---- Layout constants -------------------------------------------------
const DAYS: Day[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const firstHour = 6;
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

function CalendarEventBlock({ event, position, top, height }: {
  event: CalendarEvent;
  position: CSSProperties;
  top: number;
  height: number;
}) {
  const time = formatRange(event.start, event.end);

  return (
    <Tooltip>
      <TooltipTrigger
        render={<div tabIndex={0} role="group" aria-label={event.title} />}
        className={`${styles.classBlock} ${event.color}`}
        style={{ ...position, top, height }}
      >
        <strong className={event.onRemove ? styles.removableTitle : undefined}>{event.title}</strong>
        {/* The block has 1px of top padding, a 15px title and 13px detail rows. */}
        {height >= 29 && <div>{time}</div>}
        {height >= 42 && event.location && <div>{event.location}</div>}
        {event.onRemove && (
          <button type="button" className={styles.removeClass} aria-label={`Remove ${event.title}`} onClick={event.onRemove}>
            <Image src={`${assets}/class-close.svg`} alt="" width={13} height={13} />
          </button>
        )}
      </TooltipTrigger>
      <TooltipContent className="block wrap-anywhere">
        <div className="font-semibold">{event.title}</div>
        <div>{time}</div>
        {event.location && <div>{event.location}</div>}
      </TooltipContent>
    </Tooltip>
  );
}

function renderDayEvents(events: CalendarEvent[], day: Day, rowHeight = ROW_HEIGHT, startHour = firstHour) {
  if (rowHeight <= 0) return null;
  return layoutDayEvents(events, day, rowHeight, 4).map(({ event, position }) => (
    <CalendarEventBlock
      key={event.id}
      event={event}
      position={position}
      top={(event.start - startHour) * rowHeight + 2}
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
      className={`pointer-events-none absolute inset-0 grid grid-cols-[80px_repeat(5,1fr)] ${present ? "z-10 [&_[role=group]]:pointer-events-auto" : ""}`}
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
export default function Calendar({ initialEvents = [], extraEvents = [], fillHeight = false, fitHours = false, scheduleMode = false, eventLayerKey, eventLayerScope }: CalendarProps) {
  const [startingEvents] = useState(initialEvents);
  const [bodyHeight, setBodyHeight] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const allEvents = [...startingEvents, ...extraEvents];
  const scheduleStart = Math.min(SCHEDULE_START, ...allEvents.map((event) => Math.floor(event.start)));
  const scheduleEnd = Math.max(SCHEDULE_END, ...allEvents.map((event) => Math.ceil(event.end)));
  const scheduleHours = scheduleStart === SCHEDULE_START && scheduleEnd === SCHEDULE_END
    ? SCHEDULE_HOURS
    : Array.from({ length: scheduleEnd - scheduleStart }, (_, index) => scheduleStart + index);
  const previewStart = Math.min(FOCUS_START, scheduleStart);
  const previewEnd = Math.max(FOCUS_END, ...allEvents.map((event) => Math.ceil(event.end)));
  const hours = fitHours ? Array.from({ length: previewEnd - previewStart }, (_, index) => previewStart + index) : HOURS;
  const rowHeight = fitHours ? bodyHeight / hours.length : ROW_HEIGHT;

  // Center the 7 AM – 8 PM range in the visible window on first render.
  useEffect(() => {
    if (scheduleMode) return;
    const el = scrollRef.current;
    if (!el) return;
    if (fitHours) {
      const observer = new ResizeObserver(([entry]) => setBodyHeight(entry.contentRect.height));
      observer.observe(el);
      return () => observer.disconnect();
    }
    const center = ((FOCUS_START + FOCUS_END) / 2 - firstHour) * ROW_HEIGHT;
    el.scrollTo({ top: center - el.clientHeight / 2, behavior: "instant" });
    const scroll = new Lenis({
      wrapper: el,
      content: el.firstElementChild ?? el,
      autoRaf: true,
      respectReducedMotion: true,
    });
    return () => scroll.destroy();
  }, [fitHours, scheduleMode]);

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
    <div className={`w-full rounded-xl p-4 text-white ${fillHeight ? "flex h-full min-h-0 flex-col" : "max-w-5xl bg-calendar-surface"}`}>
      {/* Header row: "Time" + weekdays (stays fixed while the body scrolls) */}
      <div className={`grid shrink-0 grid-cols-[80px_repeat(5,1fr)] overflow-y-hidden border-b border-field-border pb-2 ${fitHours ? "" : "panel-scrollbar"}`}>
        <div className="text-sm text-label">Time</div>
        {DAYS.map((d) => (
          <div key={d} className="text-center font-semibold">
            {d}
          </div>
        ))}
      </div>

      <div
        ref={scrollRef}
        className={`${fitHours ? "overflow-clip" : "panel-scrollbar overflow-y-auto overscroll-y-contain"} ${fillHeight ? "min-h-0 flex-1" : ""}`}
        style={fillHeight ? undefined : { height: VISIBLE_ROWS * ROW_HEIGHT }}
      >
        <div className={`relative grid grid-cols-[80px_repeat(5,1fr)] ${fitHours ? "h-full" : ""}`}>
          {/* Column 1: time labels */}
          <div className={fitHours ? "flex min-h-0 flex-col" : undefined}>
            {hours.map((h) => (
              <div
                key={h}
                className={`pr-2 text-right text-xs text-label ${fitHours ? "min-h-0 flex-1 overflow-hidden" : "h-14 pt-1"}`}
              >
                {formatHour(h)}
              </div>
            ))}
          </div>

          {/* Columns 2–6: weekday columns */}
          {DAYS.map((day) => (
            <div key={day} className={`relative border-l border-field-border ${fitHours ? "flex min-h-0 flex-col" : ""}`}>
              {/* Layer 1: hour slots */}
              {hours.map((hour) => (
                <div key={hour} className={`border-t border-field-border ${fitHours ? "min-h-0 flex-1" : "h-14"}`} />
              ))}

              {/* Layer 2: events, positioned over the slots they cover */}
              {(fitHours || eventLayerKey === undefined) && renderDayEvents(allEvents, day, rowHeight, fitHours ? previewStart : firstHour)}
            </div>
          ))}
          {!fitHours && eventLayerKey !== undefined && (
            <AnimatePresence key={eventLayerScope} initial={false}>
              {eventLayerKey !== null && <CalendarEventLayer key={eventLayerKey} events={allEvents} />}
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}
