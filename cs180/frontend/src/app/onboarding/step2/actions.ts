"use server";

import { createAuthProvider, createDatabase } from "@/services/providers";
import type { SectionResult } from "@/services/types";
import { linkedSections, sectionType } from "@/utils/schedule";

type ActionResult = {
    error?: string;
};

export async function searchSections(
    query: string
): Promise<SectionResult[]> {
    const db = createDatabase();

    return db.searchSections(query);
}

export async function addSection(
    termCode: string,
    crn: string
): Promise<ActionResult> {

    const auth = createAuthProvider();

    const user = await auth.getCurrentUser();

    if (!user) {
        return { error: "Please log in to add your sections" };
    }

    try {
        const db = createDatabase();

        await db.addSection(user.id, termCode, crn);

        return {};
    } catch (error) {
        console.error("addSection error:", error);

        return { error: "Couldn't add section" };
    }
}

export async function addSectionBundle(
    sections: Pick<SectionResult, "term_code" | "crn">[],
): Promise<ActionResult> {
    const user = await createAuthProvider().getCurrentUser();
    if (!user) return { error: "Please log in to add your sections" };
    try {
        await createDatabase().addSections(user.id, sections);
        return {};
    } catch (error) {
        console.error("addSectionBundle error:", error);
        return { error: "Couldn't add sections. Please try again." };
    }
}

export async function removeSection(
    termCode: string,
    crn: string
): Promise<{ error: string } | { removedCrns: string[] }> {

    const auth = createAuthProvider();

    const user = await auth.getCurrentUser();

    if (!user) {
        return { error: "Please log in to remove your sections" };
    }

    try {
        const db = createDatabase();

        const saved = await db.getMySections(user.id);
        const section = saved.find((item) => item.term_code === termCode && item.crn === crn);
        if (!section) return { removedCrns: [crn] };

        const removedCrns = [crn];
        if (sectionType(section) === "Lecture") {
            const otherLectures = saved.filter((item) =>
                item !== section && item.term_code === termCode &&
                item.course_code === section.course_code && sectionType(item) === "Lecture"
            );
            const sharedSections = new Set(otherLectures.flatMap((lecture) => linkedSections(lecture, saved)));
            const children = linkedSections(section, saved).filter((child) => !sharedSections.has(child));
            removedCrns.push(...children.map((child) => child.crn));
        }
        await db.removeSections(user.id, termCode, removedCrns);
        return { removedCrns };
    } catch (error) {
        console.error("removeSection error:", error);

        return { error: "Couldn't remove section" };
    }
}

export async function getMySections(): Promise<SectionResult[]> {
    const auth = createAuthProvider();

    const user = await auth.getCurrentUser();

    if (!user) {
        return [];
    }

    const db = createDatabase();

    return db.getMySections(user.id);
}
