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

export function sectionType(section: SectionResult) {
  const type = section.class_type?.trim();
  switch (type?.toLowerCase()) {
    case "lec":
    case "lecture":
      return "Lecture";
    case "dis":
    case "discussion":
      return "Discussion";
    case "lab":
    case "laboratory":
      return "Lab";
    default:
      return type || "Section";
  }
}

export function linkedSections(lecture: SectionResult, sections: SectionResult[]) {
  const course = sections.filter((section) =>
    section.term_code === lecture.term_code &&
    section.course_code === lecture.course_code
  );
  const onlyLecture = course.filter((section) => sectionType(section) === "Lecture").length === 1;
  const lectureLink = lecture.link_identifier?.trim().toUpperCase();
  const lectureGroup = lectureLink?.match(/^L(\d+)$/)?.[1];
  return course.filter((section) => {
    const type = sectionType(section);
    if (type !== "Discussion" && type !== "Lab") return false;
    const sectionLink = section.link_identifier?.trim().toUpperCase();
    if (!lectureLink || !sectionLink) return onlyLecture;

    // The catalog uses an activity prefix and a shared group number, e.g. L1, D1, B1.
    const sectionGroup = sectionLink.match(type === "Discussion" ? /^D(\d+)$/ : /^B(\d+)$/)?.[1];
    return lectureLink === sectionLink || (lectureGroup !== undefined && lectureGroup === sectionGroup);
  });
}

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

export function hasScheduleConflict(saved: SectionResult[], incoming: SectionResult[]): boolean {
  const accepted = sectionsToEvents(saved);
  const acceptedKeys = new Set(saved.map(sectionKey));

  for (const section of incoming) {
    const key = sectionKey(section);
    if (acceptedKeys.has(key)) continue;

    const events = sectionsToEvents([section]);
    if (events.some((event) => accepted.some((other) =>
      event.day === other.day && event.start < other.end && other.start < event.end
    ))) return true;

    accepted.push(...events);
    acceptedKeys.add(key);
  }

  return false;
}
