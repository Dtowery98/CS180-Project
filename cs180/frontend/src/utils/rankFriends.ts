import type { Match } from "@/app/matches/actions";
import type { Friend } from "@/services/types";

export function rankFriends(friends: Friend[], matches: Match[]): Match[] {
    const byId = new Map(matches.map((match) => [match.id, match]));
    return friends
        .map((friend) => byId.get(friend.id) ?? {
            id: friend.id,
            full_name: friend.full_name,
            avatar_url: friend.avatar_url,
            banner_url: friend.banner_url ?? null,
            sharedCourses: [],
            sharedFreeHours: 0,
            sharedFreeSlots: [],
        })
        .sort((a, b) => b.sharedFreeHours - a.sharedFreeHours);
}
