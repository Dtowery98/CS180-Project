"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import OnboardingNavbar from "@/components/onboardingNav/onboardingNav";
import Button from "@/components/ui/button";
import { connectionFields, useConnectionsForm } from "@/components/connections/addConnection";

const artwork = "/connections";
const pageBg = "var(--background)";

export default function ConnectionsStep() {
  const router = useRouter();
  const next = () => router.push("/onboarding/step5");
  const { values, setField, save, saving, loading, error } = useConnectionsForm(next);

  return (
    <main className="relative flex h-dvh w-full flex-col overflow-clip bg-background px-4 py-[clamp(8px,2dvh,20px)] sm:px-8">
      {/* Decorative background (sits behind everything, ignores clicks) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-clip">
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
      <div className="relative z-10 w-full shrink-0 pb-[clamp(6px,1.5dvh,16px)]">
        <OnboardingNavbar currentStep={4} totalSteps={5} />
      </div>

      <section className="relative z-10 mx-auto flex min-h-0 w-full max-w-[520px] flex-1 flex-col">
        <header className="mt-[clamp(4px,2dvh,20px)] text-center">
          <h1 className="text-[clamp(1.5rem,4dvh,3rem)] font-semibold leading-tight text-[#fafafa]">Add your connections</h1>
        </header>

        <div className="mt-[clamp(12px,3.5dvh,32px)] grid gap-[clamp(0.375rem,1.4dvh,1rem)]">
          {connectionFields.map(({ id, label, placeholder, type, icon }) => (
            <label key={id} className="flex items-center gap-4 sm:gap-6">
              <div className="relative size-[clamp(28px,6dvh,44px)] shrink-0">
                <Image src={icon} alt="" fill unoptimized className="object-contain" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium leading-tight text-[#9ca3af] sm:text-base">{label}</span>
                {id === "discord" && (
                  <span id="step4-discord-help" className="text-xs text-[#9ca3af] sm:text-[13px]">
                    *Creating a link (only works on mobile)
                  </span>
                )}
                <input
                  type={type}
                  disabled={loading || saving}
                  value={values[id]}
                  onChange={(e) => setField(id, e.target.value)}
                  aria-describedby={id === "discord" ? "step4-discord-help" : undefined}
                  placeholder={placeholder}
                  className="mt-1 h-[clamp(34px,6dvh,52px)] w-full rounded-xl border border-field-border bg-field px-5 text-[#fafafa] placeholder:text-[#9ca3af]"
                />
              </div>
            </label>
          ))}
        </div>

        {error && <p className="mt-2 text-center text-sm text-red-500">{error}</p>}

        <div className="mt-auto flex shrink-0 flex-col items-center gap-1 pt-2">
          <Button
            text={saving ? "Saving..." : "Save & continue"}
            onClick={save}
            disabled={loading || saving}
            className="grid h-[clamp(40px,7dvh,56px)] w-full max-w-md place-items-center rounded-full border border-[#d4d4d4] bg-[#f5f5f5] text-xl font-medium text-[#121212]"
          />
          <button type="button" onClick={next} className="text-[#9ca3af] underline-offset-4 hover:underline">
            Skip for now
          </button>
        </div>
      </section>
    </main>
  );
}
