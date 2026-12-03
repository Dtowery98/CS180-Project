"use server";

import { createClient } from "@/utils/supabase/server";
import { createAuthProvider, createDatabase } from "@/services/providers";
import type { Profile, SectionResult } from "@/services/types";
import { getFreeTimeSlots, type ScheduleMeeting } from "@/utils/schedule";

const SECTION_PAGE_SIZE = 1000;

export type Match = {
    id: string;
    full_name: string;
    avatar_url: string | null;      // NEW: their profile photo
    sharedCourses: string[];        // NEW: classes you both take, e.g. ["CS 180", "MATH 9A"]
    sharedFreeHours: number;
    sharedFreeSlots: string[];
};

// One row from the query below
type Row = {
    student_id: string;
    profiles: { full_name: string; avatar_url: string | null } | null;   // NEW: avatar_url
    sections: { course_code: string; meetings: ScheduleMeeting[] } | null;       // NEW: course_code
};

// Other students ranked by how many hours you're both free
export async function getFreeTimeMatches(): Promise<Match[]> {
    const userId = await currentUserId();
    if (!userId) return [];
    return computeMatches(userId);
}

// Only the people you're friends with, ranked the same way.
// Friends with no saved classes still show up, with 0 shared hours.
export async function getFriendMatches(): Promise<Match[]> {
    const userId = await currentUserId();
    if (!userId) return [];
    try {
        const [friends, matches] = await Promise.all([
            createDatabase().getFriends(userId),
            computeMatches(userId),
        ]);
        const byId = new Map(matches.map((match) => [match.id, match]));
        return friends
            .map((friend) => byId.get(friend.id) ?? {
                id: friend.id,
                full_name: friend.full_name,
                avatar_url: friend.avatar_url,
                sharedCourses: [],
                sharedFreeHours: 0,
                sharedFreeSlots: [],
            })
            .sort((a, b) => b.sharedFreeHours - a.sharedFreeHours);
    } catch (error) {
        console.error("getFriendMatches error:", error);
        return [];
    }
}

async function currentUserId(): Promise<string | null> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id ?? null;
}

// Every other student, sorted by shared free hours (most first)
async function computeMatches(userId: string): Promise<Match[]> {
    const user = { id: userId };
    const supabase = await createClient();

    // Group rows by student: id -> { name, photo, meetings, courses }
    const students = new Map<string, {
        name: string;
        avatarUrl: string | null;
        meetings: ScheduleMeeting[];
        courses: Set<string>;                                   // NEW
    }>();

    let offset = 0;
    while (true) {
        const { data, error } = await supabase
            .from("student_sections")
            .select(`
                student_id,
                profiles ( full_name, avatar_url ),
                sections ( course_code, meetings ( days, start_time, end_time ) )
            `)
            .order("student_id")
            .order("term_code")
            .order("crn")
            .range(offset, offset + SECTION_PAGE_SIZE - 1);

        if (error) {
            console.error("getFreeTimeMatches error:", error);
            return [];
        }
        if (data.length === 0) break;

        for (const row of data as unknown as Row[]) {
            const entry = students.get(row.student_id) ?? {
                name: row.profiles?.full_name ?? "Unknown",
                avatarUrl: row.profiles?.avatar_url ?? null,
                meetings: [],
                courses: new Set<string>(),
            };
            entry.meetings.push(...(row.sections?.meetings ?? []));
            if (row.sections?.course_code) entry.courses.add(row.sections.course_code);
            students.set(row.student_id, entry);
        }
        offset += data.length;
    }

    const me = students.get(user.id);
    if (!me) return [];
    const myFree = [...getFreeTimeSlots(me.meetings)];

    const matches: Match[] = [];
    for (const [id, other] of students) {
        if (id === user.id) continue;
        const theirFree = getFreeTimeSlots(other.meetings);
        const shared = myFree.filter((slot) => theirFree.has(slot));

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

    return matches.sort((a, b) => b.sharedFreeHours - a.sharedFreeHours);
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

// any student's club names, alphabetical (for the Clubs pop-up on discovery)
export async function getStudentClubs(studentId: string): Promise<string[]> {
    const user = await createAuthProvider().getCurrentUser();
    if (!user) return [];
    try {
        const db = createDatabase();
        const [ids, clubs] = await Promise.all([db.getMyClubIds(studentId), db.getClubOptions()]);
        const picked = new Set(ids);
        return clubs
            .filter((club) => picked.has(club.id))
            .map((club) => club.name)
            .sort((a, b) => a.localeCompare(b));
    } catch (error) {
        console.error("getStudentClubs error:", error);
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
