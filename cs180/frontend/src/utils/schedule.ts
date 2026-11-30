import type { CalendarEvent } from "@/components/ui/calendar";
import type { SectionResult } from "@/services/types"

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;
export const SCHEDULE_EVENT_COLORS = [
  "bg-schedule-blue text-schedule-ink",
  "bg-schedule-tomato text-schedule-ink",
  "bg-schedule-rust text-schedule-cream",
  "bg-schedule-green text-schedule-ink",
  "bg-schedule-navy text-schedule-cream",
] as const;

export const sectionKey = (section: SectionResult) => `${section.term_code}-${section.crn}`;

// "09:30:00" -> 9.5
function toHours(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h + m / 60;
}

// 1 calendar event per classs meeting per weekday
export function sectionsToEvents(sections: SectionResult[], colorOffset = 0): CalendarEvent[] {
  return sections.flatMap((s, index) =>
    s.meetings.flatMap((m, i) => {
      if (!m.days || !m.start_time || !m.end_time) return []; // TBA / online: nothing to draw
      return m.days
        .filter((d): d is (typeof WEEKDAYS)[number] => (WEEKDAYS as readonly string[]).includes(d))
        .map((day) => ({
          id: `${s.term_code}-${s.crn}-${i}-${day}`,
          day,
          start: toHours(m.start_time!),
          end: toHours(m.end_time!),
          title: `${s.course_code} ${s.class_type ?? ""} ${s.section}`,
          location: m.building ? `${m.building} ${m.room ?? ""}` : undefined,
          color: SCHEDULE_EVENT_COLORS[(index + colorOffset) % SCHEDULE_EVENT_COLORS.length],
        }));
    })
  );
}
