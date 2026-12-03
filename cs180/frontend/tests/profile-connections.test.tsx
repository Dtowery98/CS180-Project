import { fireEvent, render, screen, within } from "@testing-library/react";
import ProfileContacts from "@/components/profilePage/profileConnections";
import type { Contacts } from "@/services/types";

// The Connections screen loads and saves on its own and has its own tests; stand in for it here.
jest.mock("../src/components/connections/connectionsModal", () => ({
  __esModule: true,
  default: ({ onSaved, onClose }: { onSaved: () => void; onClose: () => void }) => (
    <section aria-label="Edit connections form">
      <button type="button" onClick={onSaved}>Save</button>
      <button type="button" onClick={onClose}>Back</button>
    </section>
  ),
}));

const someContacts: Contacts = { instagram: "alex.smith", discord: "alex#1234", phone: null, snapchat: null };
const noContacts: Contacts = { instagram: null, discord: null, phone: null, snapchat: null };

test("hides the row when you have no contacts and aren't editing", () => {
  const { container, rerender } = render(<ProfileContacts contacts={null} editing={false} onSaved={jest.fn()} />);
  expect(container).toBeEmptyDOMElement();

  rerender(<ProfileContacts contacts={noContacts} editing={false} onSaved={jest.fn()} />);
  expect(container).toBeEmptyDOMElement();
});

test("shows a widget only for each contact you filled in", () => {
  render(<ProfileContacts contacts={someContacts} editing={false} onSaved={jest.fn()} />);

  expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
    "Instagram: alex.smith",
    "Discord: alex#1234",
  ]);
  expect(screen.queryByRole("button", { name: /connections/ })).not.toBeInTheDocument();
});

test("clicking a widget shows the full contact cards", () => {
  render(<ProfileContacts contacts={someContacts} editing={false} onSaved={jest.fn()} />);

  fireEvent.click(screen.getByRole("button", { name: "Discord: alex#1234" }));

  const popup = screen.getByRole("dialog", { name: "Your connections" });
  expect(within(popup).getByRole("heading", { name: "Instagram" })).toBeInTheDocument();
  expect(within(popup).getByText("@alex.smith")).toBeInTheDocument();
  expect(within(popup).getByRole("heading", { name: "Discord" })).toBeInTheDocument();
  expect(within(popup).getByText("alex#1234")).toBeInTheDocument();
  expect(within(popup).queryByRole("heading", { name: "Phone" })).not.toBeInTheDocument();

  fireEvent.click(within(popup).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("edit mode offers to add or edit connections", () => {
  const { rerender } = render(<ProfileContacts contacts={null} editing onSaved={jest.fn()} />);
  expect(screen.getByRole("button", { name: "Add connections" })).toBeInTheDocument();

  rerender(<ProfileContacts contacts={someContacts} editing onSaved={jest.fn()} />);
  expect(screen.getByRole("button", { name: "Edit connections" })).toBeInTheDocument();
});

test("saving the Connections screen closes it and reloads your contacts", () => {
  const onSaved = jest.fn();
  render(<ProfileContacts contacts={someContacts} editing onSaved={onSaved} />);

  fireEvent.click(screen.getByRole("button", { name: "Edit connections" }));
  expect(screen.getByRole("region", { name: "Edit connections form" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("closing the Connections screen without saving doesn't reload", () => {
  const onSaved = jest.fn();
  render(<ProfileContacts contacts={null} editing onSaved={onSaved} />);

  fireEvent.click(screen.getByRole("button", { name: "Add connections" }));
  fireEvent.click(screen.getByRole("button", { name: "Back" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
});
