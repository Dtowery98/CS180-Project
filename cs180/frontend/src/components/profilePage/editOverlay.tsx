"use client";
import { Pencil } from "lucide-react";
import type { MouseEventHandler } from "react";

type EditOverlayProps = {
  label: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
};

export default function EditOverlay({ label, onClick }: EditOverlayProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="absolute right-3 top-3 z-10 grid size-11 cursor-pointer place-items-center rounded-full bg-control-dark text-foreground transition focus-visible:outline-2 focus-visible:-outline-offset-2 [@media(hover:hover)]:inset-0 [@media(hover:hover)]:size-auto [@media(hover:hover)]:rounded-none [@media(hover:hover)]:bg-black/60 [@media(hover:hover)]:opacity-0 hover:opacity-100 focus-visible:opacity-100"
    >
      <Pencil className="size-6 drop-shadow-lg sm:size-8" strokeWidth={1.5} aria-hidden="true" />
    </button>
  );
}
