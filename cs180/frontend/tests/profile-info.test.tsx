import { fireEvent, render, screen } from "@testing-library/react";
import ProfileInfo from "@/components/profilePage/profileInfo";

test("shows your name and bio", () => {
  render(<ProfileInfo name="Alex Smith" bio="CS major who likes chess" editing={false} onChange={jest.fn()} />);

  expect(screen.getByRole("heading", { name: "Alex Smith" })).toBeInTheDocument();
  expect(screen.getByText("CS major who likes chess")).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

test("says when there's no bio yet", () => {
  render(<ProfileInfo name="Alex Smith" bio="" editing={false} onChange={jest.fn()} />);

  expect(screen.getByText("No bio yet.")).toBeInTheDocument();
});

test("edit mode turns the name and bio into text boxes", () => {
  render(<ProfileInfo name="Alex Smith" bio="Hi" editing onChange={jest.fn()} />);

  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Display name" })).toHaveValue("Alex Smith");
  expect(screen.getByRole("textbox", { name: /^Bio/ })).toHaveValue("Hi");
});

test("typing sends only the field that changed", () => {
  const onChange = jest.fn();
  render(<ProfileInfo name="Alex Smith" bio="Hi" editing onChange={onChange} />);

  fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "Alexa" } });
  expect(onChange).toHaveBeenLastCalledWith({ name: "Alexa" });

  fireEvent.change(screen.getByRole("textbox", { name: /^Bio/ }), { target: { value: "Hello there" } });
  expect(onChange).toHaveBeenLastCalledWith({ bio: "Hello there" });
});

test("limits the name and bio length and counts bio characters", () => {
  render(<ProfileInfo name="Alex Smith" bio="Hello" editing onChange={jest.fn()} />);

  expect(screen.getByRole("textbox", { name: "Display name" })).toHaveAttribute("maxLength", "40");
  expect(screen.getByRole("textbox", { name: /^Bio/ })).toHaveAttribute("maxLength", "160");
  expect(screen.getByText("5/160")).toBeInTheDocument();
});
