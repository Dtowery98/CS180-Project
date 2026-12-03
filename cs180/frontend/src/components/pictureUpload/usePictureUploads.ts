"use client";

import { useRef, useState } from "react";
import { useViewerData } from "@/components/viewerData/viewerData";
import { useOnboardingSaves } from "@/components/onboardingNav/onboardingSaves";

export function usePictureUploads() {
  const { updateImage } = useViewerData();
  const background = useOnboardingSaves();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [banner, setBanner] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function save() {
    if (inFlight.current) return false;
    const uploads = [
      { blob: photo, clear: setPhoto, route: "avatar", field: "avatarUrl", label: "photo" },
      { blob: banner, clear: setBanner, route: "banner", field: "bannerUrl", label: "banner" },
    ] as const;
    if (!photo && !banner) return true;

    async function upload() {
      const results = await Promise.allSettled(uploads.map(async ({ blob, clear, route, field, label }) => {
        if (!blob) return;
        const response = await fetch(`/onboarding/step1/${route}`, { method: "POST", body: blob });
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          throw new Error(result?.error ?? `Couldn't save your ${label}. Please try again.`);
        }
        const uploaded = await response.json();
        updateImage(uploaded.viewerId, field, uploaded.url);
        clear(null);
      }));
      const failed = results.find((result) => result.status === "rejected");
      if (failed) throw failed.reason;
    }

    if (background) return background.start("pictures", upload);

    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      await upload();
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Couldn't save your pictures. Please try again.");
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return { setPhoto, setBanner, pending: Boolean(photo || banner), save, saving, error };
}
