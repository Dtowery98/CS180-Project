"use client";
import LogoutButton from "@/components/logoutButton";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FollowList from "@/components/friendList/friendList";
import type { FollowCardProps } from "@/components/friendList/FollowCard";
import ConnectionGrid from "@/components/connections/view/ConnectionGrid";
import { acceptFriendRequest, getFriends, getIncomingRequests, removeFriend } from "./actions";
import { getMyProfile } from "@/app/matches/actions";
import type { Friend, FriendRequest, Profile } from "@/services/types";
import { contactsToCards } from "@/utils/contactCards";

const BANNER = "/discovery/cover.png";
const avatarOr = (url: string | null, i: number) => url ?? `/Circular-visual-0${(i % 6) + 1}.svg`;

export default function FriendsPage() {
    const router = useRouter();
    const [tab, setTab] = useState<"friends" | "requests">("friends");
    const [friends, setFriends] = useState<Friend[]>([]);
    const [requests, setRequests] = useState<FriendRequest[]>([]);
    const [me, setMe] = useState<Profile | null>(null);
    const [openFriend, setOpenFriend] = useState<Friend | null>(null);   // whose contacts are showing

    // Load friends + incoming requests (also re-run after Accept/Decline)
    async function refresh() {
        const [friendList, requestList] = await Promise.all([getFriends(), getIncomingRequests()]);
        setFriends(friendList);
        setRequests(requestList);
    }

    useEffect(() => {
        refresh();
        getMyProfile().then(setMe);
    }, []);

    async function accept(senderId: string) {
        const result = await acceptFriendRequest(senderId);
        if (result.error) {
            alert(result.error);
            return;
        }
        await refresh();
    }

    async function decline(senderId: string) {
        const result = await removeFriend(senderId);
        if (result.error) {
            alert(result.error);
            return;
        }
        await refresh();
    }

    const friendCards: FollowCardProps[] = friends.map((friend, i) => ({
        id: friend.id,
        name: friend.full_name,
        avatar: avatarOr(friend.avatar_url, i),
        banner: friend.banner_url ?? BANNER,
        courses: [],
        onOpen: () => setOpenFriend(friend),
        actions: [{ label: "Contact info", onClick: () => setOpenFriend(friend) }],
    }));

    const requestCards: FollowCardProps[] = requests.map((request, i) => ({
        id: request.sender_id,
        name: request.full_name,
        avatar: avatarOr(request.avatar_url, i),
        banner: BANNER,
        courses: [],
        actions: [
            { label: "Accept", onClick: () => accept(request.sender_id) },
            { label: "Decline", variant: "secondary", onClick: () => decline(request.sender_id) },
        ],
    }));

    const contactCards = contactsToCards(openFriend?.contacts ?? null);

    return (
        <main className="min-h-dvh bg-background p-4 sm:p-6">
            <LogoutButton className="fixed left-6 top-6 z-40" />
            <FollowList
                title={me ? `@${me.full_name}'s circle` : "Your circle"}
                tabs={[
                    { id: "friends", label: `${friends.length} Friends` },
                    { id: "requests", label: `${requests.length} Requests` },
                ]}
                activeTab={tab}
                onTabChange={(id) => setTab(id as "friends" | "requests")}
                onClose={() => {
                if (window.history.length > 1) router.back();
                else router.push("/discovery");
            }}
                cards={tab === "friends" ? friendCards : requestCards}
            />

            {/* A friend's contact info, shown on top of the page */}
            {openFriend && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setOpenFriend(null)}>
                    <div
                        className="max-h-[90dvh] w-full max-w-[820px] overflow-y-auto rounded-[32px] bg-background p-6"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="text-2xl font-semibold text-[#fafafa]">{openFriend.full_name}</h2>
                            <button
                                type="button"
                                onClick={() => setOpenFriend(null)}
                                className="rounded-full border border-control-border bg-control-dark px-4 py-2 text-[#fafafa]"
                            >
                                Close
                            </button>
                        </div>
                        {contactCards.length > 0 ? (
                            <ConnectionGrid cards={contactCards} />
                        ) : (
                            <p className="text-[#a8adb5]">{openFriend.full_name} hasn&apos;t added any contact info yet.</p>
                        )}
                    </div>
                </div>
            )}
        </main>
    );
}