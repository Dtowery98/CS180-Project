"use client";

import { ActionSwapCascadeButton } from "@/components/ui/action-swap-cascade";

const CTA_ITEMS = [
  { id: "copy", label: "Copy link", ariaLabel: "Copy link" },
  { id: "copied", label: "Copied!", ariaLabel: "Copied" },
];

export default function ActionSwapCascadePreview() {
  return (
    <div className="flex w-full justify-center">
      <ActionSwapCascadeButton items={CTA_ITEMS} variant="primary" />
    </div>
  );
}
