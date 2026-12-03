import { Suspense } from "react";
import { connection } from "next/server";
import { getFreeTimeMatches } from "@/app/matches/actions";
import DiscoveryClient from "./discoveryClient";

async function DiscoveryFeed() {
    await connection();
    const matches = await getFreeTimeMatches(true);
    return <DiscoveryClient initialMatches={matches} forYouLimit={process.env.USE_FAKE_BACKEND === "true" ? 10 : undefined} />;
}

export default function DiscoveryPage() {
    return (
        <Suspense fallback={null}>
            <DiscoveryFeed />
        </Suspense>
    );
}
