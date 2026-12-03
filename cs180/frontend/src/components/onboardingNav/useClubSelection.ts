"use client";

import { useEffect, useRef, useState } from "react";
import { getClubOptions, getMyClubIds, saveMyClubs } from "@/app/onboarding/step3/actions";
import type { ClubOption } from "@/services/types";
import { loadClubCatalog } from "@/utils/catalog";
import { useOnboardingSaves } from "./onboardingSaves";

export function useClubSelection(onSavingChange?: (saving: boolean) => void) {
  const onboarding = useOnboardingSaves();
  const waitFor = onboarding?.waitFor;
  const [options, setOptions] = useState<ClubOption[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    const pending = waitFor?.("clubs");
    const saved = pending ? pending.then(() => active ? getMyClubIds(true) : []) : getMyClubIds(true);
    Promise.all([waitFor ? loadClubCatalog() : getClubOptions(true), saved]).then(([clubs, ids]) => {
      if (!active) return;
      setOptions(clubs);
      setSelectedIds(ids);
    }, () => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [loadAttempt, waitFor]);

  function retry() {
    setLoadError(false);
    setLoadAttempt((attempt) => attempt + 1);
  }

  function toggle(id: number) {
    if (inFlight.current) return;
    setSelectedIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  }

  async function save() {
    if (!options || inFlight.current) return false;
    inFlight.current = true;
    setSaving(true);
    onSavingChange?.(true);
    setSaveError("");
    try {
      const result = await saveMyClubs(selectedIds);
      if (result.error) {
        setSaveError(result.error);
        return false;
      }
      return true;
    } catch {
      setSaveError("Couldn't save your clubs. Please try again.");
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  return { options, selectedIds, toggle, save, saving, saveError, loadError, retry };
}
