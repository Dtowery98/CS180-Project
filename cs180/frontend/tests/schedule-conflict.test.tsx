import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ClassSearch from "@/components/classSearch/classSearch";
import { searchSections } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";

jest.mock("../src/app/onboarding/step2/actions", () => ({ searchSections: jest.fn() }));

beforeAll(() => {
  globalThis.ResizeObserver = jest.fn(() => ({ observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }));
  window.matchMedia = jest.fn((media) => ({
    matches: false, media, onchange: null, addListener: jest.fn(), removeListener: jest.fn(),
    addEventListener: jest.fn(), removeEventListener: jest.fn(), dispatchEvent: jest.fn(),
  }));
});

function section(
  course_code: string,
  crn: string,
  number: string,
  class_type: string,
  link_identifier: string | null,
  start_time: string,
  end_time: string,
): SectionResult {
  return {
    term_code: "202640",
    course_code,
    crn,
    section: number,
    class_type,
    link_identifier,
    instructors: null,
    courses: null,
    meetings: [{ days: ["Wed"], start_time, end_time, building: null, room: null }],
  };
}

test("rejects a conflicting discussion before saving its lecture and accepts a back-to-back option", async () => {
  const saved = section("BIEN 010", "10728", "001", "Lecture", null, "18:00", "19:20");
  const lecture = section("CS 170", "32210", "001", "Lecture", "L1", "14:00", "15:20");
  const conflict = section("CS 170", "32212", "022", "Discussion", "D1", "18:00", "18:50");
  const backToBack = section("CS 170", "32211", "021", "Discussion", "D1", "19:20", "20:10");
  jest.mocked(searchSections).mockResolvedValue([lecture, conflict, backToBack]);
  const onAdd = jest.fn().mockResolvedValue(true);

  render(<ClassSearch saved={[saved]} busy={false} onAdd={onAdd} onRemove={jest.fn()} />);
  const search = screen.getByRole("combobox", { name: "Search classes" });
  fireEvent.change(search, { target: { value: "CS 170" } });
  fireEvent.click(await screen.findByText("Discussion 022"));

  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent("Time conflict");
  expect(search).toHaveAttribute("aria-invalid", "true");
  expect(search).toHaveAccessibleDescription("Time conflict");
  expect(search.closest(".ant-select")).toHaveClass("ant-select-status-error");
  expect(onAdd).not.toHaveBeenCalled();

  fireEvent.change(search, { target: { value: "CS 17" } });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  fireEvent.click(await screen.findByText("Discussion 021"));
  await waitFor(() => expect(search).toHaveValue(""));
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(onAdd).toHaveBeenCalledWith([lecture, backToBack]);
});
