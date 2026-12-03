import { connection } from "next/server";
import { readDiscoveryFeed } from "./actions";
import DiscoveryClient from "./discoveryClient";

async function readInitialFeed() {
    await connection();
    return readDiscoveryFeed({ view: "forYou", filter: null }).catch(() => null);
}

export default function DiscoveryPage() {
    return <DiscoveryClient initialFeed={readInitialFeed()} />;
}
