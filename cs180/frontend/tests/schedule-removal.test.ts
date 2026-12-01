import { removeSection } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";

const mockGetMySections = jest.fn();
const mockRemoveSections = jest.fn();

jest.mock("../src/services/providers", () => ({
    createAuthProvider: () => ({ getCurrentUser: async () => ({ id: "student-1" }) }),
    createDatabase: () => ({
        getMySections: mockGetMySections,
        removeSections: mockRemoveSections,
    }),
}));

function section(crn: string, type: string, link: string | null): SectionResult {
    return {
        crn,
        term_code: "202640",
        course_code: "CS010",
        section: crn,
        class_type: type,
        link_identifier: link,
        instructors: null,
        courses: null,
        meetings: [],
    };
}

test("removes a lecture, its discussion and its lab in one student-scoped operation", async () => {
    mockGetMySections.mockResolvedValue([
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
    expect(mockRemoveSections).toHaveBeenCalledTimes(1);
    expect(mockRemoveSections).toHaveBeenCalledWith("student-1", "202640", ["10001", "10002", "10003"]);
});

test("keeps a child linked to another saved lecture", async () => {
    mockGetMySections.mockResolvedValue([
        section("10001", "Lecture", "L1"),
        section("10002", "Discussion", "D1"),
        section("10004", "Lecture", "L1"),
    ]);

    await expect(removeSection("202640", "10001")).resolves.toEqual({ removedCrns: ["10001"] });
});

test("removes a child with a missing link when the course has one saved lecture", async () => {
    mockGetMySections.mockResolvedValue([
        section("10001", "Lecture", null),
        section("10002", "Discussion", null),
    ]);

    await expect(removeSection("202640", "10001")).resolves.toEqual({ removedCrns: ["10001", "10002"] });
});

test("removes a discussion on its own when it is the section clicked", async () => {
    mockGetMySections.mockResolvedValue([
        section("10001", "Lecture", "L1"),
        section("10002", "Discussion", "D1"),
    ]);

    await expect(removeSection("202640", "10002")).resolves.toEqual({ removedCrns: ["10002"] });
});
