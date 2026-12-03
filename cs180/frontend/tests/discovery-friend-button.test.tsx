import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import DiscoveryClient from "@/app/discovery/discoveryClient";
import { getStudentIdsFor } from "@/app/discovery/actions";
import { acceptFriendRequest, getFriendStatus, sendFriendRequest } from "@/app/friends/actions";
import { getFreeTimeMatches } from "@/app/matches/actions";
import { searchSections } from "@/app/onboarding/step2/actions";
import { getClubOptions } from "@/app/onboarding/step3/actions";
import { useInboxData } from "@/components/viewerData/viewerData";
import type { CircleView } from "@/components/discovery/discoveryCircle";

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
jest.mock("../src/app/onboarding/step2/actions", () => ({ searchSections: jest.fn() }));
jest.mock("../src/app/onboarding/step3/actions", () => ({ getClubOptions: jest.fn() }));
jest.mock("../src/components/navBar/navBar", () => ({ center }: { center: React.ReactNode }) => center);
jest.mock("../src/components/discovery/clubsModal", () => () => null);
jest.mock("../src/components/ui/calendar", () => () => null);
jest.mock("../src/components/discovery/discoveryCircle", () => ({
    __esModule: true,
    default: ({ onSelect, onViewChange, people }: {
        onSelect: (id: string) => void;
        onViewChange: (view: CircleView) => void;
        people: { name: string; sharedFreeHours: number }[];
    }) => (
        <>
            <button type="button" onClick={() => onSelect("student-2")}>Select other student</button>
            <button type="button" onClick={() => onSelect("student-3")}>Select third student</button>
            <button type="button" onClick={() => onViewChange("forYou")}>For You tab</button>
            <button type="button" onClick={() => onViewChange("friends")}>Friends tab</button>
            <output aria-label="Visible matches">{people.map((person) => `${person.name}: ${person.sharedFreeHours}`).join(", ")}</output>
        </>
    ),
}));
jest.mock("../src/components/viewerData/viewerData", () => {
    const data = { viewer: { id: "viewer" }, loadInbox: jest.fn(), invalidateInbox: jest.fn() };
    return { useViewerData: () => data, useInboxData: jest.fn() };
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
    jest.mocked(getClubOptions).mockResolvedValue([]);
    jest.mocked(useInboxData).mockReturnValue({ inbox: null, inboxError: null });
});

afterEach(() => { global.fetch = originalFetch; });

test("searches Discover students by partial name after @ and clears the selected filter", async () => {
    const namedMatches = initialMatches.map((match, index) => ({
        ...match, full_name: ["Alex Rivera", "Alice Nguyen", "Jordan Lee"][index],
    }));
    render(<DiscoveryClient initialMatches={namedMatches} />);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "@" } });
    expect(screen.getByText("Type a name to search")).toBeVisible();
    fireEvent.change(search, { target: { value: "@missing" } });
    expect(screen.getByText("No people found")).toBeVisible();
    fireEvent.change(search, { target: { value: "@ALI" } });
    fireEvent.click(screen.getByRole("button", { name: "Alice Nguyen" }));
    const visible = screen.getByLabelText("Visible matches");
    expect(visible).toHaveTextContent(/^Alice Nguyen: 0$/);
    expect(getStudentIdsFor).not.toHaveBeenCalled();
    expect(searchSections).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(visible).toHaveTextContent("Alex Rivera: 0, Alice Nguyen: 0, Jordan Lee: 0");
    await screen.findByText("Alex Rivera");
});

test("switches between the server ranking and cached friends without fetching another ranking", async () => {
    const ranked = initialMatches.map((match) => match.id === "student-3" ? { ...match, sharedFreeHours: 4 } : match);
    jest.mocked(useInboxData).mockReturnValue({
        inbox: {
            viewerId: "viewer",
            requests: [],
            friends: [
                { id: "without-classes", full_name: "No saved classes", avatar_url: null, contacts: null },
                { id: "student-3", full_name: "student-3", avatar_url: null, contacts: null },
            ],
        },
        inboxError: null,
    });
    render(<DiscoveryClient initialMatches={ranked} forYouLimit={2} />);
    const visible = screen.getByLabelText("Visible matches");
    expect(visible).toHaveTextContent("student-1: 0, student-2: 0");

    fireEvent.click(screen.getByRole("button", { name: "Friends tab" }));
    expect(visible).toHaveTextContent("student-3: 4, No saved classes: 0");
    fireEvent.click(screen.getByRole("button", { name: "For You tab" }));
    expect(visible).toHaveTextContent("student-1: 0, student-2: 0");
    expect(getFreeTimeMatches).not.toHaveBeenCalled();
    await screen.findByText("student-1");
});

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
