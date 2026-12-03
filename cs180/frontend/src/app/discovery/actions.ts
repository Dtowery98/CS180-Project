"use server";

import { createAuthProvider, createDatabase } from "@/services/providers";
import type { DiscoveryFilter } from "@/services/types";

// Ids of the students who take this class / are in this club
export async function getStudentIdsFor(filter: DiscoveryFilter): Promise<string[]> {
    const user = await createAuthProvider().getCurrentUser();
    if (!user) return [];
    try {
        const db = createDatabase();
        return filter.kind === "class"
            ? await db.getStudentIdsInCourse(filter.code)
            : await db.getStudentIdsInClub(filter.id);
    } catch (error) {
        console.error("getStudentIdsFor error:", error);
        return [];
    }
}
