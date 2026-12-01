"use server";

import { createClient } from "@/utils/supabase/server";
import { createAuthProvider, createDatabase } from "@/services/providers";
import type { Profile, SectionResult } from "@/services/types";

// The grid: Mon–Fri, 8 AM to 8 PM, in 1-hour boxes (5 × 12 = 60 boxes)
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const FIRST_HOUR = 8;
const LAST_HOUR = 20;

export type Match = {
    id: string;
    full_name: string;
    avatar_url: string | null;      // NEW: their profile photo
    sharedCourses: string[];        // NEW: classes you both take, e.g. ["CS 180", "MATH 9A"]
    sharedFreeHours: number;
    sharedFreeSlots: string[];
};

type Meeting = { days: string[] | null; start_time: string | null; end_time: string | null };

// One row from the query below
type Row = {
    student_id: string;
    profiles: { full_name: string; avatar_url: string | null } | null;   // NEW: avatar_url
    sections: { course_code: string; meetings: Meeting[] } | null;       // NEW: course_code
};

// "09:30:00" -> 9.5
function toHours(time: string): number {
    const [h, m] = time.split(":").map(Number);
    return h + m / 60;
}

// Every 1-hour box a student has class in, as strings like "Tue-9"
function busySlots(meetings: Meeting[]): Set<string> {
    const busy = new Set<string>();
    for (const m of meetings) {
        if (!m.days || !m.start_time || !m.end_time) continue;
        const start = toHours(m.start_time);
        const end = toHours(m.end_time);
        for (const day of m.days) {
            for (let hour = FIRST_HOUR; hour < LAST_HOUR; hour++) {
                if (hour < end && hour + 1 > start) busy.add(`${day}-${hour}`);
            }
        }
    }
    return busy;
}

// Other students ranked by how many hours you're both free
export async function getFreeTimeMatches(): Promise<Match[]> {
    const auth = createAuthProvider();
    const db = createDatabase();

    const user = await auth.getCurrentUser();
    if (!user) return [];

    // Fake backend: use the fake profiles and schedules.
    if (process.env.USE_FAKE_BACKEND === "true") {
        const profiles = await db.getAllProfiles();

        const schedules = await Promise.all(
            profiles.map(async (profile) => ({
                profile,
                sections: await db.getMySections(profile.id),
            }))
        );

        const myEntry = schedules.find(
            (entry) => entry.profile.id === user.id
        );

        if (!myEntry) return [];

        const myMeetings: Meeting[] = myEntry.sections.flatMap((section) =>
            section.meetings.map((meeting) => ({
                days: meeting.days,
                start_time: meeting.start_time,
                end_time: meeting.end_time,
            }))
        );

        const myBusy = busySlots(myMeetings);

        const matches: Match[] = [];

        for (const entry of schedules) {
            if (entry.profile.id === user.id) continue;

            const theirMeetings: Meeting[] = entry.sections.flatMap((section) =>
                section.meetings.map((meeting) => ({
                    days: meeting.days,
                    start_time: meeting.start_time,
                    end_time: meeting.end_time,
                }))
            );

            const theirBusy = busySlots(theirMeetings);

            const sharedFreeSlots: string[] = [];

            for (const day of DAYS) {
                for (let hour = FIRST_HOUR; hour < LAST_HOUR; hour++) {
                    const slot = `${day}-${hour}`;

                    if (!myBusy.has(slot) && !theirBusy.has(slot)) {
                        sharedFreeSlots.push(slot);
                    }
                }
            }

            const myCourses = new Set(
                myEntry.sections.map((section) => section.course_code)
            );

            const sharedCourses = [
                ...new Set(entry.sections.map((section) => section.course_code)),
            ].filter((course) => myCourses.has(course));

            matches.push({
                id: entry.profile.id,
                full_name: entry.profile.full_name,
                avatar_url: entry.profile.avatar_url ?? null,
                sharedCourses,
                sharedFreeHours: sharedFreeSlots.length,
                sharedFreeSlots,
            });
        }

        return matches
            .sort((a, b) => b.sharedFreeHours - a.sharedFreeHours)
            .slice(0, 10);
    }

    // Supabase version
    const supabase = await createClient();

    const { data, error } = await supabase
        .from("student_sections")
        .select(`
            student_id,
            profiles ( full_name, avatar_url ),
            sections ( course_code, meetings ( days, start_time, end_time ) )
        `);

    if (error) {
        console.error("getFreeTimeMatches error:", error);
        return [];
    }

    // Group rows by student: id -> { name, photo, meetings, courses }
    const students = new Map<string, {
        name: string;
        avatarUrl: string | null;
        meetings: Meeting[];
        courses: Set<string>;                                   // NEW
    }>();

    for (const row of data as unknown as Row[]) {
        const entry = students.get(row.student_id) ?? {
            name: row.profiles?.full_name ?? "Unknown",
            avatarUrl: row.profiles?.avatar_url ?? null,         // NEW
            meetings: [],
            courses: new Set<string>(),                          // NEW
        };
        entry.meetings.push(...(row.sections?.meetings ?? []));
        if (row.sections?.course_code) entry.courses.add(row.sections.course_code);   // NEW
        students.set(row.student_id, entry);
    }

    const me = students.get(user.id);
    if (!me) return [];
    const myBusy = busySlots(me.meetings);

    const matches: Match[] = [];
    for (const [id, other] of students) {
        if (id === user.id) continue;
        const theirBusy = busySlots(other.meetings);

        const shared: string[] = [];
        for (const day of DAYS) {
            for (let hour = FIRST_HOUR; hour < LAST_HOUR; hour++) {
                const slot = `${day}-${hour}`;
                if (!myBusy.has(slot) && !theirBusy.has(slot)) shared.push(slot);
            }
        }

        //: courses in both sets
        const sharedCourses = [...me.courses].filter((course) => other.courses.has(course));

        matches.push({
            id,
            full_name: other.name,
            avatar_url: other.avatarUrl,
            sharedCourses,
            sharedFreeHours: shared.length,
            sharedFreeSlots: shared,
        });
    }

    return matches.sort((a, b) => b.sharedFreeHours - a.sharedFreeHours).slice(0, 10);
}

// any student's saved classes (for showing a match's schedule on the calendar)
export async function getStudentSchedule(studentId: string): Promise<SectionResult[]> {
    const user = await createAuthProvider().getCurrentUser();
    if (!user) return [];
    try {
        return await createDatabase().getMySections(studentId);
    } catch (error) {
        console.error("getStudentSchedule error:", error);
        return [];
    }
}

// the logged-in student's own profile (for the header chip)
export async function getMyProfile(): Promise<Profile | null> {
    const user = await createAuthProvider().getCurrentUser();
    if (!user) return null;
    try {
        return await createDatabase().getProfile(user.id);
    } catch (error) {
        console.error("getMyProfile error:", error);
        return null;
    }
}