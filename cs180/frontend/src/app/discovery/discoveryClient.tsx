"use client";
import { Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMobileViewport } from "@/components/ui/useMobileViewport";
import styles from "@/components/discovery/mobileDiscovery.module.css";
import BannerCalendar from "@/components/discovery/bannerCalendar";
import DiscoveryCircle from "@/components/discovery/discoveryCircle";
import NavBar from "@/components/navBar/navBar";
import type { CircleView } from "@/components/discovery/discoveryCircle";
import { getStudentClubs } from "@/app/matches/actions";
import dynamic from "next/dynamic";
import { sendFriendRequest, acceptFriendRequest, getFriendStatus } from "@/app/friends/actions";
import type { FriendStatus } from "@/services/types";
import DiscoverySearch, { type DiscoverySelection } from "@/components/discovery/discoverySearch";
import { useViewerData } from "@/components/viewerData/viewerData";
import { DISCOVERY_AVATAR, useDiscoveryPanel } from "@/components/discovery/useDiscoveryPanel";
import type { DiscoveryPage } from "./feedTypes";
import { useDiscoveryFeed } from "./useDiscoveryFeed";

const loadClubs = () => import("@/components/discovery/clubsModal");
const ClubsModal = dynamic(loadClubs);
const MobileCircle = dynamic(() => import("@/components/discovery/mobileCircle"));
const ProfileEditor = dynamic(() => import("@/components/profilePage/profileEditor"));
const emptyEvents: NonNullable<ReturnType<typeof useDiscoveryPanel>["events"]> = [];

function InitialFeed({ feed, onLoad }: { feed: Promise<DiscoveryPage | null>; onLoad: (page: DiscoveryPage | null) => void }) {
    const page = use(feed);
    useEffect(() => { onLoad(page); }, [onLoad, page]);
    return null;
}

export default function DiscoveryClient({ initialFeed }: { initialFeed: Promise<DiscoveryPage | null> }) {
    const mobile = useMobileViewport();
    const Circle = mobile ? MobileCircle : DiscoveryCircle;
    const { viewer, loadInbox, invalidateInbox } = useViewerData();
    const viewerId = viewer?.id;
    const { query: { view, filter }, page, loading, loadingMore, failed: feedError, changeQuery, revealMore, prefetchMore, setInitialFeed, retry: retryFeed } = useDiscoveryFeed(viewerId);
    const [preferredId, setPreferredId] = useState<string | null>(null);
    const [feedVersion, setFeedVersion] = useState(0);
    const [classEditorFor, setClassEditorFor] = useState<string | null>(null);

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

    const { events, pending, failed, retry, hover, cancelHover } = useDiscoveryPanel(viewerId, selectedId);
    const canInteract = Boolean(viewerId && selectedId);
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

    const clubsOpen = canInteract && clubsOpenFor === selectedId;
    useEffect(() => {
        if (!clubsOpen || !selectedId || !clubsLoading) return;
        let cancelled = false;
        getStudentClubs(selectedId).catch(() => []).then((names) => {
            if (!cancelled) setClubs({ studentId: selectedId, names });
        });
        return () => {
            cancelled = true;
        };
    }, [clubsOpen, clubsLoading, selectedId]);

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







    const selectProfile = useCallback((id: string) => {
        setClubsOpenFor(null);
        setPreferredId(id);
    }, []);
    const banners = useMemo(() => new Map(visibleMatches.map(m => [m.id, m.banner_url])), [visibleMatches]);
    const bannerCache = useRef(new Map<string, HTMLImageElement>());
    useEffect(() => {
        bannerCache.current.clear();
    }, [viewerId, feedVersion]);
    const preview = useCallback((id: string | null) => {
        if (!id) return cancelHover();
        hover(id);
        const url = banners.get(id);
        const warmed = bannerCache.current;
        if (!url || warmed.has(url)) return;
        const image = new Image();
        image.fetchPriority = "low";
        warmed.set(url, image);
        image.onerror = () => { if (warmed.get(url) === image) warmed.delete(url); };
        image.src = url;
        if (warmed.size > 4) warmed.delete(warmed.keys().next().value!);
    }, [banners, hover, cancelHover]);

    const people = useMemo(() => visibleMatches.map((m) => ({
        id: m.id,
        name: m.full_name,
        avatarUrl: m.avatar_url,
        sharedCourses: m.sharedCourses,
        sharedFreeHours: m.sharedFreeHours,
    })), [visibleMatches]);
    return (
        <div className={mobile ? styles.page : "mx-auto flex h-dvh min-h-[42rem] w-full max-w-[120rem] flex-col bg-background px-[clamp(1rem,3vw,4rem)] py-[clamp(6px,1dvh,16px)] md:min-h-[32rem] md:[--frame-unit:min(0.069444vw,0.097656dvh,1.4px)]"}>
            <Suspense fallback={null}>
                <InitialFeed feed={initialFeed} onLoad={setInitialFeed} />
            </Suspense>
            <NavBar compact={mobile} name={viewer?.name ?? ""} avatarUrl={viewer?.avatarUrl} discoveryCardRef={discoveryCardRef}
                center={<DiscoverySearch compact={mobile} filter={filter} count={page.count} view={view} onChange={changeFilter} />}
            />

            <div className={mobile ? styles.content : "mx-auto mt-[clamp(8px,1.5dvh,24px)] grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3 md:max-w-[max(58rem,168dvh)] md:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] md:grid-rows-[minmax(0,1fr)] md:gap-[clamp(1rem,4.5vw,6rem)]"}>
                {mobile && <div role="tablist" aria-label="Circle view" className={styles.tabs}>
                    {(["forYou", "friends"] as const).map(value =>
                        <button key={value} role="tab" aria-selected={view === value} onClick={() => changeView(value)}>
                            {value === "forYou" ? "For You" : "Friends"}
                        </button>
                    )}
                </div>}
                <BannerCalendar
                    mobile={mobile}
                    cardRef={discoveryCardRef}
                    name={selected?.full_name ?? null}
                    avatarUrl={selected ? selected.avatar_url ?? DISCOVERY_AVATAR : undefined}
                    bannerUrl={selected?.banner_url}
                    busy={pending}
                    imageScope={JSON.stringify([viewerId, feedVersion])}
                    events={events ?? emptyEvents}
                    eventLayerKey={events ? selectedId : null}
                    transitionScope={`${viewerId ?? ""}:${selectedId ?? ""}`}
                    onScheduleRetry={failed ? retry : undefined}
                    friendStatus={canInteract ? friendStatus : undefined}
                    onAdd={canInteract && friendStatus !== undefined ? handleAdd : undefined}
                    warmClubs={() => { void loadClubs(); }}
                    onClubsClick={canInteract ? () => setClubsOpenFor(selectedId) : undefined}
                />
                <Circle
                    people={people}
                    selectedId={selectedId}
                    onSelect={selectProfile}
                    onHover={preview}
                    view={view}
                    onViewChange={changeView}
                    feedVersion={feedVersion}
                    loading={loading || feedError === "page"}
                    filtered={Boolean(filter)}
                    onAddClasses={viewerId ? () => setClassEditorFor(viewerId) : undefined}
                    onRevealMore={viewerId && page.nextCursor && !feedError ? revealMore : undefined}
                    onPrefetchMore={viewerId && page.nextCursor && !feedError ? prefetchMore : undefined}
                />
            </div>

            {viewer && classEditorFor === viewer.id && (
                <ProfileEditor
                    viewer={viewer}
                    name={viewer.name}
                    initialPanel="classes"
                    onClose={() => {
                        setClassEditorFor(null);
                        retryFeed();
                    }}
                />
            )}
            {clubsOpen && <ClubsModal
                open
                onClose={() => setClubsOpenFor(null)}
                name={selected?.full_name ?? null}
                clubs={clubsLoading ? [] : clubs?.names ?? []}
                loading={clubsLoading}
            />}
            <p role="status" className="sr-only">{loading || loadingMore ? "Loading matches" : pending ? "Loading schedule" : ""}</p>
            {feedError && (
                <div className="fixed inset-x-4 bottom-4 z-50 mx-auto flex w-fit items-center gap-3 rounded-xl border border-field-border bg-control-dark px-4 py-3 text-sm text-foreground">
                    <p role="alert">{feedError === "more" ? "Couldn’t load more profiles." : "Couldn’t load profiles."}</p>
                    <button type="button" onClick={retryFeed} className="font-semibold underline">Retry</button>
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
