"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import NumberFlow from "@number-flow/react";
import Lenis from "lenis";
import styles from "@/app/onboarding/step2/schedule.module.css";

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

interface Slot {
  day: Day;
  hour: number;
}

interface CalendarProps {
  initialEvents?: CalendarEvent[];
  extraEvents?: CalendarEvent[];// events passed in from outside
  fillHeight?: boolean;
  scheduleMode?: boolean;
}

type FreeTime = Pick<CalendarEvent, "id" | "day" | "start" | "end" | "title"> & { spots: number };
type FreeTimeDraft = Omit<FreeTime, "end"> & {
  anchor: number;
  end: number | null;
  focusField: "title" | "start" | "end";
};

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
const SCHEDULE_HOURS = Array.from({ length: SCHEDULE_END - SCHEDULE_START }, (_, index) => SCHEDULE_START + index);
const assets = "/onboarding/schedule";

const COLORS: string[] = [
  "bg-teal-500",
  "bg-orange-500",
  "bg-red-500",
  "bg-lime-300 text-black",
  "bg-indigo-300 text-black",
];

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

// ---- Component --------------------------------------------------------
export default function Calendar({ initialEvents = [], extraEvents = [], fillHeight = false, scheduleMode = false }: CalendarProps) {
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);
  const [draft, setDraft] = useState<Slot | null>(null); // open form's slot
  const [endHour, setEndHour] = useState(1);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [freeTime, setFreeTime] = useState<FreeTime[]>([]);
  const [freeDraft, setFreeDraft] = useState<FreeTimeDraft | null>(null);
  const [details, setDetails] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const allEvents = [...events, ...extraEvents];
  const scheduleStart = Math.min(SCHEDULE_START, ...allEvents.map((event) => Math.floor(event.start)));
  const scheduleEnd = Math.max(SCHEDULE_END, ...allEvents.map((event) => Math.ceil(event.end)));
  const scheduleHours = scheduleStart === SCHEDULE_START && scheduleEnd === SCHEDULE_END
    ? SCHEDULE_HOURS
    : Array.from({ length: scheduleEnd - scheduleStart }, (_, index) => scheduleStart + index);
  const scheduleEvents = [...allEvents, ...freeTime];

  function nextEventStart(day: Day, id: string, start: number) {
    return Math.min(scheduleEnd, ...scheduleEvents
      .filter((event) => event.day === day && event.id !== id && event.start > start)
      .map((event) => event.start));
  }

  function editFreeTime(slot: FreeTime, focusField: FreeTimeDraft["focusField"] = "title") {
    setFreeDraft({ ...slot, anchor: slot.start, focusField });
    setDetails(null);
  }

  const draftStart = freeDraft?.start ?? 0;
  const nextEvent = freeDraft ? nextEventStart(freeDraft.day, freeDraft.id, draftStart) : scheduleEnd;
  const draftEnd = freeDraft?.end ?? Math.min(draftStart + 1, nextEvent);
  const validDraft = Boolean(freeDraft?.title.trim()) && draftEnd > draftStart &&
    !scheduleEvents.some((event) => event.day === freeDraft?.day && event.id !== freeDraft.id &&
      draftStart < event.end && draftEnd > event.start);

  useEffect(() => {
    if (!freeDraft && !details) return;
    function dismiss(event: PointerEvent) {
      if (cardRef.current?.contains(event.target as Node) || triggerRef.current?.contains(event.target as Node)) return;
      if (freeDraft && validDraft) {
        const { id, day, title, spots } = freeDraft;
        const slot = { id, day, title: title.trim(), spots, start: draftStart, end: draftEnd };
        setFreeTime((current) => current.some((item) => item.id === id)
          ? current.map((item) => item.id === id ? slot : item)
          : [...current, slot]);
      }
      setFreeDraft(null);
      setDetails(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setFreeDraft(null);
      setDetails(null);
      triggerRef.current?.focus();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [freeDraft, details, validDraft, draftStart, draftEnd]);

  // Center the 7 AM – 8 PM range in the visible window on first render.
  useEffect(() => {
    if (scheduleMode) return;
    const el = scrollRef.current;
    if (!el) return;
    const center = ((FOCUS_START + FOCUS_END) / 2 - firstHour) * ROW_HEIGHT;
    el.scrollTo({ top: center - el.clientHeight / 2, behavior: "instant" });
    const scroll = new Lenis({
      wrapper: el,
      content: el.firstElementChild ?? el,
      autoRaf: true,
      respectReducedMotion: true,
    });
    return () => scroll.destroy();
  }, [scheduleMode]);

  // A slot is taken if ANY event covers it, not just one starting there.
  const isOccupied = (day: Day, hour: number): boolean =>
    allEvents.some((e) => e.day === day && hour < e.end && hour + 1 > e.start);

  const overlaps = (day: Day, start: number, end: number): boolean =>
    allEvents.some((e) => e.day === day && start < e.end && end > e.start);

  // Latest allowed end time: the next event's start that day, or midnight.
  function maxEndFor(slot: Slot): number {
    const nextStarts = allEvents
      .filter((e) => e.day === slot.day && e.start > slot.hour)
      .map((e) => e.start);
    return nextStarts.length ? Math.min(...nextStarts) : 24;
  }

  function openSlot(day: Day, hour: number) {
    setDraft({ day, hour });
    setEndHour(hour + 1);
    setTitle("");
    setLocation("");
  }

  function saveEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft || !title.trim()) return;
    if (endHour <= draft.hour || overlaps(draft.day, draft.hour, endHour)) return;
    const slot = draft;
    setEvents((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        day: slot.day,
        start: slot.hour,
        end: endHour,
        title: title.trim(),
        location: location.trim() || undefined,
        color: COLORS[prev.length % COLORS.length],
      },
    ]);
    setDraft(null);
  }

  // End-time choices: one hour after the start, up to the next event.
  const endOptions: number[] = draft
    ? Array.from(
        { length: maxEndFor(draft) - draft.hour },
        (_, i) => draft.hour + 1 + i
      )
    : [];

  if (scheduleMode) {
    const calendarHeight = scheduleHours.length * SCHEDULE_ROW_HEIGHT;
    const quarterHours = Array.from(
      { length: (scheduleEnd - scheduleStart) * 4 + 1 },
      (_, index) => scheduleStart + index / 4,
    );
    return (
      <div className={styles.calendarScroll}>
        <div className={styles.calendar}>
          <div className={styles.calendarHead}>
            <span>Time</span>
            {DAYS.map((day) => <strong key={day}>{day}</strong>)}
          </div>
          <div className={styles.calendarBody}>
            <div className={styles.hourLabels}>
              {[...scheduleHours, scheduleEnd].map((hour) => <div key={hour}>{formatHour(hour)}</div>)}
            </div>
            {DAYS.map((day, index) => {
              const editing = freeDraft?.day === day ? freeDraft : null;
              const active = freeTime.find((slot) => slot.day === day && slot.id === details);
              const anchor = editing?.start ?? active?.start;
              const anchorTop = anchor === undefined ? 0 : (anchor - scheduleStart) * SCHEDULE_ROW_HEIGHT + 2;
              const cardTop = Math.min(anchorTop, calendarHeight - 136);
              const arrowTop = anchorTop - cardTop + Math.min(59, (calendarHeight - anchorTop) / 2);
              const savedSlots = freeTime.filter((slot) => slot.day === day);
              const visibleSlots = editing
                ? [...savedSlots.filter((slot) => slot.id !== editing.id), {
                    ...editing, title: editing.title.trim() || "Free time", end: draftEnd,
                  }]
                : savedSlots;
              return (
                <div key={day} className={styles.day}>
                  {scheduleHours.map((hour) => {
                    const occupied = scheduleEvents.some((event) =>
                      event.day === day && hour < event.end && hour + 1 > event.start);
                    return (
                      <button
                        key={hour}
                        type="button"
                        ref={editing?.anchor === hour && !freeTime.some((slot) => slot.id === editing.id) ? triggerRef : undefined}
                        className={styles.hour}
                        disabled={occupied}
                        aria-label={`Mark ${day} ${formatHour(hour)} as free`}
                        onClick={() => {
                          setDetails(null);
                          setFreeDraft({ id: crypto.randomUUID(), day, anchor: hour, start: hour, end: null, title: "", spots: 0, focusField: "title" });
                        }}
                      />
                    );
                  })}
                  {allEvents.filter((event) => event.day === day).map((event) => (
                    <div
                      key={event.id}
                      className={styles.classBlock}
                      data-color={event.color.split(" ")[0]}
                      style={{ top: (event.start - scheduleStart) * SCHEDULE_ROW_HEIGHT + 2, height: Math.max(18, (event.end - event.start) * SCHEDULE_ROW_HEIGHT - 4) }}
                    >
                      <strong>{event.title}</strong>
                      <div>{formatHour(event.start)}–{formatHour(event.end)}</div>
                      {event.location && <div>{event.location}</div>}
                      {event.onRemove && (
                        <button type="button" className={styles.removeClass} aria-label={`Remove ${event.title}`} onClick={event.onRemove}>
                          <Image src={`${assets}/class-close.svg`} alt="" width={13} height={13} />
                        </button>
                      )}
                    </div>
                  ))}
                  {visibleSlots.map((slot) => {
                    const selected = slot.id === active?.id || slot.id === editing?.id;
                    const draftOnly = slot.id === editing?.id && !savedSlots.some((saved) => saved.id === slot.id);
                    const top = (slot.start - scheduleStart) * SCHEDULE_ROW_HEIGHT + 2;
                    const height = Math.max(22, (slot.end - slot.start) * SCHEDULE_ROW_HEIGHT - 4);
                    return (
                      <button
                        key={slot.id}
                        ref={selected && !draftOnly ? triggerRef : undefined}
                        type="button"
                        className={styles.freeBlock}
                        data-selected={selected}
                        disabled={draftOnly}
                        style={{
                          top,
                          height: selected ? Math.min(Math.max(115, height), calendarHeight - top) : height,
                        }}
                        aria-label={`${slot.title}, ${formatHour(slot.start)} to ${formatHour(slot.end)}, ${slot.spots} spots`}
                        aria-expanded={selected}
                        onClick={() => {
                          if (slot.id === active?.id) {
                            editFreeTime(slot);
                          } else if (slot.id !== editing?.id) {
                            setDetails(slot.id);
                          }
                        }}
                      >
                        <span className={styles.freePattern} aria-hidden="true">
                          {[0, 1, 2].map((row) => (
                            <span key={row}>{[0, 1, 2, 3, 4].map((column) => <span key={column} />)}</span>
                          ))}
                        </span>
                        <strong>{slot.title}</strong>
                        <span className={styles.freeBlockMeta}>
                          {formatRange(slot.start, slot.end)}
                          <span className={styles.freeBlockSpots}>
                            <Image src={`${assets}/spots.svg`} alt="" width={24} height={24} />
                            {slot.spots} spots
                          </span>
                        </span>
                      </button>
                    );
                  })}
                  {anchor !== undefined && (
                    <div
                      ref={cardRef}
                      className={styles.freeCard}
                      data-side={index >= 3 ? "left" : index === 2 ? "narrow-left" : "right"}
                      style={{ top: cardTop }}
                      role="group"
                      aria-label={editing ? "Edit free time" : "Free time details"}
                    >
                      <span className={styles.freeCardArrow} style={{ top: arrowTop }} aria-hidden="true">→</span>
                      <button type="button" className={styles.closeCard} aria-label="Close free time" onClick={() => {
                        setFreeDraft(null);
                        setDetails(null);
                        triggerRef.current?.focus();
                      }}>
                        <Image src={`${assets}/close.svg`} alt="" width={16} height={16} />
                      </button>
                      <div className={styles.cardTitle}>
                        <Image src={`${assets}/hand.svg`} alt="" width={18} height={18} />
                        {editing ? (
                          <input autoFocus={editing.focusField === "title"} aria-label="Meetup Name" placeholder="Meetup Name" value={editing.title}
                            onChange={(event) => setFreeDraft({ ...editing, title: event.target.value })} />
                        ) : active && (
                          <button type="button" aria-label={`Edit ${active.title}`} onClick={() => editFreeTime(active)}>
                            {active.title}
                          </button>
                        )}
                      </div>
                      <div className={styles.cardTimes} data-editing={Boolean(editing)}>
                        <label>
                          <Image src={`${assets}/clock.svg`} alt="" width={13} height={13} />
                          {editing ? (
                            <select autoFocus={editing.focusField === "start"} aria-label="Start time" value={editing.start} required
                              onChange={(event) => {
                                const start = Number(event.target.value);
                                const limit = nextEventStart(day, editing.id, start);
                                const end = editing.end !== null && editing.end > start && editing.end <= limit ? editing.end : null;
                                setFreeDraft({ ...editing, start, end });
                              }}>
                              {quarterHours.slice(0, -1).map((hour) => (
                                <option key={hour} value={hour} disabled={scheduleEvents.some((event) =>
                                  event.day === day && event.id !== editing.id && hour >= event.start && hour < event.end
                                )}>
                                  {formatHour(hour)}
                                </option>
                              ))}
                            </select>
                          ) : active && (
                            <button type="button" aria-label={`Edit start time, ${formatHour(active.start)}`} onClick={() => editFreeTime(active, "start")}>
                              {formatHour(active.start)}
                            </button>
                          )}
                        </label>
                        <span aria-hidden="true">→</span>
                        <label>
                          {editing ? (
                            <select autoFocus={editing.focusField === "end"} aria-label="End time" value={editing.end ?? ""} required
                              onChange={(event) => setFreeDraft({ ...editing, end: Number(event.target.value) })}>
                              <option value="" disabled>End</option>
                              {quarterHours.filter((hour) => hour > draftStart && hour <= nextEvent)
                                .map((hour) => <option key={hour} value={hour}>{formatHour(hour)}</option>)}
                            </select>
                          ) : active && (
                            <button type="button" aria-label={`Edit end time, ${formatHour(active.end)}`} onClick={() => editFreeTime(active, "end")}>
                              {formatHour(active.end)}
                            </button>
                          )}
                        </label>
                      </div>
                      <div className={styles.cardSpots} data-editing={Boolean(editing)}>
                        <span><Image src={`${assets}/spots.svg`} alt="" width={24} height={24} /> Spots</span>
                        {editing ? (
                          <>
                            <button type="button" aria-label="Add a spot" onClick={() => setFreeDraft({ ...editing, spots: editing.spots + 1 })}>
                              <Image src={`${assets}/plus.svg`} alt="" width={24} height={24} />
                            </button>
                            <NumberFlow value={editing.spots} />
                            <button type="button" aria-label="Remove a spot" disabled={!editing.spots}
                              onClick={() => setFreeDraft({ ...editing, spots: editing.spots - 1 })}>
                              <Image src={`${assets}/minus.svg`} alt="" width={24} height={24} />
                            </button>
                          </>
                        ) : active && <span>{active.spots}</span>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full rounded-xl p-4 text-white ${fillHeight ? "flex h-full min-h-0 flex-col" : "max-w-5xl bg-black"}`}>
      {/* Header row: "Time" + weekdays (stays fixed while the body scrolls) */}
      <div className="panel-scrollbar grid shrink-0 grid-cols-[80px_repeat(5,1fr)] overflow-y-hidden border-b border-neutral-800 pb-2">
        <div className="text-sm text-neutral-500">Time</div>
        {DAYS.map((d) => (
          <div key={d} className="text-center font-semibold">
            {d}
          </div>
        ))}
      </div>

      {/* Scrollable body */}
      <div
        ref={scrollRef}
        className={`panel-scrollbar overflow-y-auto overscroll-y-contain ${fillHeight ? "min-h-0 flex-1" : ""}`}
        style={fillHeight ? undefined : { height: VISIBLE_ROWS * ROW_HEIGHT }}
      >
        <div className="grid grid-cols-[80px_repeat(5,1fr)]">
          {/* Column 1: time labels */}
          <div>
            {HOURS.map((h) => (
              <div
                key={h}
                className="h-14 pr-2 pt-1 text-right text-xs text-neutral-400"
              >
                {formatHour(h)}
              </div>
            ))}
          </div>

          {/* Columns 2–6: weekday columns */}
          {DAYS.map((day) => (
            <div key={day} className="relative border-l border-neutral-800">
              {/* Layer 1: clickable hour slots */}
              {HOURS.map((hour) => {
                const taken = isOccupied(day, hour);
                return (
                  <button
                    key={hour}
                    type="button"
                    disabled={taken}
                    onClick={() => openSlot(day, hour)}
                    aria-label={`Add event ${day} ${formatHour(hour)}`}
                    className="block h-14 w-full border-t border-neutral-800 hover:bg-neutral-900 disabled:cursor-default disabled:hover:bg-transparent"
                  />
                );
              })}

              {/* Layer 2: events, positioned over the slots they cover */}
              {allEvents
                .filter((ev) => ev.day === day)
                .map((ev) => (
                  <div
                    key={ev.id}
                    className={`absolute inset-x-1 overflow-hidden rounded-md px-2 py-1 text-xs leading-tight ${ev.color}`}
                    style={{
                      top: (ev.start - firstHour) * ROW_HEIGHT + 4,
                      height: (ev.end - ev.start) * ROW_HEIGHT - 8,
                    }}
                  >
                    <div className="font-bold">{ev.title}</div>
                    <div>
                      {formatHour(ev.start)}–{formatHour(ev.end)}
                    </div>
                    {ev.location && <div>{ev.location}</div>}
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>

      {/* New-event form, opened by clicking a slot */}
      {draft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
          onClick={() => setDraft(null)}
        >
          <form
            onSubmit={saveEvent}
            onClick={(e) => e.stopPropagation()}
            className="w-80 space-y-3 rounded-lg bg-neutral-900 p-5"
          >
            <h2 className="font-semibold">
              New event · {draft.day} {formatHour(draft.hour)}
            </h2>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. CS 101)"
              className="w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500"
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location (e.g. Room 204)"
              className="w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500"
            />
            <label className="flex items-center justify-between text-sm">
              <span className="text-neutral-300">Ends</span>
              <select
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className="rounded bg-neutral-800 px-3 py-2 outline-none focus:ring-2 focus:ring-teal-500"
              >
                {endOptions.map((h) => (
                  <option key={h} value={h}>
                    {formatHour(h)} ({h - draft.hour} hr)
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="rounded px-3 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-teal-500 px-3 py-1.5 text-sm font-semibold text-black hover:bg-teal-400"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
