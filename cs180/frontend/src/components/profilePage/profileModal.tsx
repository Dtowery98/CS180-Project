"use client";
// Pop-up for the profile page, styled like the friends page's contact pop-up.
// Closes on Close, Escape, or clicking the dark backdrop.
import { useEffect, type ReactNode } from "react";

type ProfileModalProps = {
  open: boolean;
  onClose: () => void;
  title?: string;          // leave out to show only your children (e.g. AddConnection has its own header)
  children: ReactNode;
  className?: string;      // width, e.g. "max-w-md" or "max-w-6xl"
  bare?: boolean;          // true = no panel background/padding around the children
};

export default function ProfileModal({ open, onClose, title, children, className = "max-w-[820px]", bare = false }: ProfileModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[92dvh] w-full overflow-y-auto ${bare ? "" : "rounded-[32px] bg-background p-6"} ${className}`}
      >
        {title && (
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-[#fafafa]">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-control-border bg-control-dark px-4 py-2 text-[#fafafa]"
            >
              Close
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}