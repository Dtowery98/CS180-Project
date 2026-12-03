"use client";
type ProfileInfoProps = {
  name: string;
  editing: boolean;
  onChange: (patch: { name: string }) => void;
  compact?: boolean;
};

export default function ProfileInfo({ name, editing, onChange, compact = false }: ProfileInfoProps) {
  if (editing) {
    return (
      <label className="block">
        <span className={compact ? "sr-only" : "mb-1.5 block text-sm font-medium text-label"}>Display name</span>
        <input
          value={name}
          placeholder="Display name"
          maxLength={40}
          onChange={(e) => onChange({ name: e.target.value })}
          className={`w-full rounded-[12px] border border-field-border bg-field text-[#fafafa] outline-none focus:border-control-border ${compact ? "px-3 py-2 text-base font-semibold sm:text-lg" : "px-4 py-3 text-2xl"}`}
        />
      </label>
    );
  }

  return (
    <h1 className="truncate text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-tight text-[#fefefe]">{name}</h1>
  );
}
