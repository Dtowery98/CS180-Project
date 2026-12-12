import type { DiscoveryCard } from "@/app/discovery/feedTypes";
import type { Profile } from "@/services/types";

const courseCodes = ["CS010", "CS111", "CS141"];

function makeDiscoveryDemo() {
    const students = Array.from({ length: 10_000 }, (_, index) => {
        const number = String(index + 1).padStart(5, "0");
        const courseCode = courseCodes[index % courseCodes.length];
        const profile: Profile = {
            id: `demo-${number}`,
            full_name: `Demo Student ${number}`,
            email: `student-${number}@example.test`,
            avatar_url: `/Circular-visual-0${index % 6 + 1}.svg`,
            banner_url: null,
        };
        const card: DiscoveryCard = {
            id: profile.id,
            full_name: profile.full_name,
            avatar_url: profile.avatar_url,
            banner_url: null,
            sharedCourses: index % 3 === 2 ? [] : [courseCode],
            sharedFreeHours: 4 - Math.floor(index / 2_000) * 0.5,
        };
        return { profile, card, courseCode, clubIds: index % 5 === 0 ? [1, 2] : [index % 2 + 1] };
    });
    return {
        students,
        cards: students.map(({ card }) => card),
        byId: new Map(students.map((student) => [student.profile.id, student])),
    };
}

export const fakeDiscoveryDemo = process.env.USE_FAKE_BACKEND === "true" && process.env.FAKE_DISCOVERY_DEMO === "true"
    ? makeDiscoveryDemo()
    : null;
