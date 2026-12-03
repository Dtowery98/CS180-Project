
import { getFreeTimeMatches } from "@/app/matches/actions";
import { createAuthProvider } from "@/services/providers";
import { getFreeTimeSlots } from "@/utils/schedule";

const mockRange = jest.fn();
const mockOrder = jest.fn();
const mockGetCurrentUser = jest.fn();
const mockGetFreeTimeSlots = jest.fn();

jest.mock("../src/utils/supabase/server", () => ({
    createClient: async () => ({
        from: () => ({
            select: () => ({
                order: mockOrder,
            }),
        }),
    }),
}));

jest.mock("../src/services/providers", () => ({
    createAuthProvider: jest.fn(),
    createDatabase: jest.fn(),
}));

jest.mock("../src/utils/schedule", () => ({
    getFreeTimeSlots: (...args: unknown[]) =>
        mockGetFreeTimeSlots(...args),
}));

function section(
    studentId: string,
    courseCode: string,
    meetings: {
        days: string[];
        start_time: string;
        end_time: string;
    }[] = []
) {
    return {
        student_id: studentId,
        profiles: {
            full_name: studentId,
            avatar_url: null,
        },
        sections: {
            course_code: courseCode,
            meetings,
        },
    };
}

beforeEach(() => {
    jest.clearAllMocks();

    process.env.USE_FAKE_BACKEND = "false";

    (createAuthProvider as jest.Mock).mockReturnValue({
        getCurrentUser: mockGetCurrentUser,
    });

    mockGetCurrentUser.mockResolvedValue({
        id: "me",
        email: "me@ucr.edu",
    });

    // Every order call returns the same query builder.
    mockOrder.mockImplementation(() => ({
        order: mockOrder,
        range: mockRange,
    }));

    // The logged-in student and students without meetings
    // have 60 available slots.
    // A student with a meeting has 59 available slots.
    mockGetFreeTimeSlots.mockImplementation((meetings) => {
        const slots = Array.from(
            { length: 60 },
            (_, index) => `slot-${index}`
        );

        if (meetings.length > 0) {
            slots.pop();
        }

        return new Set(slots);
    });
});

afterAll(() => {
    delete process.env.USE_FAKE_BACKEND;
});

test("returns ranked matches and combines a student's sections across pages", async () => {
    const laterSection = section("student-00", "CS180", [
        {
            days: ["Mon"],
            start_time: "08:00:00",
            end_time: "09:00:00",
        },
    ]);

    const rows = [
        section("me", "CS180"),

        ...Array.from(
            { length: 999 },
            (_, index) => section("student-00", `COURSE${index}`)
        ),

        laterSection,

        ...Array.from(
            { length: 11 },
            (_, index) => section(`student-${index + 1}`, "MATH9A")
        ),
    ];

    mockRange.mockImplementation(
        async (from: number, to: number) => ({
            data: rows.slice(from, to + 1),
            error: null,
        })
    );

    const matches = await getFreeTimeMatches();

    // There are 12 other students.
    expect(matches).toHaveLength(12);

    // Students with 60 shared free hours rank first.
    expect(matches[0].sharedFreeHours).toBe(60);

    // student-00 has one conflicting meeting, so has 59.
    // Their CS180 section appears on the second page.
    expect(matches.at(-1)).toMatchObject({
        id: "student-00",
        sharedFreeHours: 59,
        sharedCourses: ["CS180"],
    });

    expect(matches.at(-1)?.avatar_url).toBeNull();

    // Verify that all pages were requested.
    expect(mockRange.mock.calls).toEqual([
        [0, 999],
        [1000, 1999],
        [1012, 2011],
    ]);

    expect(mockOrder.mock.calls).toEqual([
        ["student_id"],
        ["term_code"],
        ["crn"],
        ["student_id"],
        ["term_code"],
        ["crn"],
        ["student_id"],
        ["term_code"],
        ["crn"],
    ]);
});

test("returns an empty array when the user is not logged in", async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const matches = await getFreeTimeMatches();

    expect(matches).toEqual([]);
    expect(mockRange).not.toHaveBeenCalled();
});
