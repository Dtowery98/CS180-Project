import { addSectionBundle, removeSection } from "@/app/onboarding/step2/actions";
import { saveMyClubs } from "@/app/onboarding/step3/actions";
import { saveMyContacts } from "@/app/contacts/actions";
import type { SectionResult } from "@/services/types";

function isSection(value: unknown): value is Pick<SectionResult, "term_code" | "crn"> {
    return typeof value === "object" && value !== null
        && "term_code" in value && typeof value.term_code === "string"
        && "crn" in value && typeof value.crn === "string";
}

export async function POST(request: Request) {
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
        return new Response(null, { status: 415 });
    }
    const input = await request.json().catch(() => null);
    let result;

    if (input?.kind === "addSections" && Array.isArray(input.sections) && input.sections.every(isSection)) {
        result = await addSectionBundle(input.sections);
    } else if (input?.kind === "removeSection" && isSection(input.section)) {
        result = await removeSection(input.section.term_code, input.section.crn);
    } else if (input?.kind === "clubs" && Array.isArray(input.ids) && input.ids.every(Number.isSafeInteger)) {
        result = await saveMyClubs(input.ids);
    } else if (input?.kind === "connections" && input.values &&
        ["discord", "instagram", "phone", "snapchat"].every((key) => typeof input.values[key] === "string")) {
        result = await saveMyContacts(input.values);
    } else {
        return Response.json({ error: "Invalid onboarding data." }, { status: 400 });
    }

    return Response.json(result, { status: "error" in result && result.error ? 400 : 200 });
}
