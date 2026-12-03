"use client";

import { useRef, useState } from "react";
import { useViewerData } from "@/components/viewerData/viewerData";

export function usePictureUploads() {
  const { updateImage } = useViewerData();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [banner, setBanner] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function save() {
    if (inFlight.current) return false;
    inFlight.current = true;
    setSaving(true);
    setError("");

    const uploads = [
      { blob: photo, clear: setPhoto, route: "avatar", field: "avatarUrl", label: "photo" },
      { blob: banner, clear: setBanner, route: "banner", field: "bannerUrl", label: "banner" },
    ] as const;
    try {
      for (const { blob, clear, route, field, label } of uploads) {
        if (!blob) continue;
        const response = await fetch(`/onboarding/step1/${route}`, { method: "POST", body: blob });
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          setError(result?.error ?? `Couldn't save your ${label}. Please try again.`);
          return false;
        }
        const uploaded = await response.json();
        updateImage(uploaded.viewerId, field, uploaded.url);
        clear(null);
      }
      return true;
    } catch {
      setError("Couldn't save your pictures. Please try again.");
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return { setPhoto, setBanner, pending: Boolean(photo || banner), save, saving, error };
}
