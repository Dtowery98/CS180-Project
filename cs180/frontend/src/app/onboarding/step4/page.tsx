"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import OnboardingNavbar from "@/components/onboardingNav/onboardingNav";
import Button from "@/components/ui/button";
import { connectionFields, useConnectionsForm } from "@/components/connections/addConnection";

const artwork = "/connections";
const pageBg = "#050505";

export default function ConnectionsStep() {
  const router = useRouter();
  const next = () => router.push("/onboarding/step5");
  const { values, setField, save, saving, error } = useConnectionsForm(next);

  return (
    <main className="relative flex min-h-dvh w-full flex-col overflow-clip bg-[#050505] p-4 sm:px-8 sm:py-5">
      {/* Decorative background (sits behind everything, ignores clicks) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        {/* Discord: peeking in from the top, centered */}
        <div className="absolute left-1/2 top-[-104px] h-[240.74px] w-[311px] -translate-x-1/2">
          <Image src={artwork + "/discord-edge.svg"} alt="" fill unoptimized />
        </div>

        {/* Snapchat: bottom-left corner */}
        <div className="absolute bottom-[-31px] left-[-129px] h-[247.15px] w-[257px]">
          <Image src={artwork + "/snapchat-edge.svg"} alt="" fill unoptimized />
        </div>

        {/* Instagram: left edge, faded into the background */}
        <div className="absolute left-[-135px] top-[145px] h-[215px] w-[286px]">
          <div className="absolute inset-0 opacity-30">
            <Image src={artwork + "/instagram.png"} alt="" fill unoptimized className="object-cover" />
            <Image src={artwork + "/instagram.png"} alt="" fill unoptimized className="object-cover" />
          </div>
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(90deg, transparent 0% 47%, color-mix(in srgb, ${pageBg} 55%, transparent) 72%, ${pageBg} 90% 100%)`,
            }}
          />
        </div>

        {/* Phone: right edge, lower half */}
        <div className="absolute bottom-[142px] right-[-129px] size-[273px] overflow-hidden">
          <div className="absolute left-[29.04px] top-0 h-[273px] w-[244.51px]">
            <Image src={artwork + "/phone-edge.svg"} alt="" fill unoptimized />
          </div>
        </div>
      </div>

      {/* Content sits above the artwork */}
      <div className="relative z-10 w-full shrink-0 sm:h-10">
        <OnboardingNavbar currentStep={4} totalSteps={5} />
      </div>

      <section className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col py-8 sm:py-12">
        <header>
          <h1 className="text-3xl font-semibold text-[#fafafa] sm:text-5xl">Add your connections</h1>
          <p className="mt-3 text-base text-[#9ca3af] sm:text-lg">
            This is how your matches will reach you. You can change these anytime from your profile.
          </p>
        </header>

        <div className="mt-10 flex flex-col gap-7">
          {connectionFields.map(({ id, label, placeholder, type, icon }) => (
            <label key={id} className="flex items-center gap-4 sm:gap-6">
              <div className="relative size-10 shrink-0 sm:size-12">
                <Image src={icon} alt="" fill unoptimized className="object-contain" />
              </div>
              <div className="flex flex-1 flex-col">
                <span className="text-lg font-medium text-[#9ca3af] sm:text-xl">{label}</span>
                {id === "discord" && (
                  <span id="step4-discord-help" className="text-xs text-[#9ca3af] sm:text-[13px]">
                    *Creating a link (only works on mobile)
                  </span>
                )}
                <input
                  type={type}
                  value={values[id]}
                  onChange={(e) => setField(id, e.target.value)}
                  aria-describedby={id === "discord" ? "step4-discord-help" : undefined}
                  placeholder={placeholder}
                  className="mt-2 h-14 w-full rounded-xl border border-field-border bg-field px-5 text-[#fafafa] placeholder:text-[#9ca3af]"
                />
              </div>
            </label>
          ))}
        </div>

        {error && <p className="mt-6 text-center text-red-500">{error}</p>}

        <div className="mt-auto flex flex-col items-center gap-3 pt-10">
          <Button
            text={saving ? "Saving..." : "Save & continue"}
            onClick={save}
            disabled={saving}
            className="grid h-16 w-full max-w-md place-items-center rounded-full border border-[#d4d4d4] bg-[#f5f5f5] text-xl font-medium text-[#121212]"
          />
          <button type="button" onClick={next} className="text-[#9ca3af] underline-offset-4 hover:underline">
            Skip for now
          </button>
        </div>
      </section>
    </main>
  );
}