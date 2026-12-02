"use client";
// The big pen that covers an editable thing in edit mode.
// onFileSelect -> opens a file picker (images). onClick -> plain button.
import { Pencil } from "lucide-react";

type EditOverlayProps = {
  label: string; // read by screen readers, e.g. "Change banner"
  onClick?: () => void;
  onFileSelect?: (file: File) => void;
  rounded?: string; // match the shape underneath, e.g. "rounded-full"
};

export default function EditOverlay({ label, onClick, onFileSelect, rounded = "" }: EditOverlayProps) {
  const cls = `absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-black/45 text-[#fafafa] transition hover:bg-black/60 ${rounded}`;
  const pen = <Pencil className="size-12 drop-shadow-lg" strokeWidth={1.5} aria-hidden="true" />;

  if (onFileSelect) {
    return (
      <label className={cls}>
        {pen}
        <span className="sr-only">{label}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileSelect(file);
            e.target.value = ""; // lets you pick the same file again
          }}
        />
      </label>
    );
  }

  return (
    <button type="button" onClick={onClick} aria-label={label} className={cls}>
      {pen}
    </button>
  );
}