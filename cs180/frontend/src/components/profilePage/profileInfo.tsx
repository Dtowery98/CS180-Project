"use client";
type ProfileInfoProps = {
  name: string;
  editing: boolean;
  onChange: (patch: { name: string }) => void;
};

export default function ProfileInfo({ name, editing, onChange }: ProfileInfoProps) {
  if (editing) {
    return (
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-label">Display name</span>
        <input
          value={name}
          maxLength={40}
          onChange={(e) => onChange({ name: e.target.value })}
          className="w-full rounded-[12px] border border-field-border bg-field px-4 py-3 text-2xl text-[#fafafa] outline-none focus:border-control-border"
        />
      </label>
    );
  }

  return (
    <h1 className="truncate text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-tight text-[#fefefe]">{name}</h1>
  );
}
