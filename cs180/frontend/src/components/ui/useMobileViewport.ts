"use client";

import { useSyncExternalStore } from "react";

const mobileQuery = "(width < 48rem)";

function subscribeViewport(update: () => void) {
    if (!window.matchMedia) return () => {};
    const query = window.matchMedia(mobileQuery);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
}

export function useMobileViewport() {
    return useSyncExternalStore(subscribeViewport, () => window.matchMedia?.(mobileQuery).matches ?? false, () => false);
}
