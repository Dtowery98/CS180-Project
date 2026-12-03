import { connection } from "next/server";
import { createAuthProvider, createDatabase } from "@/services/providers";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
    await connection();
    const studentId = new URL(request.url).searchParams.get("studentId");
    if (!studentId) return Response.json({ error: "A student is required." }, { status: 400, headers });

    try {
        const viewer = await createAuthProvider().getCurrentUser();
        if (!viewer) return Response.json({ error: "Please log in first." }, { status: 401, headers });

        const sections = await createDatabase().getMySections(studentId);
        return Response.json({ viewerId: viewer.id, sections }, { headers });
    } catch (error) {
        console.error("Couldn't load the Discovery schedule:", error);
        return Response.json({ error: "Couldn't load the schedule." }, { status: 500, headers });
    }
}
