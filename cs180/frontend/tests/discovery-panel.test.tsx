import { act, renderHook } from "@testing-library/react";
import type { Match } from "@/app/matches/actions";
import { DISCOVERY_BANNER, useDiscoveryPanel } from "@/components/discovery/useDiscoveryPanel";

const match = (id: string, bannerUrl: string | null = null): Match => ({
    id, full_name: id, banner_url: bannerUrl, avatar_url: null, sharedCourses: [], sharedFreeHours: 0, sharedFreeSlots: [],
});
const schedule = (viewerId = "viewer") => ({ ok: true, json: async () => ({ viewerId, sections: [] }) });
const originalFetch = global.fetch;
const originalDecode = HTMLImageElement.prototype.decode;
const mockFetch = jest.fn();

beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = mockFetch;
    mockFetch.mockReset().mockResolvedValue(schedule());
});

afterEach(() => {
    global.fetch = originalFetch;
    if (originalDecode) HTMLImageElement.prototype.decode = originalDecode;
    else Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    jest.useRealTimers();
});

test("uses the default after the image budget and upgrades it when decoding finishes", async () => {
    let finishImage!: () => void;
    HTMLImageElement.prototype.decode = jest.fn(() => new Promise<void>((resolve) => { finishImage = resolve; }));
    const person = match("student-1", "/new-banner.png");
    const { result } = renderHook(() => useDiscoveryPanel("viewer", person, false));
    await act(async () => { await jest.advanceTimersByTimeAsync(649); });
    expect(result.current.displayed).toBeNull();

    await act(async () => { await jest.advanceTimersByTimeAsync(1); });
    expect(result.current.displayed?.bannerUrl).toBe(DISCOVERY_BANNER);
    await act(async () => finishImage());
    expect(result.current.displayed?.bannerUrl).toBe("/new-banner.png");
});

test("a hung schedule keeps the displayed person and retry can show an empty schedule", async () => {
    const first = match("student-1");
    const second = match("student-2");
    const { result, rerender } = renderHook(({ person }) => useDiscoveryPanel("viewer", person, false), { initialProps: { person: first } });
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    expect(result.current.displayed?.person).toBe(first);

    let finishOld!: (value: ReturnType<typeof schedule>) => void;
    mockFetch.mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }));
    rerender({ person: second });
    await act(async () => { await jest.advanceTimersByTimeAsync(9_000); });
    expect(result.current.failed).toBe(true);
    expect(result.current.displayed?.person).toBe(first);
    expect(mockFetch.mock.calls[1][1].signal.aborted).toBe(true);

    act(() => result.current.retry());
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    await act(async () => finishOld(schedule()));
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(result.current.failed).toBe(false);
    expect(result.current.displayed?.person).toBe(second);
    expect(result.current.displayed?.events).toEqual([]);
});

test("hover prefetch is delayed and shared with selection, and its cache expires and is account-scoped", async () => {
    const person = match("student-1");
    const initialProps: { viewer: string; selected: Match | null } = { viewer: "viewer", selected: null };
    const { result, rerender } = renderHook(({ viewer, selected }) => (
        useDiscoveryPanel(viewer, selected, false)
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
    expect(result.current.displayed?.person).toBe(person);

    rerender({ viewer: "viewer", selected: null });
    rerender({ viewer: "viewer", selected: person });
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    rerender({ viewer: "viewer", selected: null });
    await act(async () => { await jest.advanceTimersByTimeAsync(60_001); });
    rerender({ viewer: "viewer", selected: person });
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    expect(mockFetch).toHaveBeenCalledTimes(2);

    mockFetch.mockResolvedValueOnce(schedule("different-viewer"));
    rerender({ viewer: "different-viewer", selected: person });
    expect(result.current.displayed).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(0); });
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(result.current.displayed?.person).toBe(person);
});
