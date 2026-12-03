"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BannerCalendar from "@/components/discovery/bannerCalendar";
import DiscoveryCircle from "@/components/discovery/discoveryCircle";
import NavBar from "@/components/navBar/navBar";
import { getFreeTimeMatches, getFriendMatches, type Match } from "@/app/matches/actions";
import type { CircleView } from "@/components/discovery/discoveryCircle";
import { getStudentSchedule, getMyProfile, getStudentClubs } from "@/app/matches/actions";
import ClubsModal from "@/components/discovery/clubsModal";
import { sectionsToEvents } from "@/utils/schedule";
import type { Profile, SectionResult } from "@/services/types";
import { sendFriendRequest, acceptFriendRequest, getFriendStatus } from "@/app/friends/actions";
import type { FriendStatus } from "@/services/types";
import DiscoverySearch from "@/components/discovery/discoverySearch";
import { getStudentIdsFor } from "./actions";
import type { DiscoveryFilter } from "@/services/types";

const MATCH_BATCH_SIZE = 24;

export default function Discovery() {
    const [matches, setMatches] = useState<Match[] | null>(null);
    const [preferredId, setPreferredId] = useState<string | null>(null);
    const [view, setView] = useState<CircleView>("forYou");
    const [reloadKey, setReloadKey] = useState(0);
    const [visibleCount, setVisibleCount] = useState(MATCH_BATCH_SIZE);
    const [feedVersion, setFeedVersion] = useState(0);

    // Keep the full ranking for this tab in memory as the circle reveals each batch.
    useEffect(() => {
        let cancelled = false;
        const load = view === "friends" ? getFriendMatches : getFreeTimeMatches;
        load().then((results) => {
            if (cancelled) return;
            setMatches(results);
        });
        return () => {
            cancelled = true;
        };
    }, [view, reloadKey]);

    function resetVisibleMatches() {
        setVisibleCount(MATCH_BATCH_SIZE);
        setFeedVersion((version) => version + 1);
    }

    function changeView(next: CircleView) {
        setMatches(null);
        setView(next);
        resetVisibleMatches();
    }

    const [filter, setFilter] = useState<DiscoveryFilter | null>(null);
    const [filterIds, setFilterIds] = useState<Set<string> | null | undefined>(null);
    const filterRequest = useRef(0);

    async function changeFilter(next: DiscoveryFilter | null) {
        const request = ++filterRequest.current;
        setFilter(next);
        setFilterIds(next ? undefined : null);
        resetVisibleMatches();
        if (!next) return;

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

    const [schedule, setSchedule] = useState<{ studentId: string; sections: SectionResult[] } | null>(null);
    const [me, setMe] = useState<Profile | null>(null);

    // Load your own profile once (for the header chip)
    useEffect(() => {
        getMyProfile().then(setMe);
    }, []);

    // Whenever the selected person changes, load their schedule
    useEffect(() => {
        if (!selectedId) return;
        let cancelled = false;
        getStudentSchedule(selectedId).then((sections) => {
            if (!cancelled) setSchedule({ studentId: selectedId, sections });
        });
        return () => {
            cancelled = true;
        };
    }, [selectedId]);
    // The selected person's clubs, for the Clubs pop-up
    // (studentId = whose clubs these are; still loading while it isn't the selected person)
    const [clubs, setClubs] = useState<{ studentId: string; names: string[] } | null>(null);
    const [clubsOpen, setClubsOpen] = useState(false);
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

    const [friendStatus, setFriendStatus] = useState<FriendStatus>("none");

    // Whenever the selected person changes, load your status with them
    useEffect(() => {
        if (!selectedId) return;
        let cancelled = false;
        getFriendStatus(selectedId).then((status) => {
            if (!cancelled) setFriendStatus(status);
        });
        return () => {
            cancelled = true;
        };
    }, [selectedId]);




    // Add (send a request) or Accept (their request)
    async function handleAdd() {
        if (!selectedId) return;
        const result = friendStatus === "incoming"
            ? await acceptFriendRequest(selectedId)
            : await sendFriendRequest(selectedId);
        if (result.error) {
            alert(result.error);
            return;
        }
        setFriendStatus(await getFriendStatus(selectedId)); // refresh the button
        if (view === "friends") setReloadKey((key) => key + 1); // a new friend joins the list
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
            <NavBar name={me?.full_name ?? ""} avatarUrl={me?.avatar_url ?? null}
                center={<DiscoverySearch filter={filter} count={shown.length} onChange={changeFilter} />}
            />

            <div className="mx-auto mt-3 grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3 lg:mt-[calc(17*var(--frame-unit))] lg:max-w-[calc(1220px+12*var(--frame-unit))] lg:grid-cols-[minmax(0,70fr)_minmax(0,52fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-[calc(12*var(--frame-unit))]">
                <BannerCalendar
                    name={selected?.full_name ?? null}
                    avatarUrl={selected?.avatar_url ?? null}
                    bannerUrl={selected?.banner_url ?? null}
                    events={sectionsToEvents(schedule?.studentId === selectedId ? schedule.sections : [])}
                    friendStatus={friendStatus}
                    onAdd={handleAdd}
                    onClubsClick={() => setClubsOpen(true)}
                />
                <DiscoveryCircle
                    people={people}
                    selectedId={selectedId}
                    onSelect={setPreferredId}
                    view={view}
                    onViewChange={changeView}
                    feedVersion={feedVersion}
                    loading={loading}
                    onRevealMore={visibleCount < shown.length ? revealMore : undefined}
                />
            </div>

            <ClubsModal
                open={clubsOpen}
                onClose={() => setClubsOpen(false)}
                name={selected?.full_name ?? null}
                clubs={clubsLoading ? [] : clubs?.names ?? []}
                loading={clubsLoading}
            />
        </div>
    );
}
