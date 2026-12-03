"use client";

import { useEffect, useRef, useState } from "react";
import { addSection, getMySections, removeSection } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";
import { sectionKey } from "@/utils/schedule";

export function useSavedSchedule() {
  const [savedSections, setSections] = useState<SectionResult[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    getMySections().then((sections) => {
      if (active) setSections(sections);
    }, () => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [loadAttempt]);

  function retry() {
    setLoadError(false);
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function addSections(items: SectionResult[]) {
    if (!savedSections || inFlight.current) return false;
    inFlight.current = true;
    setSaving(true);
    setError("");
    const added = new Set(savedSections.map(sectionKey));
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
    if (!savedSections || inFlight.current) return;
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

  return { savedSections, saving, loadError, error, retry, addSections, removeSavedSection };
}
