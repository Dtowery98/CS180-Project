import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { animate } from "motion/react";
import { useState } from "react";
import DiscoveryCircle, { type CirclePerson } from "@/components/discovery/discoveryCircle";

jest.mock("@number-flow/react", () => ({ __esModule: true, default: () => null }));
jest.mock("motion/react", () => ({
    ...jest.requireActual("motion/react"),
    animate: jest.fn(() => ({ stop: jest.fn() })),
}));

const matches: CirclePerson[] = Array.from({ length: 17 }, (_, index) => ({
    id: String(index + 1),
    name: `Student ${index + 1}`,
    avatarUrl: `/student-${index + 1}.png`,
    sharedCourses: [],
    sharedFreeHours: 1,
}));

function CircleWithSelection({ people }: { people: CirclePerson[] }) {
    const [selectedId, setSelectedId] = useState("1");
    return (
        <>
            <output aria-label="Selected schedule">{selectedId}</output>
            <DiscoveryCircle people={people} selectedId={selectedId} onSelect={setSelectedId} />
        </>
    );
}

function portrait(student: number) {
    return screen.getByRole("button", { name: `View Student ${student}'s schedule` });
}

test("renders each match once, including matches beyond the first six", () => {
    render(<CircleWithSelection people={matches.slice(0, 10)} />);

    const region = screen.getByRole("region", { name: "Your Circle portraits" });
    expect(region.querySelectorAll("button")).toHaveLength(10);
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

test("leaves gaps open when there are no earlier groups to reuse", () => {
    const { rerender } = render(<CircleWithSelection people={[]} />);
    const region = screen.getByRole("region", { name: "Your Circle portraits" });
    expect(region.querySelectorAll("button")).toHaveLength(0);
    expect(region.querySelectorAll("img")).toHaveLength(0);

    rerender(<CircleWithSelection people={matches.slice(0, 3)} />);
    expect(region.querySelectorAll("button")).toHaveLength(3);
    expect(region.querySelectorAll("img[aria-hidden='true']")).toHaveLength(0);
    expect(portrait(1)).toHaveAttribute("aria-pressed", "true");
});

test.each([13, 14, 15, 16, 17])("fills all gaps with selectable portraits when there are %i matches", (matchCount) => {
    const originalObserver = window.IntersectionObserver;
    let notify: (entries: Pick<IntersectionObserverEntry, "target" | "intersectionRatio">[]) => void;
    const disconnect = jest.fn();
    const mockObserver = jest.fn((callback: typeof notify) => {
        notify = callback;
        return { observe: jest.fn(), disconnect };
    });
    window.IntersectionObserver = mockObserver as unknown as typeof IntersectionObserver;
    const random = jest.spyOn(Math, "random").mockReturnValue(0);

    try {
        render(<CircleWithSelection people={matches.slice(0, matchCount)} />);
        const region = screen.getByRole("region", { name: "Your Circle portraits" });
        const [firstGroup, skippedGroup, finalGroup] = [...region.children] as HTMLElement[];
        const fillerImages = () => [...finalGroup.querySelectorAll<HTMLImageElement>("button img")]
            .map((image) => image.src)
            .filter((src) => earlierPhotos.includes(src));
        const earlierPhotos = [...firstGroup.querySelectorAll<HTMLImageElement>("button img")].map((image) => image.src);

        act(() => notify([
            { target: firstGroup, intersectionRatio: 1 },
            { target: skippedGroup, intersectionRatio: 0.1 },
        ]));
        expect(fillerImages()).toHaveLength(0);
        act(() => notify([{ target: finalGroup, intersectionRatio: 1 }]));

        const reusedPhotos = fillerImages();
        expect(reusedPhotos).toHaveLength(18 - matchCount);
        expect(new Set(reusedPhotos).size).toBe(18 - matchCount);
        expect(earlierPhotos).toEqual(expect.arrayContaining(reusedPhotos));
        expect(region.querySelectorAll("button")).toHaveLength(18);

        const original = within(firstGroup).getByRole("button", { name: "View Student 1's schedule" });
        const copy = within(finalGroup).getByRole("button", { name: "View Student 1's schedule" });
        expect(original).toHaveAttribute("aria-pressed", "true");
        fireEvent.click(copy);
        expect(copy).toHaveAttribute("aria-pressed", "true");
        expect(original).toHaveAttribute("aria-pressed", "false");
        expect(animate).toHaveBeenCalledTimes(2);

        fireEvent.click(within(firstGroup).getByRole("button", { name: "View Student 2's schedule" }));
        expect(screen.getByLabelText("Selected schedule")).toHaveTextContent(/^2$/);
        fireEvent.click(copy);
        expect(screen.getByLabelText("Selected schedule")).toHaveTextContent(/^1$/);
        expect(fillerImages()).toEqual(reusedPhotos);
        expect(disconnect).toHaveBeenCalled();
    } finally {
        random.mockRestore();
        window.IntersectionObserver = originalObserver;
    }
});

describe("For You / Friends toggle", () => {
    test("is hidden when no view handler is given", () => {
        render(<CircleWithSelection people={matches.slice(0, 3)} />);
        expect(screen.queryByRole("tablist", { name: "Circle view" })).not.toBeInTheDocument();
    });

    test("switches views and marks the active tab", () => {
        const onViewChange = jest.fn();
        render(<DiscoveryCircle people={matches.slice(0, 3)} selectedId="1" onSelect={jest.fn()} view="forYou" onViewChange={onViewChange} />);

        expect(screen.getByRole("tab", { name: "For You" })).toHaveAttribute("aria-selected", "true");
        expect(screen.getByRole("tab", { name: "Friends" })).toHaveAttribute("aria-selected", "false");

        fireEvent.click(screen.getByRole("tab", { name: "For You" }));
        expect(onViewChange).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("tab", { name: "Friends" }));
        expect(onViewChange).toHaveBeenCalledWith("friends");
    });

    test("shows an empty message when you have no friends yet", () => {
        render(<DiscoveryCircle people={[]} selectedId={null} onSelect={jest.fn()} view="friends" onViewChange={jest.fn()} />);
        expect(screen.getByText("No friends yet. Add people from For You!")).toBeInTheDocument();
    });
});
