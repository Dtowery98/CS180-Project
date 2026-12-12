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
        render(<DiscoveryCircle people={[]} selectedId={null} onSelect={jest.fn()} view="friends" onViewChange={jest.fn()} onAddClasses={jest.fn()} />);
        expect(screen.queryByRole("button", { name: "Add classes" })).not.toBeInTheDocument();
        expect(screen.getByText("No friends yet. Add people from For You!")).toBeInTheDocument();
    });

    test("offers the class editor only for the unfiltered For You empty state", () => {
        const onAddClasses = jest.fn();
        const props = { people: [], selectedId: null, onSelect: jest.fn(), onAddClasses };
        const { rerender } = render(<DiscoveryCircle {...props} />);

        fireEvent.click(screen.getByRole("button", { name: "Add classes" }));
        expect(onAddClasses).toHaveBeenCalledTimes(1);
        expect(screen.queryByText("click to view schedule")).not.toBeInTheDocument();

        rerender(<DiscoveryCircle {...props} filtered />);
        expect(screen.getByText("No people match this search.")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Add classes" })).not.toBeInTheDocument();
    });
});

test("reveals one batch and fills the final circle with previously viewed portraits", () => {
    const originalObserver = window.IntersectionObserver;
    type Entry = Pick<IntersectionObserverEntry, "target" | "intersectionRatio" | "isIntersecting">;
    const observers: { notify: (entries: Entry[]) => void; options: IntersectionObserverInit; observe: jest.Mock }[] = [];
    window.IntersectionObserver = jest.fn((notify: (entries: Entry[]) => void, options: IntersectionObserverInit) => {
        const observe = jest.fn();
        observers.push({ notify, options, observe });
        return { observe, disconnect: jest.fn() };
    }) as unknown as typeof IntersectionObserver;

    const people = Array.from({ length: 27 }, (_, index) => ({ ...matches[index % matches.length], id: String(index + 1) }));
    const reveal = jest.fn();
    const prefetch = jest.fn();
    const onSelect = jest.fn();
    const entry = (target: Element) => ({ target, intersectionRatio: 1, isIntersecting: true });

    try {
        const { rerender } = render(<DiscoveryCircle people={people.slice(0, 24)} selectedId="1" onSelect={onSelect} onRevealMore={reveal} onPrefetchMore={prefetch} />);
        const region = screen.getByRole("region", { name: "Your Circle portraits" });
        const [firstGroup, , , , marker] = Array.from(region.children);
        const [revealObserver, prefetchObserver, portraitObserver] = observers;
        expect(region.querySelectorAll("button")).toHaveLength(24);
        expect(prefetchObserver.options.rootMargin).toBe("0px 0px 1500px 0px");
        act(() => {
            prefetchObserver.notify([entry(marker)]);
            prefetchObserver.notify([entry(marker)]);
        });
        expect(prefetch).toHaveBeenCalledTimes(1);
        expect(reveal).not.toHaveBeenCalled();
        expect(revealObserver.options.root).toBe(region);
        expect(revealObserver.options.rootMargin).toBe("0px 0px 600px 0px");
        expect(revealObserver.observe.mock.calls[0][0]).toBe(marker);
        expect(portraitObserver.observe.mock.calls.some(([target]) => target === marker)).toBe(false);

        act(() => portraitObserver.notify([entry(firstGroup)]));
        act(() => {
            revealObserver.notify([entry(marker)]);
            revealObserver.notify([entry(marker)]);
        });
        expect(reveal).toHaveBeenCalledTimes(1);

        rerender(<DiscoveryCircle people={people} selectedId="1" onSelect={onSelect} />);
        const finalGroup = region.lastElementChild!;
        expect(region.contains(marker)).toBe(false);
        expect(finalGroup.querySelectorAll("button")).toHaveLength(3);
        act(() => observers.at(-1)!.notify([entry(finalGroup)]));

        const earlierIds = [...firstGroup.querySelectorAll("button")].map((button) => button.dataset.profileId);
        const finalIds = [...finalGroup.querySelectorAll("button")].map((button) => button.dataset.profileId);
        expect(finalIds).toHaveLength(6);
        expect(finalIds.filter((id) => earlierIds.includes(id))).toHaveLength(3);
    } finally {
        window.IntersectionObserver = originalObserver;
    }
});
