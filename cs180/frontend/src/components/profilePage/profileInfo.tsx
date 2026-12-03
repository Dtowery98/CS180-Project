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
      <label className="block min-w-0">
        <span className={compact ? "sr-only" : "mb-1.5 block text-sm font-medium text-label"}>Display name</span>
        <input
          value={name}
          placeholder="Display name"
          maxLength={40}
          onChange={(e) => onChange({ name: e.target.value })}
          className={compact
            ? "field-sizing-content min-w-[6ch] max-w-full bg-transparent py-1 text-[clamp(14px,13.2cqh,36px)] font-semibold leading-tight text-white outline-none focus-visible:underline focus-visible:underline-offset-4"
            : "w-full rounded-[12px] border border-field-border bg-field px-4 py-3 text-2xl text-[#fafafa] outline-none focus:border-control-border"}
        />
      </label>
    );
  }

  return (
    <h1 className="truncate text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-tight text-[#fefefe]">{name}</h1>
  );
}
