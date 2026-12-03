import { createDatabase } from "@/services/providers";

export async function GET(_request: Request, { params }: RouteContext<"/api/catalog/[kind]">) {
    const { kind } = await params;
    const db = createDatabase();
    try {
        const data = kind === "sections" ? await db.getSectionCatalog()
            : kind === "clubs" ? await db.getClubOptions()
            : null;
        if (!data) return new Response(null, { status: 404 });
        return Response.json(data, { headers: { "Cache-Control": "private, max-age=3600" } });
    } catch (error) {
        console.error("Couldn't load catalog:", error);
        return new Response(null, { status: 503 });
    }
}
