"use client";
// The logged-in student's profile.
//
// What's saved where:
//  - Photo:    saved on "Save changes" (POST to /onboarding/step1/avatar, same as onboarding step 1)
//  - Clubs:    saved on "Save changes" (saveMyClubs, same as onboarding step 3)
//  - Classes:  saved right away in the class pop-up (addSection/removeSection, like step 2)
//  - Contacts: saved by the Connections screen's own Save button (saveMyContacts)
//  - Banner:   saved on "Save changes" (POST to /onboarding/step1/banner, same as onboarding step 1)
//  - Name: on screen only for now — the database has no way to save it yet.
//
// Editing: `draft` is a copy of the profile you edit. Cancel throws it away;
// Save changes saves it and makes it the real one.
import { useEffect, useMemo, useState } from "react";
import ClubsModal from "@/components/discovery/clubsModal";
import NavBar from "@/components/navBar/navBar";
import ProfileBanner from "@/components/profilePage/profileBanner";
import ProfileInfo from "@/components/profilePage/profileInfo";
import ProfileContacts from "@/components/profilePage/profileConnections";
import ProfileClubs from "@/components/profilePage/profileClubs";
import ProfileSchedule from "@/components/profilePage/profileScheduler";
import { useViewerData } from "@/components/viewerData/viewerData";
import { getMySections } from "@/app/onboarding/step2/actions";
import { getClubOptions, getMyClubIds, saveMyClubs } from "@/app/onboarding/step3/actions";
import { getMyContacts } from "@/app/contacts/actions";
import type { ClubOption, Contacts, SectionResult } from "@/services/types";
import { AVATAR_SIZE, BANNER_HEIGHT, BANNER_WIDTH } from "@/utils/avatar";

// Cancel / Save changes buttons shown in the nav bar while editing
const pill = "rounded-full border border-control-border px-5 py-2 text-sm font-medium shadow-[0_3px_12px_#0005] disabled:opacity-60";

// The parts of the profile that go through Edit -> Save/Cancel
type EditableProfile = {
  name: string;
  avatarUrl: string | null;
  banner: string | null;
  clubs: string[]; // club names (the picker and chips use names; the database uses ids)
};

// Turns a picked image into the PNG the upload routes accept: exactly width x height,
// cropped from the center (square for photos, 3:1 for banners)
function imageToPng(file: File, width: number, height: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      // Biggest centered piece of the image with the right shape
      const scale = Math.max(width / img.width, height / img.height);
      const cropWidth = width / scale;
      const cropHeight = height / scale;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas
        .getContext("2d")
        ?.drawImage(img, (img.width - cropWidth) / 2, (img.height - cropHeight) / 2, cropWidth, cropHeight, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("That image couldn't be read."))), "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That image couldn't be read."));
    };
    img.src = url;
  });
}

export default function ProfilePage() {
  const { viewer, updateImage } = useViewerData();
  const [localName, setLocalName] = useState<string | null>(null);
  const [savedClubs, setSavedClubs] = useState<string[] | null>(null);
  const [clubsOpen, setClubsOpen] = useState(false);
  const [draft, setDraft] = useState<EditableProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [newPhoto, setNewPhoto] = useState<Blob | null>(null); // picked but not uploaded yet
  const [newBanner, setNewBanner] = useState<Blob | null>(null); // picked but not uploaded yet

  const [sections, setSections] = useState<SectionResult[]>([]);
  const [contacts, setContacts] = useState<Contacts | null>(null);
  const [clubOptions, setClubOptions] = useState<ClubOption[]>([]);

  // ---- load everything once ----
  useEffect(() => {
    Promise.all([getClubOptions(), getMyClubIds()]).then(([options, myIds]) => {
      setClubOptions(options);
      setSavedClubs(options.filter((club) => myIds.includes(club.id)).map((club) => club.name));
    });
    getMySections().then(setSections);
    getMyContacts().then(setContacts);
  }, []);

  const allClubs = useMemo(() => clubOptions.map((club) => club.name), [clubOptions]);

  const saved: EditableProfile = {
    name: localName ?? viewer?.name ?? "",
    avatarUrl: viewer?.avatarUrl ?? null,
    banner: viewer?.bannerUrl ?? null,
    clubs: savedClubs ?? [],
  };
  const editing = draft !== null;
  const profile = draft ?? saved; // what's on screen

  // ---- edit actions ----
  const update = (patch: Partial<EditableProfile>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  function startEditing() {
    setClubsOpen(false);
    setError("");
    setNewPhoto(null);
    setNewBanner(null);
    setDraft({ ...saved });
  }

  function cancelEditing() {
    setError("");
    setNewPhoto(null);
    setNewBanner(null);
    setDraft(null);
  }

  async function changeAvatar(file: File) {
    try {
      const png = await imageToPng(file, AVATAR_SIZE, AVATAR_SIZE);
      setNewPhoto(png);
      update({ avatarUrl: URL.createObjectURL(png) }); // preview
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo couldn't be read.");
    }
  }

  async function changeBanner(file: File) {
    try {
      const png = await imageToPng(file, BANNER_WIDTH, BANNER_HEIGHT);
      setNewBanner(png);
      update({ banner: URL.createObjectURL(png) }); // preview
    } catch (e) {
      setError(e instanceof Error ? e.message : "That banner couldn't be read.");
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
        const uploaded = await response.json();
        updateImage(uploaded.viewerId, "avatarUrl", uploaded.url);
        update({ avatarUrl: uploaded.url });
        setNewPhoto(null);
      }

      // Banner: only upload if a new one was picked. Same route as onboarding step 1.
      if (newBanner) {
        const response = await fetch("/onboarding/step1/banner", { method: "POST", body: newBanner });
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          return setError(result?.error ?? "Couldn't save your banner. Please try again.");
        }
        const uploaded = await response.json();
        updateImage(uploaded.viewerId, "bannerUrl", uploaded.url);
        update({ banner: uploaded.url });
        setNewBanner(null);
      }

      // Clubs: only save if they changed (saveMyClubs replaces the old picks)
      const clubsChanged =
        draft.clubs.length !== saved.clubs.length || draft.clubs.some((c) => !saved.clubs.includes(c));
      if (clubsChanged) {
        const ids = clubOptions.filter((club) => draft.clubs.includes(club.name)).map((club) => club.id);
        const result = await saveMyClubs(ids);
        if (result.error) return setError(result.error);
      }

      // TODO (database): save the name here once the database supports it.
      setLocalName(draft.name.trim() || saved.name);
      setSavedClubs(draft.clubs);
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
        name={viewer ? saved.name : ""}
        avatarUrl={viewer?.avatarUrl}
        center={
          editing ? (
            <div className="text-center">
              <h1 className="text-2xl font-semibold text-[#fafafa] sm:text-3xl">Edit your profile</h1>
              <p className="text-xs text-label">Make changes to your R&apos;Space profile</p>
            </div>
          ) : null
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
          banner={draft ? draft.banner : viewer?.bannerUrl}
          avatarUrl={draft ? draft.avatarUrl : viewer?.avatarUrl}
          name={profile.name}
          editing={editing}
          onBannerChange={changeBanner}
          onAvatarChange={changeAvatar}
          onEditClick={viewer ? startEditing : undefined}
        />

        <div className="grid gap-10 lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[460px_minmax(0,1fr)]">
          {/* Left column */}
          <div className="min-w-0 space-y-8">
            {viewer ? <ProfileInfo
              name={profile.name}
              editing={editing}
              onChange={(patch) => update(patch)}
            /> : <p role="status" className="text-sm text-label">{viewer === undefined ? "Loading profile…" : "Profile unavailable."}</p>}
            <ProfileContacts
              contacts={contacts}
              editing={editing}
              onSaved={() => getMyContacts().then(setContacts)}
            />
            {editing ? (
              <ProfileClubs
                clubs={profile.clubs}
                allClubs={allClubs}
                onChange={(clubs) => update({ clubs })}
              />
            ) : viewer && (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setClubsOpen(true)}
                className={`${pill} cursor-pointer bg-control-dark font-semibold text-[#fafafa]`}
              >
                Clubs
              </button>
            )}
          </div>

          {/* Right column */}
          <ProfileSchedule sections={sections} editing={editing} onSectionsChange={setSections} />
        </div>
      </div>
      <ClubsModal
        open={clubsOpen}
        onClose={() => setClubsOpen(false)}
        name={saved.name}
        clubs={saved.clubs}
        loading={savedClubs === null}
      />
    </main>
  );
}
