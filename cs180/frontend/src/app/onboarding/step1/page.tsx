"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import OnboardingNavbar from "@/components/onboardingNav/onboardingNav";
import PictureUpload, { ACCEPTED_TYPES, UploadPlus } from "@/components/pictureUpload/pictureUpload";
import Button from "@/components/ui/button";
import { uploadAvatar } from "./actions";

export default function OnboardingPage() {
  const router = useRouter();
  const [photo, setPhoto] = useState<string | null>(null); // latest cropped photo from the uploader
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (banner) return () => URL.revokeObjectURL(banner);
  }, [banner]);

  async function handleContinue() {
    if (!photo) {
      router.push("/onboarding/step2"); // no photo picked: same as Skip
      return;
    }
    setSaving(true);
    setError("");
    const result = await uploadAvatar(photo);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.push("/onboarding/step2");
  }

  return (
    <main className="flex min-h-dvh w-full flex-col bg-background p-4 sm:px-8 sm:py-5">
      <div className="w-full shrink-0 sm:h-10">
        <OnboardingNavbar currentStep={1} totalSteps={5} />
      </div>
      <section className="mx-auto flex w-full max-w-[720px] flex-1 flex-col items-center gap-4 text-center">
        <div className="shrink-0">
          <h1 className="text-[clamp(2rem,6dvh,4.5rem)] font-light leading-tight text-foreground">Say Cheese!</h1>
          <p className="mt-1 text-base text-foreground sm:text-xl">Upload a photo and banner</p>
        </div>
        <div className="group/card relative flex w-full flex-1 flex-col rounded-t-2xl bg-control-dark has-[input[type=range]]:rounded-b-2xl">
          <label className="group relative block aspect-[3/1] max-h-[25dvh] shrink-0 cursor-pointer overflow-hidden rounded-t-2xl focus-within:outline-2 focus-within:outline-offset-2">
            <input
              type="file"
              aria-label="Upload banner"
              accept={ACCEPTED_TYPES.join(",")}
              className="sr-only"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file && ACCEPTED_TYPES.includes(file.type)) setBanner(URL.createObjectURL(file));
              }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-[filter] group-hover:blur-sm group-focus-within:blur-sm"
              style={{ backgroundImage: `url("${banner ?? "/onboarding/profile/banner-base.svg"}")` }}
            >
              {!banner && (
                <span className="absolute top-0 left-[47.5%] aspect-[312/344] w-[min(36.75%,27.56dvh)] -translate-x-1/2 bg-[url(/onboarding/profile/banner-symbol.svg)] bg-contain bg-no-repeat [mask-image:url(/onboarding/profile/banner-mask.svg)] [mask-size:100%_100%]" />
              )}
            </span>
            <UploadPlus />
          </label>
          <div aria-hidden="true" className="pointer-events-none relative flex flex-1 flex-col px-2 pt-2 pb-3 text-xs text-foreground/50 select-none sm:px-4">
            <div className="grid shrink-0 grid-cols-[52px_repeat(5,minmax(0,1fr))] border-b border-foreground/10 py-2 sm:grid-cols-[72px_repeat(5,minmax(0,1fr))]">
              {["Time", "Mon", "Tue", "Wed", "Thu", "Fri"].map((label) => <span key={label}>{label}</span>)}
            </div>
            {["9 AM", "10 AM", "11 AM", "12 PM"].map((time) => (
              <div key={time} className="grid min-h-8 flex-1 grid-cols-[52px_1fr] sm:grid-cols-[72px_1fr]">
                <span className="py-2">{time}</span>
                <span className="border-b border-l border-foreground/10" />
              </div>
            ))}
            <div className="absolute inset-x-0 top-[calc(100%-0.75rem)] grid h-[calc(2.25rem+clamp(88px,14dvh,120px))] grid-rows-2 bg-control-dark px-2 group-has-[input[type=range]]/card:hidden sm:px-4">
              {["1 PM", "2 PM"].map((time) => (
                <div key={time} className="grid grid-cols-[52px_1fr] sm:grid-cols-[72px_1fr]">
                  <span className="py-2">{time}</span>
                  <span className="border-b border-l border-foreground/10" />
                </div>
              ))}
            </div>
          </div>
          <PictureUpload photo={photo} onPhotoChange={setPhoto} />
        </div>
        <div className="relative isolate flex w-full shrink-0 flex-col items-center gap-2 before:pointer-events-none before:absolute before:inset-x-0 before:-top-14 before:bottom-0 before:-z-10 before:bg-linear-to-b before:from-transparent before:via-background/55 before:via-65% before:to-background">
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button
            text={saving ? "Saving..." : "Continue"}
            onClick={handleContinue}
            disabled={saving}
            className="h-[clamp(44px,7dvh,60px)] w-full max-w-[520px] rounded-full bg-control-light text-base text-control-ink sm:text-xl"
          />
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
