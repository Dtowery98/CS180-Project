import type { Match } from "@/app/matches/actions";
import type { DiscoveryFilter } from "@/services/types";

export type DiscoveryCard = Omit<Match, "sharedFreeSlots">;
export type DiscoverySelection = DiscoveryFilter | { kind: "person"; id: string; name: string };
export type DiscoveryView = "forYou" | "friends";
export type DiscoveryQuery = {
    view: DiscoveryView;
    filter: DiscoverySelection | null;
};
export type DiscoveryPage = {
    cards: DiscoveryCard[];
    nextCursor: string | null;
    count: number | null;
    restart?: boolean;
};
