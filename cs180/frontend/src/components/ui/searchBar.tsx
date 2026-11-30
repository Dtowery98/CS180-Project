// src/components/ui/searchBar.tsx
"use client";

import { useState, type SubmitEvent } from "react";

type SearchBarProps = {
  placeholder?: string;
  onSearch?: (query: string) => void; // what happens when the user searches
  onQueryChange?: (query: string) => void;
  className?: string;
};

export default function SearchBar({
  placeholder = "Search",
  onSearch,
  onQueryChange,
  className = "",
}: SearchBarProps) {
  const [query, setQuery] = useState("");

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault(); // stop the page from reloading
    const trimmed = query.trim();
    if (!trimmed) return;
    onSearch?.(trimmed);
  };

  return (
    <form onSubmit={handleSubmit} className={`w-full ${className}`}>
      {/* Hidden label for screen readers */}
      <label htmlFor="search" className="sr-only">
        Search
      </label>

      <div className="relative">
        {/* Magnifying glass, inside the left edge of the input */}
        <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3">
          <svg
            className="h-4 w-4 text-white"
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <path
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth={2}
              d="m21 21-3.5-3.5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
            />
          </svg>
        </div>

        <input
          type="search"
          id="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onQueryChange?.(e.target.value);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="block w-full rounded-full border border-field-border bg-field p-3 ps-10 pe-4 text-sm text-white placeholder:text-white placeholder:opacity-100 shadow-xs outline-none focus:border-[var(--dropdown-border)] focus:ring-2 focus:ring-label/20"
        />
      </div>
    </form>
  );
}
