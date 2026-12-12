"use client";

import MobileSchedule from "@/components/discovery/mobileSchedule";
import Calendar, { type CalendarEvent } from "@/components/ui/calendar";
import { useMobileViewport } from "@/components/ui/useMobileViewport";

export default function ClassSchedule({ events }: { events: CalendarEvent[] }) {
    const mobile = useMobileViewport();
    if (!mobile) return <Calendar scheduleMode extraEvents={events} />;

    return (
        <div className="min-h-44 flex-1 overflow-hidden" role="region" aria-label="Class schedule">
            <MobileSchedule events={events} />
        </div>
    );
}
