"use client";

// src/app/onboarding/step1.tsx
import { useState } from "react";
import { useRouter } from "next/navigation";
import OnboardingNavbar from "@/components/onboardingNav/onboardingNav";
import PictureUpload from "@/components/pictureUpload/pictureUpload";
import Button from "@/components/ui/button";
import { uploadAvatar } from "./actions";

export default function OnboardingPage() {
  const router = useRouter();
  const [photo, setPhoto] = useState<string | null>(null); // latest cropped photo from the uploader
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
    <main className="flex h-dvh w-full flex-col overflow-hidden bg-background p-4 sm:px-8 sm:py-5">
      <div className="w-full shrink-0 sm:h-10">
        <OnboardingNavbar currentStep={1} totalSteps={5} />
      </div>
      <section className="mx-auto flex min-h-0 w-full max-w-[860px] flex-1 flex-col items-center gap-2 text-center">
        <div className="shrink-0">
          <h1 className="text-[clamp(2rem,6dvh,4.5rem)] font-light leading-tight text-foreground">Say Cheese!</h1>
          <p className="mt-1 text-base text-foreground sm:text-xl">upload a photo</p>
        </div>
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <PictureUpload onPhotoChange={setPhoto} />
        </div>
        <div className="flex w-full max-w-[520px] shrink-0 flex-col gap-2">
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button
            text={saving ? "Saving..." : "Continue"}
            onClick={handleContinue}
            disabled={saving}
            className="h-[clamp(44px,7dvh,60px)] w-full rounded-full bg-control-light text-base text-control-ink sm:text-xl"
          />
          <Button text="Skip" href="/onboarding/step2" className="h-[clamp(44px,7dvh,60px)] w-full rounded-full border border-control-border bg-control-dark text-base text-foreground sm:text-xl" />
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
