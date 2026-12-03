"use client";

import { useState } from "react";
import SearchBar from "@/components/ui/searchBar";
import type { ClubOption } from "@/services/types";
import ClubPages from "./clubPages";

type ClubPickerProps = {
  options: ClubOption[];
  selectedIds: number[];
  onToggle: (id: number) => void;
};

export default function ClubPicker({ options, selectedIds, onToggle }: ClubPickerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const query = searchQuery.trim().toLowerCase();
  const matches = options.filter((club) => club.name.toLowerCase().includes(query));
  const selectedClubs = options.filter((club) => selectedIds.includes(club.id)).map((club) => club.name);

  return (
    <>
      <SearchBar onQueryChange={setSearchQuery} className="w-full max-w-[520px] shrink-0" />
      <ClubPages
        key={query}
        clubs={matches.map((club) => club.name)}
        searchQuery={searchQuery}
        selectedClubs={selectedClubs}
        onToggleClub={(name) => {
          const club = matches.find((item) => item.name === name);
          if (club) onToggle(club.id);
        }}
      />
    </>
  );
}
