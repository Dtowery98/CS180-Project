"use server";

import { createAuthProvider, createDatabase } from "@/services/providers";
import type { DiscoveryFilter } from "@/services/types";
import { after } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getFreeTimeMatches, getFriendMatches } from "@/app/matches/actions";
import { fakeDiscoveryDemo } from "@/services/database/fakeDiscoveryDemo";
import type { DiscoveryCard, DiscoveryPage, DiscoveryQuery, DiscoveryView } from "./feedTypes";

// Ids of the students who take this class / are in this club
export async function getStudentIdsFor(filter: DiscoveryFilter): Promise<string[]> {
    const user = await createAuthProvider().getCurrentUser();
    if (!user) return [];
    try {
        const db = createDatabase();
        return filter.kind === "class"
            ? await db.getStudentIdsInCourse(filter.code)
            : await db.getStudentIdsInClub(filter.id);
    } catch (error) {
        console.error("getStudentIdsFor error:", error);
        return [];
    }
}

const PAGE_SIZE = 24;

function compactFeedEnabled() {
    return process.env.USE_FAKE_BACKEND !== "true" &&
        ["compact", "prepared"].includes(process.env.DISCOVERY_FEED_MODE ?? "");
}

async function readLegacyCards(query: DiscoveryQuery): Promise<DiscoveryCard[]> {
    const { view, filter } = query;
    if (fakeDiscoveryDemo && view === "forYou") {
        const viewer = await createAuthProvider().getCurrentUser();
        if (!viewer) return [];
        if (!filter) return fakeDiscoveryDemo.cards;
        if (filter.kind === "person") {
            const card = fakeDiscoveryDemo.byId.get(filter.id)?.card;
            return card ? [card] : [];
        }
        return fakeDiscoveryDemo.students
            .filter((student) => filter.kind === "class"
                ? student.courseCode === filter.code
                : student.clubIds.includes(filter.id))
            .map(({ card }) => card);
    }
    const [matches, ids] = await Promise.all([
        view === "friends" ? getFriendMatches() : getFreeTimeMatches(),
        !filter ? null : filter.kind === "person" ? [filter.id] : getStudentIdsFor(filter),
    ]);
    const allowed = ids && new Set(ids);
    return matches.filter(({ id }) => !allowed || allowed.has(id))
        .map(({ id, full_name, avatar_url, banner_url, sharedCourses, sharedFreeHours }) =>
            ({ id, full_name, avatar_url, banner_url, sharedCourses, sharedFreeHours }));
}

export async function readDiscoveryFeed(query: DiscoveryQuery, cursor: string | null = null): Promise<DiscoveryPage> {
    if (!compactFeedEnabled()) {
        const cards = await readLegacyCards(query);
        const offset = cursor && /^\d+$/.test(cursor) ? Number(cursor) : 0;
        return {
            cards: cards.slice(offset, offset + PAGE_SIZE),
            nextCursor: offset + PAGE_SIZE < cards.length ? String(offset + PAGE_SIZE) : null,
            count: query.filter ? cards.length : null,
        };
    }

    const supabase = await createClient();
    const { data: { session } } = await supabase.auth.getSession();
    // The RPC validates auth.uid() and applies row policies. This handles a missing session before the RPC.
    if (!session) return { cards: [], nextCursor: null, count: query.filter ? 0 : null };
    const prepared = process.env.DISCOVERY_FEED_MODE === "prepared" && query.view === "forYou" && !query.filter;
    const filter = query.filter;
    const started = performance.now();
    const { data, error } = await supabase.rpc("read_discovery_feed", {
        feed_view: query.view,
        filter_kind: filter?.kind ?? null,
        filter_value: !filter ? null : filter.kind === "class" ? filter.code : String(filter.id),
        page_cursor: cursor,
        use_prepared: prepared,
    });
    if (error) {
        console.error("Discovery feed query failed:", error);
        throw new Error("Couldn't load Discovery.");
    }
    if (prepared && !cursor) {
        after(async () => {
            const { error: queueError } = await supabase.rpc("touch_discovery_feed");
            if (queueError) console.error("Couldn't queue a Discovery refresh:", queueError);
        });
    }
    const { source, snapshotAgeSeconds, ...page } = data as DiscoveryPage & {
        source?: "compact" | "prepared";
        snapshotAgeSeconds?: number;
    };
    if (!cursor && !filter && query.view === "forYou") {
        const sample = Number(process.env.DISCOVERY_FEED_LOG_SAMPLE ?? 0.05);
        if (Math.random() < sample) {
            console.info("discovery.first_page", {
                source, snapshotAgeSeconds, queryMs: Math.round(performance.now() - started),
                bytes: Buffer.byteLength(JSON.stringify(page)), cards: page.cards.length,
            });
        }
    }
    return page;
}

export async function searchDiscoveryPeople(
    view: DiscoveryView, name: string,
): Promise<Pick<DiscoveryCard, "id" | "full_name">[]> {
    const query = name.trim().slice(0, 100);
    if (!query) return [];
    if (!compactFeedEnabled()) {
        const cards = await readLegacyCards({ view, filter: null });
        return cards.filter((card) => card.full_name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);
    }
    const supabase = await createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return [];
    const { data, error } = await supabase.rpc("search_discovery_people", { feed_view: view, name_query: query });
    if (error) throw new Error("Couldn't search for people.");
    return data;
}
