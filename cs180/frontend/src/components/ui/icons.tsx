// src/components/ui/icons.tsx
// Small inline SVG icons, so no icon package is needed.
type IconProps = { className?: string };

const svgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function PencilIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M16.86 3.49a2.1 2.1 0 1 1 2.97 2.97L7.5 18.79 3 20l1.21-4.5L16.86 3.49z" />
    </svg>
  );
}

export function InboxIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M3 13h5l1.5 3h5l1.5-3h5" />
      <path d="M5.5 5h13L21 13v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6L5.5 5z" />
    </svg>
  );
}

export function PlusIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function XIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}