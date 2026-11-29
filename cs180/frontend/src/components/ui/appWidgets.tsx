"use client";
// src/components/ui/connections.tsx
// Links to external social accounts, shown as small round widgets.
//
//  - PLATFORMS: the sites you support. Add one = add one entry here.
//  - <ConnectionWidgets>: the row of widgets. Pass onRemove/onAdd only in edit mode.
//  - <AddConnectionForm>: the form inside the "Add connection" pop-up.
//
// We store only the platform + username, and build the link from it.
// That way nobody can save a random/unsafe URL, and links always look the same.
import { FormEvent, useState } from "react";
import { PlusIcon, XIcon } from "./icons";


type Platform = {
  name: string;
  short: string;                    
  icon?: string;              
  color: string;                 
  placeholder: string;
  url: ((handle: string) => string) | null; // null = no public profile link (copy instead)
};

export const PLATFORMS = {
  instagram: { name: "Instagram", short: "IG", icon: "/icons/instagram.png", color: "bg-pink-500", placeholder: "username", url: (h) => `https://instagram.com/${h}` },
  discord:   { name: "Discord",   short: "DC", icon: "/icons/discord.png", color: "bg-indigo-500", placeholder: "username", url: null },
  linkedin:  { name: "LinkedIn",  short: "in", icon: "/icons/linkedin.png", color: "bg-sky-600", placeholder: "the part after linkedin.com/in/", url: (h) => `https://www.linkedin.com/in/${h}` },
  github:    { name: "GitHub",    short: "GH", icon: "/icons/github.png", color: "bg-neutral-600", placeholder: "username", url: (h) => `https://github.com/${h}` },
  x:         { name: "X",         short: "X", icon: "/icons/x.png", color: "bg-neutral-800", placeholder: "username", url: (h) => `https://x.com/${h}` },
  tiktok:    { name: "TikTok",    short: "TT", icon: "/icons/tiktok.png", color: "bg-rose-500", placeholder: "username", url: (h) => `https://www.tiktok.com/@${h}` },
  snapchat:  { name: "Snapchat",  short: "SC", icon: "/icons/snapchat.png", color: "bg-yellow-300 text-black", placeholder: "username", url: (h) => `https://www.snapchat.com/add/${h}` },
} satisfies Record<string, Platform>;

export type PlatformId = keyof typeof PLATFORMS;

export type Connection = {
  platform: PlatformId;
  handle: string; 
};

const PLATFORM_IDS = Object.keys(PLATFORMS) as PlatformId[];

function cleanHandle(input: string): string {
  let h = input.trim();
  if (/^https?:\/\//i.test(h)) {
    try {
      const parts = new URL(h).pathname.split("/").filter(Boolean);
      h = parts[parts.length - 1] ?? "";
    } catch {
      return "";
    }
  }
  return h.replace(/^@/, "");
}

// Keeps only real platforms with a handle (useful when loading saved data).
export function sanitizeConnections(value: unknown): Connection[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (c): c is Connection =>
      c && typeof c.handle === "string" && c.handle !== "" && PLATFORM_IDS.includes(c.platform)
  );
}

// ---- The widgets -------------------------------------------------------

type ConnectionWidgetsProps = {
  connections: Connection[];
  onRemove?: (platform: PlatformId) => void; // edit mode: shows an x on each
  onAdd?: () => void;                         // edit mode: shows a + widget
};

export function ConnectionWidgets({ connections, onRemove, onAdd }: ConnectionWidgetsProps) {
  const [copied, setCopied] = useState<PlatformId | null>(null);

  // Hide the whole row when there's nothing to show and we're not editing.
  if (connections.length === 0 && !onAdd) return null;

  const widget = "flex h-10 w-10 items-center justify-center rounded-full text-xs font-semibold text-white transition hover:scale-105";

  return (
    <ul className="flex flex-wrap items-center gap-2">
      {connections.map(({ platform, handle }) => {
        const p: Platform = PLATFORMS[platform];
        const label = `${p.name}: @${handle}`;
        const content = p.icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.icon} alt="" className="h-5 w-5 object-contain" />
        ) : (
          p.short
        );
        const href = p.url ? p.url(encodeURIComponent(handle)) : null;

        return (
          <li key={platform} className="relative">
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer" title={label} aria-label={label} className={`${widget} ${p.color}`}>
                {content}
              </a>
            ) : (
              // No profile link (e.g. Discord): clicking copies the username.
              <button
                type="button"
                title={copied === platform ? "Copied!" : `${label} (click to copy)`}
                aria-label={`Copy ${label}`}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(handle);
                    setCopied(platform);
                    setTimeout(() => setCopied(null), 1500);
                  } catch {
                    /* clipboard blocked; nothing to do */
                  }
                }}
                className={`${widget} ${p.color}`}
              >
                {copied === platform ? "✓" : content}
              </button>
            )}

            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(platform)}
                aria-label={`Remove ${p.name}`}
                className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-neutral-200 text-black hover:bg-white"
              >
                <XIcon className="h-3 w-3" />
              </button>
            )}
          </li>
        );
      })}

      {onAdd && (
        <li>
          <button
            type="button"
            onClick={onAdd}
            aria-label="Add a connection"
            title="Add a connection"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-neutral-500 text-neutral-300 hover:border-lime-300 hover:text-lime-300"
          >
            <PlusIcon className="h-5 w-5" />
          </button>
        </li>
      )}
    </ul>
  );
}

// ---- Add form (goes inside a Modal) ------------------------------------

type AddConnectionFormProps = {
  existing: Connection[];
  onAdd: (connection: Connection) => void;
  onCancel: () => void;
};

export function AddConnectionForm({ existing, onAdd, onCancel }: AddConnectionFormProps) {
  // Start on the first platform that isn't added yet.
  const firstFree = PLATFORM_IDS.find((id) => !existing.some((c) => c.platform === id)) ?? PLATFORM_IDS[0];
  const [platform, setPlatform] = useState<PlatformId>(firstFree);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");

  const replacing = existing.some((c) => c.platform === platform);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const handle = cleanHandle(input);
    if (!handle) return setError("Enter your username.");
    if (!/^[\w.\-]{1,60}$/.test(handle)) return setError("Usernames can only have letters, numbers, . _ and -");
    onAdd({ platform, handle });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <span className="mb-2 block text-xs uppercase tracking-wider text-neutral-400">Platform</span>
        <div className="flex flex-wrap gap-2">
          {PLATFORM_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setPlatform(id);
                setError("");
              }}
              aria-pressed={platform === id}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                platform === id ? "border-lime-300 bg-lime-300 text-black" : "border-neutral-700 text-neutral-300 hover:bg-neutral-800"
              }`}
            >
              {PLATFORMS[id].name}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="mb-2 block text-xs uppercase tracking-wider text-neutral-400">{PLATFORMS[platform].name} username</span>
        <input
          autoFocus
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError("");
          }}
          placeholder={PLATFORMS[platform].placeholder}
          className="w-full rounded-lg bg-neutral-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-lime-300"
        />
        {replacing && <span className="mt-1 block text-xs text-neutral-500">This replaces your current {PLATFORMS[platform].name}.</span>}
      </label>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-sm text-neutral-300 hover:bg-neutral-800">
          Cancel
        </button>
        <button type="submit" className="rounded-full bg-lime-300 px-4 py-2 text-sm font-semibold text-black hover:bg-lime-200">
          Add
        </button>
      </div>
    </form>
  );
}