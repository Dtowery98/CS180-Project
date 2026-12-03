import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Discovery from "@/app/discovery/page";
import { acceptFriendRequest, getFriendStatus, sendFriendRequest } from "@/app/friends/actions";
import { getFreeTimeMatches } from "@/app/matches/actions";

jest.mock("../src/app/friends/actions", () => ({
    acceptFriendRequest: jest.fn(),
    getFriendStatus: jest.fn(),
    sendFriendRequest: jest.fn(),
}));
jest.mock("../src/app/matches/actions", () => ({
    getFreeTimeMatches: jest.fn(),
    getStudentSchedule: jest.fn(async () => []),
    getStudentClubs: jest.fn(async () => []),
}));
jest.mock("../src/app/discovery/actions", () => ({ getStudentIdsFor: jest.fn() }));
jest.mock("../src/components/navBar/navBar", () => () => null);
jest.mock("../src/components/discovery/discoverySearch", () => () => null);
jest.mock("../src/components/discovery/clubsModal", () => () => null);
jest.mock("../src/components/ui/calendar", () => () => null);
jest.mock("../src/components/discovery/discoveryCircle", () => ({
    __esModule: true,
    default: ({ onSelect }: { onSelect: (id: string) => void }) => (
        <button type="button" onClick={() => onSelect("student-2")}>Select other student</button>
    ),
}));
jest.mock("../src/components/viewerData/viewerData", () => {
    const data = { viewer: { id: "viewer" }, loadInbox: jest.fn(), invalidateInbox: jest.fn() };
    return { useViewerData: () => data };
});

beforeEach(() => {
    jest.mocked(getFreeTimeMatches).mockResolvedValue(["student-1", "student-2"].map((id) => ({
        id, full_name: id, avatar_url: null, banner_url: null, sharedCourses: [], sharedFreeHours: 0, sharedFreeSlots: [],
    })));
    jest.mocked(getFriendStatus).mockReset().mockResolvedValue("none");
});

test("Add shows Requested before the server responds and rolls back on failure", async () => {
    let finish!: (result: { error: string }) => void;
    jest.mocked(sendFriendRequest).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    render(<Discovery />);
    const add = screen.getByRole("button", { name: "Add" });
    await waitFor(() => expect(add).toBeEnabled());
    fireEvent.click(add);

    const requested = screen.getByRole("button", { name: "Requested" });
    expect(requested).toBeDisabled();
    fireEvent.click(requested);
    expect(sendFriendRequest).toHaveBeenCalledTimes(1);

    await act(async () => finish({ error: "Couldn't send the request." }));
    expect(add).toHaveAccessibleName("Add");
    expect(add).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't send the request.");
});

test("Accept shows Friends immediately and a late reply stays tied to that student", async () => {
    let finish!: (result: Record<string, never>) => void;
    jest.mocked(getFriendStatus).mockImplementation(async (id) => id === "student-1" ? "incoming" : "none");
    jest.mocked(acceptFriendRequest).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    render(<Discovery />);

    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(screen.getByRole("button", { name: "Friends" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Select other student" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Add" })).toBeEnabled());

    jest.mocked(getFriendStatus).mockResolvedValueOnce("friends");
    await act(async () => finish({}));
    expect(acceptFriendRequest).toHaveBeenCalledWith("student-1");
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
});
