"use client";
// Discovery's search bar filters by person, class, or club.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import SearchBar from "@/components/ui/searchBar";
import { searchSections } from "@/app/onboarding/step2/actions";
import { getClubOptions } from "@/app/onboarding/step3/actions";
import type { ClubOption } from "@/services/types";
import { searchDiscoveryPeople } from "@/app/discovery/actions";
import type { DiscoverySelection, DiscoveryView } from "@/app/discovery/feedTypes";

export type { DiscoverySelection } from "@/app/discovery/feedTypes";

type DiscoverySearchProps = {
    compact?: boolean;
    filter: DiscoverySelection | null;                   // what's picked (null = nothing)
    count: number | null;
    view: DiscoveryView;
    onChange: (filter: DiscoverySelection | null) => void; // picked something / cleared it
};

export default function DiscoverySearch({ filter, count, view, onChange, compact }: DiscoverySearchProps) {
    const [query, setQuery] = useState("");
    const [clubs, setClubs] = useState<ClubOption[]>([]);
    const [classResult, setClassResult] = useState<{ query: string; codes: string[] } | null>(null);
    const [personResult, setPersonResult] = useState<{ name: string; view: DiscoveryView; people: { id: string; full_name: string }[]; failed?: boolean } | null>(null);
    const term = query.trim();
    const searchingPeople = term.startsWith("@");
    const name = searchingPeople ? term.slice(1).trim().toLowerCase() : "";
    const personSearch = personResult?.name === name && personResult.view === view ? personResult : null;
    const people = personSearch?.people ?? [];

    useEffect(() => {
        if (!name) return;
        let active = true;
        const timer = window.setTimeout(() => {
            searchDiscoveryPeople(view, name).then((people) => {
                if (active) setPersonResult({ name, view, people });
            }, () => {
                if (active) setPersonResult({ name, view, people: [], failed: true });
            });
        }, 200);
        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [name, view]);

    // All clubs, once (the list is small, so we search it in the browser like onboarding step 3)
    useEffect(() => {
        getClubOptions().then(setClubs);
    }, []);

    // Classes: same search as onboarding step 2, run 200ms after typing stops
    useEffect(() => {
        if (!term || searchingPeople) return;
        let current = true;
        const timeout = window.setTimeout(async () => {
            const sections = await searchSections(term).catch(() => []);
            // Many sections per course, we only want each course once
            const codes = [...new Set(sections.map((section) => section.course_code))].slice(0, 6);
            if (current) setClassResult({ query: term, codes });
        }, 200);
        return () => {
            current = false;
            window.clearTimeout(timeout);
        };
    }, [term, searchingPeople]);

    const classesLoading = classResult?.query !== term;
    const classCodes = classesLoading ? [] : classResult.codes;
    const clubMatches = term && !searchingPeople
        ? clubs.filter((club) => club.name.toLowerCase().includes(term.toLowerCase())).slice(0, 6)
        : [];

    function pick(next: DiscoverySelection) {
        setQuery("");
        onChange(next);
    }

    // Something picked: show it as a chip with a clear button
    if (filter) {
        return (
            <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 rounded-full border border-field-border bg-field py-1.5 pl-4 pr-1.5 text-sm text-white">
                <span className="truncate">
                    {filter.kind === "class" ? "Class" : filter.kind === "club" ? "Club" : "Person"}:{" "}
                    <strong>{filter.kind === "class" ? filter.code : filter.name}</strong>
                    {count !== null && <>{" · "}{count} {count === 1 ? "person" : "people"}</>}
                </span>
                <button
                    type="button"
                    onClick={() => onChange(null)}
                    aria-label="Clear search"
                    className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-white/10"
                >
                    <X className="size-4" aria-hidden="true" />
                </button>
            </div>
        );
    }

    // Nothing picked: the search bar, with a dropdown of results while typing
    function pickPerson(person: (typeof people)[number]) {
        pick({ kind: "person", id: person.id, name: person.full_name });
    }

    function pickFirst() {
        if (searchingPeople) {
            if (people[0]) pickPerson(people[0]);
        } else if (classCodes[0]) {
            pick({ kind: "class", code: classCodes[0] });
        } else if (clubMatches[0]) {
            pick({ kind: "club", id: clubMatches[0].id, name: clubMatches[0].name });
        }
    }

    return (
        <div className="relative mx-auto w-full max-w-md">
            {/* Enter picks the first result */}
            <SearchBar placeholder={compact ? "Search" : "Search class, club, or @name"} onQueryChange={setQuery} onSearch={pickFirst} />

            {term && (
                <div className="absolute inset-x-0 top-full z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-field-border bg-field p-2 text-sm text-white shadow-[0_12px_32px_#000a]">
                    {people.map((person) => (
                        <button key={person.id} type="button" onClick={() => pickPerson(person)}
                            className="block w-full cursor-pointer truncate rounded-xl px-3 py-2 text-left hover:bg-white/10">
                            {person.full_name}
                        </button>
                    ))}

                    {classCodes.length > 0 && <p className="px-3 py-1 text-xs uppercase tracking-wide text-label">Classes</p>}
                    {classCodes.map((code) => (
                        <button key={code} type="button" onClick={() => pick({ kind: "class", code })}
                            className="block w-full cursor-pointer rounded-xl px-3 py-2 text-left hover:bg-white/10">
                            {code}
                        </button>
                    ))}

                    {clubMatches.length > 0 && <p className="px-3 py-1 text-xs uppercase tracking-wide text-label">Clubs</p>}
                    {clubMatches.map((club) => (
                        <button key={club.id} type="button" onClick={() => pick({ kind: "club", id: club.id, name: club.name })}
                            className="block w-full cursor-pointer truncate rounded-xl px-3 py-2 text-left hover:bg-white/10">
                            {club.name}
                        </button>
                    ))}

                    {searchingPeople && people.length === 0 && (
                        <p className="px-3 py-2 text-label">{!name ? "Type a name to search"
                            : !personSearch ? "Searching…" : personSearch.failed ? "Couldn't search for people" : "No people found"}</p>
                    )}
                    {!searchingPeople && classCodes.length === 0 && clubMatches.length === 0 && (
                        <p className="px-3 py-2 text-label">{classesLoading ? "Searching…" : "No classes or clubs found"}</p>
                    )}
                </div>
            )}
        </div>
    );
}
