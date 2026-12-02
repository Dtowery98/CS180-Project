"use client";
// Name and bio. Turns into text boxes (same style as the app's other fields) in edit mode.

type ProfileInfoProps = {
  name: string;
  bio: string;
  editing: boolean;
  onChange: (patch: { name?: string; bio?: string }) => void;
};

const BIO_MAX = 160;
const labelCls = "mb-1.5 block text-sm font-medium text-label";
const inputCls =
  "w-full rounded-[12px] border border-field-border bg-field px-4 py-3 text-[#fafafa] outline-none placeholder:text-[#9ca3af] focus:border-control-border";

export default function ProfileInfo({ name, bio, editing, onChange }: ProfileInfoProps) {
  if (editing) {
    return (
      <div className="space-y-4">
        <label className="block">
          <span className={labelCls}>Display name</span>
          <input value={name} maxLength={40} onChange={(e) => onChange({ name: e.target.value })} className={`${inputCls} text-2xl`} />
        </label>
        <label className="block">
          <span className={labelCls}>Bio</span>
          <textarea
            value={bio}
            rows={3}
            maxLength={BIO_MAX}
            onChange={(e) => onChange({ bio: e.target.value })}
            placeholder="Say something about yourself"
            className={`${inputCls} resize-none`}
          />
          <span className="mt-1 block text-right text-xs text-label">
            {bio.length}/{BIO_MAX}
          </span>
        </label>
      </div>
    );
  }

  return (
    <div>
      <h1 className="truncate text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-tight text-[#fefefe]">{name}</h1>
      <p className="mt-3 whitespace-pre-line text-lg text-[#B0B2B8]">{bio || "No bio yet."}</p>
    </div>
  );
}