"use server";

import { createAuthProvider, createDatabase } from "@/services/providers";
import type { Friend, FriendRequest, FriendStatus } from "@/services/types";

type Result = { error?: string };

async function currentUserId() {
    const user = await createAuthProvider().getCurrentUser();
    return user?.id ?? null;
}

// discovery "Add" sends a request (or accept theirs if they already asked you)
export async function sendFriendRequest(otherId: string): Promise<Result> {
    const me = await currentUserId();
    if (!me) return { error: "Please log in first." };
    if (me === otherId) return { error: "You can't add yourself." };
    try {
        await createDatabase().sendFriendRequest(me, otherId);
        return {};
    } catch (error) {
        console.error("sendFriendRequest error:", error);
        return { error: "Couldn't send the request. Please try again." };
    }
}

// accept a request someone sent you
export async function acceptFriendRequest(senderId: string): Promise<Result> {
    const me = await currentUserId();
    if (!me) return { error: "Please log in first." };
    try {
        await createDatabase().acceptFriendRequest(me, senderId);
        return {};
    } catch (error) {
        console.error("acceptFriendRequest error:", error);
        return { error: "Couldn't accept the request. Please try again." };
    }
}

// decline a request or cancel one you sent or unfriend
export async function removeFriend(otherId: string): Promise<Result> {
    const me = await currentUserId();
    if (!me) return { error: "Please log in first." };
    try {
        await createDatabase().removeFriendship(me, otherId);
        return {};
    } catch (error) {
        console.error("removeFriend error:", error);
        return { error: "Something went wrong. Please try again." };
    }
}

export async function getFriendStatus(otherId: string): Promise<FriendStatus> {
    const me = await currentUserId();
    if (!me) return "none";
    try {
        return await createDatabase().getFriendStatus(me, otherId);
    } catch (error) {
        console.error("getFriendStatus error:", error);
        return "none";
    }
}

export async function getIncomingRequests(): Promise<FriendRequest[]> {
    const me = await currentUserId();
    if (!me) return [];
    try {
        return await createDatabase().getIncomingRequests(me);
    } catch (error) {
        console.error("getIncomingRequests error:", error);
        return [];
    }
}

export async function getFriends(): Promise<Friend[]> {
    const me = await currentUserId();
    if (!me) return [];
    try {
        return await createDatabase().getFriends(me);
    } catch (error) {
        console.error("getFriends error:", error);
        return [];
    }
}