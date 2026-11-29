"use client";

import { useRouter } from "next/navigation";
import OnboardingNavbar from "@/components/onboardingNav/onboardingNav";
import AddConnection from "@/components/connections/addConnection";

export default function ConnectionsStep() {
    const router = useRouter();
    const next = () => router.push("/onboarding/step5");

    return (
        <main className="flex min-h-dvh w-full flex-col bg-[#050505] p-4 sm:px-8 sm:py-5">
            <div className="w-full shrink-0 sm:h-10">
                <OnboardingNavbar currentStep={4} totalSteps={5} />
            </div>
            <div className="mt-4 flex flex-1 items-start justify-center">
                {/* Save -> step 5; ✕ -> skip to step 5 */}
                <AddConnection onSaved={next} onClose={next} />
            </div>
        </main>
    );
}