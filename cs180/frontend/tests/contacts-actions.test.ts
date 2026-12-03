import { getMyContacts, saveMyContacts } from "@/app/contacts/actions";

const mockGetCurrentUser = jest.fn();
const mockSaveContacts = jest.fn();
const mockGetContacts = jest.fn();

jest.mock("../src/services/providers", () => ({
    createAuthProvider: () => ({ getCurrentUser: mockGetCurrentUser }),
    createDatabase: () => ({
        saveContacts: mockSaveContacts,
        getContacts: mockGetContacts,
    }),
}));

describe("contacts actions", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetCurrentUser.mockResolvedValue({ id: "user-1", email: "student1@ucr.edu" });
        mockSaveContacts.mockResolvedValue(undefined);
        mockGetContacts.mockResolvedValue({
            instagram: "alex",
            discord: "alex#1234",
            phone: null,
            snapchat: null,
        });
    });

    test("requires a logged-in user before saving contacts", async () => {
        mockGetCurrentUser.mockResolvedValue(null);

        await expect(saveMyContacts({ instagram: "alex" })).resolves.toEqual({
            error: "Please log in first.",
        });
        expect(mockSaveContacts).not.toHaveBeenCalled();
    });

    test("trims values, removes leading @, and saves under the current user", async () => {
        await expect(saveMyContacts({
            instagram: "  @alex  ",
            discord: "  alex#1234 ",
            phone: "  555-123-4567 ",
            snapchat: "@snapalex",
        })).resolves.toEqual({});

        expect(mockSaveContacts).toHaveBeenCalledWith("user-1", {
            instagram: "alex",
            discord: "alex#1234",
            phone: "555-123-4567",
            snapchat: "snapalex",
        });
    });

    test("converts blank fields to null", async () => {
        await saveMyContacts({ instagram: "   ", discord: "", phone: undefined });

        expect(mockSaveContacts).toHaveBeenCalledWith("user-1", {
            instagram: null,
            discord: null,
            phone: null,
            snapchat: null,
        });
    });

    test("rejects an invalid phone number without writing to the database", async () => {
        await expect(saveMyContacts({ phone: "call-me-maybe" })).resolves.toEqual({
            error: "That phone number doesn't look right.",
        });
        expect(mockSaveContacts).not.toHaveBeenCalled();
    });

    test("limits saved contact fields to 50 characters", async () => {
        const longValue = "a".repeat(60);
        await saveMyContacts({ discord: longValue });

        expect(mockSaveContacts.mock.calls[0][1].discord).toBe("a".repeat(50));
    });

    test("returns a safe error when saving fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockSaveContacts.mockRejectedValue(new Error("database down"));

        await expect(saveMyContacts({ instagram: "alex" })).resolves.toEqual({
            error: "Couldn't save your info. Please try again.",
        });
        errorSpy.mockRestore();
    });

    test("returns null when no user is logged in", async () => {
        mockGetCurrentUser.mockResolvedValue(null);

        await expect(getMyContacts()).resolves.toBeNull();
        expect(mockGetContacts).not.toHaveBeenCalled();
    });

    test("loads the current user's contacts", async () => {
        await expect(getMyContacts()).resolves.toMatchObject({ instagram: "alex" });
        expect(mockGetContacts).toHaveBeenCalledWith("user-1");
    });

    test("returns null when loading contacts fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockGetContacts.mockRejectedValue(new Error("database down"));

        await expect(getMyContacts()).resolves.toBeNull();
        errorSpy.mockRestore();
    });
});
