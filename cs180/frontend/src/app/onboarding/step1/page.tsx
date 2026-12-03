"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import OnboardingNavbar from "@/components/onboardingNav/onboardingNav";
import PictureUpload from "@/components/pictureUpload/pictureUpload";
import Button from "@/components/ui/button";
import { useViewerData } from "@/components/viewerData/viewerData";

export default function OnboardingPage() {
  const router = useRouter();
  const { updateImage } = useViewerData();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [banner, setBanner] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

    async function handleContinue() {
    if (saving) return;
    setSaving(true);
    setError("");

    // Whatever the student picked each to its own upload route
    const uploads = [
      { blob: photo, url: "/onboarding/step1/avatar", field: "avatarUrl", fallback: "Couldn't save your photo. Please try again." },
      { blob: banner, url: "/onboarding/step1/banner", field: "bannerUrl", fallback: "Couldn't save your banner. Please try again." },
    ] as const;

    try {
      for (const { blob, url, field, fallback } of uploads) {
        if (!blob) continue; // skipped this one
        const response = await fetch(url, { method: "POST", body: blob });
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          setError(result?.error ?? fallback);
          setSaving(false);
          return;
        }
        const uploaded = await response.json();
        updateImage(uploaded.viewerId, field, uploaded.url);
      }
      router.push("/onboarding/step2");
    } catch {
      setError("Couldn't save your pictures. Please try again.");
      setSaving(false);
    }
  }

  return (
    <main className="flex h-dvh w-full flex-col overflow-clip bg-background p-4 sm:px-8 sm:py-5">
      <div className="w-full shrink-0 pb-4">
        <OnboardingNavbar currentStep={1} totalSteps={5} />
      </div>
      <section className="mx-auto flex w-full max-w-[720px] min-h-0 flex-1 flex-col items-center gap-4 text-center">
        <div className="shrink-0">
          <h1 className="text-[clamp(2rem,6dvh,4.5rem)] font-light leading-tight text-foreground">Say Cheese!</h1>
          <p className="mt-1 text-base text-foreground sm:text-xl">Upload a photo and banner</p>
        </div>
        <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-clip rounded-t-2xl bg-control-dark">
                    <PictureUpload kind="banner" disabled={saving} onApply={setBanner} />
          <div aria-hidden="true" className="pointer-events-none relative flex flex-1 flex-col px-2 pt-2 pb-3 text-label select-none [--schedule-columns:64px_repeat(5,minmax(0,1fr))] sm:px-4 sm:[--schedule-columns:84px_repeat(5,minmax(0,1fr))]">
            <div className="grid h-[33px] shrink-0 grid-cols-(--schedule-columns) items-center border-b border-[#333]">
              <span className="text-left text-xs sm:text-sm">Time</span>
              {["Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => (
                <span key={day} className="text-sm font-bold text-white sm:text-base">{day}</span>
              ))}
            </div>
            <div className="relative min-h-0 flex-1">
              <div className="absolute -inset-x-2 top-0 bottom-[calc(-2.25rem-clamp(88px,14dvh,120px))] grid grid-rows-6 bg-control-dark px-2 pt-1 sm:-inset-x-4 sm:px-4">
                {["9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM"].map((time) => (
                  <div key={time} className="grid grid-cols-(--schedule-columns)">
                    <span className="pt-1 pr-2 text-right text-[11px] whitespace-nowrap tabular-nums sm:text-[13.5px]">{time}</span>
                    {Array.from({ length: 5 }, (_, day) => (
                      <span key={day} className="border-b border-l border-field-border" />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <PictureUpload kind="photo" disabled={saving} onApply={setPhoto} />
        </div>
        <div className="relative isolate flex w-full shrink-0 flex-col items-center gap-2 before:pointer-events-none before:absolute before:inset-x-0 before:-top-14 before:bottom-0 before:-z-10 before:bg-linear-to-b before:from-transparent before:via-background/55 before:via-65% before:to-background">
          {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
          <button
            type="button"
            onClick={handleContinue}
            disabled={saving}
            className="h-[clamp(44px,7dvh,60px)] w-full max-w-[520px] cursor-pointer rounded-full bg-control-light text-base text-control-ink disabled:opacity-70 sm:text-xl"
          >
            {saving ? "Saving..." : "Continue"}
          </button>
          <Button text="Skip" href="/onboarding/step2" className="h-[clamp(44px,7dvh,60px)] w-full max-w-[520px] rounded-full border border-control-border bg-control-dark text-base text-foreground sm:text-xl" />
        </div>
      </section>
    </main>
  );
}

/* To NAVIGATE FROM a mouse click or button click */

//   import Link from "next/link";
//   <Link href="/onboarding">Go to onboarding</Link>

/* To send to another site/page */

// "use client";
// import { useRouter } from "next/navigation";

// const router = useRouter();
// // ...after login succeeds:
// router.push("/dashboard");
