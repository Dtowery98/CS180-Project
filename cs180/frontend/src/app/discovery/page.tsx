"use client";
import { useEffect, useState } from "react";
import BannerCalendar from "@/components/discovery/bannerCalendar";
import DiscoveryCircle from "@/components/discovery/discoveryCircle";
import Logo from "@/components/logo";
import SearchBar from "@/components/ui/searchBar";
import { getFreeTimeMatches, type Match } from "@/app/matches/actions";
import { getStudentSchedule, getMyProfile } from "@/app/matches/actions";
import { sectionsToEvents } from "@/utils/schedule";
import type { Profile, SectionResult } from "@/services/types";
import Link from "next/link";
import { sendFriendRequest, acceptFriendRequest, getFriendStatus } from "@/app/friends/actions";
import type { FriendStatus } from "@/services/types";
import LogoutButton from "@/components/logoutButton";
import { Inbox } from "lucide-react";   // add near the other imports
import FriendsModal from "@/components/friendList/friendsModal";


export default function Discovery() {
    const [inboxOpen, setInboxOpen] = useState(false);
    const [matches, setMatches] = useState<Match[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    // Load your matches once; select the best one
    useEffect(() => {
        getFreeTimeMatches().then((results) => {
            setMatches(results);
            setSelectedId(results[0]?.id ?? null);
        });
    }, []);

        const [schedule, setSchedule] = useState<SectionResult[]>([]);
    const [me, setMe] = useState<Profile | null>(null);

    // Load your own profile once (for the header chip)
    useEffect(() => {
        getMyProfile().then(setMe);
    }, []);

    // Whenever the selected person changes, load their schedule
    useEffect(() => {
        if (!selectedId) {
            setSchedule([]);
            return;
        }
        let cancelled = false;
        getStudentSchedule(selectedId).then((sections) => {
            if (!cancelled) setSchedule(sections);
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
    }







    const selected = matches.find((m) => m.id === selectedId) ?? null;

    // Shape the matches the way the circle wants them
    const people = matches.map((m) => ({
        id: m.id,
        name: m.full_name,
        avatarUrl: m.avatar_url,
        sharedCourses: m.sharedCourses,
        sharedFreeHours: m.sharedFreeHours,
    }));
    return (
        <div className="flex h-dvh w-full flex-col overflow-hidden bg-background px-4 py-3 sm:px-8 lg:px-[3.25vw] lg:pb-[calc(14*var(--frame-unit))] lg:pt-[calc(11*var(--frame-unit))] lg:[--frame-unit:min(0.069444vw,0.097656dvh)]">
            <header className="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 md:grid-cols-[minmax(max-content,1fr)_minmax(0,520px)_minmax(max-content,1fr)]">
                <Logo
                    className="w-20 lg:w-[clamp(80px,calc(140*var(--frame-unit)),112px)]"
                    captionClassName="text-[11px] font-normal text-label"
                />
                <SearchBar className="col-span-2 row-start-2 mx-auto max-w-md md:col-span-1 md:col-start-2 md:row-start-1 lg:max-w-[min(520px,calc(520*var(--frame-unit)))]" />
                
                                              <div className="col-start-2 row-start-1 flex items-center gap-3 justify-self-end md:col-start-3">
                    <button
                        type="button"
                        onClick={() => setInboxOpen(true)}
                        aria-label="Inbox: friends and requests"
                        title="Inbox: friends and requests"
                        className="grid size-11 cursor-pointer place-items-center rounded-full border border-white/10 bg-white/5 text-[#fafafa]"
                        >
                        <Inbox className="size-5" aria-hidden="true" />
                    </button>
                    <Link href="/profile" className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-3.5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.40)]">
                        <img src={me?.avatar_url ?? "/Circular-visual-01.svg"} alt="" className="size-9 shrink-0 rounded-full object-cover sm:size-11" />
                        <span className="whitespace-nowrap text-sm font-medium leading-none text-foreground sm:text-base">
                            {me?.full_name ?? ""}
                        </span>
                    </Link>
                    <LogoutButton />
                </div>
            </header>

            <div className="mx-auto mt-3 grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3 lg:mt-[calc(17*var(--frame-unit))] lg:max-w-[calc(1220px+12*var(--frame-unit))] lg:grid-cols-[minmax(0,70fr)_minmax(0,52fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-[calc(12*var(--frame-unit))]">
                                              <BannerCalendar
                    name={selected?.full_name ?? null}
                    avatarUrl={selected?.avatar_url ?? null}
                    bannerUrl={selected?.banner_url ?? null}
                    events={sectionsToEvents(schedule)}
                    friendStatus={friendStatus}
                    onAdd={handleAdd}
                />
                                <DiscoveryCircle people={people} selectedId={selectedId} onSelect={setSelectedId} />
            </div>
            {inboxOpen && <FriendsModal onClose={() => setInboxOpen(false)} />}
        </div>
    );
}
