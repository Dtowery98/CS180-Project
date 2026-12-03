import { fireEvent, render, screen } from "@testing-library/react";
import ClubsModal from "@/components/discovery/clubsModal";

const eightClubs = Array.from({ length: 8 }, (_, index) => `Club ${index + 1}`);
// The page indicator updates after the wave animation, which can take over a second.
const pageTransition = { timeout: 2500 };

function openClubs(props: Partial<Parameters<typeof ClubsModal>[0]> = {}) {
  const onClose = jest.fn();
  const result = render(<ClubsModal open onClose={onClose} name="Jamie" clubs={eightClubs} loading={false} {...props} />);
  return { onClose, ...result };
}

test("renders nothing while closed", () => {
  openClubs({ open: false });

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("titles the pop-up with the student's name", () => {
  openClubs();

  expect(screen.getByRole("dialog", { name: "Jamie's clubs" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Jamie's clubs" })).toBeInTheDocument();
});

test("uses a plain title when there's no name", () => {
  openClubs({ name: null });

  expect(screen.getByRole("dialog", { name: "Clubs" })).toBeInTheDocument();
});

test("shows a loading message instead of clubs", () => {
  openClubs({ loading: true });

  expect(screen.getByText("Loading…")).toBeInTheDocument();
  expect(screen.queryByText("Club 1")).not.toBeInTheDocument();
});

test("says when the student has no clubs", () => {
  openClubs({ clubs: [] });

  expect(screen.getByText("No clubs yet")).toBeInTheDocument();
});

test("up to six clubs fit on one page with no paging controls", () => {
  openClubs({ clubs: eightClubs.slice(0, 6) });

  for (const club of eightClubs.slice(0, 6)) expect(screen.getByText(club)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^(Previous|Next) clubs$/ })).not.toBeInTheDocument();
  expect(screen.queryByText("1 / 1")).not.toBeInTheDocument();
});

test("clubs are read-only circles with no result count", () => {
  openClubs({ clubs: ["Chess Club"] });

  expect(screen.queryByRole("button", { name: "Chess Club" })).not.toBeInTheDocument();
  expect(screen.getByText("Chess Club")).toBeInTheDocument();
  expect(screen.queryByText(/found/)).not.toBeInTheDocument();
});

test("Next clubs pages through six clubs at a time and wraps back to the start", async () => {
  openClubs();

  expect(screen.getByText("1 / 2")).toBeInTheDocument();
  expect(screen.getByText("Club 6")).toBeInTheDocument();
  expect(screen.queryByText("Club 7")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Next clubs" }));
  expect(await screen.findByText("2 / 2", {}, pageTransition)).toBeInTheDocument();
  expect(screen.getByText("Club 7")).toBeInTheDocument();
  expect(screen.getByText("Club 8")).toBeInTheDocument();
  expect(screen.queryByText("Club 1")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Next clubs" }));
  expect(await screen.findByText("1 / 2", {}, pageTransition)).toBeInTheDocument();
  expect(screen.getByText("Club 1")).toBeInTheDocument();
  expect(screen.queryByText("Club 7")).not.toBeInTheDocument();
});

test("reopening starts back on the first page", async () => {
  const { rerender, onClose } = openClubs();
  fireEvent.click(screen.getByRole("button", { name: "Next clubs" }));
  await screen.findByText("2 / 2", {}, pageTransition);

  rerender(<ClubsModal open={false} onClose={onClose} name="Jamie" clubs={eightClubs} loading={false} />);
  rerender(<ClubsModal open onClose={onClose} name="Jamie" clubs={eightClubs} loading={false} />);

  expect(screen.getByText("1 / 2")).toBeInTheDocument();
  expect(screen.getByText("Club 1")).toBeInTheDocument();
});

test("Close and Escape both close the pop-up", () => {
  const { onClose } = openClubs();

  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.keyDown(window, { key: "Escape" });

  expect(onClose).toHaveBeenCalledTimes(2);
});
