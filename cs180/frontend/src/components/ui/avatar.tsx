// src/components/ui/avatar.tsx
const SIZES = {
  small: 32,
  medium: 100,   // larger cards
  large: 146,
} as const;

type AvatarSize = keyof typeof SIZES;

type AvatarProps = {
  src?: string | null;          // the photo; empty shows a placeholder
  size?: AvatarSize | number;   // a preset name, or a custom diameter in px
  alt?: string;
  className?: string;
};

//The OR sign is there so the left side is user input and the right is default img we change this later
export default function Avatar({ src, size = "large", alt = "Profile photo", className = "" }: AvatarProps) {
  const px = typeof size === "number" ? size : SIZES[size];

  return (
    <div
      className={`shrink-0 overflow-hidden rounded-full border border-[#D4D4D4]/30 bg-[#111] ${className}`}
      style={{ width: px, height: px }}
    >
      <img src={src || "/denji.png"} alt={alt} className="h-full w-full object-cover" /> 
    </div>
  );
}