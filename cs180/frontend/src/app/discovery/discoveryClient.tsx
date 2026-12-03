"use client";
import { Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import BannerCalendar from "@/components/discovery/bannerCalendar";
import DiscoveryCircle from "@/components/discovery/discoveryCircle";
import NavBar from "@/components/navBar/navBar";
import type { CircleView } from "@/components/discovery/discoveryCircle";
import { getStudentClubs } from "@/app/matches/actions";
import ClubsModal from "@/components/discovery/clubsModal";
import { sendFriendRequest, acceptFriendRequest, getFriendStatus } from "@/app/friends/actions";
import type { FriendStatus } from "@/services/types";
import DiscoverySearch, { type DiscoverySelection } from "@/components/discovery/discoverySearch";
import { useViewerData } from "@/components/viewerData/viewerData";
import { useDiscoveryPanel } from "@/components/discovery/useDiscoveryPanel";
import type { DiscoveryPage } from "./feedTypes";
import { useDiscoveryFeed } from "./useDiscoveryFeed";

function InitialFeed({ feed, onLoad }: { feed: Promise<DiscoveryPage | null>; onLoad: (page: DiscoveryPage | null) => void }) {
    const page = use(feed);
    useEffect(() => { onLoad(page); }, [onLoad, page]);
    return null;
}

export default function DiscoveryClient({ initialFeed }: { initialFeed: Promise<DiscoveryPage | null> }) {
    const { viewer, loadInbox, invalidateInbox } = useViewerData();
    const viewerId = viewer?.id;
    const { query: { view, filter }, page, loading, loadingMore, failed: feedError, changeQuery, revealMore, setInitialFeed, retry: retryFeed } = useDiscoveryFeed();
    const [preferredId, setPreferredId] = useState<string | null>(null);
    const [feedVersion, setFeedVersion] = useState(0);

    function resetVisibleMatches() {
        setClubsOpenFor(null);
        setPreferredId(null);
        setFeedVersion((version) => version + 1);
    }

    function changeView(next: CircleView) {
        if (next === view) return;
        changeQuery({ view: next, filter });
        resetVisibleMatches();
    }

    const discoveryCardRef = useRef<HTMLDivElement>(null);

    function changeFilter(next: DiscoverySelection | null) {
        changeQuery({ view, filter: next });
        resetVisibleMatches();
    }

    const visibleMatches = page.cards;
    const preferredMatch = visibleMatches.find((match) => match.id === preferredId);
    if (!loading && preferredId !== null && !preferredMatch) setPreferredId(null);
    const selected = preferredMatch ?? visibleMatches[0] ?? null;
    const selectedId = selected?.id ?? null;

    const { displayed, pending, failed, retry, hover, cancelHover } = useDiscoveryPanel(viewer?.id, selected, loading);
    const canInteract = Boolean(displayed && displayed.person.id === selectedId);
    useEffect(() => {
        if (!viewerId) return;
        const timer = window.setTimeout(() => loadInbox(view === "forYou"), 0);
        return () => window.clearTimeout(timer);
    }, [loadInbox, view, viewerId]);

    // The selected person's clubs, for the Clubs pop-up
    // (studentId = whose clubs these are; still loading while it isn't the selected person)
    const [clubs, setClubs] = useState<{ studentId: string; names: string[] } | null>(null);
    const [clubsOpenFor, setClubsOpenFor] = useState<string | null>(null);
    const clubsLoading = selectedId !== null && clubs?.studentId !== selectedId;

    // Whenever the selected person changes, load their clubs
    useEffect(() => {
        if (!selectedId) return;
        let cancelled = false;
        getStudentClubs(selectedId).then((names) => {
            if (!cancelled) setClubs({ studentId: selectedId, names });
        });
        return () => {
            cancelled = true;
        };
    }, [selectedId]);

    const relationshipKey = viewer && selectedId ? `${viewer.id}:${selectedId}` : null;
    const [friendStatuses, setFriendStatuses] = useState(() => new Map<string, FriendStatus>());
    const [friendError, setFriendError] = useState<{ key: string; message: string } | null>(null);
    const pendingFriendUpdates = useRef(new Set<string>());
    const statusRead = useRef<AbortController | null>(null);
    const friendStatus = relationshipKey ? friendStatuses.get(relationshipKey) : undefined;

    const updateFriendStatus = useCallback((key: string, status: FriendStatus) => {
        setFriendStatuses((current) => new Map(current).set(key, status));
    }, []);

    // Whenever the selected person changes, load your status with them
    useEffect(() => {
        if (!relationshipKey || !selectedId || pendingFriendUpdates.current.has(relationshipKey)) return;
        const read = new AbortController();
        statusRead.current = read;
        getFriendStatus(selectedId).then((status) => {
            if (!read.signal.aborted) updateFriendStatus(relationshipKey, status);
        }, () => {
            if (!read.signal.aborted) {
                setFriendError({ key: relationshipKey, message: "Couldn't load the friendship status." });
            }
        });
        return () => read.abort();
    }, [relationshipKey, selectedId, updateFriendStatus]);

    async function handleAdd() {
        if (!canInteract || !selectedId || !relationshipKey || pendingFriendUpdates.current.has(relationshipKey)) return;
        if (friendStatus !== "none" && friendStatus !== "incoming") return;

        const optimisticStatus = friendStatus === "incoming" ? "friends" : "requested";
        pendingFriendUpdates.current.add(relationshipKey);
        statusRead.current?.abort();
        setFriendError(null);
        updateFriendStatus(relationshipKey, optimisticStatus);

        try {
            const result = friendStatus === "incoming"
                ? await acceptFriendRequest(selectedId)
                : await sendFriendRequest(selectedId);
            if (result.error) throw new Error(result.error);
        } catch (error) {
            updateFriendStatus(relationshipKey, friendStatus);
            setFriendError({
                key: relationshipKey,
                message: error instanceof Error ? error.message : "Couldn't update the friendship. Please try again.",
            });
            pendingFriendUpdates.current.delete(relationshipKey);
            return;
        }

        invalidateInbox();
        // Add can also accept a request that arrived after the initial lookup.
        const confirmed = await getFriendStatus(selectedId).catch(() => optimisticStatus);
        updateFriendStatus(relationshipKey, confirmed);
        pendingFriendUpdates.current.delete(relationshipKey);
        if (confirmed === "friends") loadInbox();
    }







    const people = useMemo(() => visibleMatches.map((m) => ({
        id: m.id,
        name: m.full_name,
        avatarUrl: m.avatar_url,
        sharedCourses: m.sharedCourses,
        sharedFreeHours: m.sharedFreeHours,
    })), [visibleMatches]);
    return (
        <div className="flex h-dvh w-full flex-col overflow-hidden bg-background px-4 py-3 sm:px-8 lg:px-[3.25vw] lg:pb-[calc(14*var(--frame-unit))] lg:pt-[calc(11*var(--frame-unit))] lg:[--frame-unit:min(0.069444vw,0.097656dvh)]">
            <Suspense fallback={null}>
                <InitialFeed feed={initialFeed} onLoad={setInitialFeed} />
            </Suspense>
            <NavBar name={viewer?.name ?? ""} avatarUrl={viewer?.avatarUrl} discoveryCardRef={discoveryCardRef}
                center={<DiscoverySearch filter={filter} count={page.count} view={view} onChange={changeFilter} />}
            />

            <div className="mx-auto mt-3 grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3 lg:mt-[calc(17*var(--frame-unit))] lg:max-w-[calc(1220px+12*var(--frame-unit))] lg:grid-cols-[minmax(0,70fr)_minmax(0,52fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-[calc(12*var(--frame-unit))]">
                <BannerCalendar
                    cardRef={discoveryCardRef}
                    name={displayed?.person.full_name ?? null}
                    avatarUrl={displayed?.avatarUrl}
                    bannerUrl={displayed?.bannerUrl}
                    loading={loading || feedError === "page"}
                    busy={pending}
                    hasSelection={Boolean(selectedId)}
                    events={displayed?.events ?? []}
                    eventLayerKey={displayed?.person.id ?? null}
                    transitionScope={viewer?.id}
                    friendStatus={canInteract ? friendStatus : undefined}
                    onAdd={canInteract && friendStatus !== undefined ? handleAdd : undefined}
                    onClubsClick={canInteract ? () => setClubsOpenFor(selectedId) : undefined}
                />
                <DiscoveryCircle
                    people={people}
                    selectedId={selectedId}
                    onSelect={(id) => {
                        setClubsOpenFor(null);
                        setPreferredId(id);
                    }}
                    onHover={(id) => {
                        if (id && id !== selectedId) hover(id);
                        else cancelHover();
                    }}
                    view={view}
                    onViewChange={changeView}
                    feedVersion={feedVersion}
                    loading={loading || feedError === "page"}
                    onRevealMore={page.nextCursor && !feedError ? revealMore : undefined}
                />
            </div>

            <ClubsModal
                open={canInteract && clubsOpenFor !== null && clubsOpenFor === selectedId}
                onClose={() => setClubsOpenFor(null)}
                name={selected?.full_name ?? null}
                clubs={clubsLoading ? [] : clubs?.names ?? []}
                loading={clubsLoading}
            />
            <p role="status" className="sr-only">{loading || loadingMore ? "Loading matches" : failed ? `Couldn't load ${selected?.full_name}'s schedule.` : ""}</p>
            {feedError && (
                <div className="fixed inset-x-4 bottom-4 z-50 mx-auto flex w-fit items-center gap-3 rounded-xl border border-field-border bg-control-dark px-4 py-3 text-sm text-foreground">
                    <p role="alert">{feedError === "more" ? "Couldn’t load more profiles." : "Couldn’t load profiles."}</p>
                    <button type="button" onClick={retryFeed} className="font-semibold underline">Retry</button>
                </div>
            )}
            {failed && (
                <div className="fixed inset-x-4 bottom-4 z-50 mx-auto flex w-fit items-center gap-3 rounded-xl border border-field-border bg-control-dark px-4 py-3 text-sm text-foreground">
                    <span aria-hidden="true">Couldn&apos;t load {selected?.full_name}&apos;s schedule.</span>
                    <button type="button" onClick={retry} className="font-semibold underline">Retry</button>
                </div>
            )}
            {friendError && friendError.key === relationshipKey && (
                <p role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto w-fit max-w-[calc(100%-2rem)] rounded-xl border border-field-border bg-control-dark px-4 py-3 text-sm text-foreground">
                    {friendError.message}
                </p>
            )}
        </div>
    );
}
