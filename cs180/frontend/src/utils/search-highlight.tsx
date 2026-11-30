import type { ReactNode } from "react";

export function normalizeSearch(query: string) {
  return query.trim().toLowerCase();
}

export function matchesSearch(text: string, query: string) {
  return text.toLowerCase().includes(query);
}

export function highlightMatch(text: string, query: string, selected = false) {
  if (!query) return text;

  const parts: ReactNode[] = [];
  const lowercaseText = text.toLowerCase();
  let start = 0;
  let match = lowercaseText.indexOf(query);

  while (match !== -1) {
    parts.push(text.slice(start, match));
    parts.push(
      <mark key={match} className={`${selected ? "bg-[#3399FF]" : "bg-[#73BBFF]"} text-black`}>
        {text.slice(match, match + query.length)}
      </mark>,
    );
    start = match + query.length;
    match = lowercaseText.indexOf(query, start);
  }

  parts.push(text.slice(start));
  return <span>{parts}</span>;
}
