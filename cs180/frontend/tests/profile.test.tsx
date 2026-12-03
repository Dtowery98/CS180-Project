import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import ProfilePage from "@/app/profile/page";
import { ViewerDataProvider, ViewerSeed } from "@/components/viewerData/viewerData";
import { getMySections } from "@/app/onboarding/step2/actions";
import { getClubOptions, getMyClubIds, saveMyClubs } from "@/app/onboarding/step3/actions";
import { getMyContacts } from "@/app/contacts/actions";

jest.mock("../src/app/onboarding/step2/actions", () => ({
  getMySections: jest.fn(),
  addSection: jest.fn(),
  removeSection: jest.fn(),
}));
jest.mock("../src/app/onboarding/step3/actions", () => ({
  getClubOptions: jest.fn(),
  getMyClubIds: jest.fn(),
  saveMyClubs: jest.fn(),
}));
jest.mock("../src/app/contacts/actions", () => ({ getMyContacts: jest.fn() }));
jest.mock("../src/app/login/actions", () => ({ logout: jest.fn() }));
// The schedule and Connections screen have their own tests; keep this test about the page.
jest.mock("../src/components/profilePage/profileScheduler", () => ({ __esModule: true, default: () => <div>Schedule</div> }));
jest.mock("../src/components/connections/addConnection", () => ({ __esModule: true, default: () => null }));

beforeEach(() => {
  jest.mocked(getClubOptions).mockResolvedValue([
    { id: 1, name: "Chess Club" },
    { id: 2, name: "Hiking Club" },
  ]);
  jest.mocked(getMyClubIds).mockResolvedValue([1]);
  jest.mocked(getMySections).mockResolvedValue([]);
  jest.mocked(getMyContacts).mockResolvedValue(null);
  jest.mocked(saveMyClubs).mockResolvedValue({});
});

async function openProfile() {
  render(
    <ViewerDataProvider>
      <ViewerSeed viewer={{ id: "user-1", name: "Alex Smith", avatarUrl: null, bannerUrl: null }} />
      <ProfilePage />
    </ViewerDataProvider>,
  );
  await screen.findByRole("heading", { name: "Alex Smith" });
  fireEvent.click(screen.getByRole("button", { name: "Clubs" }));
  const dialog = screen.getByRole("dialog", { name: "Alex Smith's clubs" });
  await within(dialog).findByText("Chess Club");
  fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
}

test("opens the Discovery club view and keeps the search bar off the profile", async () => {
  await openProfile();

  expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clubs" }));
  const dialog = screen.getByRole("dialog", { name: "Alex Smith's clubs" });
  expect(within(dialog).getByText("Chess Club")).toBeInTheDocument();
  expect(within(dialog).queryByText("Hiking Club")).not.toBeInTheDocument();
  expect(within(dialog).queryByRole("button", { name: "Chess Club" })).not.toBeInTheDocument();
});

test("Cancel throws away your edits", async () => {
  await openProfile();

  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "Someone Else" } });
  fireEvent.click(screen.getByRole("button", { name: "Remove Chess Club" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.getByRole("heading", { name: "Alex Smith" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clubs" }));
  expect(screen.getByText("Chess Club")).toBeInTheDocument();
  expect(saveMyClubs).not.toHaveBeenCalled();
});

test("Save keeps a name change without touching clubs in the database", async () => {
  await openProfile();

  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "  Alexa  " } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByRole("heading", { name: "Alexa" })).toBeInTheDocument();
  expect(saveMyClubs).not.toHaveBeenCalled();
});

test("Save sends your picked clubs to the database by id", async () => {
  await openProfile();

  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.click(screen.getByRole("button", { name: "Add clubs" }));
  const picker = screen.getByRole("dialog", { name: "Pick clubs" });
  fireEvent.click(within(picker).getByRole("button", { name: "Hiking Club" }));
  fireEvent.click(within(picker).getByRole("button", { name: /^Done/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(saveMyClubs).toHaveBeenCalledWith([1, 2]));
  expect(await screen.findByRole("button", { name: "Edit profile" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clubs" }));
  expect(screen.getByText("Hiking Club")).toBeInTheDocument();
});

test("a failed save shows the error and stays in edit mode", async () => {
  jest.mocked(saveMyClubs).mockResolvedValue({ error: "Please log in first." });
  await openProfile();

  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove Chess Club" }));
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Please log in first.");
  expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Edit profile" })).not.toBeInTheDocument();
});

test("a crashed save can't leave Save stuck", async () => {
  jest.mocked(saveMyClubs).mockRejectedValue(new Error("Supabase is down"));
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  await openProfile();

  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove Chess Club" }));
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save your profile. Please try again.");
  expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  consoleError.mockRestore();
});
