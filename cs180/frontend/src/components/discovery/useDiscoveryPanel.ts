"use client";

import { useEffect, useMemo, useState } from "react";
import type { SectionResult } from "@/services/types";
import { sectionsToEvents } from "@/utils/schedule";

const SCHEDULE_TIMEOUT = 9_000;
const SCHEDULE_TTL = 60_000;
const CACHE_LIMIT = 20;
const HOVER_DELAY = 150;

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

    function get(studentId: string) {
        const saved = cached.get(studentId);
        return saved && saved.expires > Date.now() ? saved.events : undefined;
    }

    function load(studentId: string, prefetch = false): Promise<Schedule> {
        const saved = get(studentId);
        if (saved) return Promise.resolve(saved);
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
        get,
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

export function useDiscoveryPanel(viewerId: string | undefined, selectedId: string | null) {
    const cache = useMemo(() => createScheduleCache(viewerId), [viewerId]);
    const [, scheduleLoaded] = useState(0);
    const [failure, setFailure] = useState<{ cache: typeof cache; studentId: string } | null>(null);
    const events = selectedId ? cache.get(selectedId) : undefined;
    const failed = Boolean(!events && selectedId && failure?.cache === cache && failure.studentId === selectedId);

    const [previousId, setPreviousId] = useState(selectedId);
    if (previousId !== selectedId) {
        setPreviousId(selectedId);
        setFailure(null);
    }
    useEffect(() => () => cache.clear(), [cache]);

    useEffect(() => {
        cache.cancelHover();
        if (!viewerId || !selectedId || events || failed) return;

        let active = true;
        void cache.load(selectedId).then(() => {
            if (active) scheduleLoaded((revision) => revision + 1);
        }, () => {
            if (active) setFailure({ cache, studentId: selectedId });
        });

        return () => { active = false; };
    }, [viewerId, cache, selectedId, events, failed]);

    return {
        events,
        pending: Boolean(viewerId && selectedId && !events && !failed),
        failed,
        retry: () => setFailure(null),
        hover: cache.hover,
        cancelHover: cache.cancelHover,
    };
}
