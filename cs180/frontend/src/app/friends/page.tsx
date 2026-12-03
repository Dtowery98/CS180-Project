"use client";
// Direct link to your circle: the same FriendList modal the nav bar's inbox button opens.
// Closing it goes back (or to discovery if there's nowhere to go back to).
import { useRouter } from "next/navigation";
import FriendList from "@/components/friendList/friendList";

export default function FriendsPage() {
    const router = useRouter();

    return (
        <main className="min-h-dvh bg-background">
            <FriendList
                onClose={() => {
                    if (window.history.length > 1) router.back();
                    else router.push("/discovery");
                }}
            />
        </main>
    );
}
