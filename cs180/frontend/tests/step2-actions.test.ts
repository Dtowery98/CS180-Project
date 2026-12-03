import {
    addSection,
    getMySections,
    removeSection,
    searchSections,
} from "../src/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";

const mockGetCurrentUser = jest.fn();
const mockDb = {
    searchSections: jest.fn(),
    addSection: jest.fn(),
    getMySections: jest.fn(),
    removeSections: jest.fn(),
};

jest.mock("../src/services/providers", () => ({
    createAuthProvider: () => ({ getCurrentUser: mockGetCurrentUser }),
    createDatabase: () => mockDb,
}));

function section(crn: string, classType = "Lecture", link: string | null = null): SectionResult {
    return {
        term_code: "202640",
        crn,
        course_code: "CS010",
        section: crn,
        class_type: classType,
        link_identifier: link,
        instructors: null,
        courses: null,
        meetings: [],
    };
}

describe("onboarding step 2 actions", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetCurrentUser.mockResolvedValue({ id: "user-1" });
        mockDb.searchSections.mockResolvedValue([section("12345")]);
        mockDb.addSection.mockResolvedValue(undefined);
        mockDb.getMySections.mockResolvedValue([section("12345")]);
        mockDb.removeSections.mockResolvedValue(undefined);
    });

    test("searches sections without requiring a logged-in user", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(searchSections("CS010")).resolves.toHaveLength(1);
        expect(mockDb.searchSections).toHaveBeenCalledWith("CS010");
    });

    test("adds a section for the current user", async () => {
        await expect(addSection("202640", "12345")).resolves.toEqual({});
        expect(mockDb.addSection).toHaveBeenCalledWith("user-1", "202640", "12345");
    });

    test("requires login to add a section", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(addSection("202640", "12345")).resolves.toEqual({
            error: "Please log in to add your sections",
        });
        expect(mockDb.addSection).not.toHaveBeenCalled();
    });

    test("returns an error if adding a section fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockDb.addSection.mockRejectedValue(new Error("failed"));
        await expect(addSection("202640", "12345")).resolves.toEqual({ error: "Couldn't add section" });
        errorSpy.mockRestore();
    });

    test("requires login to remove a section", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(removeSection("202640", "12345")).resolves.toEqual({
            error: "Please log in to remove your sections",
        });
        expect(mockDb.getMySections).not.toHaveBeenCalled();
    });

    test("returns the CRN without a database write if the section is not saved", async () => {
        mockDb.getMySections.mockResolvedValue([]);
        await expect(removeSection("202640", "12345")).resolves.toEqual({ removedCrns: ["12345"] });
        expect(mockDb.removeSections).not.toHaveBeenCalled();
    });

    test("removes a saved non-lecture section by itself", async () => {
        mockDb.getMySections.mockResolvedValue([section("12345", "Discussion")]);
        await expect(removeSection("202640", "12345")).resolves.toEqual({ removedCrns: ["12345"] });
        expect(mockDb.removeSections).toHaveBeenCalledWith("user-1", "202640", ["12345"]);
    });

    test("returns an error if reading or removing sections fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        mockDb.getMySections.mockRejectedValue(new Error("failed"));
        await expect(removeSection("202640", "12345")).resolves.toEqual({ error: "Couldn't remove section" });
        errorSpy.mockRestore();
    });

    test("loads the current user's saved sections", async () => {
        await expect(getMySections()).resolves.toEqual([section("12345")]);
        expect(mockDb.getMySections).toHaveBeenCalledWith("user-1");
    });

    test("returns an empty list when logged out", async () => {
        mockGetCurrentUser.mockResolvedValue(null);
        await expect(getMySections()).resolves.toEqual([]);
        expect(mockDb.getMySections).not.toHaveBeenCalled();
    });

    test("removes a lecture, its discussion and its lab in one user-scoped operation", async () => {
        mockDb.getMySections.mockResolvedValue([
            section("10001", "Lecture", "L1"),
            section("10002", "Discussion", "D1"),
            section("10003", "Lab", "B1"),
            section("10004", "Lecture", "L2"),
            section("10005", "Discussion", "D2"),
            { ...section("10002", "Discussion", "D1"), term_code: "202650" },
        ]);

        await expect(removeSection("202640", "10001")).resolves.toEqual({
            removedCrns: ["10001", "10002", "10003"],
        });
        expect(mockDb.removeSections).toHaveBeenCalledTimes(1);
        expect(mockDb.removeSections).toHaveBeenCalledWith("user-1", "202640", ["10001", "10002", "10003"]);
    });

    test("keeps a child linked to another saved lecture", async () => {
        mockDb.getMySections.mockResolvedValue([
            section("10001", "Lecture", "L1"),
            section("10002", "Discussion", "D1"),
            section("10004", "Lecture", "L1"),
        ]);
        await expect(removeSection("202640", "10001")).resolves.toEqual({ removedCrns: ["10001"] });
    });

    test("removes a child with a missing link when the course has one saved lecture", async () => {
        mockDb.getMySections.mockResolvedValue([
            section("10001", "Lecture", null),
            section("10002", "Discussion", null),
        ]);
        await expect(removeSection("202640", "10001")).resolves.toEqual({
            removedCrns: ["10001", "10002"],
        });
    });

    test("removes a discussion on its own when that discussion is selected", async () => {
        mockDb.getMySections.mockResolvedValue([
            section("10001", "Lecture", "L1"),
            section("10002", "Discussion", "D1"),
        ]);
        await expect(removeSection("202640", "10002")).resolves.toEqual({ removedCrns: ["10002"] });
    });
});
