import { fireEvent, render, screen } from "@testing-library/react";
import ProfileInfo from "@/components/profilePage/profileInfo";

test("shows your name without a bio", () => {
  render(<ProfileInfo name="Alex Smith" editing={false} onChange={jest.fn()} />);

  expect(screen.getByRole("heading", { name: "Alex Smith" })).toBeInTheDocument();
  expect(screen.queryByText("No bio yet.")).not.toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

test("edit mode shows a display name field", () => {
  render(<ProfileInfo name="Alex Smith" editing onChange={jest.fn()} />);

  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Display name" })).toHaveValue("Alex Smith");
  expect(screen.queryByRole("textbox", { name: /^Bio/ })).not.toBeInTheDocument();
});

test("typing updates the display name", () => {
  const onChange = jest.fn();
  render(<ProfileInfo name="Alex Smith" editing onChange={onChange} />);

  fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "Alexa" } });
  expect(onChange).toHaveBeenLastCalledWith({ name: "Alexa" });
});

test("limits the display name length", () => {
  render(<ProfileInfo name="Alex Smith" editing onChange={jest.fn()} />);

  expect(screen.getByRole("textbox", { name: "Display name" })).toHaveAttribute("maxLength", "40");
});
