import { fireEvent, render, screen, within } from "@testing-library/react";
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
  const inset = "1px";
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

test("a Discovery event-layer swap keeps the grid and scroll position", () => {
  const { rerender } = render(<Calendar fillHeight eventLayerKey="first" extraEvents={[event("Old class", 9, 10)]} />);
  const heading = screen.getByText("Mon");
  const scroller = block("Old class").closest(".panel-scrollbar")!;
  scroller.scrollTop = 220;

  rerender(<Calendar fillHeight eventLayerKey="second" extraEvents={[event("New class", 10, 11)]} />);
  expect(screen.getByText("Mon")).toBe(heading);
  expect(block("New class").closest(".panel-scrollbar")).toBe(scroller);
  expect(scroller.scrollTop).toBe(220);
  expect(screen.queryByRole("group", { name: "Old class" })).not.toBeInTheDocument();
});

test.each([true, false])("desktop cards show course and time with full details in the tooltip (schedule mode: %s)", async (scheduleMode) => {
  render(<Calendar scheduleMode={scheduleMode} extraEvents={[
    event("CS 175 Lecture 001", 16, 16 + 50 / 60, { courseCode: "CS 175", location: "UG Teaching Learning Facility 0403" }),
  ]} />);

  const regularClass = block("CS 175");
  expect(regularClass).toHaveTextContent(/^CS 1754:00.*4:50 PM$/);
  fireEvent.focus(regularClass);
  expect(await screen.findByRole("tooltip")).toHaveTextContent(/CS 175 Lecture 001.*4:50 PM.*UG Teaching Learning Facility 0403/);
});

test.each([true, false])("keeps the meridiem with the end time when the range wraps (schedule mode: %s)", (scheduleMode) => {
  render(<Calendar scheduleMode={scheduleMode} extraEvents={[event("CS 061", 14, 15 + 50 / 60)]} />);
  const card = block("CS 061");
  expect(card).toHaveTextContent("2:00–3:50 PM");
  expect(within(card).getByText("3:50 PM")).toBeInTheDocument();
});

test.each([true, false])("short classes expose location on keyboard focus (schedule mode: %s)", async (scheduleMode) => {
  render(<Calendar scheduleMode={scheduleMode} extraEvents={[
    event("CS 180", 17, 17.5, { location: "Engineering Building" }),
  ]} />);
  const shortClass = screen.getByRole("group", { name: "CS 180" });
  expect(shortClass).not.toHaveTextContent("Engineering Building");
  fireEvent.focus(shortClass);
  expect(await screen.findByRole("tooltip")).toHaveTextContent(/5:00.*5:30 PM.*Engineering Building/);
});
