"use client";
// src/app/profile/page.tsx
//
// The whole profile page in one file. Sections (search for the ==== lines):
//   1. Data + saving      – profile shape, load/save, image shrinking
//   2. The page           – state + edit logic + layout
//   3. Small helpers      – follower stat, pen overlay
// Icons, the pop-up (Modal) and the club chips are in src/components/ui/.
//
// How editing works:
//  - `saved` is the real profile. `draft` is a copy you edit.
//  - draft === null  -> normal view
//  - draft !== null  -> edit mode; everything shows the draft
//  - Cancel throws the draft away. Save changes writes it and makes it the new `saved`.
//  - Classes are only displayed; they're loaded from the database.

import { useEffect, useMemo, useState } from "react";
import NavBar from "@/components/onboardingNav/regularNav";
import Avatar from "@/components/ui/avatar";
import Calendar from "@/components/ui/calendar";
import Modal from "@/components/ui/modal";
import ClubChips from "@/components/ui/clubChips";
import { PencilIcon, PlusIcon } from "@/components/ui/icons";
import { AddConnectionForm, ConnectionWidgets, sanitizeConnections, type Connection } from "@/components/ui/appWidgets";
import ClubCircle from "@/components/onboardingNav/clubCircle"; // ← fix this path to where your ClubCircle lives
import { sectionsToEvents } from "@/utils/schedule";
import { getMySections } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";

// ==== 1. Data + saving =================================================

type Profile = {
  username: string;       // shown as @username in the navbar
  displayName: string;
  bio: string;
  avatar: string | null;  // image URL / data URL; null = placeholder
  banner: string | null;
  clubs: string[];        // club names
  connections: Connection[]; // social links (platform + username)
  following: number;
  followers: number;
};

const DEFAULT_PROFILE: Profile = {
  username: "you",
  displayName: "Your name",
  bio: "",
  avatar: null,
  banner: null,
  clubs: [],
  connections: [],
  following: 0,
  followers: 0,
};

const BIO_MAX = 160;
const STORAGE_KEY = "rspace-profile";

// Saves in the browser for now. Swap the insides for fetch calls to your backend later.
function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const clubs = Array.isArray(parsed.clubs) ? parsed.clubs.filter((c: unknown) => typeof c === "string") : [];
    return { ...DEFAULT_PROFILE, ...parsed, clubs, connections: sanitizeConnections(parsed.connections) };
  } catch {
    return null;
  }
}

async function saveProfile(profile: Profile): Promise<void> {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    throw new Error("Couldn't save. Your images may be too large; try smaller ones.");
  }
}

// Shrinks a picked image to a data URL so big phone photos fit in storage.
function resizeImage(file: File, maxSize: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that image. Try a JPG or PNG."));
    };
    img.src = url;
  });
}

// ==== 2. The page ======================================================

export default function ProfilePage() {
  // --- profile + edit state ---
  const [saved, setSaved] = useState<Profile>(DEFAULT_PROFILE);
  const [draft, setDraft] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- classes (display only) ---
  const [sections, setSections] = useState<SectionResult[]>([]);
  const events = useMemo(() => sectionsToEvents(sections), [sections]);

  // --- pop-ups ---
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [clubPickerOpen, setClubPickerOpen] = useState(false);
  const [clubQuery, setClubQuery] = useState("");
  const [connectionOpen, setConnectionOpen] = useState(false);

  // TODO: fill this from wherever your onboarding club step gets its club list.
  const [allClubs] = useState<string[]>([]);

  // Load after the first render (localStorage only exists in the browser).
  useEffect(() => {
    const stored = loadProfile();
    if (stored) setSaved(stored);
    getMySections().then(setSections);
  }, []);

  const editing = draft !== null;
  const profile = draft ?? saved; // what's on screen

  // --- edit actions ---
  const update = (patch: Partial<Profile>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  function startEditing() {
    setError(null);
    setDraft(structuredClone(saved));
  }

  function cancelEditing() {
    setError(null);
    setDraft(null);
  }

  async function handleImage(field: "avatar" | "banner", file: File) {
    try {
      const url = await resizeImage(file, field === "avatar" ? 400 : 1600);
      if (field === "avatar") update({ avatar: url });
      else update({ banner: url });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't use that image.");
    }
  }

  function toggleClub(club: string) {
    const clubs = profile.clubs;
    update({ clubs: clubs.includes(club) ? clubs.filter((c) => c !== club) : [...clubs, club] });
  }

  async function handleSave() {
    if (!draft) return;
    if (!draft.displayName.trim()) {
      setError("Display name can't be empty.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const clean = { ...draft, displayName: draft.displayName.trim(), bio: draft.bio.trim() };
      await saveProfile(clean);
      setSaved(clean);
      setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your profile.");
    } finally {
      setSaving(false);
    }
  }

  // Clubs matching the picker's search (ClubCircle has 6 spots).
  const clubMatches = allClubs.filter((c) => c.toLowerCase().includes(clubQuery.trim().toLowerCase()));

  const inputCls =
    "w-full rounded-lg border border-neutral-600 bg-transparent px-3 py-2 text-white outline-none focus:border-lime-300";
  const labelCls = "mb-1 block text-[11px] uppercase tracking-wider text-neutral-400";

  return (
    <main className="min-h-screen bg-[#050505] p-3 text-white">
      {/* ---------- NAVBAR ---------- */}
      <NavBar
        user={{ username: saved.username, avatar: saved.avatar }}
        edit={editing ? { onCancel: cancelEditing, onSave: handleSave, saving } : undefined}
      />

      {/* px-6 matches the navbar, so the content lines up with the logo and avatar */}
      <div className="mx-auto w-full max-w-[1800px] space-y-8 px-6 pb-10">
        {error && (
          <p role="alert" className="rounded-lg bg-red-500/10 px-4 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        {/* ---------- BANNER + PROFILE PHOTO ---------- */}
        <section className="relative h-56 w-full overflow-hidden rounded-3xl bg-gradient-to-br from-neutral-800 to-neutral-950 sm:h-72">
          {profile.banner && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.banner} alt="" className="absolute inset-0 h-full w-full object-cover" />
          )}

          {/* Left-side blur + darkening so the photo stands out.
              The mask fades the blur out in steps, so there's no visible edge. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[70%] backdrop-blur-[1px] [mask-image:linear-gradient(to_right,black_0%,black_30%,rgb(0_0_0/0.6)_55%,rgb(0_0_0/0.2)_80%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_right,black_0%,black_30%,rgb(0_0_0/0.6)_55%,rgb(0_0_0/0.2)_80%,transparent_100%)]"
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/50 via-black/15 to-transparent" />
          {editing && <EditOverlay label="Change banner" onFileSelect={(f) => handleImage("banner", f)} />}

          {/* z-20 so the photo's pen sits above the banner's pen */}
          <div className="absolute left-6 top-1/2 z-20 -translate-y-1/2 rounded-full ring-4 ring-[#050505] sm:left-10">
            <Avatar src={profile.avatar} size={176} />
            {editing && (
              <EditOverlay label="Change profile photo" onFileSelect={(f) => handleImage("avatar", f)} rounded="rounded-full" />
            )}
          </div>

          {!editing && (
            <button
              type="button"
              onClick={startEditing}
              className="absolute bottom-4 right-4 z-20 flex items-center gap-2 rounded-full border border-neutral-500 bg-black/60 px-4 py-2 text-sm backdrop-blur hover:bg-black/80"
            >
              <PencilIcon /> Edit profile
            </button>
          )}
        </section>

        <div className="grid gap-10 lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[460px_minmax(0,1fr)]">
          <div className="space-y-8">
            {/* ---------- NAME + BIO ---------- */}
            {editing ? (
              <div className="space-y-4">
                <label className="block">
                  <span className={labelCls}>Display name</span>
                  <input
                    value={profile.displayName}
                    maxLength={40}
                    onChange={(e) => update({ displayName: e.target.value })}
                    className={`${inputCls} text-2xl`}
                  />
                </label>
                <label className="block">
                  <span className={labelCls}>Bio</span>
                  <textarea
                    value={profile.bio}
                    rows={3}
                    maxLength={BIO_MAX}
                    onChange={(e) => update({ bio: e.target.value })}
                    placeholder="Say something about yourself"
                    className={`${inputCls} resize-none`}
                  />
                  <span className="mt-1 block text-right text-xs text-neutral-500">
                    {profile.bio.length}/{BIO_MAX}
                  </span>
                </label>
              </div>
            ) : (
              <div>
                <div className="flex items-end gap-6">
                  <h1 className="min-w-0 truncate text-4xl font-light">{profile.displayName}</h1>
                  <Stat value={profile.following} label="Following" />
                  <Stat value={profile.followers} label="Followers" />
                </div>
                <p className="mt-4 whitespace-pre-line text-lg font-light text-neutral-200">
                  {profile.bio || <span className="text-neutral-500">No bio yet.</span>}
                </p>
              </div>
            )}

            {/* ---------- CONNECTIONS (social links) ---------- */}
            {/* Hidden when empty and not editing; + and x only show in edit mode */}
            <ConnectionWidgets
              connections={profile.connections}
              onRemove={editing ? (platform) => update({ connections: profile.connections.filter((c) => c.platform !== platform) }) : undefined}
              onAdd={editing ? () => setConnectionOpen(true) : undefined}
            />

            {/* ---------- CLUBS ---------- */}
            <section>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="text-2xl">Clubs</h2>
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setClubQuery("");
                      setClubPickerOpen(true);
                    }}
                    aria-label="Add clubs"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-lime-300 text-black hover:bg-lime-200"
                  >
                    <PlusIcon className="h-5 w-5" />
                  </button>
                )}
              </div>

              <ClubChips
                clubs={profile.clubs}
                onRemove={editing ? toggleClub : undefined}
                emptyText={editing ? "Press + to add your clubs." : "No clubs yet."}
              />
            </section>
          </div>

          {/* ---------- CALENDAR ---------- */}
          {/* calendar.tsx is unchanged. "[&_button]:pointer-events-none" turns off its
              click-a-slot form from out here; scrolling still works. */}
          <section className="relative">
            <div className="h-[560px] overflow-hidden rounded-3xl bg-[#0d0d0d] [&_button]:pointer-events-none">
              <Calendar fillHeight extraEvents={events} />
            </div>
            {editing && <EditOverlay label="Edit your schedule" onClick={() => setCalendarOpen(true)} rounded="rounded-3xl" />}
          </section>
        </div>
      </div>

      {/* ---------- POP-UP: club picker (small) ---------- */}
      <Modal open={clubPickerOpen} onClose={() => setClubPickerOpen(false)} title="Pick your clubs" className="max-w-md">
        <input
          autoFocus
          value={clubQuery}
          onChange={(e) => setClubQuery(e.target.value)}
          placeholder="Search clubs"
          className="w-full rounded-full border border-neutral-700 bg-[#111] px-4 py-2.5 text-sm outline-none focus:border-lime-300"
        />
        {/* ClubCircle fills its parent, so give it a sized flex column */}
        <div className="mt-4 flex h-[380px] flex-col gap-2">
          <ClubCircle
            clubs={clubMatches.slice(0, 6)}
            totalMatches={clubMatches.length}
            searchQuery={clubQuery}
            selectedClubs={profile.clubs}
            onToggleClub={toggleClub}
          />
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-neutral-400">{profile.clubs.length} selected</span>
          <button
            type="button"
            onClick={() => setClubPickerOpen(false)}
            className="rounded-full bg-lime-300 px-5 py-2 text-sm font-semibold text-black hover:bg-lime-200"
          >
            Done
          </button>
        </div>
      </Modal>

      {/* ---------- POP-UP: add a connection (small) ---------- */}
      <Modal open={connectionOpen} onClose={() => setConnectionOpen(false)} title="Add a connection" className="max-w-md">
        <AddConnectionForm
          existing={profile.connections}
          onCancel={() => setConnectionOpen(false)}
          onAdd={(c) => {
            // one per platform: replace if it already exists
            update({ connections: [...profile.connections.filter((x) => x.platform !== c.platform), c] });
            setConnectionOpen(false);
          }}
        />
      </Modal>

      {/* ---------- POP-UP: bigger calendar (display only) ---------- */}
      <Modal open={calendarOpen} onClose={() => setCalendarOpen(false)} title="Your schedule" className="max-w-6xl">
        <div className="h-[72vh] overflow-hidden rounded-2xl bg-black [&_button]:pointer-events-none">
          <Calendar fillHeight extraEvents={events} />
        </div>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setCalendarOpen(false)}
            className="rounded-full bg-lime-300 px-6 py-2 text-sm font-semibold text-black hover:bg-lime-200"
          >
            Done
          </button>
        </div>
      </Modal>
    </main>
  );
}

// ==== 3. Small helpers =================================================

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="shrink-0 text-center">
      <div className="font-semibold">{value}</div>
      <div className="text-sm text-neutral-400">{label}</div>
    </div>
  );
}

// The big pen that covers an editable thing in edit mode.
// onFileSelect -> opens a file picker (images). onClick -> plain button.
function EditOverlay({
  label,
  onClick,
  onFileSelect,
  rounded = "",
}: {
  label: string;
  onClick?: () => void;
  onFileSelect?: (file: File) => void;
  rounded?: string;
}) {
  const cls = `absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-black/45 text-white transition hover:bg-black/60 ${rounded}`;
  const pen = <PencilIcon className="h-12 w-12 drop-shadow-lg" />;

  if (onFileSelect) {
    return (
      <label className={cls}>
        {pen}
        <span className="sr-only">{label}</span>
        <input
          type="file"
          accept="image/*"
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