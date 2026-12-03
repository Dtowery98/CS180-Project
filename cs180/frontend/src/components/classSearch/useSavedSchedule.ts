"use client";

import { useEffect, useRef, useState } from "react";
import { addSection, getMySections, removeSection } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";
import { sectionKey } from "@/utils/schedule";
import { saveOnboardingData, useOnboardingSaves } from "@/components/onboardingNav/onboardingSaves";

export function useSavedSchedule() {
  const background = useOnboardingSaves();
  const waitFor = background?.waitFor;
  const scheduleRetryVersion = background?.scheduleRetryVersion;
  const [savedSections, setSections] = useState<SectionResult[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    const pending = waitFor?.("schedule");
    (pending ? pending.then(() => active ? getMySections() : []) : getMySections()).then((sections) => {
      if (active) setSections(sections);
    }, () => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [loadAttempt, scheduleRetryVersion, waitFor]);

  function retry() {
    setLoadError(false);
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function addSections(items: SectionResult[]) {
    if (!savedSections || inFlight.current || background?.hasScheduleSave) return false;
    const added = new Set(savedSections.map(sectionKey));
    if (background) {
      const newSections = items.filter((section) => !added.has(sectionKey(section)));
      if (!newSections.length) return true;
      const started = background.start("schedule", async () => {
        await saveOnboardingData({
          kind: "addSections",
          sections: newSections.map(({ term_code, crn }) => ({ term_code, crn })),
        });
      });
      if (started) setSections([...savedSections, ...newSections]);
      return started;
    }
    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      for (const section of items) {
        const key = sectionKey(section);
        if (added.has(key)) continue;
        const result = await addSection(section.term_code, section.crn);
        if (result.error) {
          setError(result.error);
          return false;
        }
        added.add(key);
        setSections((current) => [...(current ?? []), section]);
      }
      return true;
    } catch {
      setError("Couldn’t update your schedule.");
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  async function removeSavedSection(section: SectionResult) {
    if (!savedSections || inFlight.current || background?.hasScheduleSave) return;
    if (background) {
      const { term_code, crn } = section;
      background.start("schedule", async () => {
        const { removedCrns } = await saveOnboardingData<{ removedCrns: string[] }>({
          kind: "removeSection", section: { term_code, crn },
        });
        const removed = new Set(removedCrns);
        setSections((current) => current?.filter((item) =>
          item.term_code !== term_code || !removed.has(item.crn)
        ) ?? null);
      });
      return;
    }
    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      const result = await removeSection(section.term_code, section.crn);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      const removedCrns = new Set(result.removedCrns);
      setSections((current) => current?.filter((item) =>
        item.term_code !== section.term_code || !removedCrns.has(item.crn)
      ) ?? null);
    } catch {
      setError("Couldn’t update your schedule.");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return { savedSections, saving: saving || Boolean(background?.hasScheduleSave), loadError, error, retry, addSections, removeSavedSection };
}
