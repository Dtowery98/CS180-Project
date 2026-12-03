"use client";

import { useEffect, useMemo, useState } from "react";
import type { DiscoveryCard } from "@/app/discovery/feedTypes";
import type { SectionResult } from "@/services/types";
import { sectionsToEvents } from "@/utils/schedule";

const SCHEDULE_TIMEOUT = 9_000;
const SCHEDULE_TTL = 60_000;
const CACHE_LIMIT = 20;
const HOVER_DELAY = 150;
const IMAGE_BUDGET = 650;

export const DISCOVERY_BANNER = "/discovery/cover.png";
export const DISCOVERY_AVATAR = "/Circular-visual-03.svg";
export const DISCOVERY_FADE_SECONDS = 0.18;

type Schedule = ReturnType<typeof sectionsToEvents>;
type PendingSchedule = { controller: AbortController; promise: Promise<Schedule> };

function createScheduleCache(viewerId: string | undefined) {
    const cached = new Map<string, { events: Schedule; expires: number }>();
    const pending = new Map<string, PendingSchedule>();
    let hoverTimer: ReturnType<typeof setTimeout> | undefined;
    let backgroundId: string | undefined;

    function cancelHover() {
        clearTimeout(hoverTimer);
    }

    function load(studentId: string, prefetch = false): Promise<Schedule> {
        const saved = cached.get(studentId);
        if (saved && saved.expires > Date.now()) return Promise.resolve(saved.events);
        cached.delete(studentId);

        const existing = pending.get(studentId);
        if (existing) {
            if (!prefetch && backgroundId === studentId) backgroundId = undefined;
            return existing.promise;
        }

        const controller = new AbortController();
        if (prefetch) backgroundId = studentId;
        const timeout = setTimeout(() => controller.abort(), SCHEDULE_TIMEOUT);
        const aborted = new Promise<never>((_, reject) => {
            controller.signal.addEventListener("abort", () => reject(new Error("Schedule request cancelled.")), { once: true });
        });
        const query = new URLSearchParams({ studentId });
        const read = Promise.resolve().then(() => fetch(`/api/discovery/schedule?${query}`, { signal: controller.signal, cache: "no-store" }))
            .then(async (response) => {
                if (!response.ok) throw new Error("Couldn't load the schedule.");
                const data: { viewerId: string; sections: SectionResult[] } = await response.json();
                if (data.viewerId !== viewerId) throw new Error("The account changed.");
                return sectionsToEvents(data.sections);
            });
        const promise = Promise.race([read, aborted]).then((events) => {
            cached.set(studentId, { events, expires: Date.now() + SCHEDULE_TTL });
            if (cached.size > CACHE_LIMIT) cached.delete(cached.keys().next().value!);
            return events;
        }).finally(() => {
            clearTimeout(timeout);
            if (pending.get(studentId)?.controller !== controller) return;
            pending.delete(studentId);
            if (backgroundId === studentId) backgroundId = undefined;
        });
        pending.set(studentId, { controller, promise });
        return promise;
    }

    return {
        load,
        cancelHover,
        hover(studentId: string) {
            cancelHover();
            if (!viewerId) return;
            hoverTimer = setTimeout(() => {
                if (backgroundId || pending.has(studentId)) return;
                void load(studentId, true).catch(() => undefined);
            }, HOVER_DELAY);
        },
        clear() {
            cancelHover();
            for (const request of pending.values()) request.controller.abort();
            pending.clear();
            cached.clear();
            backgroundId = undefined;
        },
    };
}

function prepareImage(url: string | null, fallback: string) {
    let readyUrl = fallback;
    if (!url || url === fallback) return { url: () => readyUrl, ready: Promise.resolve() };

    const image = new Image();
    image.src = url;
    const ready = Promise.resolve().then(() => image.decode()).then(() => { readyUrl = url; }, () => undefined);
    return { url: () => readyUrl, ready };
}

type Snapshot = {
    cache: ReturnType<typeof createScheduleCache>;
    update: symbol;
    person: DiscoveryCard;
    events: Schedule;
    avatarUrl: string;
    bannerUrl: string;
};

export function useDiscoveryPanel(viewerId: string | undefined, selected: DiscoveryCard | null, loading: boolean) {
    const cache = useMemo(() => createScheduleCache(viewerId), [viewerId]);
    const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
    const [failure, setFailure] = useState<{ cache: typeof cache; studentId: string; attempt: number } | null>(null);
    const [attempt, setAttempt] = useState(0);
    const displayed = snapshot?.cache === cache && (loading || selected) ? snapshot : null;
    const selectedId = selected?.id;
    const displayedId = displayed?.person.id;
    const failed = Boolean(selectedId && failure?.cache === cache && failure.studentId === selectedId && failure.attempt === attempt);

    // Clear stale errors when selection changes, including when returning to the displayed person.
    const [previousId, setPreviousId] = useState(selectedId);
    if (previousId !== selectedId) {
        setPreviousId(selectedId);
        setFailure(null);
    }
    if (!loading && !selected && snapshot) setSnapshot(null);

    useEffect(() => () => cache.clear(), [cache]);

    useEffect(() => {
        cache.cancelHover();
        if (!viewerId || !selected || selected.id === displayedId || failed) return;

        let active = true;
        const update = Symbol();
        const avatar = prepareImage(selected.avatar_url, DISCOVERY_AVATAR);
        const banner = prepareImage(selected.banner_url, DISCOVERY_BANNER);
        let timer: ReturnType<typeof setTimeout>;
        const budget = new Promise<void>((resolve) => { timer = setTimeout(resolve, IMAGE_BUDGET); });
        const ready = Promise.race([Promise.all([avatar.ready, banner.ready]), budget]);
        const events = cache.load(selected.id);

        void Promise.all([events, ready]).then(([schedule]) => {
            if (!active) return;
            const avatarUrl = avatar.url();
            const bannerUrl = banner.url();
            setSnapshot({ cache, update, person: selected, events: schedule, avatarUrl, bannerUrl });

            function showLateImage(field: "avatarUrl" | "bannerUrl", image: ReturnType<typeof prepareImage>, initial: string) {
                void image.ready.then(() => {
                    const url = image.url();
                    if (url === initial) return;
                    setSnapshot((current) => current?.update === update ? { ...current, [field]: url } : current);
                });
            }
            showLateImage("avatarUrl", avatar, avatarUrl);
            showLateImage("bannerUrl", banner, bannerUrl);
        }, () => {
            if (active) setFailure({ cache, studentId: selected.id, attempt });
        }).finally(() => clearTimeout(timer));

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [viewerId, cache, selected, displayedId, failed, attempt]);

    return {
        displayed,
        pending: Boolean(selectedId && selectedId !== displayedId && !failed),
        failed,
        retry: () => setAttempt((value) => value + 1),
        hover: cache.hover,
        cancelHover: cache.cancelHover,
    };
}
