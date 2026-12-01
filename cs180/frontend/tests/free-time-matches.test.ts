import { getFreeTimeMatches } from "@/app/matches/actions";

const mockRange = jest.fn();
const mockOrder = jest.fn().mockReturnThis();

jest.mock("../src/utils/supabase/server", () => ({
    createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: "me" } } }) },
        from: () => ({
            select: () => ({ order: mockOrder, range: mockRange }),
        }),
    }),
}));
jest.mock("../src/services/providers", () => ({}));

function section(studentId: string, courseCode: string, meetings: { days: string[]; start_time: string; end_time: string }[] = []) {
    return {
        student_id: studentId,
        profiles: { full_name: studentId, avatar_url: null },
        sections: { course_code: courseCode, meetings },
    };
}

test("returns all ranked matches and combines a student's sections across pages", async () => {
    const laterSection = section("student-00", "CS180", [{ days: ["Mon"], start_time: "08:00:00", end_time: "09:00:00" }]);
    const rows = [
        section("me", "CS180"),
        ...Array.from({ length: 999 }, (_, index) => section("student-00", `COURSE${index}`)),
        laterSection,
        ...Array.from({ length: 11 }, (_, index) => section(`student-${index + 1}`, "MATH9A")),
    ];
    mockRange.mockImplementation(async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }));

    const matches = await getFreeTimeMatches();

    expect(matches).toHaveLength(12);
    expect(matches[0].sharedFreeHours).toBe(60);
    expect(matches.at(-1)).toMatchObject({ id: "student-00", sharedFreeHours: 59, sharedCourses: ["CS180"] });
    expect(mockOrder.mock.calls.slice(0, 3)).toEqual([["student_id"], ["term_code"], ["crn"]]);
    expect(mockRange.mock.calls).toEqual([[0, 999], [1000, 1999], [1012, 2011]]);
});
