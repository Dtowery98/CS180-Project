import {
  getFreeTimeMatches,
  getFriendMatches,
  getMyProfile,
  getStudentSchedule,
} from "@/app/matches/actions";
import { createAuthProvider, createDatabase } from "@/services/providers";
import { createClient } from "@/utils/supabase/server";
import { getFreeTimeSlots } from "@/utils/schedule";

jest.mock("../src/services/providers", () => ({
  createAuthProvider: jest.fn(),
  createDatabase: jest.fn(),
}));

jest.mock("../src/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("../src/utils/schedule", () => ({
  getFreeTimeSlots: jest.fn(),
}));

const mockGetCurrentUser = jest.fn();
const mockGetAllProfiles = jest.fn();
const mockGetProfile = jest.fn();
const mockGetMySections = jest.fn();
const mockGetMyClubIds = jest.fn();
const mockGetClubOptions = jest.fn();
const mockCreateClient = createClient as jest.Mock;
const mockGetFreeTimeSlots = getFreeTimeSlots as jest.Mock;

function makeMeeting(startTime: string) {
  return {
    days: ["Mon"],
    start_time: startTime,
    end_time: "09:00:00",
  };
}

function makeStudentSection(
  studentId: string,
  courseCode: string,
  meetings: ReturnType<typeof makeMeeting>[] = []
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

/**
 * Creates the Supabase query mock used by getFreeTimeMatches.
 *
 * The action first awaits a basic query to check for an error. It then
 * performs one or more paginated queries using order() and range().
 */
function makeSupabaseMatchesClient(
  initialResult: { data: any; error: any },
  pageResults: Array<{ data: any[]; error: any }>
) {
  const mockRange = jest.fn(
    async () => pageResults.shift() ?? { data: [], error: null }
  );
  const mockOrder = jest.fn();

  const query: any = {};
  query.select = jest.fn(() => query);
  query.order = mockOrder.mockImplementation(() => query);
  query.range = mockRange;
  query.then = (resolve: any, reject: any) =>
    Promise.resolve(initialResult).then(resolve, reject);

  return {
    client: {
      from: jest.fn(() => query),
    },
    mockOrder,
    mockRange,
  };
}

describe("matches actions", () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();

    process.env.USE_FAKE_BACKEND = "false";

    (createAuthProvider as jest.Mock).mockReturnValue({
      getCurrentUser: mockGetCurrentUser,
    });

    (createDatabase as jest.Mock).mockReturnValue({
      getAllProfiles: mockGetAllProfiles,
      getProfile: mockGetProfile,
      getMySections: mockGetMySections,
      getMyClubIds: mockGetMyClubIds,
      getClubOptions: mockGetClubOptions,
    });

    mockGetCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "student@ucr.edu",
    });

    consoleErrorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    delete process.env.USE_FAKE_BACKEND;
  });

  // ------------------------------------------------------------
  // getFreeTimeMatches
  // ------------------------------------------------------------

  describe("getFreeTimeMatches - authentication", () => {
    test("returns an empty array when the user is not logged in", async () => {
      mockGetCurrentUser.mockResolvedValue(null);

      await expect(getFreeTimeMatches()).resolves.toEqual([]);

      expect(mockGetAllProfiles).not.toHaveBeenCalled();
      expect(mockCreateClient).not.toHaveBeenCalled();
    });
  });

  describe("getFreeTimeMatches - fake backend", () => {
    beforeEach(() => {
      process.env.USE_FAKE_BACKEND = "true";

      // For these tests, a meeting's start_time represents a free-time slot.
      // This keeps the tests focused on how the action compares students.
      mockGetFreeTimeSlots.mockImplementation(
        (meetings: Array<{ start_time: string }>) =>
          new Set(meetings.map((meeting) => meeting.start_time))
      );
    });

    test("matches students using shared free slots and shared courses", async () => {
      mockGetAllProfiles.mockResolvedValue([
        { id: "user-1", full_name: "Alex", avatar_url: "alex.png" },
        { id: "user-2", full_name: "Jordan", avatar_url: null },
        { id: "user-3", full_name: "Taylor", avatar_url: "taylor.png" },
      ]);

      mockGetMySections.mockImplementation(async (studentId: string) => {
        if (studentId === "user-1") {
          return [
            {
              course_code: "CS 180",
              meetings: [makeMeeting("08:00")],
            },
            {
              course_code: "MATH 9A",
              meetings: [makeMeeting("09:00")],
            },
          ];
        }

        if (studentId === "user-2") {
          return [
            {
              course_code: "CS 180",
              meetings: [makeMeeting("08:00"), makeMeeting("09:00")],
            },
            {
              course_code: "MATH 9A",
              meetings: [],
            },
          ];
        }

        return [
          {
            course_code: "CS 111",
            meetings: [makeMeeting("08:00")],
          },
        ];
      });

      await expect(getFreeTimeMatches()).resolves.toEqual([
        {
          id: "user-2",
          full_name: "Jordan",
          avatar_url: null,
          banner_url: null,
          sharedCourses: ["CS 180", "MATH 9A"],
          sharedFreeHours: 2,
          sharedFreeSlots: ["08:00", "09:00"],
        },
        {
          id: "user-3",
          full_name: "Taylor",
          avatar_url: "taylor.png",
          banner_url: null,
          sharedCourses: [],
          sharedFreeHours: 1,
          sharedFreeSlots: ["08:00"],
        },
      ]);

      expect(mockGetAllProfiles).toHaveBeenCalledTimes(1);
      expect(mockGetMySections).toHaveBeenCalledTimes(3);
      expect(mockGetMySections).toHaveBeenCalledWith("user-1");
      expect(mockGetMySections).toHaveBeenCalledWith("user-2");
      expect(mockGetMySections).toHaveBeenCalledWith("user-3");
    });

    test("returns no matches when the logged-in user's profile is missing", async () => {
      mockGetAllProfiles.mockResolvedValue([
        { id: "user-2", full_name: "Jordan", avatar_url: null, banner_url: null },
      ]);
      mockGetMySections.mockResolvedValue([]);

      await expect(getFreeTimeMatches()).resolves.toEqual([]);
    });

    test("sorts matches by shared free time and limits the results to ten", async () => {
      mockGetAllProfiles.mockResolvedValue([
        { id: "user-1", full_name: "Alex", avatar_url: null },
        ...Array.from({ length: 12 }, (_, index) => ({
          id: `user-${index + 2}`,
          full_name: `Student ${index + 2}`,
          avatar_url: null,
        })),
      ]);

      mockGetMySections.mockImplementation(async (studentId: string) => {
        if (studentId === "user-1") {
          return [{
            course_code: "CS 180",
            meetings: Array.from(
              { length: 12 },
              (_, index) => makeMeeting(`slot-${index}`)
            ),
          }];
        }

        const studentNumber = Number(studentId.split("-")[1]);
        const numberOfSlots = studentNumber - 1;

        return [{
          course_code: "CS 180",
          meetings: Array.from(
            { length: numberOfSlots },
            (_, index) => makeMeeting(`slot-${index}`)
          ),
        }];
      });

      const matches = await getFreeTimeMatches();

      expect(matches).toHaveLength(10);
      expect(matches[0].id).toBe("user-13");
      expect(matches[0].sharedFreeHours).toBe(12);
      expect(matches.every((match) => match.id !== "user-1")).toBe(true);
    });
  });

  describe("getFreeTimeMatches - Supabase backend", () => {
    beforeEach(() => {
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

    test("returns ranked matches and combines a student's sections across pages", async () => {
      const laterSection = makeStudentSection("student-00", "CS180", [
        makeMeeting("08:00:00"),
      ]);

      const rows = [
        makeStudentSection("user-1", "CS180"),
        ...Array.from(
          { length: 999 },
          (_, index) => makeStudentSection("student-00", `COURSE${index}`)
        ),
        laterSection,
        ...Array.from(
          { length: 11 },
          (_, index) => makeStudentSection(`student-${index + 1}`, "MATH9A")
        ),
      ];

      const mockRange = jest.fn(async (from: number, to: number) => ({
        data: rows.slice(from, to + 1),
        error: null,
      }));
      const mockOrder = jest.fn();
      const query: any = {};
      query.select = jest.fn(() => query);
      query.order = mockOrder.mockImplementation(() => query);
      query.range = mockRange;
      query.then = (resolve: any, reject: any) =>
        Promise.resolve({ data: [], error: null }).then(resolve, reject);

      mockCreateClient.mockResolvedValue({
        from: jest.fn(() => query),
      });

      const matches = await getFreeTimeMatches();

      expect(matches).toHaveLength(12);
      expect(matches[0].sharedFreeHours).toBe(60);
      expect(matches.at(-1)).toMatchObject({
        id: "student-00",
        sharedFreeHours: 59,
        sharedCourses: ["CS180"],
      });
      expect(matches.at(-1)?.avatar_url).toBeNull();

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

    test("returns an empty array when the initial Supabase query fails", async () => {
      const { client } = makeSupabaseMatchesClient(
        { data: null, error: new Error("initial query failed") },
        []
      );
      mockCreateClient.mockResolvedValue(client);

      await expect(getFreeTimeMatches()).resolves.toEqual([]);

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "getFreeTimeMatches error:",
        expect.objectContaining({ message: "initial query failed" })
      );
    });

    test("returns an empty array when a paginated Supabase query fails", async () => {
      const { client } = makeSupabaseMatchesClient(
        { data: null, error: null },
        [{ data: [], error: new Error("page query failed") }]
      );
      mockCreateClient.mockResolvedValue(client);

      await expect(getFreeTimeMatches()).resolves.toEqual([]);

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "getFreeTimeMatches error:",
        expect.objectContaining({ message: "page query failed" })
      );
    });

    test("returns an empty array when no saved sections are found", async () => {
      const { client } = makeSupabaseMatchesClient(
        { data: null, error: null },
        [{ data: [], error: null }]
      );
      mockCreateClient.mockResolvedValue(client);

      await expect(getFreeTimeMatches()).resolves.toEqual([]);
    });
  });

  // ------------------------------------------------------------
  // getFriendMatches
  // ------------------------------------------------------------

  describe("getFriendMatches", () => {
    const mockGetFriends = jest.fn();

    beforeEach(() => {
      (createDatabase as jest.Mock).mockReturnValue({ getFriends: mockGetFriends });
      mockGetFreeTimeSlots.mockImplementation((meetings) => {
        const slots = Array.from({ length: 60 }, (_, index) => `slot-${index}`);
        if (meetings.length > 0) slots.pop();
        return new Set(slots);
      });
      const { client } = makeSupabaseMatchesClient({ data: [], error: null }, [
        {
          data: [
            makeStudentSection("user-1", "CS180"),
            makeStudentSection("friend-busy", "CS180", [makeMeeting("08:00:00")]),
            makeStudentSection("friend-free", "MATH9A"),
            makeStudentSection("stranger", "CS180"),
          ],
          error: null,
        },
      ]);
      mockCreateClient.mockResolvedValue(client);
      mockGetFriends.mockResolvedValue([
        { id: "friend-busy", full_name: "Busy Friend", avatar_url: null, contacts: null },
        { id: "friend-free", full_name: "Free Friend", avatar_url: null, contacts: null },
        { id: "friend-no-classes", full_name: "New Friend", avatar_url: "/new.png", banner_url: "/b.png", contacts: null },
      ]);
    });

    test("returns only friends, ranked by shared free hours", async () => {
      const matches = await getFriendMatches();

      expect(mockGetFriends).toHaveBeenCalledWith("user-1");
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
        banner_url: "/b.png",
        sharedCourses: [],
        sharedFreeHours: 0,
        sharedFreeSlots: [],
      });
    });

    test("returns an empty array when the user is not logged in", async () => {
      mockGetCurrentUser.mockResolvedValue(null);

      await expect(getFriendMatches()).resolves.toEqual([]);
      expect(mockGetFriends).not.toHaveBeenCalled();
    });

    test("returns an empty array when loading friends fails", async () => {
      mockGetFriends.mockRejectedValue(new Error("db down"));

      await expect(getFriendMatches()).resolves.toEqual([]);
      expect(consoleErrorSpy).toHaveBeenCalledWith("getFriendMatches error:", expect.any(Error));
    });
  });

  // ------------------------------------------------------------
  // getStudentSchedule
  // ------------------------------------------------------------

  describe("getStudentSchedule", () => {
    test("returns an empty schedule when the user is logged out", async () => {
      mockGetCurrentUser.mockResolvedValue(null);

      await expect(getStudentSchedule("user-2")).resolves.toEqual([]);

      expect(mockGetMySections).not.toHaveBeenCalled();
    });

    test("loads the requested student's schedule", async () => {
      mockGetMySections.mockResolvedValue([{ crn: "12345" }]);

      await expect(getStudentSchedule("user-2")).resolves.toEqual([
        { crn: "12345" },
      ]);

      expect(mockGetMySections).toHaveBeenCalledWith("user-2");
    });

    test("returns an empty schedule when the database request fails", async () => {
      mockGetMySections.mockRejectedValue(new Error("schedule lookup failed"));

      await expect(getStudentSchedule("user-2")).resolves.toEqual([]);

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "getStudentSchedule error:",
        expect.objectContaining({ message: "schedule lookup failed" })
      );
    });
  });

  // ------------------------------------------------------------
  // getMyProfile
  // ------------------------------------------------------------

  describe("getMyProfile", () => {
    test("returns null when the user is logged out", async () => {
      mockGetCurrentUser.mockResolvedValue(null);

      await expect(getMyProfile()).resolves.toBeNull();

      expect(mockGetProfile).not.toHaveBeenCalled();
    });

    test("loads the logged-in user's profile", async () => {
      const profile = {
        id: "user-1",
        full_name: "Alex",
        avatar_url: null,
        banner_url: null
      };
      mockGetProfile.mockResolvedValue(profile);

      await expect(getMyProfile()).resolves.toEqual(profile);

      expect(mockGetProfile).toHaveBeenCalledWith("user-1");
    });

    test("returns null when loading the profile fails", async () => {
      mockGetProfile.mockRejectedValue(new Error("profile lookup failed"));

      await expect(getMyProfile()).resolves.toBeNull();

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "getMyProfile error:",
        expect.objectContaining({ message: "profile lookup failed" })
      );
    });
  });
});
