"use client";
// The calendar on the profile. In edit mode a big pen covers it; clicking it
// opens a pop-up that works like onboarding step 2, except ClassSearch is the
// ONLY way to add or remove classes (no clicking the calendar).
// Class changes save right away (same as onboarding), not on "Save changes".
import { useState } from "react";
import dynamic from "next/dynamic";
import Calendar from "@/components/ui/calendar";
import type { SectionResult } from "@/services/types";
import { sectionKey, sectionsToEvents } from "@/utils/schedule";
import { addSection, removeSection } from "@/app/onboarding/step2/actions";
import EditOverlay from "./editOverlay";
import ProfileModal from "./profileModal";

// Same as onboarding step 2: Ant Design's portal reads the current time when its module loads.
const ClassSearch = dynamic(() => import("@/components/classSearch/classSearch"), { ssr: false });

type ProfileScheduleProps = {
  sections: SectionResult[];
  editing: boolean;
  onSectionsChange: (update: (current: SectionResult[]) => SectionResult[]) => void;
};

export default function ProfileSchedule({ sections, editing, onSectionsChange }: ProfileScheduleProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // ---- same add/remove logic as onboarding step 2 ----
  async function addSections(items: SectionResult[]) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      for (const section of items) {
        const key = sectionKey(section);
        if (sections.some((item) => sectionKey(item) === key)) continue;
        const result = await addSection(section.term_code, section.crn);
        if (result.error) {
          setError(result.error);
          return false;
        }
        onSectionsChange((current) => [...current, section]);
      }
      return true;
    } catch {
      setError("Couldn’t update your schedule.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function removeSavedSection(section: SectionResult) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await removeSection(section.term_code, section.crn);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      const removedCrns = new Set(result.removedCrns);
      onSectionsChange((current) =>
        current.filter((item) => item.term_code !== section.term_code || !removedCrns.has(item.crn))
      );
    } catch {
      setError("Couldn’t update your schedule.");
    } finally {
      setBusy(false);
    }
  }

  const events = sectionsToEvents(sections);

  return (
    <section className="relative">
      <div className="h-[560px] overflow-hidden rounded-3xl bg-calendar-surface [color-scheme:dark]">
        <Calendar fillHeight extraEvents={events} />
      </div>

      {editing && <EditOverlay label="Edit your classes" onClick={() => setOpen(true)} rounded="rounded-3xl" />}

      <ProfileModal open={open} onClose={() => setOpen(false)} title="Edit your classes" className="max-w-6xl">
        <div className="space-y-4">
          <ClassSearch saved={sections} busy={busy} onAdd={addSections} onRemove={removeSavedSection} />
          {error && (
            <p className="text-sm text-red-500" role="alert">
              {error}
            </p>
          )}
          {/* Display-only calendar: search above is the only way to change classes */}
          <div className="h-[60dvh] overflow-hidden rounded-2xl bg-calendar-surface [color-scheme:dark]">
            <Calendar fillHeight extraEvents={events} />
          </div>
        </div>
      </ProfileModal>
    </section>
  );
}