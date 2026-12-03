import { Suspense } from "react";
import { connection } from "next/server";
import { getFreeTimeMatches } from "@/app/matches/actions";
import DiscoveryClient from "./discoveryClient";
import Logo from "@/components/logo";

async function DiscoveryFeed() {
    await connection();
    const matches = await getFreeTimeMatches(true);
    return <DiscoveryClient initialMatches={matches} forYouLimit={process.env.USE_FAKE_BACKEND === "true" ? 10 : undefined} />;
}

export default function DiscoveryPage() {
    return (
        <Suspense fallback={
            <main className="flex min-h-dvh flex-col gap-6 bg-background p-4 text-foreground sm:p-8">
                <Logo />
                <p role="status" className="m-auto text-sm text-label">Loading discovery…</p>
            </main>
        }>
            <DiscoveryFeed />
        </Suspense>
    );
}
