"use client";
// The logged-in student's profile.
//
// What's saved where:
//  - Photo:    saved on "Save changes" (POST to /onboarding/step1/avatar, same as onboarding step 1)
//  - Clubs:    saved on "Save changes" (saveMyClubs, same as onboarding step 3)
//  - Classes:  saved right away in the class pop-up (addSection/removeSection, like step 2)
//  - Contacts: saved by the Connections screen's own Save button (saveMyContacts)
//  - Name, bio, banner: on screen only for now — the database has no way to save them yet.
//    TODO (database): add columns + IDatabase methods, then save them in handleSave.
//
// Editing: `draft` is a copy of the profile you edit. Cancel throws it away;
// Save changes saves it and makes it the real one.
import { useEffect, useMemo, useState } from "react";
import NavBar from "@/components/navBar/navBar";
import ProfileBanner from "@/components/profilePage/profileBanner";
import ProfileInfo from "@/components/profilePage/profileInfo";
import ProfileContacts from "@/components/profilePage/profileConnections";
import ProfileClubs from "@/components/profilePage/profileClubs";
import ProfileSchedule from "@/components/profilePage/profileScheduler";
import { getMyProfile } from "@/app/matches/actions";
import { getMySections } from "@/app/onboarding/step2/actions";
import { getClubOptions, getMyClubIds, saveMyClubs } from "@/app/onboarding/step3/actions";
import { getMyContacts } from "@/app/contacts/actions";
import type { ClubOption, Contacts, SectionResult } from "@/services/types";
import { AVATAR_SIZE } from "@/utils/avatar";

// Cancel / Save changes buttons shown in the nav bar while editing
const pill = "rounded-full border border-control-border px-5 py-2 text-sm font-medium shadow-[0_3px_12px_#0005] disabled:opacity-60";

// The parts of the profile that go through Edit -> Save/Cancel
type EditableProfile = {
  name: string;
  bio: string;
  avatarUrl: string | null;
  banner: string | null;
  clubs: string[]; // club names (the picker and chips use names; the database uses ids)
};

const EMPTY: EditableProfile = { name: "", bio: "", avatarUrl: null, banner: null, clubs: [] };

// Turns a picked photo into the PNG the avatar route accepts:
// exactly AVATAR_SIZE x AVATAR_SIZE (320x320), cropped to a centered square.
function photoToPng(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height); // crop to a centered square
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_SIZE;
      canvas.height = AVATAR_SIZE;
      canvas
        .getContext("2d")
        ?.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("That photo couldn't be read."))), "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That photo couldn't be read."));
    };
    img.src = url;
  });
}

export default function ProfilePage() {
  const [saved, setSaved] = useState<EditableProfile>(EMPTY);
  const [draft, setDraft] = useState<EditableProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [newPhoto, setNewPhoto] = useState<Blob | null>(null); // picked but not uploaded yet

  const [sections, setSections] = useState<SectionResult[]>([]);
  const [contacts, setContacts] = useState<Contacts | null>(null);
  const [clubOptions, setClubOptions] = useState<ClubOption[]>([]);

  // ---- load everything once ----
  useEffect(() => {
    Promise.all([getMyProfile(), getClubOptions(), getMyClubIds()]).then(([me, options, myIds]) => {
      setClubOptions(options);
      setSaved((s) => ({
        ...s,
        name: me?.full_name ?? "",
        avatarUrl: me?.avatar_url ?? null,
        clubs: options.filter((club) => myIds.includes(club.id)).map((club) => club.name),
      }));
    });
    getMySections().then(setSections);
    getMyContacts().then(setContacts);
  }, []);

  const allClubs = useMemo(() => clubOptions.map((club) => club.name), [clubOptions]);

  const editing = draft !== null;
  const profile = draft ?? saved; // what's on screen

  // ---- edit actions ----
  const update = (patch: Partial<EditableProfile>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  function startEditing() {
    setError("");
    setNewPhoto(null);
    setDraft({ ...saved });
  }

  function cancelEditing() {
    setError("");
    setNewPhoto(null);
    setDraft(null);
  }

  async function changeAvatar(file: File) {
    try {
      const png = await photoToPng(file);
      setNewPhoto(png);
      update({ avatarUrl: URL.createObjectURL(png) }); // preview
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo couldn't be read.");
    }
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    setError("");
    try {
      // Photo: only upload if a new one was picked. Same request onboarding step 1 sends.
      if (newPhoto) {
        const response = await fetch("/onboarding/step1/avatar", { method: "POST", body: newPhoto });
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          return setError(result?.error ?? "Couldn't save your photo. Please try again.");
        }
        setNewPhoto(null);
      }

      // Clubs: only save if they changed (saveMyClubs replaces the old picks)
      const clubsChanged =
        draft.clubs.length !== saved.clubs.length || draft.clubs.some((c) => !saved.clubs.includes(c));
      if (clubsChanged) {
        const ids = clubOptions.filter((club) => draft.clubs.includes(club.name)).map((club) => club.id);
        const result = await saveMyClubs(ids);
        if (result.error) return setError(result.error);
      }

      // TODO (database): save name, bio and banner here once the database supports them.
      setSaved({ ...draft, name: draft.name.trim() || saved.name, bio: draft.bio.trim() });
      setDraft(null);
    } catch (e) {
      console.error("Profile save failed:", e);
      setError("Couldn't save your profile. Please try again.");
    } finally {
      setSaving(false); // always runs, so Save can't get stuck
    }
  }

  // ---- layout ----
  return (
    <main className="min-h-dvh w-full bg-background px-4 py-3 sm:px-8 lg:px-[3.25vw]">
      <NavBar
        name={saved.name}
        avatarUrl={saved.avatarUrl}
        center={
          editing && (
            <div className="text-center">
              <h1 className="text-2xl font-semibold text-[#fafafa] sm:text-3xl">Edit your profile</h1>
              <p className="text-xs text-label">Make changes to your R&apos;Space profile</p>
            </div>
          )
        }
        actions={
          editing && (
            <>
              <button type="button" onClick={cancelEditing} className={`${pill} bg-control-dark text-[#fafafa]`}>
                Cancel
              </button>
              <button type="button" onClick={handleSave} disabled={saving} className={`${pill} bg-control-light text-control-ink`}>
                {saving ? "Saving..." : "Save changes"}
              </button>
            </>
          )
        }
      />

      <div className="mx-auto mt-6 w-full max-w-[1800px] space-y-8 pb-10">
        {error && (
          <p role="alert" className="rounded-[12px] border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-400">
            {error}
          </p>
        )}

        <ProfileBanner
          banner={profile.banner}
          avatarUrl={profile.avatarUrl}
          name={profile.name}
          editing={editing}
          onBannerChange={(file) => update({ banner: URL.createObjectURL(file) })}
          onAvatarChange={changeAvatar}
          onEditClick={startEditing}
        />

        <div className="grid gap-10 lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[460px_minmax(0,1fr)]">
          {/* Left column */}
          <div className="min-w-0 space-y-8">
            <ProfileInfo
              name={profile.name}
              bio={profile.bio}
              editing={editing}
              onChange={(patch) => update(patch)}
            />
            <ProfileContacts
              contacts={contacts}
              editing={editing}
              onSaved={() => getMyContacts().then(setContacts)}
            />
            <ProfileClubs
              clubs={profile.clubs}
              allClubs={allClubs}
              editing={editing}
              onChange={(clubs) => update({ clubs })}
            />
          </div>

          {/* Right column */}
          <ProfileSchedule sections={sections} editing={editing} onSectionsChange={setSections} />
        </div>
      </div>
    </main>
  );
}