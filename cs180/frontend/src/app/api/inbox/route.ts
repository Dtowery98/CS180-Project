import { connection } from "next/server";
import { createAuthProvider, createDatabase } from "@/services/providers";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
    await connection();
    try {
        const user = await createAuthProvider().getCurrentUser();
        if (!user) return Response.json({ error: "Please log in first." }, { status: 401, headers });

        const database = createDatabase();
        const [friends, requests] = await Promise.all([
            database.getFriends(user.id),
            database.getIncomingRequests(user.id),
        ]);
        return Response.json({ viewerId: user.id, friends, requests }, { headers });
    } catch (error) {
        console.error("Couldn't load the inbox:", error);
        return Response.json({ error: "Couldn't load your circle." }, { status: 500, headers });
    }
}
