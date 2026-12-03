import {
    acceptFriendRequest,
    getFriendStatus,
    getFriends,
    getIncomingRequests,
    removeFriend,
    sendFriendRequest,
} from "@/app/friends/actions";

const mockGetCurrentUser = jest.fn();
const mockDb = {
    sendFriendRequest: jest.fn(),
    acceptFriendRequest: jest.fn(),
    removeFriendship: jest.fn(),
    getFriendStatus: jest.fn(),
    getIncomingRequests: jest.fn(),
    getFriends: jest.fn(),
};

jest.mock("../src/services/providers", () => ({
    createAuthProvider: () => ({ getCurrentUser: mockGetCurrentUser }),
    createDatabase: () => mockDb,
}));

describe("friend actions", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetCurrentUser.mockResolvedValue({ id: "user-1" });
        Object.values(mockDb).forEach((fn) => fn.mockResolvedValue(undefined));
        mockDb.getFriendStatus.mockResolvedValue("friends");
        mockDb.getIncomingRequests.mockResolvedValue([]);
        mockDb.getFriends.mockResolvedValue([]);
    });

    test("does not send a request when logged out", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(sendFriendRequest("user-2")).resolves.toEqual({ error: "Please log in first." });
        expect(mockDb.sendFriendRequest).not.toHaveBeenCalled();
    });

    test("prevents sending a friend request to yourself", async () => {
        await expect(sendFriendRequest("user-1")).resolves.toEqual({ error: "You can't add yourself." });
        expect(mockDb.sendFriendRequest).not.toHaveBeenCalled();
    });

    test("sends a request using the authenticated user's ID", async () => {
        await expect(sendFriendRequest("user-2")).resolves.toEqual({});
        expect(mockDb.sendFriendRequest).toHaveBeenCalledWith("user-1", "user-2");
    });

    test("returns an error when sending a request fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockDb.sendFriendRequest.mockRejectedValue(new Error("failed"));
        await expect(sendFriendRequest("user-2")).resolves.toEqual({
            error: "Couldn't send the request. Please try again.",
        });
        errorSpy.mockRestore();
    });

    test("accepts an incoming request with current user as receiver", async () => {
        await expect(acceptFriendRequest("user-2")).resolves.toEqual({});
        expect(mockDb.acceptFriendRequest).toHaveBeenCalledWith("user-1", "user-2");
    });

    test("does not accept a request when logged out", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(acceptFriendRequest("user-2")).resolves.toEqual({ error: "Please log in first." });
        expect(mockDb.acceptFriendRequest).not.toHaveBeenCalled();
    });

    test("removes a friendship or request", async () => {
        await expect(removeFriend("user-2")).resolves.toEqual({});
        expect(mockDb.removeFriendship).toHaveBeenCalledWith("user-1", "user-2");
    });

    test("returns none for friend status when logged out", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(getFriendStatus("user-2")).resolves.toBe("none");
        expect(mockDb.getFriendStatus).not.toHaveBeenCalled();
    });

    test("returns the database friend status", async () => {
        await expect(getFriendStatus("user-2")).resolves.toBe("friends");
        expect(mockDb.getFriendStatus).toHaveBeenCalledWith("user-1", "user-2");
    });

    test("returns empty requests and friends when logged out", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(getIncomingRequests()).resolves.toEqual([]);
        await expect(getFriends()).resolves.toEqual([]);
        expect(mockDb.getIncomingRequests).not.toHaveBeenCalled();
        expect(mockDb.getFriends).not.toHaveBeenCalled();
    });

    test("loads incoming requests and friends for the current user", async () => {
        mockDb.getIncomingRequests.mockResolvedValue([{ sender_id: "user-2" }]);
        mockDb.getFriends.mockResolvedValue([{ id: "user-3" }]);

        await expect(getIncomingRequests()).resolves.toHaveLength(1);
        await expect(getFriends()).resolves.toHaveLength(1);
        expect(mockDb.getIncomingRequests).toHaveBeenCalledWith("user-1");
        expect(mockDb.getFriends).toHaveBeenCalledWith("user-1");
    });

    test("uses safe fallback values when read operations fail", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockDb.getFriendStatus.mockRejectedValue(new Error("failed"));
        mockDb.getIncomingRequests.mockRejectedValue(new Error("failed"));
        mockDb.getFriends.mockRejectedValue(new Error("failed"));

        await expect(getFriendStatus("user-2")).resolves.toBe("none");
        await expect(getIncomingRequests()).resolves.toEqual([]);
        await expect(getFriends()).resolves.toEqual([]);
        errorSpy.mockRestore();
    });
});
