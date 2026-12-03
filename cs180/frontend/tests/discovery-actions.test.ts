import { getStudentIdsFor, readDiscoveryFeed } from "@/app/discovery/actions";
import { createAuthProvider, createDatabase } from "@/services/providers";
import type { DiscoveryFilter } from "@/services/types";
import { createClient } from "@/utils/supabase/server";
import { after } from "next/server";

const mockGetCurrentUser = jest.fn();
const mockGetStudentIdsInCourse = jest.fn();
const mockGetStudentIdsInClub = jest.fn();

jest.mock("next/server", () => ({ after: jest.fn() }));
jest.mock("../src/utils/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("../src/services/providers", () => ({
    createAuthProvider: jest.fn(),
    createDatabase: jest.fn(),
}));

test("reads prepared pages and queues first-page refresh after responding", async () => {
    const previous = process.env;
    process.env = { ...previous, DISCOVERY_FEED_MODE: "prepared", DISCOVERY_FEED_LOG_SAMPLE: "0", USE_FAKE_BACKEND: "false" };
    try {
        const rpc = jest.fn().mockResolvedValue({
            data: { cards: [], nextCursor: "next", count: null, source: "prepared", snapshotAgeSeconds: 40 },
            error: null,
        });
        jest.mocked(createClient).mockResolvedValue({
            auth: { getSession: jest.fn().mockResolvedValue({ data: { session: {} } }) },
            rpc,
        } as unknown as Awaited<ReturnType<typeof createClient>>);

        const query = { view: "forYou", filter: null } as const;
        await expect(readDiscoveryFeed(query)).resolves.toEqual({ cards: [], nextCursor: "next", count: null });
        expect(rpc).toHaveBeenCalledTimes(1);
        expect(rpc).toHaveBeenCalledWith("read_discovery_feed", expect.objectContaining({ use_prepared: true, page_cursor: null }));
        await (jest.mocked(after).mock.calls[0][0] as () => Promise<void>)();
        expect(rpc).toHaveBeenLastCalledWith("touch_discovery_feed");

        jest.mocked(after).mockClear();
        await readDiscoveryFeed(query, "next");
        expect(rpc).toHaveBeenLastCalledWith("read_discovery_feed", expect.objectContaining({ page_cursor: "next" }));
        expect(after).not.toHaveBeenCalled();
    } finally {
        process.env = previous;
    }
});

describe("getStudentIdsFor", () => {
    const mockDb = {
        getStudentIdsInCourse: mockGetStudentIdsInCourse,
        getStudentIdsInClub: mockGetStudentIdsInClub,
    };

    beforeEach(() => {
        jest.clearAllMocks();

        jest.mocked(createAuthProvider).mockReturnValue({
            getCurrentUser: mockGetCurrentUser,
            login: jest.fn(),
            signup: jest.fn(),
            logout: jest.fn(),
        } as ReturnType<typeof createAuthProvider>);

        jest.mocked(createDatabase).mockReturnValue(
            mockDb as unknown as ReturnType<typeof createDatabase>
        );

        mockGetCurrentUser.mockResolvedValue({
            id: "student-1",
            email: "student1@ucr.edu",
        });
    });

    it("returns student IDs for a class filter", async () => {
        const studentIds = ["student-2", "student-3"];
        const filter: DiscoveryFilter = { kind: "class", code: "CS 180" };
        mockGetStudentIdsInCourse.mockResolvedValue(studentIds);

        const result = await getStudentIdsFor(filter);

        expect(result).toEqual(studentIds);
        expect(createAuthProvider).toHaveBeenCalledTimes(1);
        expect(createDatabase).toHaveBeenCalledTimes(1);
        expect(mockGetStudentIdsInCourse).toHaveBeenCalledWith("CS 180");
        expect(mockGetStudentIdsInClub).not.toHaveBeenCalled();
    });

    it("returns student IDs for a club filter", async () => {
        const studentIds = ["student-4", "student-5"];
        const filter: DiscoveryFilter = {
            kind: "club",
            id: 42,
            name: "Computer Science Club",
        };
        mockGetStudentIdsInClub.mockResolvedValue(studentIds);

        const result = await getStudentIdsFor(filter);

        expect(result).toEqual(studentIds);
        expect(createAuthProvider).toHaveBeenCalledTimes(1);
        expect(createDatabase).toHaveBeenCalledTimes(1);
        expect(mockGetStudentIdsInClub).toHaveBeenCalledWith(42);
        expect(mockGetStudentIdsInCourse).not.toHaveBeenCalled();
    });

    it("returns an empty array when there is no logged-in user", async () => {
        mockGetCurrentUser.mockResolvedValue(null);

        const result = await getStudentIdsFor({
            kind: "class",
            code: "CS 180",
        });

        expect(result).toEqual([]);
        expect(createDatabase).not.toHaveBeenCalled();
        expect(mockGetStudentIdsInCourse).not.toHaveBeenCalled();
        expect(mockGetStudentIdsInClub).not.toHaveBeenCalled();
    });

    it("returns an empty array and logs an error when the class lookup fails", async () => {
        const error = new Error("Course lookup failed");
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
        mockGetStudentIdsInCourse.mockRejectedValue(error);

        const result = await getStudentIdsFor({
            kind: "class",
            code: "CS 180",
        });

        expect(result).toEqual([]);
        expect(consoleError).toHaveBeenCalledWith("getStudentIdsFor error:", error);
        consoleError.mockRestore();
    });

    it("returns an empty array and logs an error when the club lookup fails", async () => {
        const error = new Error("Club lookup failed");
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
        mockGetStudentIdsInClub.mockRejectedValue(error);

        const result = await getStudentIdsFor({
            kind: "club",
            id: 42,
            name: "Computer Science Club",
        });

        expect(result).toEqual([]);
        expect(consoleError).toHaveBeenCalledWith("getStudentIdsFor error:", error);
        consoleError.mockRestore();
    });
});
