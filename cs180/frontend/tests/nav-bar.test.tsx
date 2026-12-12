import { fireEvent, render as renderComponent, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import NavBar from "@/components/navBar/navBar";
import { ViewerDataProvider } from "@/components/viewerData/viewerData";

jest.mock("../src/app/login/actions", () => ({ logout: jest.fn() }));
// The inbox modal has its own tests; keep this test about the bar.
jest.mock("../src/components/friendList/friendList", () => ({
  __esModule: true,
  default: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Inbox">
      <button type="button" onClick={onClose}>Close inbox</button>
    </div>
  ),
}));

function render(component: ReactElement) {
  return renderComponent(component, { wrapper: ViewerDataProvider });
}

test("shows your photo on the trigger and your name and actions in the account menu", async () => {
  render(<NavBar name="Alex Smith" avatarUrl="/alex.png" />);

  const profileButton = screen.getByRole("button", { name: "Open account menu" });
  expect(profileButton).toHaveAttribute("aria-haspopup", "menu");
  expect(profileButton.querySelector("img")).toHaveAttribute("src", "/alex.png");
  expect(screen.getByRole("link", { name: "Go to discovery" })).toHaveAttribute("href", "/discovery");
  fireEvent.click(profileButton);
  expect(await screen.findByText("Alex Smith")).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: "Edit profile" })).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: "Log out" })).toBeInTheDocument();
});

test("falls back to placeholder art when you have no photo", () => {
  render(<NavBar name="Alex Smith" avatarUrl={null} />);

  const photo = screen.getByRole("button", { name: "Open account menu" }).querySelector("img");
  expect(photo).toHaveAttribute("src", "/Circular-visual-01.svg");
});

test("reserves avatar space without showing default art while the profile or photo loads", () => {
  const { rerender } = render(<NavBar name="" avatarUrl={undefined} />);
  expect(screen.getByRole("button", { name: "Open account menu" }).querySelector("img")).toBeNull();

  rerender(<NavBar name="Alex Smith" avatarUrl="/alex.png" />);
  const profile = screen.getByRole("button", { name: "Open account menu" });
  const photo = profile.querySelector("img")!;
  expect(photo).toHaveAttribute("src", "/alex.png");
  expect(profile.querySelector('[src="/Circular-visual-01.svg"]')).toBeNull();
  fireEvent.error(photo);
  expect(profile.querySelector('[src="/Circular-visual-01.svg"]')).toBeInTheDocument();
});

test("passes typing and trimmed searches to the page", () => {
  const onSearch = jest.fn();
  const onQueryChange = jest.fn();
  render(<NavBar name="Alex Smith" avatarUrl={null} onSearch={onSearch} onQueryChange={onQueryChange} />);

  const search = screen.getByRole("searchbox", { name: "Search" });
  fireEvent.change(search, { target: { value: "  chess  " } });
  expect(onQueryChange).toHaveBeenCalledWith("  chess  ");

  fireEvent.submit(search.closest("form")!);
  expect(onSearch).toHaveBeenCalledWith("chess");
});

test("an empty search is not sent", () => {
  const onSearch = jest.fn();
  render(<NavBar name="Alex Smith" avatarUrl={null} onSearch={onSearch} />);

  const search = screen.getByRole("searchbox", { name: "Search" });
  fireEvent.change(search, { target: { value: "   " } });
  fireEvent.submit(search.closest("form")!);

  expect(onSearch).not.toHaveBeenCalled();
});

test("pages can replace the search bar and the right-side buttons", () => {
  render(
    <NavBar
      name="Alex Smith"
      avatarUrl={null}
      center={<p>Editing your profile</p>}
      actions={<button type="button">Save changes</button>}
    />,
  );

  expect(screen.getByText("Editing your profile")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Inbox: friends and requests" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Open account menu" })).not.toBeInTheDocument();
});

test("the inbox button opens and closes your friend list", async () => {
  render(<NavBar name="Alex Smith" avatarUrl={null} />);
  expect(screen.queryByRole("dialog", { name: "Inbox" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Inbox: friends and requests" }));
  expect(await screen.findByRole("dialog", { name: "Inbox" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Close inbox" }));
  expect(screen.queryByRole("dialog", { name: "Inbox" })).not.toBeInTheDocument();
});
