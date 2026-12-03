"use client";

import { useCallback, useRef, useState } from "react";
import { readDiscoveryFeed } from "./actions";
import type { DiscoveryPage, DiscoveryQuery } from "./feedTypes";

const DEFAULT_QUERY: DiscoveryQuery = { view: "forYou", filter: null };
const EMPTY_PAGE: DiscoveryPage = { cards: [], nextCursor: null, count: null };

export function useDiscoveryFeed() {
    const [query, setQuery] = useState(DEFAULT_QUERY);
    const [page, setPage] = useState(EMPTY_PAGE);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [failed, setFailed] = useState<"page" | "more" | null>(null);
    const request = useRef(0);
    const appending = useRef(false);
    const firstPage = useRef<DiscoveryPage | null>(null);

    const setInitialFeed = useCallback((result: DiscoveryPage | null) => {
        if (result && !firstPage.current) firstPage.current = result;
        if (request.current !== 0) return;
        if (result) setPage(result);
        else setFailed("page");
        setLoading(false);
    }, []);

    const load = useCallback(async (next: DiscoveryQuery, cursor: string | null = null) => {
        if (cursor && appending.current) return;
        const id = ++request.current;
        appending.current = Boolean(cursor);
        setFailed(null);
        if (cursor) {
            setLoadingMore(true);
        } else {
            setLoadingMore(false);
            setQuery(next);
            setPage(EMPTY_PAGE);
            setLoading(true);
        }

        try {
            let result = await readDiscoveryFeed(next, cursor);
            const restart = Boolean(cursor && result.restart);
            if (restart && id === request.current) result = await readDiscoveryFeed(next);
            if (id !== request.current) return;
            if (cursor && !restart) {
                setPage((current) => {
                    const seen = new Set(current.cards.map(({ id }) => id));
                    return { ...result, cards: [...current.cards, ...result.cards.filter(({ id }) => !seen.has(id))] };
                });
            } else {
                if (next.view === "forYou" && !next.filter) firstPage.current = result;
                setPage(result);
            }
        } catch {
            if (id === request.current) setFailed(cursor ? "more" : "page");
        } finally {
            if (id === request.current) {
                appending.current = false;
                setLoading(false);
                setLoadingMore(false);
            }
        }
    }, []);

    function changeQuery(next: DiscoveryQuery) {
        if (next.view === "forYou" && !next.filter && firstPage.current) {
            request.current++;
            appending.current = false;
            setQuery(next);
            setPage(firstPage.current);
            setFailed(null);
            setLoading(false);
            setLoadingMore(false);
        } else {
            void load(next);
        }
    }

    const revealMore = useCallback(() => {
        if (page.nextCursor) void load(query, page.nextCursor);
    }, [load, page.nextCursor, query]);

    return {
        query, page, loading, loadingMore, failed, changeQuery, revealMore, setInitialFeed,
        retry: failed === "more" ? revealMore : () => { void load(query); },
    };
}
