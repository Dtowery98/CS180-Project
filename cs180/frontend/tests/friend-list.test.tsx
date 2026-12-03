import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import FriendList, { FollowListPanel } from "@/components/friendList/friendList";
import { acceptFriendRequest, removeFriend } from "@/app/friends/actions";
import { ViewerDataProvider, ViewerSeed, useViewerData } from "@/components/viewerData/viewerData";
import type { Friend, FriendRequest } from "@/services/types";

// Lenis only ships as an ES module, and smooth scrolling isn't what we're testing.
jest.mock("lenis", () => ({ __esModule: true, default: jest.fn(() => ({ destroy: jest.fn(), scrollTo: jest.fn() })) }));
jest.mock("../src/app/friends/actions", () => ({
  acceptFriendRequest: jest.fn(),
  removeFriend: jest.fn(),
}));

const jamie: Friend = {
  id: "f1",
  full_name: "Jamie Lee",
  avatar_url: null,
  contacts: { instagram: "jamie.lee", discord: null, phone: null, snapchat: null },
};
const sam: Friend = { id: "f2", full_name: "Sam Park", avatar_url: "/sam.png", contacts: null };
const riley: FriendRequest = { sender_id: "r1", full_name: "Riley Chen", avatar_url: null, created_at: "2026-11-01T00:00:00Z" };
const viewer = { id: "user-1", name: "Alex Smith", avatarUrl: null, bannerUrl: null };
const mockFetch = jest.fn();
const originalFetch = global.fetch;

function inboxResponse(friends = [jamie, sam], requests = [riley], viewerId = viewer.id) {
  return { ok: true, json: async () => ({ viewerId, friends, requests }) };
}

beforeEach(() => {
  global.fetch = mockFetch;
  mockFetch.mockReset().mockResolvedValue(inboxResponse());
  jest.mocked(acceptFriendRequest).mockResolvedValue({});
  jest.mocked(removeFriend).mockResolvedValue({});
});

afterEach(() => { global.fetch = originalFetch; });

function renderInbox(onClose = jest.fn()) {
  return render(<ViewerDataProvider><ViewerSeed viewer={viewer} /><FriendList onClose={onClose} /></ViewerDataProvider>);
}

async function openInbox(onClose = jest.fn()) {
  renderInbox(onClose);
  await screen.findByRole("heading", { name: "Alex Smith's circle" });
  await screen.findByRole("button", { name: "2 Friends" });
  return onClose;
}

// Card names as shown; matches are wrapped in <mark>, which drops out of a heading's accessible name.
function cardNames() {
  return screen.queryAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
}

function contactPopup() {
  return screen.getAllByRole("dialog")[1];
}

test("loads your friends and the count of each tab", async () => {
  await openInbox();

  expect(screen.getByRole("button", { name: "1 Requests" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Jamie Lee" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Sam Park" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Riley Chen" })).not.toBeInTheDocument();
});

function InboxHarness() {
  const [open, setOpen] = useState(false);
  const { loadInbox, seedViewer } = useViewerData();
  return (
    <>
      <ViewerSeed viewer={viewer} />
      <button onClick={() => loadInbox(true)}>Prefetch</button>
      <button onClick={() => setOpen(true)}>Open inbox</button>
      <button onClick={() => seedViewer({ ...viewer, id: "user-2", name: "Taylor" })}>Switch account</button>
      {open && <FriendList onClose={() => setOpen(false)} />}
    </>
  );
}

test("opening while prefetch is pending shares the request and a quick reopen reuses the result", async () => {
  let resolve!: (response: ReturnType<typeof inboxResponse>) => void;
  mockFetch.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  render(<ViewerDataProvider><InboxHarness /></ViewerDataProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Prefetch" }));
  fireEvent.click(screen.getByRole("button", { name: "Open inbox" }));

  expect(screen.getByRole("heading", { name: "Alex Smith's circle" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Loading your circle");
  expect(screen.queryByRole("button", { name: "0 Friends" })).not.toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledTimes(1);

  await act(async () => resolve(inboxResponse()));
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.click(screen.getByRole("button", { name: "Open inbox" }));
  expect(screen.getByRole("button", { name: "2 Friends" })).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledTimes(1);
});

test("reopening after 30 seconds keeps cached counts while refreshing", async () => {
  const clock = jest.spyOn(Date, "now");
  const start = Date.now();
  clock.mockReturnValue(start);
  try {
    render(<ViewerDataProvider><InboxHarness /></ViewerDataProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Open inbox" }));
    await screen.findByRole("button", { name: "2 Friends" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    let resolve!: (response: ReturnType<typeof inboxResponse>) => void;
    mockFetch.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    clock.mockReturnValue(start + 30_001);
    fireEvent.click(screen.getByRole("button", { name: "Open inbox" }));
    expect(screen.getByRole("button", { name: "2 Friends" })).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);

    await act(async () => resolve(inboxResponse([jamie])));
    expect(screen.getByRole("button", { name: "1 Friends" })).toBeInTheDocument();
  } finally {
    clock.mockRestore();
  }
});

test("an account change discards a previous account's pending response", async () => {
  let resolve!: (response: ReturnType<typeof inboxResponse>) => void;
  mockFetch.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  mockFetch.mockResolvedValueOnce(inboxResponse([], [], "user-2"));
  render(<ViewerDataProvider><InboxHarness /></ViewerDataProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Prefetch" }));
  fireEvent.click(screen.getByRole("button", { name: "Switch account" }));
  fireEvent.click(screen.getByRole("button", { name: "Open inbox" }));
  expect(await screen.findByRole("button", { name: "0 Friends" })).toBeInTheDocument();
  await act(async () => resolve(inboxResponse()));
  expect(screen.getByRole("heading", { name: "Taylor's circle" })).toBeInTheDocument();
  expect(screen.queryByText("Jamie Lee")).not.toBeInTheDocument();
});

test("a failed initial Inbox load has a retry", async () => {
  mockFetch.mockResolvedValueOnce({ ok: false });
  renderInbox();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load your circle.");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("button", { name: "2 Friends" })).toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledTimes(2);
});

test("the Requests tab shows incoming requests with Accept and Decline", async () => {
  await openInbox();

  fireEvent.click(screen.getByRole("button", { name: "1 Requests" }));

  expect(screen.getByRole("heading", { name: "Riley Chen" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Jamie Lee" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Accept" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Decline" })).toBeInTheDocument();
});

test("Accept sends the request id and reloads both lists", async () => {
  await openInbox();
  fireEvent.click(screen.getByRole("button", { name: "1 Requests" }));

  mockFetch.mockResolvedValue(inboxResponse([jamie, sam, { id: "r1", full_name: "Riley Chen", avatar_url: null, contacts: null }], []));
  fireEvent.click(screen.getByRole("button", { name: "Accept" }));

  expect(acceptFriendRequest).toHaveBeenCalledWith("r1");
  expect(await screen.findByRole("button", { name: "3 Friends" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "0 Requests" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Riley Chen" })).not.toBeInTheDocument();
});

test("Decline removes the request and reloads both lists", async () => {
  await openInbox();
  fireEvent.click(screen.getByRole("button", { name: "1 Requests" }));

  mockFetch.mockResolvedValue(inboxResponse([jamie, sam], []));
  fireEvent.click(screen.getByRole("button", { name: "Decline" }));

  expect(removeFriend).toHaveBeenCalledWith("r1");
  expect(await screen.findByRole("button", { name: "0 Requests" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "2 Friends" })).toBeInTheDocument();
});

test("a failed Accept shows the error and keeps the request", async () => {
  jest.mocked(acceptFriendRequest).mockResolvedValue({ error: "Please log in first." });
  const alert = jest.spyOn(window, "alert").mockImplementation(() => {});
  await openInbox();
  fireEvent.click(screen.getByRole("button", { name: "1 Requests" }));
  mockFetch.mockClear();

  fireEvent.click(screen.getByRole("button", { name: "Accept" }));

  await waitFor(() => expect(alert).toHaveBeenCalledWith("Please log in first."));
  expect(mockFetch).not.toHaveBeenCalled();
  expect(screen.getByRole("heading", { name: "Riley Chen" })).toBeInTheDocument();
  alert.mockRestore();
});

test("Contact info shows a friend's contact cards", async () => {
  await openInbox();

  const card = screen.getByRole("heading", { name: "Jamie Lee" }).closest("article")!;
  fireEvent.click(within(card).getByRole("button", { name: "Contact info" }));

  const popup = contactPopup();
  expect(within(popup).getByRole("heading", { name: "Jamie Lee" })).toBeInTheDocument();
  expect(within(popup).getByRole("heading", { name: "Instagram" })).toBeInTheDocument();
  expect(within(popup).getByText("@jamie.lee")).toBeInTheDocument();
});

test("a friend without contacts says so", async () => {
  await openInbox();

  fireEvent.click(screen.getByRole("button", { name: "View Sam Park's contact info" }));

  expect(within(contactPopup()).getByText("Sam Park hasn't added any contact info yet.")).toBeInTheDocument();
});

test("Escape closes the contact popup first, then the inbox", async () => {
  const onClose = await openInbox();
  fireEvent.click(screen.getByRole("button", { name: "View Jamie Lee's contact info" }));
  expect(screen.getAllByRole("dialog")).toHaveLength(2);

  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.keyDown(window, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("the popup's Close button and backdrop only close the popup", async () => {
  const onClose = await openInbox();

  fireEvent.click(screen.getByRole("button", { name: "View Jamie Lee's contact info" }));
  fireEvent.click(within(contactPopup()).getByRole("button", { name: "Close" }));
  expect(screen.getAllByRole("dialog")).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "View Jamie Lee's contact info" }));
  fireEvent.click(contactPopup().parentElement!);
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  expect(onClose).not.toHaveBeenCalled();
});

test("clicking the backdrop or Close closes the inbox, clicking inside does not", async () => {
  const onClose = await openInbox();
  const inbox = screen.getByRole("dialog");

  fireEvent.click(inbox);
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.click(inbox.parentElement!);
  expect(onClose).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("stops the page behind from scrolling until the inbox closes", async () => {
  document.body.style.overflow = "auto";
  const { unmount } = renderInbox();
  expect(document.body.style.overflow).toBe("hidden");
  await screen.findByRole("heading", { name: "Alex Smith's circle" });

  unmount();
  expect(document.body.style.overflow).toBe("auto");
});

test("search filters people by name or shared class", () => {
  render(
    <FollowListPanel
      cards={[
        { id: "1", name: "Jamie Lee", avatar: "/a.png", banner: "/b.png", courses: [] },
        { id: "2", name: "Sam Park", avatar: "/a.png", banner: "/b.png", courses: ["CS 100"] },
        { id: "3", name: "Riley Chen", avatar: "/a.png", banner: "/b.png", courses: [] },
      ]}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("3 results");

  const search = screen.getByRole("searchbox", { name: "Search by name or class" });
  fireEvent.change(search, { target: { value: "jam" } });
  expect(cardNames()).toEqual(["Jamie Lee"]);
  expect(screen.getByText("Jam", { selector: "mark" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("1 results");

  fireEvent.change(search, { target: { value: "cs 100" } });
  expect(cardNames()).toEqual(["Sam Park"]);

  fireEvent.change(search, { target: { value: "nobody" } });
  expect(cardNames()).toEqual([]);
  expect(screen.getByRole("status")).toHaveTextContent("0 results");
});

test("the static panel keeps its tabs and Close button disabled without handlers", () => {
  render(<FollowListPanel cards={[]} />);

  expect(screen.getByRole("heading", { name: "@joe circle" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "27 Friends" })).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("0 results");
});
