import { getClubOptions, getMyClubIds, saveMyClubs } from "@/app/onboarding/step3/actions";

const mockGetCurrentUser = jest.fn();
const mockDb = {
    getClubOptions: jest.fn(),
    getMyClubIds: jest.fn(),
    setMyClubs: jest.fn(),
};

jest.mock("../src/services/providers", () => ({
    createAuthProvider: () => ({ getCurrentUser: mockGetCurrentUser }),
    createDatabase: () => mockDb,
}));

describe("onboarding step 3 actions", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetCurrentUser.mockResolvedValue({ id: "user-1" });
        mockDb.getClubOptions.mockResolvedValue([{ id: 1, name: "Computer Science Club" }]);
        mockDb.getMyClubIds.mockResolvedValue([1, 2]);
        mockDb.setMyClubs.mockResolvedValue(undefined);
    });

    test("loads all club options", async () => {
        await expect(getClubOptions()).resolves.toEqual([{ id: 1, name: "Computer Science Club" }]);
    });

    test("returns an empty list when club options cannot be loaded", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockDb.getClubOptions.mockRejectedValue(new Error("failed"));
        await expect(getClubOptions()).resolves.toEqual([]);
        errorSpy.mockRestore();
    });

    test("returns no saved clubs when logged out", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(getMyClubIds()).resolves.toEqual([]);
        expect(mockDb.getMyClubIds).not.toHaveBeenCalled();
    });

    test("loads the current user's saved club IDs", async () => {
        await expect(getMyClubIds()).resolves.toEqual([1, 2]);
        expect(mockDb.getMyClubIds).toHaveBeenCalledWith("user-1");
    });

    test("returns an empty list if saved clubs cannot be loaded", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockDb.getMyClubIds.mockRejectedValue(new Error("failed"));
        await expect(getMyClubIds()).resolves.toEqual([]);
        errorSpy.mockRestore();
    });

    test("requires login before saving clubs", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(saveMyClubs([1, 2])).resolves.toEqual({ error: "Please log in first." });
        expect(mockDb.setMyClubs).not.toHaveBeenCalled();
    });

    test("saves the selected clubs for the authenticated user", async () => {
        await expect(saveMyClubs([1, 2])).resolves.toEqual({});
        expect(mockDb.setMyClubs).toHaveBeenCalledWith("user-1", [1, 2]);
    });

    test("returns a safe error if saving clubs fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockDb.setMyClubs.mockRejectedValue(new Error("failed"));
        await expect(saveMyClubs([1])).resolves.toEqual({
            error: "Couldn't save your clubs. Please try again.",
        });
        errorSpy.mockRestore();
    });
});
