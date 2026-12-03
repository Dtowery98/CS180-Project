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
        <Suspense fallback={null}>
            <DiscoveryFeed />
        </Suspense>
    );
}
