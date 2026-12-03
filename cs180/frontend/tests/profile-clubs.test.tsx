import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import ProfileClubs from "@/components/profilePage/profileClubs";

const allClubs = ["Chess Club", "Hiking Club", "Robotics Club", "Film Society", "Debate Team", "Math Circle", "Climbing Club", "Choir"];

// Holds the picked clubs the way the profile page does.
function EditableClubs({ initial, onChange }: { initial: string[]; onChange?: (clubs: string[]) => void }) {
  const [clubs, setClubs] = useState(initial);
  return (
    <ProfileClubs
      clubs={clubs}
      allClubs={allClubs}
      editing
      onChange={(next) => {
        onChange?.(next);
        setClubs(next);
      }}
    />
  );
}

function chips() {
  return screen.queryAllByRole("listitem").map((item) => item.textContent);
}

// Search matches are wrapped in <mark>, which drops out of a button's accessible name, so match the visible text.
function buttonShowing(picker: HTMLElement, text: string) {
  const button = within(picker).getAllByRole("button").find((item) => item.textContent === text);
  if (!button) throw new Error(`No button showing "${text}"`);
  return button;
}

function openPicker() {
  fireEvent.click(screen.getByRole("button", { name: "Add clubs" }));
  return screen.getByRole("dialog", { name: "Pick clubs" });
}

test("shows your clubs as read-only chips", () => {
  render(<ProfileClubs clubs={["Chess Club", "Hiking Club"]} allClubs={allClubs} editing={false} onChange={jest.fn()} />);

  expect(screen.getByRole("heading", { name: "Clubs" })).toBeInTheDocument();
  expect(chips()).toEqual(["Chess Club", "Hiking Club"]);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("says when you have no clubs", () => {
  const { rerender } = render(<ProfileClubs clubs={[]} allClubs={allClubs} editing={false} onChange={jest.fn()} />);
  expect(screen.getByText("No clubs yet.")).toBeInTheDocument();

  rerender(<ProfileClubs clubs={[]} allClubs={allClubs} editing onChange={jest.fn()} />);
  expect(screen.getByText("Press + to add your clubs.")).toBeInTheDocument();
});

test("the x on a chip removes that club", () => {
  const onChange = jest.fn();
  render(<EditableClubs initial={["Chess Club", "Hiking Club"]} onChange={onChange} />);

  fireEvent.click(screen.getByRole("button", { name: "Remove Chess Club" }));

  expect(onChange).toHaveBeenCalledWith(["Hiking Club"]);
  expect(chips()).toEqual(["Hiking Club"]);
});

test("the picker shows the first six clubs and how many you've picked", () => {
  render(<EditableClubs initial={["Chess Club"]} />);

  const picker = openPicker();

  for (const club of allClubs.slice(0, 6)) expect(within(picker).getByRole("button", { name: club })).toBeInTheDocument();
  expect(within(picker).queryByRole("button", { name: "Climbing Club" })).not.toBeInTheDocument();
  expect(within(picker).getByText("found 8 results")).toBeInTheDocument();
  expect(within(picker).getByRole("button", { name: "Done (1 club)" })).toBeInTheDocument();
});

test("clicking a club in the picker adds it, and clicking again removes it", () => {
  const onChange = jest.fn();
  render(<EditableClubs initial={["Chess Club"]} onChange={onChange} />);
  const picker = openPicker();

  fireEvent.click(within(picker).getByRole("button", { name: "Hiking Club" }));
  expect(onChange).toHaveBeenLastCalledWith(["Chess Club", "Hiking Club"]);
  expect(within(picker).getByRole("button", { name: "Done (2 clubs)" })).toBeInTheDocument();

  fireEvent.click(within(picker).getByRole("button", { name: "Chess Club" }));
  expect(onChange).toHaveBeenLastCalledWith(["Hiking Club"]);
  expect(within(picker).getByRole("button", { name: "Done (1 club)" })).toBeInTheDocument();
});

test("searching narrows the picker to matching clubs", () => {
  render(<EditableClubs initial={[]} />);
  const picker = openPicker();

  fireEvent.change(within(picker).getByRole("searchbox", { name: "Search" }), { target: { value: "climb" } });

  expect(within(picker).getByText("found only one result")).toBeInTheDocument();
  expect(within(picker).getAllByRole("button").map((button) => button.textContent)).toEqual(["Close", "Climbing Club", "Done (0 clubs)"]);
});

test("Done closes the picker and reopening clears the search", () => {
  render(<EditableClubs initial={[]} />);
  let picker = openPicker();
  fireEvent.change(within(picker).getByRole("searchbox", { name: "Search" }), { target: { value: "climb" } });
  fireEvent.click(buttonShowing(picker, "Climbing Club"));

  fireEvent.click(within(picker).getByRole("button", { name: "Done (1 club)" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(chips()).toEqual(["Climbing Club"]);

  picker = openPicker();
  expect(within(picker).getByText("found 8 results")).toBeInTheDocument();
});
