import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import MobileCircle from "@/components/discovery/mobileCircle";
import MobileSchedule from "@/components/discovery/mobileSchedule";
import ClassSchedule from "@/components/classSearch/classSchedule";

jest.mock("@number-flow/react", () => () => null);
jest.mock("lenis", () => jest.fn());
jest.mock("motion/react", () => ({
    ...jest.requireActual("motion/react"),
    useReducedMotion: () => true,
}));

const people = ["Alex", "Kim"].map((name, i) => ({
    name, id: name, avatarUrl: null, sharedFreeHours: i + 1, sharedCourses: ["CS" + i],
}));

function Circle() {
    const [selectedId, setSelected] = useState("Alex");
    return <MobileCircle people={people} selectedId={selectedId} onSelect={setSelected} />;
}

test("class editing uses the two-day grid without portraits and retains remove actions", () => {
    const media = Object.getOwnPropertyDescriptor(window, "matchMedia");
    const remove = jest.fn();
    const query = { matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() };
    Object.defineProperty(window, "matchMedia", { configurable: true, value: () => query });
    try {
        const { container, unmount } = render(<ClassSchedule events={[
            { id: "1", day: "Mon", start: 9, end: 10, title: "CS180", color: "", onRemove: remove },
        ]} />);
        expect(container.querySelector("[aria-live]")?.children).toHaveLength(2);
        expect(screen.queryByLabelText("Hide profiles")).toBeNull();
        const previous = screen.getByLabelText("Previous day");
        for (let i = 0; i < 3; i++) fireEvent.click(previous);
        fireEvent.click(screen.getByLabelText("Remove CS180"));
        expect(remove).toHaveBeenCalledTimes(1);
        unmount();
    } finally {
        if (media) Object.defineProperty(window, "matchMedia", media);
        else Reflect.deleteProperty(window, "matchMedia");
    }
});

test("selecting a portrait updates the shared time bubble and survives collapsing the arc", async () => {
    render(<Circle />);
    expect(screen.getByText("CS0 together :)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kim" }));
    expect(screen.getByText("CS1 together :)")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Hide profiles"));
    expect(screen.getByLabelText("Show profiles")).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByLabelText("Show profiles"));
    expect(await screen.findByRole("button", { name: "Kim" })).toHaveAttribute("aria-pressed", "true");
});

test("swipes advance one weekday and pinch zoom preserves the vertical position", () => {
    const { container } = render(<MobileSchedule events={[]} />);
    const body = container.querySelector("[data-lenis-prevent]")!;
    const columns = container.querySelector("[aria-live]")!;
    const point = (clientX: number) => ({ clientX, clientY: 50 });
    jest.spyOn(columns, "getBoundingClientRect").mockReturnValue({ left: 0, width: 300 } as DOMRect);
    const previous = screen.getByLabelText("Previous day");
    for (let i = 0; i < 4; i++) fireEvent.click(previous);
    expect(previous).toBeDisabled();
    expect(columns.children).toHaveLength(2);
    body.scrollTop = 245;
    fireEvent.touchStart(body, { touches: [point(260)] });
    fireEvent.touchEnd(body, { touches: [], changedTouches: [point(60)] });
    expect(columns.firstChild).toHaveTextContent("Tue");
    fireEvent.touchStart(body, { touches: [point(0), point(300)] });
    fireEvent.touchMove(body, { touches: [point(100), point(200)] });
    expect(columns.children).toHaveLength(5);
    expect(screen.queryByLabelText("Next day")).toBeNull();
    fireEvent.touchMove(body, { touches: [point(0), point(300)] });
    expect(columns.children).toHaveLength(2);
    expect(columns.firstChild).toHaveTextContent("Tue");
    expect(body.scrollTop).toBe(245);
});
