import { ACTIVE_TERM } from "@/utils/term";
import type { ClubOption, SectionResult } from "@/services/types";

const CATALOG_TTL_MS = 60 * 60 * 1000;

function catalogLoader<T>(kind: string, prepare: (rows: T[]) => T[] = (rows) => rows) {
    let cached: Promise<T[]> | undefined;
    let expires = 0;
    return function load(): Promise<T[]> {
        if (cached && Date.now() < expires) return cached;
        expires = Infinity;
        cached = fetch(`/api/catalog/${kind}${kind === "sections" ? "?term=" + ACTIVE_TERM : ""}`).then(async (response) => {
            if (!response.ok) throw new Error(`Couldn't load ${kind} catalog.`);
            const rows = prepare(await response.json());
            expires = Date.now() + CATALOG_TTL_MS;
            return rows;
        }).catch((error) => {
            cached = undefined;
            throw error;
        });
        return cached;
    };
}

type SearchableSection = SectionResult & { searchCode: string };

export const loadSectionCatalog = catalogLoader<SearchableSection>("sections", (rows) =>
    rows.map((row) => ({ ...row, searchCode: row.course_code.toLowerCase() })),
);
export const loadClubCatalog = catalogLoader<ClubOption>("clubs");

export function filterSectionCatalog(catalog: SearchableSection[], query: string): SectionResult[] {
    const code = query.trim().toLowerCase().replace(/^([a-z]+)\s*(\d)/, "$1 $2");
    const matches: SectionResult[] = [];
    for (const section of catalog) {
        if (section.searchCode.includes(code)) matches.push(section);
        if (matches.length === 100) break;
    }
    return matches;
}
