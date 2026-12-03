import { connection } from "next/server";
import { readDiscoveryFeed } from "@/app/discovery/actions";
import type { DiscoverySelection } from "@/app/discovery/feedTypes";
import { createAuthProvider } from "@/services/providers";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
    await connection();
    const params = new URL(request.url).searchParams;
    const view = params.get("view");
    const cursor = params.get("cursor");
    const kind = params.get("kind");
    const value = params.get("value") ?? "";
    if ((view !== "forYou" && view !== "friends") || !cursor || cursor.length > 2048) {
        return Response.json({ error: "Invalid feed page." }, { status: 400, headers });
    }

    let filter: DiscoverySelection | null = null;
    if (kind === "class" && value.trim() && value.length <= 100) {
        filter = { kind, code: value };
    } else if (kind === "club" && /^\d+$/.test(value) && Number(value) <= 2_147_483_647) {
        filter = { kind, id: Number(value), name: "" };
    } else if (kind === "person" && /^[\w-]{1,64}$/.test(value)) {
        filter = { kind, id: value, name: "" };
    } else if (kind !== null || value) {
        return Response.json({ error: "Invalid feed filter." }, { status: 400, headers });
    }

    try {
        const viewer = await createAuthProvider().getCurrentUser();
        if (!viewer) return Response.json({ error: "Please log in first." }, { status: 401, headers });
        const page = await readDiscoveryFeed({ view, filter }, cursor);
        return Response.json({ viewerId: viewer.id, page }, { headers });
    } catch (error) {
        console.error("Couldn't load the Discovery feed page:", error);
        return Response.json({ error: "Couldn't load more profiles." }, { status: 500, headers });
    }
}
