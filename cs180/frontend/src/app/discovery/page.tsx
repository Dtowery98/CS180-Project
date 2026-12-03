import { Suspense } from "react";
import { connection } from "next/server";
import { getFreeTimeMatches } from "@/app/matches/actions";
import DiscoveryClient from "./discoveryClient";

async function DiscoveryFeed() {
    await connection();
    return <DiscoveryClient initialMatches={await getFreeTimeMatches()} />;
}

export default function DiscoveryPage() {
    return (
        <Suspense fallback={(
            <main className="grid min-h-dvh place-items-center bg-background">
                <p role="status" className="text-label">Loading matches…</p>
            </main>
        )}>
            <DiscoveryFeed />
        </Suspense>
    );
}
