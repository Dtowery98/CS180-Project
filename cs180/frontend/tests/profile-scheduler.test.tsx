import { act, fireEvent, render, screen } from "@testing-library/react";
import ProfileEditor from "@/components/profilePage/profileEditor";
import { ViewerDataProvider } from "@/components/viewerData/viewerData";
import { addSection, getMySections, removeSection } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";

type ClassSearchProps = {
  saved: SectionResult[];
  busy: boolean;
  onAdd: (items: SectionResult[]) => Promise<boolean>;
  onRemove: (section: SectionResult) => Promise<void>;
};

jest.mock("../src/app/onboarding/step2/actions", () => ({ addSection: jest.fn(), getMySections: jest.fn(), removeSection: jest.fn() }));
// The calendar has its own tests; list the class titles it's asked to draw.
jest.mock("../src/components/ui/calendar", () => ({
  __esModule: true,
  default: ({ extraEvents }: { extraEvents: { id: string; title: string }[] }) => (
    <ul aria-label="Calendar">{extraEvents.map((event) => <li key={event.id}>{event.title}</li>)}</ul>
  ),
}));
// ClassSearch loads through next/dynamic and has its own tests; keep its latest props so tests can drive it.
const mockClassSearch: { props: ClassSearchProps | null } = { props: null };
jest.mock("next/dynamic", () => () => function MockClassSearch(props: ClassSearchProps) {
  mockClassSearch.props = props;
  return <section aria-label="Class search" aria-busy={props.busy} />;
});

function section(course_code: string, crn: string, class_type = "Lecture"): SectionResult {
  return {
    term_code: "202640",
    crn,
    course_code,
    section: "001",
    class_type,
    instructors: null,
    courses: null,
    meetings: [{ days: ["Mon"], start_time: "09:00", end_time: "09:50", building: null, room: null }],
  };
}

const cs100 = section("CS 100", "1001");
const cs100Lab = section("CS 100", "1002", "Laboratory");
const math10 = section("MATH 10", "2001");

function renderEditor(initial: SectionResult[]) {
  jest.mocked(getMySections).mockResolvedValue(initial);
  render(
    <ViewerDataProvider>
      <ProfileEditor viewer={{ id: "user-1", name: "Alex Smith" }} name="Alex Smith" onSaveName={jest.fn()} onClose={jest.fn()} />
    </ViewerDataProvider>,
  );
}

function calendarClasses() {
  const calendar = screen.getAllByRole("list", { name: "Calendar" })[0];
  return [...calendar.querySelectorAll("li")].map((item) => item.textContent);
}

async function openEditor(initial: SectionResult[]) {
  renderEditor(initial);
  fireEvent.click(screen.getByRole("button", { name: "Edit your classes" }));
  expect(screen.getByRole("dialog", { name: "Edit your classes" })).toBeInTheDocument();
  await screen.findByRole("region", { name: "Class search" });
  return mockClassSearch.props!;
}

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.setAttribute("open", ""); } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } },
  });
  mockClassSearch.props = null;
  jest.mocked(addSection).mockResolvedValue({});
  jest.mocked(removeSection).mockResolvedValue({ removedCrns: [] });
});

test("shows your saved classes on the calendar", async () => {
  renderEditor([cs100, math10]);
  await screen.findByText("CS 100 Lecture 001");

  expect(calendarClasses()).toEqual(["CS 100 Lecture 001", "MATH 10 Lecture 001"]);
  expect(screen.getByRole("button", { name: "Edit your classes" })).toBeInTheDocument();
});

test("the pen opens class search with the current calendar", async () => {
  const search = await openEditor([cs100]);

  expect(search.saved).toEqual([cs100]);
  expect(search.busy).toBe(false);
  expect(calendarClasses()).toEqual(["CS 100 Lecture 001"]);
});

test("adding a class saves it right away and puts it on the calendar", async () => {
  const search = await openEditor([cs100]);

  let added: boolean | undefined;
  await act(async () => {
    added = await search.onAdd([math10]);
  });

  expect(added).toBe(true);
  expect(addSection).toHaveBeenCalledWith("202640", "2001");
  expect(calendarClasses()).toEqual(["CS 100 Lecture 001", "MATH 10 Lecture 001"]);
  fireEvent.click(screen.getByRole("button", { name: "Back to profile" }));
  expect(calendarClasses()).toEqual(["CS 100 Lecture 001", "MATH 10 Lecture 001"]);
});

test("classes you already have are skipped", async () => {
  const search = await openEditor([cs100]);

  await act(async () => {
    await search.onAdd([cs100, cs100Lab]);
  });

  expect(addSection).toHaveBeenCalledTimes(1);
  expect(addSection).toHaveBeenCalledWith("202640", "1002");
  expect(calendarClasses()).toEqual(["CS 100 Lecture 001", "CS 100 Laboratory 001"]);
});

test("a rejected add shows the error and leaves the calendar alone", async () => {
  jest.mocked(addSection).mockResolvedValue({ error: "That class is full." });
  const search = await openEditor([cs100]);

  let added: boolean | undefined;
  await act(async () => {
    added = await search.onAdd([math10]);
  });

  expect(added).toBe(false);
  expect(screen.getByRole("alert")).toHaveTextContent("That class is full.");
  expect(calendarClasses()).toEqual(["CS 100 Lecture 001"]);
});

test("a crashed add shows a general error", async () => {
  jest.mocked(addSection).mockRejectedValue(new Error("Supabase is down"));
  const search = await openEditor([]);

  let added: boolean | undefined;
  await act(async () => {
    added = await search.onAdd([math10]);
  });

  expect(added).toBe(false);
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t update your schedule.");
});

test("class search is told it's busy while a save is running", async () => {
  let finish: (value: { error?: string }) => void = () => {};
  jest.mocked(addSection).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const search = await openEditor([]);

  let pending: Promise<boolean>;
  act(() => {
    pending = search.onAdd([math10]);
  });
  expect(screen.getByRole("region", { name: "Class search" })).toHaveAttribute("aria-busy", "true");
  expect(await mockClassSearch.props!.onAdd([cs100])).toBe(false);

  await act(async () => {
    finish({});
    await pending;
  });
  expect(screen.getByRole("region", { name: "Class search" })).toHaveAttribute("aria-busy", "false");
  expect(addSection).toHaveBeenCalledTimes(1);
});

test("removing a class also drops the linked sections the server removed", async () => {
  jest.mocked(removeSection).mockResolvedValue({ removedCrns: ["1001", "1002"] });
  const search = await openEditor([cs100, cs100Lab, math10]);

  await act(async () => {
    await search.onRemove(cs100);
  });

  expect(removeSection).toHaveBeenCalledWith("202640", "1001");
  expect(calendarClasses()).toEqual(["MATH 10 Lecture 001"]);
});

test("a rejected remove shows the error and keeps the class", async () => {
  jest.mocked(removeSection).mockResolvedValue({ error: "Please log in first." });
  const search = await openEditor([cs100]);

  await act(async () => {
    await search.onRemove(cs100);
  });

  expect(screen.getByRole("alert")).toHaveTextContent("Please log in first.");
  expect(calendarClasses()).toEqual(["CS 100 Lecture 001"]);
});

test("Back returns to the profile from the class editor", async () => {
  await openEditor([]);
  fireEvent.click(screen.getByRole("button", { name: "Back to profile" }));

  expect(screen.getByRole("dialog", { name: "Edit profile" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Edit your classes" })).toHaveFocus();
});
