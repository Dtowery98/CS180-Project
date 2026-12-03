"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { preload } from "react-dom";
import type { Friend, FriendRequest } from "@/services/types";

export type Viewer = { id: string; name: string; email?: string; avatarUrl?: string | null; bannerUrl?: string | null };
export type InboxData = { viewerId: string; friends: Friend[]; requests: FriendRequest[] };
type ImageField = "avatarUrl" | "bannerUrl";

const INBOX_FRESH_MS = 30_000;

function useViewerState() {
    const [viewer, setViewer] = useState<Viewer | null>();
    const viewerRef = useRef<Viewer | null | undefined>(undefined);
    const blockedViewerId = useRef<string | undefined>(undefined);
    const pendingImages = useRef<{ viewerId: string; images: Partial<Pick<Viewer, ImageField>> } | null>(null);
    const [inbox, setInbox] = useState<InboxData | null>(null);
    const [inboxError, setInboxError] = useState<string | null>(null);
    const request = useRef<AbortController | null>(null);
    const loadedAt = useRef<number | null>(null);
    const attemptedInbox = useRef(false);

    const invalidateInbox = useCallback(() => {
        request.current?.abort();
        request.current = null;
        loadedAt.current = null;
    }, []);

    const seedViewer = useCallback((next: Viewer | null) => {
        if (next && next.id === blockedViewerId.current) return;
        if (next?.id === viewerRef.current?.id && viewerRef.current !== undefined) return;

        invalidateInbox();
        attemptedInbox.current = false;
        setInbox(null);
        setInboxError(null);
        const pending = pendingImages.current;
        pendingImages.current = null;
        const updated = next && pending?.viewerId === next.id ? { ...next, ...pending.images } : next;
        viewerRef.current = updated;
        setViewer(updated);
    }, [invalidateInbox]);

    const clearViewer = useCallback(() => {
        blockedViewerId.current = viewerRef.current?.id;
        seedViewer(null);
    }, [seedViewer]);

    const beginSignIn = useCallback(() => {
        seedViewer(null);
        blockedViewerId.current = undefined;
    }, [seedViewer]);

    const updateImage = useCallback((viewerId: string, field: ImageField, url: string) => {
        const current = viewerRef.current;
        if (current === null || (current && current.id !== viewerId)) return;
        preload(url, { as: "image" });
        if (!current) {
            if (pendingImages.current?.viewerId !== viewerId) pendingImages.current = { viewerId, images: {} };
            pendingImages.current.images[field] = url;
            return;
        }
        const next = { ...current, [field]: url };
        viewerRef.current = next;
        setViewer(next);
    }, []);

    const loadInbox = useCallback((prefetch = false) => {
        const viewerId = viewerRef.current?.id;
        if (!viewerId || request.current || (prefetch && attemptedInbox.current)) return;
        if (loadedAt.current !== null && Date.now() - loadedAt.current < INBOX_FRESH_MS) return;

        attemptedInbox.current = true;
        const pending = new AbortController();
        request.current = pending;
        setInboxError(null);
        void (async () => {
            try {
                const response = await fetch("/api/inbox", { cache: "no-store", signal: pending.signal });
                if (!response.ok) throw new Error("Couldn't load your circle.");
                const data: InboxData = await response.json();
                if (request.current !== pending) return;
                if (data.viewerId !== viewerId) throw new Error("Couldn't load your circle.");
                loadedAt.current = Date.now();
                setInbox(data);
            } catch {
                if (request.current === pending) setInboxError("Couldn't load your circle.");
            } finally {
                if (request.current === pending) request.current = null;
            }
        })();
    }, []);

    const profile = useMemo(() => ({ viewer, seedViewer, clearViewer, beginSignIn, updateImage, loadInbox, invalidateInbox }),
        [viewer, seedViewer, clearViewer, beginSignIn, updateImage, loadInbox, invalidateInbox]);
    return { profile, inbox, inboxError };
}

const ViewerDataContext = createContext<ReturnType<typeof useViewerState>["profile"] | null>(null);
const InboxContext = createContext<{ inbox: InboxData | null; inboxError: string | null }>({ inbox: null, inboxError: null });

export function ViewerDataProvider({ children }: { children: ReactNode }) {
    const { profile, inbox, inboxError } = useViewerState();
    const inboxState = useMemo(() => ({ inbox, inboxError }), [inbox, inboxError]);
    return (
        <ViewerDataContext.Provider value={profile}>
            <InboxContext.Provider value={inboxState}>{children}</InboxContext.Provider>
        </ViewerDataContext.Provider>
    );
}

export function useViewerData() {
    const value = useContext(ViewerDataContext);
    if (!value) throw new Error("ViewerDataProvider is missing.");
    return value;
}

export function useInboxData() {
    return useContext(InboxContext);
}

export function ViewerSeed({ viewer }: { viewer: Viewer | null }) {
    const { seedViewer } = useViewerData();
    if (viewer?.avatarUrl) preload(viewer.avatarUrl, { as: "image" });
    useEffect(() => seedViewer(viewer), [seedViewer, viewer]);
    return null;
}
