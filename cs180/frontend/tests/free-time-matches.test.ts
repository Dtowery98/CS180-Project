import { getFreeTimeMatches, getFriendMatches } from "@/app/matches/actions";

const mockRange = jest.fn();
const mockOrder = jest.fn().mockReturnThis();
const mockGetUser = jest.fn();
const mockGetFriends = jest.fn();

jest.mock("../src/utils/supabase/server", () => ({
    createClient: async () => ({
        auth: { getUser: mockGetUser },
        from: () => ({
            select: () => ({ order: mockOrder, range: mockRange }),
        }),
    }),
}));
jest.mock("../src/services/providers", () => ({
    createDatabase: () => ({ getFriends: mockGetFriends }),
}));

beforeEach(() => {
    jest.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: "me" } } });
});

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

describe("getFriendMatches", () => {
    beforeEach(() => {
        const meeting = { days: ["Mon"], start_time: "08:00:00", end_time: "09:00:00" };
        const rows = [
            section("me", "CS180"),
            section("friend-busy", "CS180", [meeting]),
            section("friend-free", "MATH9A"),
            section("stranger", "CS180"),
        ];
        mockRange.mockImplementation(async (from: number, to: number) => ({
            data: rows.slice(from, to + 1),
            error: null,
        }));
        mockGetFriends.mockResolvedValue([
            { id: "friend-busy", full_name: "Busy Friend", avatar_url: null, contacts: null },
            { id: "friend-free", full_name: "Free Friend", avatar_url: null, contacts: null },
            { id: "friend-no-classes", full_name: "New Friend", avatar_url: "/new.png", contacts: null },
        ]);
    });

    test("returns only friends, ranked by shared free hours", async () => {
        const matches = await getFriendMatches();

        expect(mockGetFriends).toHaveBeenCalledWith("me");
        expect(matches.map((m) => m.id)).toEqual(["friend-free", "friend-busy", "friend-no-classes"]);
        expect(matches[0]).toMatchObject({ sharedFreeHours: 60, sharedCourses: [] });
        expect(matches[1]).toMatchObject({ sharedFreeHours: 59, sharedCourses: ["CS180"] });
    });

    test("includes friends with no saved classes at 0 shared hours", async () => {
        const matches = await getFriendMatches();

        expect(matches.at(-1)).toEqual({
            id: "friend-no-classes",
            full_name: "New Friend",
            avatar_url: "/new.png",
            sharedCourses: [],
            sharedFreeHours: 0,
            sharedFreeSlots: [],
        });
    });

    test("returns an empty array when the user is not logged in", async () => {
        mockGetUser.mockResolvedValue({ data: { user: null } });

        await expect(getFriendMatches()).resolves.toEqual([]);
        expect(mockGetFriends).not.toHaveBeenCalled();
    });
});
