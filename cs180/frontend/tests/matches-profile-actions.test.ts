import { getMyProfile, getStudentSchedule } from "@/app/matches/actions";

const mockGetCurrentUser = jest.fn();
const mockGetProfile = jest.fn();
const mockGetMySections = jest.fn();

jest.mock("../src/services/providers", () => ({
    createAuthProvider: () => ({ getCurrentUser: mockGetCurrentUser }),
    createDatabase: () => ({
        getProfile: mockGetProfile,
        getMySections: mockGetMySections,
    }),
}));

describe("matches profile and schedule actions", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetCurrentUser.mockResolvedValue({ id: "user-1" });
        mockGetProfile.mockResolvedValue({ id: "user-1", full_name: "Alex" });
        mockGetMySections.mockResolvedValue([{ crn: "12345" }]);
    });

    test("returns an empty schedule when logged out", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(getStudentSchedule("user-2")).resolves.toEqual([]);
        expect(mockGetMySections).not.toHaveBeenCalled();
    });

    test("loads the requested student's schedule", async () => {
        await expect(getStudentSchedule("user-2")).resolves.toEqual([{ crn: "12345" }]);
        expect(mockGetMySections).toHaveBeenCalledWith("user-2");
    });

    test("returns an empty schedule when the database fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockGetMySections.mockRejectedValue(new Error("failed"));
        await expect(getStudentSchedule("user-2")).resolves.toEqual([]);
        errorSpy.mockRestore();
    });

    test("returns null profile when logged out", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(getMyProfile()).resolves.toBeNull();
        expect(mockGetProfile).not.toHaveBeenCalled();
    });

    test("loads the logged-in user's profile", async () => {
        await expect(getMyProfile()).resolves.toEqual({ id: "user-1", full_name: "Alex" });
        expect(mockGetProfile).toHaveBeenCalledWith("user-1");
    });

    test("returns null when loading the profile fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockGetProfile.mockRejectedValue(new Error("failed"));
        await expect(getMyProfile()).resolves.toBeNull();
        errorSpy.mockRestore();
    });
});
