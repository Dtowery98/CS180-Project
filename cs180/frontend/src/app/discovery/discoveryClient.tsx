"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BannerCalendar from "@/components/discovery/bannerCalendar";
import DiscoveryCircle from "@/components/discovery/discoveryCircle";
import NavBar from "@/components/navBar/navBar";
import type { Match } from "@/app/matches/actions";
import type { CircleView } from "@/components/discovery/discoveryCircle";
import { getStudentClubs } from "@/app/matches/actions";
import ClubsModal from "@/components/discovery/clubsModal";
import { sendFriendRequest, acceptFriendRequest, getFriendStatus } from "@/app/friends/actions";
import type { FriendStatus } from "@/services/types";
import DiscoverySearch, { type DiscoverySelection } from "@/components/discovery/discoverySearch";
import { getStudentIdsFor } from "./actions";
import { useInboxData, useViewerData } from "@/components/viewerData/viewerData";
import { useDiscoveryPanel } from "@/components/discovery/useDiscoveryPanel";
import { rankFriends } from "@/utils/rankFriends";

const MATCH_BATCH_SIZE = 24;
const NO_MATCHES: Match[] = [];

export default function DiscoveryClient({ initialMatches, forYouLimit }: { initialMatches: Match[]; forYouLimit?: number }) {
    const { viewer, loadInbox, invalidateInbox } = useViewerData();
    const { inbox, inboxError } = useInboxData();
    const viewerId = viewer?.id;
    const cachedFriends = viewerId && inbox?.viewerId === viewerId ? inbox.friends : undefined;
    const forYouMatches = useMemo(() => forYouLimit === undefined ? initialMatches : initialMatches.slice(0, forYouLimit), [initialMatches, forYouLimit]);
    const [preferredId, setPreferredId] = useState<string | null>(null);
    const [view, setView] = useState<CircleView>("forYou");
    const friendMatches = useMemo(() => cachedFriends ? rankFriends(cachedFriends, initialMatches) : null, [cachedFriends, initialMatches]);
    const matches = view === "friends" ? friendMatches ?? (viewer === null ? NO_MATCHES : null) : forYouMatches;
    const [visibleCount, setVisibleCount] = useState(MATCH_BATCH_SIZE);
    const [feedVersion, setFeedVersion] = useState(0);

    function resetVisibleMatches() {
        setClubsOpenFor(null);
        setVisibleCount(MATCH_BATCH_SIZE);
        setFeedVersion((version) => version + 1);
    }

    function changeView(next: CircleView) {
        setView(next);
        resetVisibleMatches();
    }

    const [filter, setFilter] = useState<DiscoverySelection | null>(null);
    const [filterIds, setFilterIds] = useState<Set<string> | null | undefined>(null);
    const filterRequest = useRef(0);
    const discoveryCardRef = useRef<HTMLDivElement>(null);

    async function changeFilter(next: DiscoverySelection | null) {
        const request = ++filterRequest.current;
        setFilter(next);
        setFilterIds(next?.kind === "person" ? new Set([next.id]) : next ? undefined : null);
        resetVisibleMatches();
        if (!next || next.kind === "person") return;

        const ids = new Set(await getStudentIdsFor(next));
        if (request === filterRequest.current) setFilterIds(ids);
    }

    const loading = matches === null || filterIds === undefined;
    const shown = useMemo(() => {
        if (matches === null || filterIds === undefined) return [];
        return filterIds ? matches.filter((match) => filterIds.has(match.id)) : matches;
    }, [matches, filterIds]);
    const visibleMatches = useMemo(() => shown.slice(0, visibleCount), [shown, visibleCount]);
    const preferredMatch = visibleMatches.find((match) => match.id === preferredId);
    if (!loading && preferredId !== null && !preferredMatch) setPreferredId(null);
    const selected = preferredMatch ?? visibleMatches[0] ?? null;
    const selectedId = selected?.id ?? null;
    const revealMore = useCallback(() => {
        setVisibleCount((count) => count + MATCH_BATCH_SIZE);
    }, []);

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
            <NavBar name={viewer?.name ?? ""} avatarUrl={viewer?.avatarUrl} discoveryCardRef={discoveryCardRef}
                center={<DiscoverySearch filter={filter} count={shown.length} matches={matches ?? NO_MATCHES} onChange={changeFilter} />}
            />

            <div className="mx-auto mt-3 grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3 lg:mt-[calc(17*var(--frame-unit))] lg:max-w-[calc(1220px+12*var(--frame-unit))] lg:grid-cols-[minmax(0,70fr)_minmax(0,52fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-[calc(12*var(--frame-unit))]">
                <BannerCalendar
                    cardRef={discoveryCardRef}
                    name={displayed?.person.full_name ?? null}
                    avatarUrl={displayed?.avatarUrl}
                    bannerUrl={displayed?.bannerUrl}
                    loading={loading}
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
                    loading={loading}
                    onFriendsLoadRetry={view === "friends" && !cachedFriends && inboxError ? () => loadInbox() : undefined}
                    onRevealMore={visibleCount < shown.length ? revealMore : undefined}
                />
            </div>

            <ClubsModal
                open={canInteract && clubsOpenFor !== null && clubsOpenFor === selectedId}
                onClose={() => setClubsOpenFor(null)}
                name={selected?.full_name ?? null}
                clubs={clubsLoading ? [] : clubs?.names ?? []}
                loading={clubsLoading}
            />
            <p role="status" className="sr-only">{failed ? `Couldn't load ${selected?.full_name}'s schedule.` : ""}</p>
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
