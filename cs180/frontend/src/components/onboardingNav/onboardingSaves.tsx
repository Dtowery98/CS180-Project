"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type SaveKind = "pictures" | "schedule" | "clubs" | "connections";
type Save = () => Promise<void>;
type PendingSave = { task: Save; pending: Promise<void> | null; error?: string };

const SavesContext = createContext<{
    start: (kind: SaveKind, task: Save) => boolean;
    waitFor: (kind: SaveKind) => Promise<void> | null;
    unfinished: boolean;
    hasScheduleSave: boolean;
    scheduleRetryVersion: number;
} | null>(null);

export function useOnboardingSaves() {
    return useContext(SavesContext);
}

export function OnboardingSavesProvider({ children }: { children: ReactNode }) {
    const jobs = useRef(new Map<SaveKind, PendingSave>());
    const [status, setStatus] = useState<[SaveKind, PendingSave][]>([]);
    const [scheduleRetryVersion, setScheduleRetryVersion] = useState(0);

    const start = useCallback((kind: SaveKind, task: Save) => {
        const previous = jobs.current.get(kind);
        if (previous?.pending) return false;

        const pending = Promise.resolve().then(task).then(() => {
            jobs.current.delete(kind);
            if (previous?.error && kind === "schedule") setScheduleRetryVersion((version) => version + 1);
        }, (error: unknown) => {
            jobs.current.set(kind, {
                task,
                pending: null,
                error: error instanceof Error ? error.message : `Couldn't save your ${kind}.`,
            });
        }).finally(() => setStatus([...jobs.current]));
        jobs.current.set(kind, { task, pending });
        setStatus([...jobs.current]);
        return true;
    }, []);

    const waitFor = useCallback((kind: SaveKind) => jobs.current.get(kind)?.pending ?? null, []);
    const unfinished = status.length > 0;
    useEffect(() => {
        if (!unfinished) return;
        function protectPendingSaves(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = true;
        }
        window.addEventListener("beforeunload", protectPendingSaves);
        return () => window.removeEventListener("beforeunload", protectPendingSaves);
    }, [unfinished]);

    return (
        <SavesContext.Provider value={{ start, waitFor, unfinished, hasScheduleSave: status.some(([kind]) => kind === "schedule"), scheduleRetryVersion }}>
            {children}
            {unfinished && (
                <aside className="pointer-events-none fixed right-4 bottom-4 z-50 grid max-w-[calc(100%-2rem)] gap-2 rounded-xl border border-field-border bg-control-dark px-4 py-3 text-sm text-foreground">
                    {status.some(([, job]) => job.pending) && <p role="status">Saving your changes…</p>}
                    {status.map(([kind, job]) => job.error && (
                        <div key={kind} className="flex items-center gap-3">
                            <p role="alert">{job.error}</p>
                            <button type="button" className="pointer-events-auto cursor-pointer font-semibold underline" onClick={() => start(kind, job.task)}>Retry</button>
                        </div>
                    ))}
                </aside>
            )}
        </SavesContext.Provider>
    );
}

export async function saveOnboardingData<T = unknown>(input: object): Promise<T> {
    const response = await fetch("/api/onboarding/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
    });
    if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "Couldn't save your changes. Please try again.");
    }
    return response.json();
}
