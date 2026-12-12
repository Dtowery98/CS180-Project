"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readDiscoveryFeed } from "./actions";
import type { DiscoveryPage, DiscoveryQuery } from "./feedTypes";

const DEFAULT_QUERY: DiscoveryQuery = { view: "forYou", filter: null };
const EMPTY_PAGE: DiscoveryPage = { cards: [], nextCursor: null, count: null };

type NextPage = {
    viewerId: string;
    query: DiscoveryQuery;
    cursor: string;
    controller: AbortController;
    result: Promise<DiscoveryPage>;
};

// Warm a single upcoming page without competing with the selected profile.
function warmPortraits(page: DiscoveryPage, signal: AbortSignal) {
    const urls = [...new Set(page.cards.map(card => card.avatar_url).filter((url): url is string => !!url))];
    const active = new Set<HTMLImageElement>();
    function next() {
        if (signal.aborted) return;
        const url = urls.shift();
        if (!url) return;
        const image = new Image();
        active.add(image);
        image.fetchPriority = "low";
        image.onload = image.onerror = () => {
            active.delete(image);
            next();
        };
        image.src = url;
    }
    signal.addEventListener("abort", () => {
        // Visible portraits can reuse in-flight downloads when this page is revealed.
        for (const image of active) image.onload = image.onerror = null;
        active.clear();
    }, { once: true });
    for (let i = 0; i < 4; i++) next();
}

function fetchNextPage(viewerId: string, query: DiscoveryQuery, cursor: string): NextPage {
    const controller = new AbortController();
    const params = new URLSearchParams({ view: query.view, cursor });
    if (query.filter) {
        const filter = query.filter;
        params.set("kind", filter.kind);
        params.set("value", filter.kind === "class" ? filter.code : String(filter.id));
    }
    const result = fetch(`/api/discovery/feed?${params}`, { signal: controller.signal, cache: "no-store" })
        .then(async (response) => {
            if (!response.ok) throw new Error("Couldn't load more profiles.");
            const data: { viewerId: string; page: DiscoveryPage } = await response.json();
            if (data.viewerId !== viewerId) throw new Error("The account changed.");
            return data.page;
        });
    // A prefetch failure stays quiet until the user reaches the reveal point.
    void result.catch(() => undefined);
    return { viewerId, query, cursor, controller, result };
}

export function useDiscoveryFeed(viewerId: string | undefined) {
    const [query, setQuery] = useState(DEFAULT_QUERY);
    const [page, setPage] = useState(EMPTY_PAGE);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [failed, setFailed] = useState<"page" | "more" | null>(null);
    const request = useRef(0);
    const appending = useRef(false);
    const firstPage = useRef<DiscoveryPage | null>(null);
    const nextPage = useRef<NextPage | null>(null);

    const discardNextPage = useCallback(() => {
        nextPage.current?.controller.abort();
        nextPage.current = null;
    }, []);

    useEffect(() => discardNextPage, [discardNextPage, viewerId]);

    const prefetch = useCallback((next: DiscoveryQuery, cursor: string) => {
        if (!viewerId) return;
        const existing = nextPage.current;
        if (existing?.viewerId === viewerId && existing.query === next && existing.cursor === cursor) return existing;
        discardNextPage();
        const page = fetchNextPage(viewerId, next, cursor);
        nextPage.current = page;
        return page;
    }, [discardNextPage, viewerId]);

    const setInitialFeed = useCallback((result: DiscoveryPage | null) => {
        if (result && !firstPage.current) firstPage.current = result;
        if (request.current !== 0) return;
        if (result) setPage(result);
        else setFailed("page");
        setLoading(false);
    }, []);

    const load = useCallback(async (next: DiscoveryQuery, cursor: string | null = null) => {
        if (cursor && (!viewerId || appending.current)) return;
        const id = ++request.current;
        appending.current = Boolean(cursor);
        setFailed(null);
        if (cursor) {
            setLoadingMore(true);
        } else {
            discardNextPage();
            setLoadingMore(false);
            setQuery(next);
            setPage(EMPTY_PAGE);
            setLoading(true);
        }

        let source: NextPage | undefined;
        try {
            let result;
            if (cursor) {
                const inFlight = nextPage.current;
                source = prefetch(next, cursor);
                if (!source) return;
                try {
                    result = await source.result;
                } catch (error) {
                    if (source !== inFlight || id !== request.current || source.controller.signal.aborted) throw error;
                    discardNextPage();
                    source = prefetch(next, cursor);
                    if (!source) return;
                    result = await source.result;
                }
            } else {
                result = await readDiscoveryFeed(next, cursor);
            }
            const restart = Boolean(cursor && result.restart);
            if (restart && id === request.current && !source?.controller.signal.aborted) result = await readDiscoveryFeed(next);
            if (id !== request.current || source?.controller.signal.aborted) return;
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
            if (id === request.current && !source?.controller.signal.aborted) setFailed(cursor ? "more" : "page");
        } finally {
            if (id === request.current) {
                if (source && nextPage.current === source) discardNextPage();
                appending.current = false;
                setLoading(false);
                setLoadingMore(false);
            }
        }
    }, [discardNextPage, prefetch, viewerId]);

    function changeQuery(next: DiscoveryQuery) {
        if (next.view === "forYou" && !next.filter && firstPage.current) {
            request.current++;
            discardNextPage();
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

    const prefetchMore = useCallback(() => {
        if (!page.nextCursor || nextPage.current) return;
        const source = prefetch(query, page.nextCursor);
        if (!source) return;
        void source.result.then(result => {
            if (!result.restart && !appending.current && nextPage.current === source) {
                warmPortraits(result, source.controller.signal);
            }
        }).catch(() => undefined);
    }, [page.nextCursor, prefetch, query]);

    return {
        query, page, loading, loadingMore, failed, changeQuery, revealMore, prefetchMore, setInitialFeed,
        retry: failed === "more" ? revealMore : () => { void load(query); },
    };
}
