import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import DiscoveryClient from "@/app/discovery/discoveryClient";
import { acceptFriendRequest, getFriendStatus, sendFriendRequest } from "@/app/friends/actions";
import { getFreeTimeMatches } from "@/app/matches/actions";

jest.mock("../src/app/friends/actions", () => ({
    acceptFriendRequest: jest.fn(),
    getFriendStatus: jest.fn(),
    sendFriendRequest: jest.fn(),
}));
jest.mock("../src/app/matches/actions", () => ({
    getFreeTimeMatches: jest.fn(),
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
        <>
            <button type="button" onClick={() => onSelect("student-2")}>Select other student</button>
            <button type="button" onClick={() => onSelect("student-3")}>Select third student</button>
        </>
    ),
}));
jest.mock("../src/components/viewerData/viewerData", () => {
    const data = { viewer: { id: "viewer" }, loadInbox: jest.fn(), invalidateInbox: jest.fn() };
    return { useViewerData: () => data };
});

const originalFetch = global.fetch;
const mockFetch = jest.fn();
const emptySchedule = { ok: true, json: async () => ({ viewerId: "viewer", sections: [] }) };
const initialMatches = ["student-1", "student-2", "student-3"].map((id) => ({
    id, full_name: id, avatar_url: null, banner_url: null, sharedCourses: [], sharedFreeHours: 0, sharedFreeSlots: [],
}));

beforeEach(() => {
    global.fetch = mockFetch;
    mockFetch.mockReset().mockResolvedValue(emptySchedule);
    jest.mocked(getFriendStatus).mockReset().mockResolvedValue("none");
});

afterEach(() => { global.fetch = originalFetch; });

test("Add shows Requested before the server responds and rolls back on failure", async () => {
    let finish!: (result: { error: string }) => void;
    jest.mocked(sendFriendRequest).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    render(<DiscoveryClient initialMatches={initialMatches} />);
    const add = screen.getByRole("button", { name: "Add" });
    await waitFor(() => expect(add).toBeEnabled());
    expect(getFreeTimeMatches).not.toHaveBeenCalled();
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
    render(<DiscoveryClient initialMatches={initialMatches} />);

    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(screen.getByRole("button", { name: "Friends" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Select other student" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Add" })).toBeEnabled());

    jest.mocked(getFriendStatus).mockResolvedValueOnce("friends");
    await act(async () => finish({}));
    expect(acceptFriendRequest).toHaveBeenCalledWith("student-1");
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
});

test("keeps the old panel during handoff and ignores B when it resolves after C", async () => {
    let finishB!: (value: typeof emptySchedule) => void;
    mockFetch.mockImplementation((url: string) => url.endsWith("student-2")
        ? new Promise((resolve) => { finishB = resolve; })
        : Promise.resolve(emptySchedule));
    render(<DiscoveryClient initialMatches={initialMatches} />);
    const first = await screen.findByText("student-1");

    fireEvent.click(screen.getByRole("button", { name: "Select other student" }));
    await waitFor(() => expect(finishB).toBeDefined());
    expect(first).toBeVisible();
    expect(first.closest("[aria-busy]")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Clubs" })).toBeDisabled();
    expect(screen.queryByText(/Updating/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Select third student" }));
    expect(await screen.findByText("student-3")).toBeVisible();
    await act(async () => finishB(emptySchedule));
    expect(screen.getByText("student-3")).toBeVisible();
    expect(screen.queryByText("student-2")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clubs" })).toBeEnabled();
});
