import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import DiscoveryClient from "@/app/discovery/discoveryClient";
import { readDiscoveryFeed, searchDiscoveryPeople } from "@/app/discovery/actions";
import { acceptFriendRequest, getFriendStatus, sendFriendRequest } from "@/app/friends/actions";
import { getFreeTimeMatches, getStudentClubs } from "@/app/matches/actions";
import { searchSections } from "@/app/onboarding/step2/actions";
import { getClubOptions } from "@/app/onboarding/step3/actions";
import type { DiscoveryCard } from "@/app/discovery/feedTypes";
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
jest.mock("../src/app/discovery/actions", () => ({ readDiscoveryFeed: jest.fn(), searchDiscoveryPeople: jest.fn() }));
jest.mock("../src/app/onboarding/step2/actions", () => ({ searchSections: jest.fn() }));
jest.mock("../src/app/onboarding/step3/actions", () => ({ getClubOptions: jest.fn() }));
jest.mock("../src/components/navBar/navBar", () => ({ center }: { center: React.ReactNode }) => center);
jest.mock("../src/components/discovery/clubsModal", () => () => null);
jest.mock("../src/components/ui/calendar", () => () => null);
jest.mock("../src/components/discovery/discoveryCircle", () => ({
    __esModule: true,
    default: ({ onSelect, onViewChange, onRevealMore, onPrefetchMore, people }: {
        onSelect: (id: string) => void;
        onViewChange: (view: CircleView) => void;
        onRevealMore?: () => void;
        onPrefetchMore?: () => void;
        people: { name: string; sharedFreeHours: number }[];
    }) => (
        <>
            <button type="button" onClick={() => onSelect("student-2")}>Select other student</button>
            <button type="button" onClick={() => onSelect("student-3")}>Select third student</button>
            <button type="button" onClick={() => onViewChange("forYou")}>For You tab</button>
            <button type="button" onClick={() => onViewChange("friends")}>Friends tab</button>
            {onRevealMore && <button type="button" onClick={onRevealMore}>Reveal more</button>}
            {onPrefetchMore && <button type="button" onClick={onPrefetchMore}>Prefetch more</button>}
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

async function renderFeed(cards: DiscoveryCard[] = initialMatches) {
    const feed = Promise.resolve({ cards, nextCursor: null, count: null });
    await act(async () => { render(<DiscoveryClient initialFeed={feed} />); });
}

beforeEach(() => {
    global.fetch = mockFetch;
    mockFetch.mockReset().mockResolvedValue(emptySchedule);
    jest.mocked(getFriendStatus).mockReset().mockResolvedValue("none");
    jest.mocked(getClubOptions).mockResolvedValue([]);
    jest.mocked(searchDiscoveryPeople).mockResolvedValue([]);
});

afterEach(() => { global.fetch = originalFetch; });

test("loads clubs only when the selected profile's dialog opens", async () => {
    jest.mocked(getStudentClubs).mockClear();
    await renderFeed();
    fireEvent.click(screen.getByText("Select other student"));
    expect(getStudentClubs).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Clubs" }));
    await waitFor(() => expect(getStudentClubs).toHaveBeenCalledWith("student-2"));
});

test("keeps prefetch errors quiet and offers retry if revealing the page also fails", async () => {
    let deliver!: (page: { cards: DiscoveryCard[]; nextCursor: string; count: null }) => void;
    const pending = new Promise<{ cards: DiscoveryCard[]; nextCursor: string; count: null }>((resolve) => { deliver = resolve; });
    let attempts = 0;
    mockFetch.mockImplementation(async (url: string) => {
        if (!url.startsWith("/api/discovery/feed?")) return emptySchedule;
        if (++attempts <= 2) return { ok: false };
        return { ok: true, json: async () => ({
            viewerId: "viewer", page: { cards: [initialMatches[0], initialMatches[1]], nextCursor: null, count: null },
        }) };
    });
    await act(async () => { render(<DiscoveryClient initialFeed={pending} />); });
    expect(screen.getByRole("searchbox")).toBeVisible();
    expect(screen.getByRole("button", { name: "For You tab" })).toBeVisible();
    expect(screen.queryByText(/Loading discovery|Loading matches…|No matches yet/)).not.toBeInTheDocument();

    await act(async () => deliver({ cards: [initialMatches[0]], nextCursor: "next", count: null }));
    fireEvent.click(await screen.findByRole("button", { name: "Prefetch more" }));
    await waitFor(() => expect(attempts).toBe(1));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Reveal more" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t load more profiles.");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByLabelText("Visible matches")).toHaveTextContent(/^student-1: 0, student-2: 0$/));
    expect(attempts).toBe(3);
});

test("prefetches the next page once and appends it only when revealed", async () => {
    let finish!: (response: unknown) => void;
    mockFetch.mockImplementation((url: string) => url.startsWith("/api/discovery/feed?")
        ? new Promise((resolve) => { finish = resolve; }) : Promise.resolve(emptySchedule));
    const initialFeed = Promise.resolve({ cards: [initialMatches[0]], nextCursor: "next", count: null });
    await act(async () => { render(<DiscoveryClient initialFeed={initialFeed} />); });
    fireEvent.click(screen.getByRole("button", { name: "Prefetch more" }));
    fireEvent.click(screen.getByRole("button", { name: "Prefetch more" }));
    await act(async () => finish({ ok: true, json: async () => ({
        viewerId: "viewer", page: { cards: [initialMatches[1]], nextCursor: null, count: null },
    }) }));
    expect(screen.getByLabelText("Visible matches")).toHaveTextContent(/^student-1: 0$/);
    fireEvent.click(screen.getByRole("button", { name: "Reveal more" }));
    await waitFor(() => expect(screen.getByLabelText("Visible matches")).toHaveTextContent("student-1: 0, student-2: 0"));
    expect(mockFetch.mock.calls.filter(([url]) => url.startsWith("/api/discovery/feed?"))).toHaveLength(1);
});

test("aborts and discards prefetch when the viewer changes tabs", async () => {
    let finish!: (response: unknown) => void;
    let signal: AbortSignal | undefined;
    mockFetch.mockImplementation((url: string, options: RequestInit) => {
        if (!url.startsWith("/api/discovery/feed?")) return Promise.resolve(emptySchedule);
        signal = options.signal ?? undefined;
        return new Promise((resolve) => { finish = resolve; });
    });
    jest.mocked(readDiscoveryFeed).mockResolvedValueOnce({
        cards: [initialMatches[2]], nextCursor: null, count: null,
    });
    const initialFeed = Promise.resolve({ cards: [initialMatches[0]], nextCursor: "next", count: null });
    await act(async () => { render(<DiscoveryClient initialFeed={initialFeed} />); });
    fireEvent.click(screen.getByRole("button", { name: "Prefetch more" }));
    fireEvent.click(screen.getByRole("button", { name: "Friends tab" }));
    expect(signal?.aborted).toBe(true);
    await act(async () => finish({ ok: true, json: async () => ({
        viewerId: "viewer", page: { cards: [initialMatches[1]], nextCursor: null, count: null },
    }) }));
    expect(screen.getByLabelText("Visible matches")).toHaveTextContent(/^student-3: 0$/);
});

test("searches Discover students by partial name after @ and clears the selected filter", async () => {
    const namedMatches = initialMatches.map((match, index) => ({
        ...match, full_name: ["Alex Rivera", "Alice Nguyen", "Jordan Lee"][index],
    }));
    jest.mocked(searchDiscoveryPeople).mockImplementation(async (_, name) =>
        namedMatches.filter((match) => match.full_name.toLowerCase().includes(name)));
    jest.mocked(readDiscoveryFeed).mockResolvedValueOnce({ cards: [namedMatches[1]], nextCursor: null, count: 1 });
    await renderFeed(namedMatches);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "@" } });
    expect(screen.getByText("Type a name to search")).toBeVisible();
    fireEvent.change(search, { target: { value: "@missing" } });
    expect(await screen.findByText("No people found")).toBeVisible();
    fireEvent.change(search, { target: { value: "@ALI" } });
    fireEvent.click(await screen.findByRole("button", { name: "Alice Nguyen" }));
    const visible = screen.getByLabelText("Visible matches");
    await waitFor(() => expect(visible).toHaveTextContent(/^Alice Nguyen: 0$/));
    expect(readDiscoveryFeed).toHaveBeenCalledWith({
        view: "forYou", filter: { kind: "person", id: "student-2", name: "Alice Nguyen" },
    }, null);
    expect(searchSections).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(visible).toHaveTextContent("Alex Rivera: 0, Alice Nguyen: 0, Jordan Lee: 0");
    await screen.findByText("Alex Rivera");
});

test("loads Friends from the server and reuses the first For You page on return", async () => {
    jest.mocked(readDiscoveryFeed).mockResolvedValueOnce({
        cards: [
            { ...initialMatches[2], sharedFreeHours: 4 },
            { ...initialMatches[0], id: "without-classes", full_name: "No saved classes" },
        ],
        nextCursor: null,
        count: null,
    });
    await renderFeed(initialMatches.slice(0, 2));
    const visible = screen.getByLabelText("Visible matches");
    await waitFor(() => expect(visible).toHaveTextContent("student-1: 0, student-2: 0"));

    fireEvent.click(screen.getByRole("button", { name: "Friends tab" }));
    await waitFor(() => expect(visible).toHaveTextContent("student-3: 4, No saved classes: 0"));
    fireEvent.click(screen.getByRole("button", { name: "For You tab" }));
    expect(visible).toHaveTextContent("student-1: 0, student-2: 0");
    expect(readDiscoveryFeed).toHaveBeenCalledTimes(1);
    expect(getFreeTimeMatches).not.toHaveBeenCalled();
    await screen.findByText("student-1");
});

test("Add shows Requested before the server responds and rolls back on failure", async () => {
    let finish!: (result: { error: string }) => void;
    jest.mocked(sendFriendRequest).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    await renderFeed();
    const add = await screen.findByRole("button", { name: "Add" });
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
    await renderFeed();

    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(screen.getByRole("button", { name: "Friends" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Select other student" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Add" })).toBeEnabled());

    jest.mocked(getFriendStatus).mockResolvedValueOnce("friends");
    await act(async () => finish({}));
    expect(acceptFriendRequest).toHaveBeenCalledWith("student-1");
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
});

test("shows the selected student during calendar loading and ignores B when it resolves after C", async () => {
    let finishB!: (value: typeof emptySchedule) => void;
    mockFetch.mockImplementation((url: string) => url.endsWith("student-2")
        ? new Promise((resolve) => { finishB = resolve; })
        : Promise.resolve(emptySchedule));
    await renderFeed();
    const first = await screen.findByText("student-1");

    fireEvent.click(screen.getByRole("button", { name: "Select other student" }));
    await waitFor(() => expect(finishB).toBeDefined());
    expect(first).toHaveTextContent("student-2");
    expect(screen.getByText("student-2")).toBeVisible();
    expect(screen.getByRole("region", { name: "Schedule" })).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Clubs" })).toBeEnabled();
    expect(screen.queryByText(/Updating/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Select third student" }));
    expect(await screen.findByText("student-3")).toBeVisible();
    await act(async () => finishB(emptySchedule));
    expect(screen.getByText("student-3")).toBeVisible();
    expect(screen.queryByText("student-2")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clubs" })).toBeEnabled();
});
