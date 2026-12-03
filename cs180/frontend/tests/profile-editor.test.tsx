import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import NavBar from "@/components/navBar/navBar";
import { ViewerDataProvider, ViewerSeed } from "@/components/viewerData/viewerData";
import { getMySections } from "@/app/onboarding/step2/actions";
import { getClubOptions, getMyClubIds, saveMyClubs } from "@/app/onboarding/step3/actions";
import { getMyContacts, saveMyContacts } from "@/app/contacts/actions";
import ProfilePage from "@/app/profile/page";

jest.mock("../src/app/login/actions", () => ({ logout: jest.fn() }));
jest.mock("../src/components/friendList/friendList", () => ({ __esModule: true, default: () => null }));
jest.mock("../src/components/ui/calendar", () => ({ __esModule: true, default: () => <div>Weekly schedule</div> }));
jest.mock("../src/components/pictureUpload/pictureUpload", () => ({
  __esModule: true,
  default: ({ kind, onApply }: { kind: string; onApply: (blob: Blob) => void }) => (
    <button type="button" onClick={() => onApply(new Blob([kind], { type: "image/png" }))}>Edit {kind}</button>
  ),
}));
jest.mock("../src/app/onboarding/step2/actions", () => ({ getMySections: jest.fn() }));
jest.mock("../src/app/onboarding/step3/actions", () => ({
  getClubOptions: jest.fn(),
  getMyClubIds: jest.fn(),
  saveMyClubs: jest.fn(),
}));
jest.mock("../src/app/contacts/actions", () => ({ getMyContacts: jest.fn(), saveMyContacts: jest.fn() }));

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.setAttribute("open", ""); } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } },
  });
  jest.mocked(getMySections).mockResolvedValue([]);
  jest.mocked(getClubOptions).mockResolvedValue([{ id: 1, name: "Chess Club" }, { id: 2, name: "Hiking Club" }]);
  jest.mocked(getMyClubIds).mockResolvedValue([1]);
  jest.mocked(saveMyClubs).mockResolvedValue({});
  jest.mocked(getMyContacts).mockResolvedValue({ discord: null, instagram: "alex", snapchat: null, phone: null });
  jest.mocked(saveMyContacts).mockResolvedValue({});
});

async function chooseEditProfile(trigger: HTMLElement) {
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit profile" }));
  await screen.findByRole("dialog", { name: "Edit profile" });
}

async function openProfile() {
  render(
    <ViewerDataProvider>
      <ViewerSeed viewer={{ id: "user-1", name: "Alex Smith", avatarUrl: "/alex.png", bannerUrl: null }} />
      <NavBar name="Alex Smith" avatarUrl="/alex.png" />
    </ViewerDataProvider>,
  );
  const trigger = screen.getByRole("button", { name: "Open account menu" });
  await chooseEditProfile(trigger);
  return trigger;
}

function currentPanel(name = "Edit profile") {
  return within(screen.getByRole("dialog", { name }));
}

test("the former profile route is blank", () => {
  render(<ProfilePage />);
  expect(screen.getByRole("main")).toBeEmptyDOMElement();
});

test("Edit profile opens the editor, and a saved name is shown when it reopens", async () => {
  const trigger = await openProfile();
  await waitFor(() => expect(currentPanel().getByText("Weekly schedule").closest("[aria-busy]"))
    .toHaveAttribute("aria-busy", "false"));
  expect(currentPanel().getByRole("textbox", { name: "Display name" })).toHaveValue("Alex Smith");
  expect(currentPanel().getByRole("button", { name: "Add clubs" }).parentElement)
    .toContainElement(currentPanel().getByRole("button", { name: "Add connection" }));

  fireEvent.change(currentPanel().getByRole("textbox", { name: "Display name" }), { target: { value: "  Alexa  " } });
  fireEvent.click(currentPanel().getByRole("button", { name: "Save name" }));
  fireEvent.change(currentPanel().getByRole("textbox", { name: "Display name" }), { target: { value: "   " } });
  fireEvent.click(currentPanel().getByRole("button", { name: "Save name" }));
  fireEvent.click(currentPanel().getByRole("button", { name: "Close" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  expect(await screen.findByText("Alexa")).toBeInTheDocument();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit profile" }));
  await screen.findByRole("dialog", { name: "Edit profile" });
  expect(currentPanel().getByRole("textbox", { name: "Display name" })).toHaveValue("Alexa");
  await waitFor(() => expect(getMySections).toHaveBeenCalledTimes(2));
});

test("opens with saved club selections and can save an empty selection", async () => {
  await openProfile();
  fireEvent.click(currentPanel().getByRole("button", { name: "Add clubs" }));
  const clubs = currentPanel("Add clubs");
  const chess = await clubs.findByRole("button", { name: "Chess Club" });
  expect(chess).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(chess);
  fireEvent.click(clubs.getByRole("button", { name: "Save clubs" }));
  await waitFor(() => expect(saveMyClubs).toHaveBeenCalledWith([]));
  expect(await screen.findByRole("dialog", { name: "Edit profile" })).toBeInTheDocument();
});

test("a failed club load disables saving until retry succeeds", async () => {
  jest.mocked(getMyClubIds).mockRejectedValueOnce(new Error("offline"));
  await openProfile();
  fireEvent.click(currentPanel().getByRole("button", { name: "Add clubs" }));
  const clubs = currentPanel("Add clubs");
  expect(await clubs.findByRole("alert")).toHaveTextContent("Couldn't load your clubs.");
  expect(clubs.getByRole("button", { name: "Save clubs" })).toBeDisabled();
  fireEvent.click(clubs.getByRole("button", { name: "Retry" }));
  expect(await clubs.findByRole("button", { name: "Chess Club" })).toHaveAttribute("aria-pressed", "true");
});

test("a failed club save keeps the draft and Escape returns to its trigger", async () => {
  jest.mocked(saveMyClubs).mockResolvedValueOnce({ error: "Couldn't save your clubs." });
  const trigger = await openProfile();
  const clubTrigger = currentPanel().getByRole("button", { name: "Add clubs" });
  fireEvent.click(clubTrigger);
  const clubs = currentPanel("Add clubs");
  fireEvent.click(await clubs.findByRole("button", { name: "Hiking Club" }));
  fireEvent.click(clubs.getByRole("button", { name: "Save clubs" }));
  expect(await clubs.findByRole("alert")).toHaveTextContent("Couldn't save your clubs.");
  expect(clubs.getByRole("button", { name: "Hiking Club" })).toHaveAttribute("aria-pressed", "true");
  fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
  expect(clubTrigger).toHaveFocus();
  fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
  expect(trigger).toHaveFocus();
});

test("Add connection reuses the prefilled form and returns to the card on save", async () => {
  await openProfile();
  const connectionTrigger = currentPanel().getByRole("button", { name: "Add connection" });
  fireEvent.click(connectionTrigger);
  const connections = currentPanel("Connections");
  const instagram = connections.getByRole("textbox", { name: "Instagram" });
  await waitFor(() => expect(instagram).toHaveValue("@alex"));
  fireEvent.change(instagram, { target: { value: "@alexa" } });
  fireEvent.click(connections.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(saveMyContacts).toHaveBeenCalledWith(expect.objectContaining({ instagram: "@alexa" })));
  expect(await screen.findByRole("dialog", { name: "Edit profile" })).toBeInTheDocument();
  expect(connectionTrigger).toHaveFocus();
});

test("a failed second upload can be retried without re-uploading the saved photo", async () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = jest.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ viewerId: "user-1", url: "/new-avatar.png" }) })
    .mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Try the banner again." }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ viewerId: "user-1", url: "/new-banner.png" }) });
  globalThis.fetch = fetchMock;
  try {
    await openProfile();
    fireEvent.click(currentPanel().getByRole("button", { name: "Edit photo" }));
    fireEvent.click(currentPanel().getByRole("button", { name: "Edit banner" }));
    fireEvent.click(currentPanel().getByRole("button", { name: "Save photos" }));
    expect(await currentPanel().findByRole("alert")).toHaveTextContent("Try the banner again.");
    fireEvent.click(currentPanel().getByRole("button", { name: "Save photos" }));
    await waitFor(() => expect(currentPanel().queryByRole("button", { name: "Save photos" })).not.toBeInTheDocument());
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/onboarding/step1/avatar", "/onboarding/step1/banner", "/onboarding/step1/banner",
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
