import { fireEvent, render, screen } from "@testing-library/react";
import { animate } from "motion/react";
import { useState } from "react";
import DiscoveryCircle, { type CirclePerson } from "@/components/discovery/discoveryCircle";

jest.mock("@number-flow/react", () => ({ __esModule: true, default: () => null }));
jest.mock("motion/react", () => ({
    ...jest.requireActual("motion/react"),
    animate: jest.fn(() => ({ stop: jest.fn() })),
}));

const matches: CirclePerson[] = Array.from({ length: 10 }, (_, index) => ({
    id: String(index + 1),
    name: `Student ${index + 1}`,
    avatarUrl: null,
    sharedCourses: [],
    sharedFreeHours: 1,
}));

function CircleWithSelection({ people }: { people: CirclePerson[] }) {
    const [selectedId, setSelectedId] = useState("1");
    return <DiscoveryCircle people={people} selectedId={selectedId} onSelect={setSelectedId} />;
}

function portrait(student: number) {
    return screen.getByRole("button", { name: `View Student ${student}'s schedule` });
}

test("renders each match once, including matches beyond the first six", () => {
    render(<CircleWithSelection people={matches} />);

    const region = screen.getByRole("region", { name: "Your Circle portraits" });
    expect(region.querySelectorAll("button")).toHaveLength(10);
    expect(region.querySelectorAll(".bg-field[aria-hidden='true']")).toHaveLength(2);
    expect(portrait(10)).toBeInTheDocument();
});

test("animates the portrait swap only in the selected group", () => {
    render(<CircleWithSelection people={matches} />);

    fireEvent.click(portrait(2));
    expect(animate).toHaveBeenCalledTimes(2);
    expect(portrait(2)).toHaveAttribute("aria-pressed", "true");
    expect(portrait(7)).toHaveAttribute("aria-pressed", "false");

    jest.mocked(animate).mockClear();
    fireEvent.click(portrait(10));
    expect(animate).toHaveBeenCalledTimes(2);
    expect(portrait(10)).toHaveAttribute("aria-pressed", "true");
    expect(portrait(2)).toHaveAttribute("aria-pressed", "false");
});

test("fills empty portrait spots with decorative circles", () => {
    const { rerender } = render(<CircleWithSelection people={[]} />);
    const region = screen.getByRole("region", { name: "Your Circle portraits" });
    expect(region.querySelectorAll("button")).toHaveLength(0);
    expect(region.querySelectorAll(".bg-field[aria-hidden='true']")).toHaveLength(6);

    rerender(<CircleWithSelection people={matches.slice(0, 3)} />);
    expect(region.querySelectorAll("button")).toHaveLength(3);
    expect(region.querySelectorAll(".bg-field[aria-hidden='true']")).toHaveLength(3);
    expect(portrait(1)).toHaveAttribute("aria-pressed", "true");
});
