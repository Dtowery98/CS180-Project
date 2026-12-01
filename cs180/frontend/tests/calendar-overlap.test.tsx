import { fireEvent, render, screen } from "@testing-library/react";
import Calendar, { type CalendarEvent } from "@/components/ui/calendar";

jest.mock("@number-flow/react", () => () => null);
jest.mock("lenis", () => jest.fn(() => ({ destroy: jest.fn() })));

function event(id: string, start: number, end: number, overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return { id, day: "Mon", start, end, title: id, color: "", ...overrides };
}

function block(title: string) {
  return screen.getByText(title).parentElement!;
}

beforeEach(() => {
  HTMLElement.prototype.scrollTo = jest.fn();
});

test.each([true, false])("lays out conflicts side by side (schedule mode: %s)", (scheduleMode) => {
  const inset = scheduleMode ? "6px" : "4px";
  const shorter = event("Shorter", 18, 18 + 50 / 60);
  const longer = event("Longer", 18, 19.5);
  const later = event("Later", 19.5, 20.5);
  const otherDay = event("Other weekday", 18, 19, { day: "Tue" });
  const { rerender } = render(<Calendar scheduleMode={scheduleMode} extraEvents={[shorter, longer, later, otherDay]} />);

  expect(block("Longer").style.top).toBe(block("Shorter").style.top);
  expect(block("Longer").style.insetInlineStart).toBe(inset);
  expect(block("Longer").style.insetInlineEnd).toMatch(/calc\(/);
  expect(block("Shorter").style.insetInlineStart).toBe(block("Longer").style.insetInlineEnd);
  expect(block("Shorter").style.insetInlineEnd).toBe(inset);
  for (const title of ["Later", "Other weekday"]) {
    expect(block(title)).toHaveStyle({ insetInlineStart: inset, insetInlineEnd: inset });
  }

  rerender(<Calendar scheduleMode={scheduleMode} extraEvents={[longer, later, otherDay]} />);
  expect(block("Longer")).toHaveStyle({ insetInlineStart: inset, insetInlineEnd: inset });
});

test("reuses lanes within a conflict and keeps each remove button available", () => {
  const onRemove = jest.fn();
  const events = [event("First", 9, 10), event("Middle", 9.5, 10.5), event("Last", 10, 11, { onRemove })];
  render(<Calendar scheduleMode extraEvents={events} />);

  expect(block("Last").style.insetInlineStart).toBe(block("First").style.insetInlineStart);
  expect(block("Last").style.insetInlineEnd).toBe(block("First").style.insetInlineEnd);
  expect(block("Last").style.insetInlineStart).not.toBe(block("Middle").style.insetInlineStart);
  fireEvent.click(screen.getByRole("button", { name: "Remove Last" }));
  expect(onRemove).toHaveBeenCalledTimes(1);
});
