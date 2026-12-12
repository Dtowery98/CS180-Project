"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import ClubPicker from "@/components/onboardingNav/clubPicker";
import OnboardingNavbar from "@/components/onboardingNav/onboardingNav";
import { useClubSelection } from "@/components/onboardingNav/useClubSelection";
import { saveOnboardingData, useOnboardingSaves } from "@/components/onboardingNav/onboardingSaves";

export default function OnboardingPage() {
    const router = useRouter();
    const background = useOnboardingSaves();
    const { options, selectedIds, toggle, save, saving, saveError, loadError, retry } = useClubSelection();
    const count = selectedIds.length;

    useEffect(() => { router.prefetch("/onboarding/step4"); }, [router]);

    async function handleContinue() {
        if (!options || !count) return;
        const started = background
            ? background.start("clubs", async () => { await saveOnboardingData({ kind: "clubs", ids: selectedIds }); })
            : await save();
        if (started) router.push("/onboarding/step4");
    }

    return (
        <main className="flex h-dvh min-h-[36rem] w-full flex-col overflow-hidden bg-background p-4 sm:px-8 sm:py-5">
            <div className="w-full shrink-0 pb-4">
                <OnboardingNavbar currentStep={3} totalSteps={5} />
            </div>
            <section className="mx-auto flex min-h-0 w-full max-w-[690px] flex-1 flex-col items-center gap-2 text-center">
                <div className="shrink-0">
                    <h1 className="text-[clamp(2rem,5vh,3.625rem)] font-light leading-tight text-[#fefefe]">Pick clubs</h1>
                    <p className="mt-1 text-sm text-[#B0B2B8] sm:text-lg">Choose the communities you want to be part of.</p>
                </div>
                {options ? (
                    <ClubPicker options={options} selectedIds={selectedIds} onToggle={toggle} />
                ) : (
                    <div className="grid flex-1 place-content-center gap-2">
                        {loadError ? (
                            <>
                                <p role="alert">Couldn&apos;t load your clubs.</p>
                                <button type="button" className="cursor-pointer underline" onClick={retry}>Retry</button>
                            </>
                        ) : <p role="status">Loading clubs…</p>}
                    </div>
                )}
                {saveError && <p role="alert" className="text-sm text-red-500">{saveError}</p>}
                <button
                    type="button"
                    disabled={!options || count === 0 || saving}
                    onClick={handleContinue}
                    className={`mx-auto flex min-h-12 w-full max-w-[520px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-control-border px-4 py-3 text-base sm:text-xl disabled:cursor-default ${count ? "bg-control-light text-control-ink" : "bg-control-dark text-foreground"}`}
                >
                    {saving ? "Saving..." : count ? `Continue with ${count} ${count === 1 ? "club" : "clubs"}` : "Select a club to continue"}
                </button>
            </section>
        </main>
    );
}
