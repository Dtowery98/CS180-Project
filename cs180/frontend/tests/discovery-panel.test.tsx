import { act, renderHook } from "@testing-library/react";
import type { Match } from "@/app/matches/actions";
import { useDiscoveryPanel } from "@/components/discovery/useDiscoveryPanel";

const match = (id: string, bannerUrl: string | null = null): Match => ({
    id, full_name: id, banner_url: bannerUrl, avatar_url: null, sharedCourses: [], sharedFreeHours: 0, sharedFreeSlots: [],
});
const schedule = (viewerId = "viewer") => ({ ok: true, json: async () => ({ viewerId, sections: [] }) });
const originalFetch = global.fetch;
const mockFetch = jest.fn();

beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = mockFetch;
    mockFetch.mockReset().mockResolvedValue(schedule());
});

afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
});

test("a hung schedule clears the old events and retry can show an empty schedule", async () => {
    const first = match("student-1");
    const second = match("student-2");
    const { result, rerender } = renderHook(({ person }) => useDiscoveryPanel("viewer", person.id), { initialProps: { person: first } });
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    expect(result.current.events).toEqual([]);

    let finishOld!: (value: ReturnType<typeof schedule>) => void;
    mockFetch.mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }));
    rerender({ person: second });
    expect(result.current.events).toBeUndefined();
    expect(result.current.pending).toBe(true);
    await act(async () => { await jest.advanceTimersByTimeAsync(9_000); });
    expect(result.current.failed).toBe(true);
    expect(result.current.events).toBeUndefined();
    expect(mockFetch.mock.calls[1][1].signal.aborted).toBe(true);

    act(() => result.current.retry());
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    await act(async () => finishOld(schedule()));
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(result.current.failed).toBe(false);
    expect(result.current.events).toEqual([]);
});

test("hover prefetch is delayed and shared with selection, and its cache expires and is account-scoped", async () => {
    const person = match("student-1");
    const initialProps: { viewer: string; selected: Match | null } = { viewer: "viewer", selected: null };
    const { result, rerender } = renderHook(({ viewer, selected }) => (
        useDiscoveryPanel(viewer, selected?.id ?? null)
    ), { initialProps });
    let finish!: (value: ReturnType<typeof schedule>) => void;
    mockFetch.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    act(() => result.current.hover(person.id));
    await act(async () => { await jest.advanceTimersByTimeAsync(149); });
    expect(mockFetch).not.toHaveBeenCalled();
    await act(async () => { await jest.advanceTimersByTimeAsync(1); });
    rerender({ viewer: "viewer", selected: person });
    await act(async () => finish(schedule()));
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(result.current.events).toEqual([]);

    rerender({ viewer: "viewer", selected: null });
    rerender({ viewer: "viewer", selected: person });
    expect(result.current.pending).toBe(false);
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    rerender({ viewer: "viewer", selected: null });
    await act(async () => { await jest.advanceTimersByTimeAsync(60_001); });
    rerender({ viewer: "viewer", selected: person });
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    expect(mockFetch).toHaveBeenCalledTimes(2);

    mockFetch.mockResolvedValueOnce(schedule("different-viewer"));
    rerender({ viewer: "different-viewer", selected: person });
    expect(result.current.events).toBeUndefined();
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(result.current.events).toEqual([]);
});
